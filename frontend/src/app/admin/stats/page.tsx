"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface FundTypeBreakdown {
  name: string;
  issued: number;
  spent: number;
}

interface Stats {
  total_users: number;
  beneficiaries: number;
  vendors_registered: number;
  vendors_approved: number;
  vendors_pending: number;
  total_issued: number;
  total_spent: number;
  total_transactions: number;
  fund_type_breakdown: FundTypeBreakdown[];
}

export default function AdminStatsPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "government") { router.push("/beneficiary"); return; }

    fetch(`${API_URL}/stats`)
      .then((r) => r.json())
      .then(setStats)
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;
  if (!stats) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--accent-danger)" }}>Failed to load stats</div>;

  const utilization = stats.total_issued > 0 ? ((stats.total_spent / stats.total_issued) * 100).toFixed(1) : "0";

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">System Statistics</h1>
          <p className="tf-subtitle">Live disbursement metrics, participant counts, and category utilization</p>
        </div>
        <span className="tf-pill">{utilization}% Overall Utilization</span>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card" style={{ borderColor: "#E4E2DC" }}>
          <span className="tf-kpi-label">Total Issued</span>
          <span className="tf-kpi-value" style={{ color: "#14532D" }}>₹{stats.total_issued.toLocaleString("en-IN")}</span>
          <span className="tf-kpi-hint">Allocated across all wallets</span>
        </div>
        <div className="tf-kpi-card" style={{ borderColor: "#BBF7D0" }}>
          <span className="tf-kpi-label">Total Spent</span>
          <span className="tf-kpi-value" style={{ color: "#15803D" }}>₹{stats.total_spent.toLocaleString("en-IN")}</span>
          <span className="tf-kpi-hint">{utilization}% of issued funds</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Total Users</span>
          <span className="tf-kpi-value">{stats.total_users}</span>
          <span className="tf-kpi-hint">{stats.beneficiaries} beneficiaries</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Approved Vendors</span>
          <span className="tf-kpi-value">{stats.vendors_approved}</span>
          <span className="tf-kpi-hint">{stats.vendors_pending} pending approval</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Total Transactions</span>
          <span className="tf-kpi-value">{stats.total_transactions}</span>
          <span className="tf-kpi-hint">Verified ledger transfers</span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Fund Type Breakdown</CardTitle>
        </CardHeader>
        <CardContent style={{ padding: 0 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fund Type</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Spent</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead>Utilization</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.fund_type_breakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2rem" }}>
                    No fund types defined
                  </TableCell>
                </TableRow>
              ) : (
                stats.fund_type_breakdown.map((ft) => {
                  const remaining = ft.issued - ft.spent;
                  const pct = ft.issued > 0 ? ((ft.spent / ft.issued) * 100).toFixed(1) : "0";
                  return (
                    <TableRow key={ft.name}>
                      <TableCell style={{ fontWeight: 600 }}>{ft.name}</TableCell>
                      <TableCell>₹{ft.issued.toLocaleString("en-IN")}</TableCell>
                      <TableCell style={{ color: "var(--accent-success)", fontWeight: 600 }}>₹{ft.spent.toLocaleString("en-IN")}</TableCell>
                      <TableCell>₹{remaining.toLocaleString("en-IN")}</TableCell>
                      <TableCell>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <div style={{ width: "100px", height: "7px", borderRadius: "999px", background: "#E4E2DC", overflow: "hidden" }}>
                            <div style={{ width: `${Math.min(100, Number(pct))}%`, height: "100%", background: "var(--gradient-brand)", borderRadius: "999px" }} />
                          </div>
                          <span style={{ fontSize: "0.84rem", color: "var(--text-secondary)" }}>{pct}%</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
