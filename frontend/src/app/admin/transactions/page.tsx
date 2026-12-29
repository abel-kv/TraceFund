"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from "@/lib/api";

interface TxSummary {
  id: number;
  amount: number;
  fund_type: string;
  vendor_name: string;
  status: string;
  date: string;
}

interface TxDetail extends TxSummary {
  sender_id: number;
  sender_name: string;
  vendor_id: number;
}

export default function AdminTransactionsPage() {
  const router = useRouter();
  const [txs, setTxs] = useState<TxSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TxDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [filter, setFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "government") { router.push("/beneficiary"); return; }

    fetch(`${API_URL}/transactions`)
      .then((r) => r.json())
      .then(setTxs)
      .finally(() => setLoading(false));
  }, [router]);

  async function viewDetail(id: number) {
    setLoadingDetail(true);
    try {
      const res = await fetch(`${API_URL}/transactions/${id}`);
      if (res.ok) setDetail(await res.json());
    } finally {
      setLoadingDetail(false);
    }
  }

  const filtered = txs.filter((t) => {
    const matchesText =
      !filter ||
      t.fund_type.toLowerCase().includes(filter.toLowerCase()) ||
      t.vendor_name.toLowerCase().includes(filter.toLowerCase()) ||
      t.status.toLowerCase().includes(filter.toLowerCase());
    const matchesStatus = statusFilter === "All" || t.status === statusFilter;
    return matchesText && matchesStatus;
  });

  function formatDate(iso: string) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Transaction Monitoring</h1>
          <p className="tf-subtitle">Network-wide ledger of beneficiary-to-vendor disbursements</p>
        </div>
        <span className="tf-pill tf-pill-cyan">{filtered.length} Shown</span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "center", justifyContent: "space-between" }}>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search vendor, category, or status..."
          style={{ padding: "0.7rem 1rem", borderRadius: "10px", background: "#FFFFFF", border: "1px solid #E4E2DC", color: "#11181C", fontSize: "0.92rem", outline: "none", fontFamily: "var(--font-family)", width: "300px" }}
        />
        <div className="tf-filter-tabs">
          {["All", "Approved", "Disputed", "Refunded"].map((s) => (
            <button key={s} type="button" className={`tf-tab ${statusFilter === s ? "tf-tab-active" : ""}`} onClick={() => setStatusFilter(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent style={{ padding: 0 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date & Time</TableHead>
                <TableHead>Tx ID</TableHead>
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
                  <TableCell colSpan={7} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2rem" }}>
                    No transactions found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{formatDate(tx.date)}</TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#TX-{tx.id}</TableCell>
                    <TableCell style={{ fontWeight: 500 }}>{tx.vendor_name}</TableCell>
                    <TableCell>{tx.fund_type}</TableCell>
                    <TableCell style={{ fontWeight: 600 }}>₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell><StatusBadge status={tx.status} /></TableCell>
                    <TableCell>
                      <Button variant="secondary" onClick={() => viewDetail(tx.id)} disabled={loadingDetail} style={{ padding: "0.4rem 0.9rem", fontSize: "0.8rem" }}>
                        {loadingDetail && detail?.id === tx.id ? "Loading..." : "View"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {detail && (
        <Card style={{ borderColor: "#14532D" }}>
          <CardContent>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 600 }}>Transaction #TX-{detail.id} Details</h3>
              <Button variant="secondary" onClick={() => setDetail(null)} style={{ padding: "0.4rem 0.9rem", fontSize: "0.8rem" }}>Close</Button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1.25rem" }}>
              <div>
                <p className="tf-kpi-label">Beneficiary</p>
                <p style={{ fontWeight: 500, marginTop: "0.25rem" }}>{detail.sender_name} (ID: {detail.sender_id})</p>
              </div>
              <div>
                <p className="tf-kpi-label">Vendor</p>
                <p style={{ fontWeight: 500, marginTop: "0.25rem" }}>{detail.vendor_name} (ID: {detail.vendor_id})</p>
              </div>
              <div>
                <p className="tf-kpi-label">Category</p>
                <p style={{ fontWeight: 500, marginTop: "0.25rem" }}>{detail.fund_type}</p>
              </div>
              <div>
                <p className="tf-kpi-label">Amount</p>
                <p style={{ fontWeight: 600, marginTop: "0.25rem", color: "#15803D" }}>₹{detail.amount.toFixed(2)}</p>
              </div>
              <div>
                <p className="tf-kpi-label">Status</p>
                <div style={{ marginTop: "0.25rem" }}><StatusBadge status={detail.status} /></div>
              </div>
              <div>
                <p className="tf-kpi-label">Date</p>
                <p style={{ fontWeight: 500, marginTop: "0.25rem" }}>{formatDate(detail.date)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
