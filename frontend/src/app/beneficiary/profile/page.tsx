/* Beneficiary Profile / Account (route: /beneficiary/profile) — shows the logged-in beneficiary's identity and wallet summary. Calls GET /wallet/{user_id}. */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card/Card";
import { API_URL } from "@/lib/api";

interface CategoryBalance {
  fund_type: string;
  balance: number;
  frozen?: boolean;
}

interface WalletData {
  user_id: number;
  user_name: string;
  balances: CategoryBalance[];
}

export default function BeneficiaryProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: number; name: string; email: string; role: string } | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const u = JSON.parse(raw);
    setUser(u);

    fetch(`${API_URL}/wallet/${u.id}`)
      .then((r) => r.json())
      .then(setWallet)
      .finally(() => setLoading(false));
  }, [router]);

  const totalBalance = wallet?.balances?.reduce((sum, b) => sum + b.balance, 0) ?? 0;

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  const initials = user ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : "?";

  return (
    <div className="tf-page" style={{ maxWidth: "900px" }}>
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">My Profile</h1>
          <p className="tf-subtitle">Account identity, role verification, and category wallet summary</p>
        </div>
        <span className="tf-pill">Verified Beneficiary</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "1.25rem" }}>
        <Card>
          <CardContent style={{ display: "flex", alignItems: "center", gap: "1.25rem", padding: "0.5rem 0" }}>
            <div style={{
              width: "64px", height: "64px", borderRadius: "16px",
              background: "#DCFCE7", border: "1.5px solid #BBF7D0",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "1.3rem", fontWeight: 700, color: "#14532D", flexShrink: 0,
            }}>
              {initials}
            </div>
            <div>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 600, marginBottom: "0.2rem" }}>{user?.name}</h2>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem", marginBottom: "0.5rem" }}>{user?.email}</p>
              <span className="tf-pill tf-pill-cyan" style={{ textTransform: "capitalize" }}>{user?.role}</span>
            </div>
          </CardContent>
        </Card>

        <Card style={{ border: "1px solid #BBF7D0" }}>
          <CardContent style={{ padding: "0.5rem 0" }}>
            <span className="tf-kpi-label">Total Wallet Balance</span>
            <h2 style={{ fontSize: "2.1rem", fontWeight: 700, margin: "0.35rem 0" }}>
              ₹{totalBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              Across {wallet?.balances?.length ?? 0} fund {wallet?.balances?.length === 1 ? "category" : "categories"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "1.25rem" }}>
        <Card>
          <CardHeader><CardTitle>Category Balances</CardTitle></CardHeader>
          <CardContent>
            {wallet && wallet.balances.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                {wallet.balances.map((b, i) => (
                  <div key={b.fund_type + i} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    paddingBottom: i < wallet.balances.length - 1 ? "0.85rem" : 0,
                    borderBottom: i < wallet.balances.length - 1 ? "1px solid #E4E2DC" : "none",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontWeight: 500 }}>{b.fund_type}</span>
                      {b.frozen && <span className="tf-pill tf-pill-red">Frozen</span>}
                    </div>
                    <span style={{ fontWeight: 600, color: "#15803D" }}>
                      ₹{b.balance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ textAlign: "center", color: "var(--text-secondary)", padding: "1.5rem 0" }}>
                No fund categories allocated yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Account Details</CardTitle></CardHeader>
          <CardContent>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem" }}>
              <div>
                <p className="tf-kpi-label">User ID</p>
                <p style={{ fontWeight: 600, marginTop: "0.25rem" }}>#{user?.id}</p>
              </div>
              <div>
                <p className="tf-kpi-label">Role</p>
                <p style={{ fontWeight: 600, marginTop: "0.25rem", textTransform: "capitalize" }}>{user?.role}</p>
              </div>
              <div>
                <p className="tf-kpi-label">Full Name</p>
                <p style={{ fontWeight: 500, marginTop: "0.25rem" }}>{user?.name}</p>
              </div>
              <div>
                <p className="tf-kpi-label">Email</p>
                <p style={{ fontWeight: 500, marginTop: "0.25rem", wordBreak: "break-all" }}>{user?.email}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
