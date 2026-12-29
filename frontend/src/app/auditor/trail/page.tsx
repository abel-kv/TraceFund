/*
 * Route: /auditor/trail (Auditor Full Transaction Ledger)
 */
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";

interface TrailTx {
  id: number;
  date: string;
  sender_name: string;
  vendor_name: string;
  fund_type: string;
  amount: number;
  status: string;
}

function formatDate(iso: string) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function exportCsv(txs: TrailTx[]) {
  downloadCsv(
    "tracefund-transaction-ledger.csv",
    ["Transaction ID", "Date", "Beneficiary", "Vendor", "Category", "Amount", "Status"],
    txs.map((tx) => [
      tx.id, formatDate(tx.date), tx.sender_name || "", tx.vendor_name, tx.fund_type, tx.amount.toFixed(2), tx.status,
    ])
  );
}

export default function AuditorTrail() {
  const [txs, setTxs] = useState<TrailTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/transactions`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load transactions");
        return r.json();
      })
      .then(async (list: { id: number }[]) => {
        const detailed = await Promise.all(
          list.map((tx: { id: number }) =>
            fetch(`${API_URL}/transactions/${tx.id}`)
              .then((r) => (r.ok ? r.json() : tx))
              .catch(() => tx)
          )
        );
        setTxs(detailed);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Full Transaction Ledger</h1>
          <p className="tf-subtitle">Complete immutable disbursement trail across beneficiaries and vendors</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <span className="tf-pill tf-pill-cyan">{txs.length} Entries</span>
          <Button variant="secondary" onClick={() => exportCsv(txs)} disabled={txs.length === 0}>
            Export Compliance Report (CSV)
          </Button>
        </div>
      </div>

      <Card>
        <CardContent style={{ padding: 0 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading...</div>
          ) : error ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--accent-danger)" }}>{error}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Tx ID</TableHead>
                  <TableHead>Beneficiary</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2.5rem" }}>
                      No transactions recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  txs.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{formatDate(tx.date)}</TableCell>
                      <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#TX-{tx.id}</TableCell>
                      <TableCell style={{ fontWeight: 500 }}>{tx.sender_name || "—"}</TableCell>
                      <TableCell>{tx.vendor_name}</TableCell>
                      <TableCell>{tx.fund_type}</TableCell>
                      <TableCell style={{ fontWeight: 600 }}>₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                      <TableCell>
                        <StatusBadge status={tx.status} />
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
  );
}
