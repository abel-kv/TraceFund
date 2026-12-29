/* Beneficiary Notifications (route: /beneficiary/notifications) — activity feed derived from the beneficiary's transactions. Calls GET /transactions?user_id={id}. */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { StatusBadge } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface Notification {
  id: number;
  vendor_name: string;
  fund_type: string;
  amount: number;
  status: string;
  date: string;
  message: string;
}

export default function BeneficiaryNotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);

    fetch(`${API_URL}/transactions?user_id=${user.id}`)
      .then((r) => r.json())
      .then((txs) => {
        const mapped: Notification[] = txs.map((tx: { id: number; amount: number; fund_type: string; vendor_name: string; status: string; date: string }) => ({
          id: tx.id,
          vendor_name: tx.vendor_name,
          fund_type: tx.fund_type,
          amount: tx.amount,
          status: tx.status,
          date: tx.date,
          message: `Paid ₹${tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} to ${tx.vendor_name} for ${tx.fund_type}`,
        }));
        setNotifications(mapped);
      })
      .finally(() => setLoading(false));
  }, [router]);

  function formatDate(iso: string) {
    if (!iso) return "—";
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHrs / 24);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHrs < 24) return `${diffHrs}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  const filtered = filter === "All" ? notifications : notifications.filter(n => n.status === filter);

  return (
    <div className="tf-page" style={{ maxWidth: "860px" }}>
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Notifications</h1>
          <p className="tf-subtitle">Real-time payment confirmations, disputes, and refund updates</p>
        </div>
        <span className="tf-pill tf-pill-cyan">{notifications.length} Events</span>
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

      {filtered.length === 0 ? (
        <Card>
          <CardContent style={{ textAlign: "center", padding: "3rem" }}>
            <p style={{ color: "var(--text-secondary)", fontSize: "1rem" }}>No notifications yet</p>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.4rem" }}>
              Transaction activity will appear here automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {filtered.map((n) => (
            <Card key={n.id} style={{
              padding: "1.1rem 1.35rem",
              borderLeft: n.status === "Approved"
                ? "3px solid var(--accent-success)"
                : n.status === "Disputed"
                ? "3px solid var(--accent-warning)"
                : "3px solid var(--accent-primary)",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.95rem", alignItems: "center" }}>
                  <div style={{
                    width: "38px", height: "38px", borderRadius: "10px", flexShrink: 0,
                    background: n.status === "Approved" ? "rgba(52, 211, 153, 0.14)" : n.status === "Disputed" ? "rgba(251, 191, 36, 0.14)" : "rgba(0, 229, 255, 0.14)",
                    color: n.status === "Approved" ? "var(--accent-success)" : n.status === "Disputed" ? "var(--accent-warning)" : "var(--accent-primary)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      {n.status === "Approved" ? <polyline points="20 6 9 17 4 12" /> : <circle cx="12" cy="12" r="9" />}
                    </svg>
                  </div>
                  <div>
                    <p style={{ fontWeight: 500, marginBottom: "0.3rem" }}>{n.message}</p>
                    <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                      <StatusBadge status={n.status} />
                      <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>TraceID #TX-{n.id}</span>
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                  {formatDate(n.date)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
