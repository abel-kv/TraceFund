'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, StatusBadge } from '@/components/ui/Table/Table';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card/Card';
import { Button } from '@/components/ui/Button/Button';
import { API_URL } from '@/lib/api';

interface VendorProfile {
  id: number;
  user_id: number;
  business_name: string;
  category: string;
  approval_status: string;
}

interface Transaction {
  id: number;
  amount: number;
  fund_type: string;
  vendor_name: string;
  status: string;
  date: string;
}

export default function VendorDashboard() {
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);

    fetch(`${API_URL}/vendors?user_id=${user.id}`)
      .then(r => r.json())
      .then((vendors: VendorProfile[]) => {
        if (vendors.length === 0) {
          setVendor(null);
          setLoading(false);
          return;
        }
        const v = vendors[0];
        setVendor(v);
        return fetch(`${API_URL}/transactions?vendor_id=${v.id}`);
      })
      .then(r => r?.json())
      .then((txs: Transaction[]) => {
        if (txs) setTransactions(txs);
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  if (!vendor) {
    return (
      <div className="tf-page" style={{ maxWidth: "680px" }}>
        <div className="tf-header">
          <div className="tf-header-left">
            <h1 className="tf-title">Vendor Dashboard</h1>
            <p className="tf-subtitle">Complete business onboarding to begin accepting restricted tokens</p>
          </div>
        </div>
        <Card>
          <CardContent style={{ textAlign: "center", padding: "2rem 1rem", display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
            <p style={{ color: "var(--text-secondary)" }}>
              You haven&apos;t registered a vendor profile yet.
            </p>
            <Link href="/vendor/register">
              <Button>Register Business</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalSettled = transactions
    .filter(tx => tx.status === "Approved")
    .reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">{vendor.business_name}</h1>
          <p className="tf-subtitle">Merchant settlement overview and incoming category-restricted payments</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <StatusBadge status={vendor.approval_status} />
          <Link href="/vendor/receive">
            <Button variant="secondary">Receive Payment</Button>
          </Link>
        </div>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card" style={{ borderColor: "#BBF7D0" }}>
          <span className="tf-kpi-label">Total Settled</span>
          <span className="tf-kpi-value" style={{ color: "#15803D" }}>
            ₹{totalSettled.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="tf-kpi-hint">Approved token settlements</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Authorized Category</span>
          <span className="tf-kpi-value" style={{ color: "#14532D" }}>{vendor.category}</span>
          <span className="tf-kpi-hint">Smart-contract restricted bucket</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Incoming Transfers</span>
          <span className="tf-kpi-value">{transactions.length}</span>
          <span className="tf-kpi-hint">Total recorded customer payments</span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Incoming Payments</CardTitle>
        </CardHeader>
        <CardContent style={{ padding: 0 }}>
          {transactions.length === 0 ? (
            <p style={{ padding: "2.5rem", color: "var(--text-secondary)", textAlign: "center" }}>No incoming transactions yet</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Trace ID</TableHead>
                  <TableHead>Date &amp; Time</TableHead>
                  <TableHead>Fund Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map(tx => (
                  <TableRow key={tx.id}>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#TX-{tx.id}</TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                      {tx.date ? new Date(tx.date).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
                    </TableCell>
                    <TableCell>{tx.fund_type}</TableCell>
                    <TableCell style={{ fontWeight: 600 }}>₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell><StatusBadge status={tx.status} /></TableCell>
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
