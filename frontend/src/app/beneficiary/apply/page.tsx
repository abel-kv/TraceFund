/* Beneficiary Apply for Funds (route: /beneficiary/apply) — lets a beneficiary apply for a welfare / disaster subsidy. Calls GET /fund-types, GET /fund-requests?user_id={id}, and POST /fund-requests. */
"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card/Card";
import { Button } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Input/Input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface FundType {
  id: number;
  name: string;
  description: string;
}

interface FundRequest {
  id: number;
  fund_type: string;
  amount: number;
  status: string;
  review_note: string;
  date: string;
}

export default function BeneficiaryApply() {
  const router = useRouter();
  const [userId, setUserId] = useState<number | null>(null);
  const [userName, setUserName] = useState("");
  const [fundTypes, setFundTypes] = useState<FundType[]>([]);
  const [requests, setRequests] = useState<FundRequest[]>([]);
  const [fundTypeId, setFundTypeId] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "beneficiary") { router.push("/login"); return; }
    setUserId(user.id);
    setUserName(user.name);

    Promise.all([
      fetch(`${API_URL}/fund-types`).then(r => r.json()),
      fetch(`${API_URL}/fund-requests?user_id=${user.id}`).then(r => r.json()),
    ]).then(([ft, reqs]) => {
      setFundTypes(ft);
      setRequests(reqs);
    }).finally(() => setLoading(false));
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/fund-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          fund_type_id: Number(fundTypeId),
          amount: Number(amount),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: "success", text: `Applied for ₹${Number(amount).toFixed(2)} ${data.fund_type} — awaiting government approval.` });
        setAmount("");
        setFundTypeId("");
        const reqs = await fetch(`${API_URL}/fund-requests?user_id=${userId}`).then(r => r.json());
        setRequests(reqs);
      } else {
        setMessage({ type: "error", text: data.detail || "Application failed" });
      }
    } catch {
      setMessage({ type: "error", text: "Network error — is the backend running?" });
    } finally {
      setSubmitting(false);
    }
  }

  function formatDate(iso: string) {
    if (!iso) return "-";
    return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  const pendingCount = requests.filter(r => r.status === "pending").length;
  const approvedTotal = requests.filter(r => r.status === "approved").reduce((s, r) => s + r.amount, 0);

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Apply for Funds</h1>
          <p className="tf-subtitle">Request welfare or disaster relief tokens — approved allocations credit directly to your wallet</p>
        </div>
        <span className="tf-pill tf-pill-cyan">{pendingCount} Pending Review</span>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Total Applications</span>
          <span className="tf-kpi-value">{requests.length}</span>
          <span className="tf-kpi-hint">Submitted subsidy requests</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Pending Approval</span>
          <span className="tf-kpi-value" style={{ color: "#B45309" }}>{pendingCount}</span>
          <span className="tf-kpi-hint">In government review queue</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Approved Funding</span>
          <span className="tf-kpi-value" style={{ color: "#15803D" }}>₹{approvedTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="tf-kpi-hint">Credited to category wallets</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.5rem", alignItems: "start" }}>
        <Card>
          <CardHeader>
            <CardTitle>New Subsidy Application</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
              <Input label="Beneficiary" value={userName} readOnly style={{ opacity: 0.75 }} />

              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#11181C" }}>Fund Category</label>
                <select className="tf-select" value={fundTypeId} onChange={(e) => setFundTypeId(e.target.value)} required>
                  <option value="">Select category</option>
                  {fundTypes.map((f) => (
                    <option key={f.id} value={f.id}>{f.name} — {f.description}</option>
                  ))}
                </select>
              </div>

              <Input
                label="Requested Amount (₹)"
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                placeholder="0.00"
              />

              <Button type="submit" fullWidth disabled={submitting}>
                {submitting ? "Submitting Application..." : "Submit Application"}
              </Button>
            </form>
            {message && (
              <p style={{ marginTop: "1rem", padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
                background: message.type === "error" ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
                border: message.type === "error" ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
                color: message.type === "error" ? "var(--accent-danger)" : "var(--accent-success)" }}>
                {message.text}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application History ({requests.length})</CardTitle>
          </CardHeader>
          <CardContent style={{ padding: 0 }}>
            {loading ? (
              <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2rem" }}>
                        No applications yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    requests.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{formatDate(r.date)}</TableCell>
                        <TableCell style={{ fontWeight: 500 }}>{r.fund_type}</TableCell>
                        <TableCell style={{ fontWeight: 600 }}>₹{r.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                        <TableCell><StatusBadge status={r.status} /></TableCell>
                        <TableCell>
                          {r.review_note ? (
                            <span style={{ color: "var(--text-secondary)", fontSize: "0.82rem", fontStyle: "italic" }}>
                              “{r.review_note}”
                            </span>
                          ) : (
                            <span style={{ color: "var(--text-secondary)", opacity: 0.5 }}>—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
