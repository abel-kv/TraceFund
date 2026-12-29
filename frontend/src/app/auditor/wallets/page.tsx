/*
 * Route: /auditor/wallets (Auditor Wallets & Freeze)
 */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";

interface WalletRow {
  wallet_id: number;
  user_id: number;
  user_name: string;
  fund_type: string;
  balance: number;
  frozen: boolean;
}

export default function AuditorWalletsPage() {
  const router = useRouter();
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "auditor") { router.push("/beneficiary"); return; }
    fetchWallets();
  }, [router]);

  function fetchWallets() {
    setLoading(true);
    setError("");
    fetch(`${API_URL}/wallets`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load wallets");
        return r.json();
      })
      .then(setWallets)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  async function toggle(w: WalletRow) {
    setBusyId(w.wallet_id);
    const action = w.frozen ? "unfreeze" : "freeze";
    try {
      const res = await fetch(`${API_URL}/wallets/${w.wallet_id}/${action}`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.detail || "Request failed");
      }
      fetchWallets();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusyId(null);
    }
  }

  function exportCsv() {
    downloadCsv(
      "tracefund-wallets.csv",
      ["Wallet ID", "Beneficiary", "Category", "Balance", "Status"],
      wallets.map((w) => [w.wallet_id, w.user_name, w.fund_type, w.balance.toFixed(2), w.frozen ? "FROZEN" : "Active"])
    );
  }

  const frozenCount = wallets.filter((w) => w.frozen).length;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Wallets &amp; Freeze Control</h1>
          <p className="tf-subtitle">
            Freezing a wallet blocks all future spends from that category until unfrozen
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <span className={`tf-pill ${frozenCount > 0 ? "tf-pill-red" : ""}`}>
            {frozenCount} Frozen
          </span>
          <Button variant="secondary" onClick={exportCsv} disabled={wallets.length === 0}>
            Export CSV
          </Button>
          <Button variant="secondary" onClick={fetchWallets} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent style={{ padding: 0 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
          ) : error ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--accent-danger)" }}>{error}</div>
          ) : wallets.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
              No wallets have been allocated funds yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Wallet</TableHead>
                  <TableHead>Beneficiary</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {wallets.map((w) => (
                  <TableRow key={w.wallet_id} style={w.frozen ? { background: "rgba(248, 113, 113, 0.06)" } : {}}>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#{w.wallet_id}</TableCell>
                    <TableCell style={{ fontWeight: 500 }}>{w.user_name}</TableCell>
                    <TableCell>{w.fund_type}</TableCell>
                    <TableCell style={{ fontWeight: 600 }}>₹{w.balance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell>
                      <span className={`tf-pill ${w.frozen ? "tf-pill-red" : ""}`}>
                        {w.frozen ? "Frozen" : "Active"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant={w.frozen ? "secondary" : "danger"}
                        onClick={() => toggle(w)}
                        disabled={busyId === w.wallet_id}
                        style={{ padding: "0.42rem 0.95rem", fontSize: "0.84rem" }}
                      >
                        {busyId === w.wallet_id ? "..." : w.frozen ? "Unfreeze" : "Freeze"}
                      </Button>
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
