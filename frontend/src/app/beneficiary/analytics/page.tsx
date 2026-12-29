/* Beneficiary Spend Analytics (route: /beneficiary/analytics) — spending dashboard for the logged-in beneficiary. Calls GET /analytics/{user_id}. */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card/Card";
import { API_URL } from "@/lib/api";

interface CategorySpend {
  fund_type: string;
  spent: number;
  remaining: number;
  issued: number;
}

interface MonthlyPoint {
  month: string;
  spent: number;
}

interface Analytics {
  user_name: string;
  category_spend: CategorySpend[];
  monthly_trend: MonthlyPoint[];
  total_spent: number;
  total_remaining: number;
  total_issued: number;
  transaction_count: number;
}

const COLORS = ["#14532D", "#B45309", "#15803D", "#0369A1", "#B91C1C", "#525866"];

function monthLabel(month: string) {
  const [y, m] = month.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[Number(m) - 1]} ${y.slice(2)}`;
}

export default function BeneficiaryAnalytics() {
  const router = useRouter();
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "beneficiary") { router.push("/login"); return; }

    fetch(`${API_URL}/analytics/${user.id}`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setError("Failed to load analytics"))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;
  if (error) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--accent-danger)" }}>{error}</div>;
  if (!data) return null;

  const catWithSpend = data.category_spend.filter(c => c.spent > 0);
  const totalCatSpend = catWithSpend.reduce((a, c) => a + c.spent, 0);
  let acc = 0;
  const segments = catWithSpend.map((c, i) => {
    const start = acc;
    acc += (c.spent / (totalCatSpend || 1)) * 100;
    return `${COLORS[i % COLORS.length]} ${start}% ${acc}%`;
  });
  const donutBackground = segments.length
    ? `conic-gradient(${segments.join(", ")})`
    : "conic-gradient(#E4E2DC 0% 100%)";

  const maxMonth = Math.max(...data.monthly_trend.map(m => m.spent), 1);
  const spentPct = data.total_issued > 0 ? (data.total_spent / data.total_issued) * 100 : 0;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Spend Analytics</h1>
          <p className="tf-subtitle">Category breakdown and monthly utilization for {data.user_name}</p>
        </div>
        <span className="tf-pill">{spentPct.toFixed(1)}% Utilized</span>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Total Issued</span>
          <span className="tf-kpi-value" style={{ color: "#14532D" }}>₹{data.total_issued.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="tf-kpi-hint">Lifetime allocated tokens</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Total Spent</span>
          <span className="tf-kpi-value" style={{ color: "#B45309" }}>₹{data.total_spent.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="tf-kpi-hint">Approved vendor payouts</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Remaining Balance</span>
          <span className="tf-kpi-value" style={{ color: "#15803D" }}>₹{data.total_remaining.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="tf-kpi-hint">Available to spend</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Transactions</span>
          <span className="tf-kpi-value">{data.transaction_count}</span>
          <span className="tf-kpi-hint">Excludes refunded payouts</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.5rem" }}>
        <Card>
          <CardHeader><CardTitle>Where My Money Went</CardTitle></CardHeader>
          <CardContent>
            {catWithSpend.length === 0 ? (
              <p style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2.5rem" }}>
                No spending yet. Funds you spend will appear here.
              </p>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: "2rem", flexWrap: "wrap" }}>
                <div style={{
                  width: "172px", height: "172px", borderRadius: "50%", background: donutBackground,
                  display: "flex", alignItems: "center", justifyContent: "center", position: "relative", flexShrink: 0,
                }}>
                  <div style={{
                    width: "108px", height: "108px", borderRadius: "50%", background: "#FFFFFF",
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  }}>
                    <span style={{ fontSize: "1.2rem", fontWeight: 700 }}>₹{data.total_spent.toLocaleString("en-IN")}</span>
                    <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>spent</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", flex: 1 }}>
                  {catWithSpend.map((c, i) => (
                    <div key={c.fund_type} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: COLORS[i % COLORS.length], flexShrink: 0 }} />
                      <span style={{ flex: 1, fontWeight: 500 }}>{c.fund_type}</span>
                      <span style={{ fontWeight: 600 }}>₹{c.spent.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                        {totalCatSpend > 0 ? `${Math.round((c.spent / totalCatSpend) * 100)}%` : "0%"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Category Utilization</CardTitle></CardHeader>
          <CardContent>
            {data.category_spend.length === 0 ? (
              <p style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2.5rem" }}>No fund allocations yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
                {data.category_spend.map((c, i) => {
                  const pct = c.issued > 0 ? (c.spent / c.issued) * 100 : 0;
                  return (
                    <div key={c.fund_type}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.45rem" }}>
                        <span style={{ fontWeight: 600 }}>{c.fund_type}</span>
                        <span style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                          ₹{c.spent.toLocaleString("en-IN")} / ₹{c.issued.toLocaleString("en-IN")} · <span style={{ color: "#15803D", fontWeight: 600 }}>₹{c.remaining.toLocaleString("en-IN")} left</span>
                        </span>
                      </div>
                      <div style={{ height: "9px", borderRadius: "999px", background: "#E4E2DC", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${Math.min(100, pct)}%`, borderRadius: "999px", background: COLORS[i % COLORS.length] }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Monthly Spending Trend</CardTitle></CardHeader>
        <CardContent>
          {data.monthly_trend.length === 0 ? (
            <p style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2rem" }}>
              No spending activity yet. Overall utilization: <strong style={{ color: "#34d399" }}>{spentPct.toFixed(1)}%</strong> of issued funds spent.
            </p>
          ) : (
            <div style={{ display: "flex", alignItems: "flex-end", gap: "1.25rem", height: "220px" }}>
              {data.monthly_trend.map((m) => (
                <div key={m.month} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem", height: "100%", justifyContent: "flex-end" }}>
                  <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>₹{m.spent.toLocaleString("en-IN")}</span>
                  <div style={{
                    width: "100%", maxWidth: "56px", height: `${Math.max(6, (m.spent / maxMonth) * 72)}%`,
                    background: "#14532D", borderRadius: "8px 8px 4px 4px",
                  }} />
                  <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{monthLabel(m.month)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
