/*
 * Route: /auditor/flags (Auditor Flagged Transactions)
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";

interface FraudFlag {
  id: number;
  transaction_id: number;
  risk_score: number;
  reason: string;
  review_status: string;
  review_note: string;
  created_at: string;
  reviewed_at: string;
  tx_amount: number | null;
  tx_status: string;
  tx_date: string;
  vendor_name: string;
  fund_type: string;
  sender_name: string;
  reviewer_name: string | null;
}

function formatDate(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function statusChip(status: string) {
  if (status === "confirmed") {
    return { label: "Confirmed misuse", cls: "tf-pill tf-pill-red" };
  }
  if (status === "cleared") {
    return { label: "Cleared", cls: "tf-pill" };
  }
  return { label: "Pending review", cls: "tf-pill tf-pill-amber" };
}

export default function AuditorFlagsPage() {
  const router = useRouter();
  const [flags, setFlags] = useState<FraudFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [note, setNote] = useState<Record<number, string>>({});
  const [error, setError] = useState("");

  const fetchFlags = useCallback((statusVal: string) => {
    setLoading(true);
    setError("");
    const url = statusVal ? `${API_URL}/fraud-flags?status=${statusVal}` : `${API_URL}/fraud-flags`;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load flags");
        return r.json();
      })
      .then(setFlags)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "auditor") { router.push("/beneficiary"); return; }
    fetchFlags(filter);
  }, [router, filter, fetchFlags]);

  async function resolve(id: number, action: "confirmed" | "cleared") {
    setBusyId(id);
    const raw = localStorage.getItem("user");
    const reviewer_id = raw ? JSON.parse(raw).id : null;
    const reason = note[id] || "";
    try {
      const res = await fetch(`${API_URL}/fraud-flags/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reviewer_id, reason }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.detail || "Failed to update flag");
      }
      fetchFlags(filter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update flag");
    } finally {
      setBusyId(null);
    }
  }

  function exportCsv() {
    downloadCsv(
      "tracefund-fraud-flags.csv",
      ["Flag ID", "Transaction ID", "Date", "Vendor", "Beneficiary", "Category", "Amount", "Risk Score", "Reason", "Status", "Reviewer", "Review Note"],
      flags.map((f) => [
        f.id, f.transaction_id, formatDate(f.tx_date), f.vendor_name, f.sender_name, f.fund_type,
        f.tx_amount !== null ? f.tx_amount.toFixed(2) : "", f.risk_score, f.reason, f.review_status,
        f.reviewer_name || "", f.review_note,
      ])
    );
  }

  const total = flags.length;
  const pending = flags.filter((f) => f.review_status === "pending").length;
  const confirmed = flags.filter((f) => f.review_status === "confirmed").length;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Flagged Transactions</h1>
          <p className="tf-subtitle">Review persisted fraud alerts, record investigation notes, and confirm or clear flags</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <Button variant="secondary" onClick={exportCsv} disabled={flags.length === 0}>
            Export CSV
          </Button>
          <Button variant="secondary" onClick={() => fetchFlags(filter)} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Persisted Flags</span>
          <span className="tf-kpi-value">{total}</span>
          <span className="tf-kpi-hint">Total in current view</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Awaiting Review</span>
          <span className="tf-kpi-value" style={{ color: "#B45309" }}>{pending}</span>
          <span className="tf-kpi-hint">Requires auditor decision</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Confirmed Misuse</span>
          <span className="tf-kpi-value" style={{ color: "#B91C1C" }}>{confirmed}</span>
          <span className="tf-kpi-hint">Verified policy violations</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div className="tf-filter-tabs">
          {[
            { label: "All", val: "" },
            { label: "Pending", val: "pending" },
            { label: "Confirmed", val: "confirmed" },
            { label: "Cleared", val: "cleared" },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              className={`tf-tab ${filter === t.val ? "tf-tab-active" : ""}`}
              onClick={() => setFilter(t.val)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {error && <span style={{ color: "var(--accent-danger)", fontSize: "0.875rem" }}>{error}</span>}
      </div>

      <Card>
        <CardContent style={{ padding: 0 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
          ) : flags.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
              No fraud flags recorded. Suspicious transactions detected on the Fraud Dashboard are persisted here automatically.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tx</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Beneficiary → Vendor</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {flags.map((f) => {
                  const chip = statusChip(f.review_status);
                  return (
                    <TableRow key={f.id}>
                      <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#TX-{f.transaction_id}</TableCell>
                      <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.82rem" }}>{formatDate(f.tx_date)}</TableCell>
                      <TableCell>
                        <div style={{ fontWeight: 500 }}>{f.vendor_name}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Ben: {f.sender_name}</div>
                      </TableCell>
                      <TableCell>{f.fund_type}</TableCell>
                      <TableCell style={{ fontWeight: 600 }}>₹{f.tx_amount !== null ? f.tx_amount.toFixed(2) : "—"}</TableCell>
                      <TableCell>
                        <span style={{
                          display: "inline-flex", alignItems: "center", justifyContent: "center",
                          width: "34px", height: "34px", borderRadius: "50%",
                          background: f.risk_score >= 60 ? "#FEE2E2" : "#FEF3C7",
                          color: f.risk_score >= 60 ? "var(--accent-danger)" : "var(--accent-warning)",
                          fontWeight: 700, fontSize: "0.85rem",
                        }}>
                          {f.risk_score}
                        </span>
                      </TableCell>
                      <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.84rem", maxWidth: "240px" }}>
                        {f.reason}
                      </TableCell>
                      <TableCell>
                        <span className={chip.cls}>{chip.label}</span>
                        {f.reviewer_name && (
                          <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                            by {f.reviewer_name}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {f.review_status === "pending" ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", minWidth: "170px" }}>
                            <input
                              type="text"
                              placeholder="Review note (optional)"
                              value={note[f.id] || ""}
                              onChange={(e) => setNote((prev) => ({ ...prev, [f.id]: e.target.value }))}
                              style={{
                                padding: "0.45rem 0.65rem", borderRadius: "8px",
                                background: "#FFFFFF", border: "1px solid #E4E2DC",
                                color: "#11181C", fontSize: "0.8rem", outline: "none",
                              }}
                            />
                            <div style={{ display: "flex", gap: "0.4rem" }}>
                              <Button variant="danger" onClick={() => resolve(f.id, "confirmed")} disabled={busyId === f.id} style={{ padding: "0.38rem 0.7rem", fontSize: "0.78rem" }}>
                                Confirm Misuse
                              </Button>
                              <Button variant="secondary" onClick={() => resolve(f.id, "cleared")} disabled={busyId === f.id} style={{ padding: "0.38rem 0.7rem", fontSize: "0.78rem" }}>
                                Clear
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                            {f.review_note || "—"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
