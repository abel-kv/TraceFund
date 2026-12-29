/*
 * Route: /auditor/disputes (Auditor Dispute Resolution)
 */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Button } from "@/components/ui/Button/Button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface DisputedTx {
  id: number;
  date: string;
  sender_id: number;
  sender_name: string;
  vendor_name: string;
  fund_type: string;
  amount: number;
  status: string;
}

export default function AuditorDisputes() {
  const router = useRouter();
  const [disputes, setDisputes] = useState<DisputedTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "auditor") { router.push("/login"); return; }
    loadDisputes();
  }, [router]);

  async function loadDisputes() {
    setLoading(true);
    try {
      const list: { id: number }[] = await fetch(`${API_URL}/transactions?status=Disputed`).then(r => r.json());
      const detailed = await Promise.all(
        list.map((tx) =>
          fetch(`${API_URL}/transactions/${tx.id}`)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );
      setDisputes(detailed.filter(Boolean));
    } finally {
      setLoading(false);
    }
  }

  async function handleResolve(id: number, action: "refund" | "clear") {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/transactions/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: action === "refund" ? "Auditor confirmed incorrect charge" : "No evidence of incorrect charge" }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({
          type: "success",
          text: action === "refund" ? `Tx #${id} refunded — wallet balance restored.` : `Tx #${id} cleared — charge stands.`,
        });
        loadDisputes();
      } else {
        setMessage({ type: "error", text: data.detail || "Resolve failed" });
      }
    } catch {
      setMessage({ type: "error", text: "Network error — is the backend running?" });
    } finally {
      setBusyId(null);
    }
  }

  function formatDate(iso: string) {
    if (!iso) return "-";
    return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Dispute Resolution</h1>
          <p className="tf-subtitle">
            Review beneficiary-disputed charges and either refund (restore wallet balance) or clear
          </p>
        </div>
        <span className={`tf-pill ${disputes.length > 0 ? "tf-pill-amber" : ""}`}>
          {disputes.length} Open Disputes
        </span>
      </div>

      {message && (
        <p style={{ padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
          background: message.type === "error" ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
          border: message.type === "error" ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
          color: message.type === "error" ? "var(--accent-danger)" : "var(--accent-success)" }}>
          {message.text}
        </p>
      )}

      <Card>
        <CardContent style={{ padding: 0 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
          ) : disputes.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
              No disputed transactions. All clear.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tx ID</TableHead>
                  <TableHead>Beneficiary</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {disputes.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#TX-{tx.id}</TableCell>
                    <TableCell style={{ fontWeight: 500 }}>{tx.sender_name}</TableCell>
                    <TableCell>{tx.vendor_name}</TableCell>
                    <TableCell>{tx.fund_type}</TableCell>
                    <TableCell style={{ fontWeight: 600 }}>₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{formatDate(tx.date)}</TableCell>
                    <TableCell><StatusBadge status={tx.status} /></TableCell>
                    <TableCell>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <Button variant="primary" disabled={busyId === tx.id} onClick={() => handleResolve(tx.id, "refund")} style={{ padding: "0.42rem 0.9rem", fontSize: "0.82rem" }}>
                          {busyId === tx.id ? "..." : "Refund"}
                        </Button>
                        <Button variant="secondary" disabled={busyId === tx.id} onClick={() => handleResolve(tx.id, "clear")} style={{ padding: "0.42rem 0.9rem", fontSize: "0.82rem" }}>
                          Clear
                        </Button>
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
