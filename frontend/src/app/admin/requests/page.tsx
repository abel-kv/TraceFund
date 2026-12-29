"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Button } from "@/components/ui/Button/Button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface FundRequest {
  id: number;
  user_id: number;
  user_name: string;
  fund_type: string;
  amount: number;
  status: string;
  review_note: string;
  date: string;
}

const FILTERS = ["pending", "approved", "denied"] as const;
type Filter = (typeof FILTERS)[number];

export default function AdminRequests() {
  const router = useRouter();
  const [requests, setRequests] = useState<FundRequest[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const reqs: FundRequest[] = await fetch(`${API_URL}/fund-requests?status=${filter}`).then(r => r.json());
      setRequests(reqs);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "government") { router.push("/beneficiary"); return; }
    loadRequests();
  }, [router, loadRequests]);

  async function handleDecision(id: number, action: "approve" | "deny") {
    setMessage("");
    const res = await fetch(`${API_URL}/fund-requests/${id}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: notes[id] || "" }),
    });
    const data = await res.json();
    if (res.ok) {
      setMessage(action === "approve"
        ? `Request #${id} approved — tokens issued to wallet (new balance ₹${data.balance?.toFixed(2) ?? "?"}).`
        : `Request #${id} denied.`);
      loadRequests();
    } else {
      setMessage(`Error: ${data.detail}`);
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
          <h1 className="tf-title">Fund Request Approvals</h1>
          <p className="tf-subtitle">Review beneficiary subsidy applications and auto-issue approved tokens</p>
        </div>
        <span className={`tf-pill ${filter === "pending" ? "tf-pill-amber" : "tf-pill-cyan"}`} style={{ textTransform: "capitalize" }}>
          {requests.length} {filter}
        </span>
      </div>

      <div className="tf-filter-tabs">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`tf-tab ${filter === f ? "tf-tab-active" : ""}`}
            style={{ textTransform: "capitalize" }}
          >
            {f}{f === "pending" ? " (Review Needed)" : ""}
          </button>
        ))}
      </div>

      {message && (
        <p style={{ padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
          background: message.startsWith("Error") ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
          border: message.startsWith("Error") ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
          color: message.startsWith("Error") ? "var(--accent-danger)" : "var(--accent-success)" }}>
          {message}
        </p>
      )}

      <Card>
        <CardContent style={{ padding: 0 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
          ) : requests.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
              No {filter} fund requests.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Beneficiary</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Review / Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#{r.id}</TableCell>
                    <TableCell style={{ fontWeight: 500 }}>{r.user_name}</TableCell>
                    <TableCell>{r.fund_type}</TableCell>
                    <TableCell style={{ fontWeight: 600 }}>₹{r.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{formatDate(r.date)}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell>
                      {r.status === "pending" ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                          <input
                            type="text"
                            placeholder="Review note (optional)"
                            value={notes[r.id] || ""}
                            onChange={(e) => setNotes(prev => ({ ...prev, [r.id]: e.target.value }))}
                            style={{ width: "190px", padding: "0.48rem 0.7rem", borderRadius: "8px", background: "#FFFFFF", border: "1px solid #E4E2DC", color: "#11181C", fontSize: "0.84rem", outline: "none", fontFamily: "var(--font-family)" }}
                          />
                          <Button variant="primary" onClick={() => handleDecision(r.id, "approve")} style={{ padding: "0.45rem 0.9rem", fontSize: "0.82rem" }}>
                            Approve
                          </Button>
                          <Button variant="danger" onClick={() => handleDecision(r.id, "deny")} style={{ padding: "0.45rem 0.9rem", fontSize: "0.82rem" }}>
                            Deny
                          </Button>
                        </div>
                      ) : r.review_note ? (
                        <span style={{ color: "var(--text-secondary)", fontSize: "0.85rem", fontStyle: "italic" }}>
                          “{r.review_note}”
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-secondary)" }}>—</span>
                      )}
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
