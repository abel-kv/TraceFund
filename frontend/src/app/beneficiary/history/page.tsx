/* Beneficiary Transaction History (route: /beneficiary/history) — lists the logged-in beneficiary's transactions with date, vendor, category, amount and status. Calls GET /transactions?user_id={id} and POST /transactions/{id}/dispute. */
"use client";

import { useState, useEffect } from "react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from '@/components/ui/Table/Table';
import { Card, CardContent } from '@/components/ui/Card/Card';
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from '@/lib/api';
import { useRouter } from "next/navigation";

interface Tx {
  id: number;
  date: string;
  vendor_name: string;
  fund_type: string;
  amount: number;
  status: string;
}

export default function BeneficiaryHistory() {
  const router = useRouter();
  const [txs, setTxs] = useState<Tx[]>([]);
  const [filter, setFilter] = useState<string>("All");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function loadTxs(userId: number) {
    return fetch(`${API_URL}/transactions?user_id=${userId}`)
      .then(r => r.json())
      .then(setTxs);
  }

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    loadTxs(user.id)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [router]);

  async function handleDispute(tx: Tx) {
    setBusyId(tx.id);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/transactions/${tx.id}/dispute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Beneficiary reported incorrect charge" }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: "success", text: `Transaction #${tx.id} disputed — sent to auditor for review.` });
        const raw = localStorage.getItem("user");
        if (raw) loadTxs(JSON.parse(raw).id);
      } else {
        setMessage({ type: "error", text: data.detail || "Dispute failed" });
      }
    } catch {
      setMessage({ type: "error", text: "Network error — is the backend running?" });
    } finally {
      setBusyId(null);
    }
  }

  function formatDate(iso: string) {
    if (!iso) return "-";
    const d = new Date(iso);
    return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  const approvedTotal = txs.filter(t => t.status === "Approved").reduce((s, t) => s + t.amount, 0);
  const disputedCount = txs.filter(t => t.status === "Disputed").length;
  const refundedTotal = txs.filter(t => t.status === "Refunded").reduce((s, t) => s + t.amount, 0);
  const filtered = filter === "All" ? txs : txs.filter(t => t.status === filter);

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Transaction History</h1>
          <p className="tf-subtitle">Immutable ledger of your vendor payments and dispute status</p>
        </div>
        <span className="tf-pill tf-pill-cyan">{txs.length} Recorded Transfers</span>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Approved Spend</span>
          <span className="tf-kpi-value" style={{ color: "#15803D" }}>₹{approvedTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="tf-kpi-hint">Completed vendor settlements</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Total Transfers</span>
          <span className="tf-kpi-value">{txs.length}</span>
          <span className="tf-kpi-hint">All categories combined</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Under Dispute</span>
          <span className="tf-kpi-value" style={{ color: disputedCount > 0 ? "#B45309" : "var(--text-primary)" }}>{disputedCount}</span>
          <span className="tf-kpi-hint">Pending auditor review</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Refunded</span>
          <span className="tf-kpi-value" style={{ color: "#14532D" }}>₹{refundedTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="tf-kpi-hint">Returned to wallet</span>
        </div>
      </div>

      <div className="tf-filter-tabs">
        {["All", "Approved", "Disputed", "Refunded"].map(tab => (
          <button
            key={tab}
            type="button"
            className={`tf-tab ${filter === tab ? "tf-tab-active" : ""}`}
            onClick={() => setFilter(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {message && (
        <p style={{ padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
          background: message.type === "error" ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
          border: message.type === "error" ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
          color: message.type === "error" ? "var(--accent-danger)" : "var(--accent-success)" }}>
          {message.text}
        </p>
      )}

      {loading ? (
        <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>
      ) : (
        <Card>
          <CardContent style={{ padding: 0 }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Trace ID</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2.5rem" }}>
                      No transactions found{filter !== "All" ? ` with status "${filter}"` : ""}.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.82rem", fontWeight: 600 }}>#TX-{tx.id}</TableCell>
                      <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{formatDate(tx.date)}</TableCell>
                      <TableCell style={{ fontWeight: 500 }}>{tx.vendor_name}</TableCell>
                      <TableCell>{tx.fund_type}</TableCell>
                      <TableCell style={{ fontWeight: 600 }}>₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                      <TableCell>
                        <StatusBadge status={tx.status} />
                      </TableCell>
                      <TableCell>
                        {tx.status === "Approved" && (
                          <Button variant="secondary" disabled={busyId === tx.id} onClick={() => handleDispute(tx)} style={{ padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}>
                            {busyId === tx.id ? "..." : "Dispute"}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
