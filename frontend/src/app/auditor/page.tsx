/*
 * Route: /auditor (Auditor Fraud Detection Dashboard)
 */
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import Link from "next/link";
import { API_URL } from "@/lib/api";
import { InvestigateButton } from "./InvestigateButton";

interface TxDetail {
  id: number;
  date: string;
  sender_id: number;
  sender_name: string;
  vendor_id: number;
  vendor_name: string;
  fund_type: string;
  amount: number;
  status: string;
}

interface AnalyzedTx {
  tx: TxDetail;
  riskScore: number;
  reason: string;
  isSuspicious: boolean;
}

interface SpendRule {
  id: number;
  fund_type_id: number;
  fund_type: string;
  max_amount: number | null;
  max_count: number | null;
  window_days: number | null;
  description: string;
  enabled: boolean;
}

const ACTIVE = ["Approved", "Disputed"];
const DAY_MS = 24 * 60 * 60 * 1000;

function riskColor(score: number) {
  if (score >= 80) return "#FEE2E2";
  if (score >= 60) return "#FEF3C7";
  return "#DCFCE7";
}

export default function AuditorDashboard() {
  const [alerts, setAlerts] = useState<AnalyzedTx[]>([]);
  const [totalScanned, setTotalScanned] = useState(0);
  const [totalFlagged, setTotalFlagged] = useState(0);
  const [persistedTxs, setPersistedTxs] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`${API_URL}/transactions`);
        if (!res.ok) throw new Error("Failed to load transactions");
        const list: { id: number }[] = await res.json();

        const detailed: TxDetail[] = await Promise.all(
          list.map((tx) =>
            fetch(`${API_URL}/transactions/${tx.id}`)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );
        const realTxs = detailed.filter(Boolean);

        const bySender: Record<number, TxDetail[]> = {};
        realTxs.forEach((tx) => {
          const id = tx.sender_id ?? 0;
          (bySender[id] = bySender[id] || []).push(tx);
        });

        const byVendor: Record<number, Set<number>> = {};
        realTxs.forEach((tx) => {
          const vid = tx.vendor_id ?? 0;
          (byVendor[vid] = byVendor[vid] || new Set()).add(tx.sender_id ?? 0);
        });

        const amounts = realTxs.map((t) => t.amount);
        const mean = amounts.length ? amounts.reduce((a, b) => a + b, 0) / amounts.length : 0;
        const variance = amounts.length
          ? amounts.reduce((a, b) => a + (b - mean) ** 2, 0) / amounts.length
          : 0;
        const stdDev = Math.sqrt(variance);

        const ruleRes = await fetch(`${API_URL}/spend-rules`).catch(() => null);
        const rulesByCat: Record<string, SpendRule> = {};
        if (ruleRes && ruleRes.ok) {
          const ruleList = await ruleRes.json();
          ruleList.forEach((r: SpendRule) => {
            if (r.enabled) rulesByCat[r.fund_type] = r;
          });
        }

        const bySenderCat: Record<string, TxDetail[]> = {};
        realTxs.forEach((tx) => {
          if (!ACTIVE.includes(tx.status)) return;
          const key = `${tx.sender_id ?? 0}:${tx.fund_type}`;
          (bySenderCat[key] = bySenderCat[key] || []).push(tx);
        });

        const analyzed: AnalyzedTx[] = realTxs.map((tx) => {
          let score = 0;
          const flags: string[] = [];

          if (amounts.length > 1 && stdDev > 0 && tx.amount > mean + 1.5 * stdDev) {
            score += 45;
            flags.push("High value anomaly");
          }

          const senderTxs = (bySender[tx.sender_id ?? 0] || []).filter(
            (t) => t.id !== tx.id && ACTIVE.includes(t.status)
          );
          const rapid = senderTxs.filter((t) => {
            const d = new Date(t.date).getTime();
            const cur = new Date(tx.date).getTime();
            return Math.abs(d - cur) <= 10 * 60 * 1000;
          });
          if (rapid.length >= 2) {
            score += 35;
            flags.push("Velocity anomaly — rapid successive transfers");
          }

          const rule = rulesByCat[tx.fund_type];
          if (rule?.max_amount !== undefined && rule.max_amount !== null && tx.amount > rule.max_amount) {
            score += 25;
            flags.push(`Exceeds ${tx.fund_type} spend cap (₹${rule.max_amount})`);
          } else if (tx.amount > 5000) {
            score += 20;
            flags.push("Large single transfer");
          }

          if (rule?.max_count != null && rule.window_days != null) {
            const txTime = new Date(tx.date).getTime();
            const since = txTime - rule.window_days * DAY_MS;
            const sameCat = (bySenderCat[`${tx.sender_id ?? 0}:${tx.fund_type}`] || []).filter((t) => {
              const tt = new Date(t.date).getTime();
              return tt >= since && tt <= txTime;
            }).length;
            if (sameCat > rule.max_count) {
              score += 30;
              flags.push(`${tx.fund_type} frequency rule — ${sameCat} spends in ${rule.window_days} days (max ${rule.max_count})`);
            }
          }

          if ((byVendor[tx.vendor_id ?? 0] || new Set()).size >= 3) {
            score += 20;
            flags.push("Vendor concentration — multiple beneficiaries routing funds to this vendor");
          }

          const clamped = Math.min(95, score);
          return {
            tx,
            riskScore: clamped,
            reason: flags.length ? flags.join("; ") : "Routine activity",
            isSuspicious: clamped >= 60,
          };
        });

        const suspicious = analyzed
          .filter((a) => a.isSuspicious)
          .sort((a, b) => b.riskScore - a.riskScore);

        suspicious.forEach(({ tx, riskScore, reason }) => {
          fetch(`${API_URL}/transactions/${tx.id}/flag`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ risk_score: riskScore, reason }),
          }).catch(() => {});
        });

        const pendingRes = await fetch(`${API_URL}/fraud-flags?status=pending`).catch(() => null);
        const persisted: Set<number> = new Set();
        if (pendingRes && pendingRes.ok) {
          const flags = await pendingRes.json();
          flags.forEach((f: { transaction_id: number }) => persisted.add(f.transaction_id));
        }

        if (cancelled) return;
        setAlerts(suspicious);
        setTotalScanned(realTxs.length);
        setTotalFlagged(suspicious.length);
        setPersistedTxs(persisted);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  const criticalCount = alerts.filter((a) => a.riskScore >= 80).length;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Fraud Detection Engine</h1>
          <p className="tf-subtitle">
            Real-time anomaly scoring: velocity spikes, outlier amounts, vendor concentration &amp; spend-rule breaches
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link href="/auditor/flags">
            <Button variant="secondary">Manage Flags</Button>
          </Link>
          <Link href="/auditor/trail">
            <Button variant="secondary">View Full Ledger</Button>
          </Link>
        </div>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card" style={{ borderColor: "#FECACA" }}>
          <span className="tf-kpi-label">Flagged Alerts</span>
          <span className="tf-kpi-value" style={{ color: "#B91C1C" }}>{loading ? "…" : totalFlagged}</span>
          <span className="tf-kpi-hint">Risk score ≥ 60 auto-persisted</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Critical Risk (80+)</span>
          <span className="tf-kpi-value" style={{ color: "#B45309" }}>{loading ? "…" : criticalCount}</span>
          <span className="tf-kpi-hint">Immediate investigation advised</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Transactions Scanned</span>
          <span className="tf-kpi-value" style={{ color: "#14532D" }}>{loading ? "…" : totalScanned}</span>
          <span className="tf-kpi-hint">Across all fund categories</span>
        </div>
        <div className="tf-kpi-card" style={{ borderColor: "#BBF7D0" }}>
          <span className="tf-kpi-label">Engine Status</span>
          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", marginTop: "0.25rem" }}>
            <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#15803D" }} />
            <span style={{ fontSize: "1.2rem", fontWeight: 700, color: "#15803D" }}>Active</span>
          </div>
          <span className="tf-kpi-hint">Heuristics + Spend Rules online</span>
        </div>
      </div>

      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "0.85rem", borderBottom: "1px solid #E4E2DC" }}>
          <h2 style={{ fontSize: "1.08rem", fontWeight: 600 }}>High-Risk Alerts</h2>
          <span className="tf-pill tf-pill-red">{alerts.length} Suspicious</span>
        </div>
        <CardContent style={{ padding: 0 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
          ) : error ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--accent-danger)" }}>{error}</div>
          ) : alerts.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
              No suspicious transactions detected.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Risk</TableHead>
                  <TableHead>Tx ID</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Triggered Heuristics</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map(({ tx, riskScore, reason }) => (
                  <TableRow key={tx.id}>
                    <TableCell>
                      <div style={{
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                        width: "38px", height: "38px", borderRadius: "50%",
                        background: riskColor(riskScore),
                        color: riskScore >= 80 ? "#B91C1C" : "#B45309",
                        fontWeight: 700, fontSize: "0.9rem",
                      }}>
                        {riskScore}
                      </div>
                    </TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#TX-{tx.id}</TableCell>
                    <TableCell>
                      <div style={{ fontWeight: 500 }}>{tx.vendor_name}</div>
                      <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>Ben: {tx.sender_name}</div>
                    </TableCell>
                    <TableCell style={{ fontWeight: 600 }}>₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell style={{ color: "#B91C1C", fontSize: "0.85rem", maxWidth: "320px" }}>{reason}</TableCell>
                    <TableCell>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        {persistedTxs.has(tx.id) && (
                          <span className="tf-pill tf-pill-amber">Flagged</span>
                        )}
                        <InvestigateButton txId={String(tx.id)} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
