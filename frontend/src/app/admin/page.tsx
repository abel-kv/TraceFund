"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card/Card";
import { Button } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Input/Input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [beneficiaries, setBeneficiaries] = useState<{ id: number; name: string }[]>([]);
  const [fundTypes, setFundTypes] = useState<{ id: number; name: string }[]>([]);
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [fundTypeId, setFundTypeId] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Staff account management
  const [staff, setStaff] = useState<User[]>([]);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState("government");
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [staffMessage, setStaffMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "government") { router.push("/beneficiary"); return; }
    setUserName(user.name);

    Promise.all([
      fetch(`${API_URL}/users?role=beneficiary`).then(r => r.json()),
      fetch(`${API_URL}/fund-types`).then(r => r.json()),
      fetch(`${API_URL}/users?role=government`).then(r => r.json()),
      fetch(`${API_URL}/users?role=auditor`).then(r => r.json()),
    ]).then(([b, f, govs, auditors]) => {
      setBeneficiaries(b);
      setFundTypes(f);
      setStaff([...(govs as User[]), ...(auditors as User[])]);
    }).finally(() => setLoading(false));
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setSubmitting(true);

    const res = await fetch(`${API_URL}/issue-fund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        beneficiary_id: Number(beneficiaryId),
        fund_type_id: Number(fundTypeId),
        amount: Number(amount),
      }),
    });

    const data = await res.json();
    setSubmitting(false);
    if (res.ok) {
      setMessage(`Issued ₹${amount} ${data.fund_type} tokens`);
      setAmount("");
      setBeneficiaryId("");
      setFundTypeId("");
    } else {
      setMessage(`Error: ${data.detail}`);
    }
  }

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setStaffMessage(null);
    setStaffSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/admin/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: staffName,
          email: staffEmail,
          password: staffPassword,
          role: staffRole,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStaffMessage({ type: "success", text: `Created ${data.role} account for ${data.name}` });
        setStaff(prev => [...prev, data as User]);
        setStaffName("");
        setStaffEmail("");
        setStaffPassword("");
      } else {
        setStaffMessage({ type: "error", text: data.detail || "Failed to create account" });
      }
    } catch {
      setStaffMessage({ type: "error", text: "Network error — is the backend running?" });
    } finally {
      setStaffSubmitting(false);
    }
  }

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Government Command Center</h1>
          <p className="tf-subtitle">Issue programmable welfare tokens and provision government & auditor staff</p>
        </div>
        <span className="tf-pill tf-pill-cyan">Admin: {userName}</span>
      </div>

      <div className="tf-kpi-grid">
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Registered Beneficiaries</span>
          <span className="tf-kpi-value" style={{ color: "#14532D" }}>{beneficiaries.length}</span>
          <span className="tf-kpi-hint">Eligible for token issuance</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Fund Categories</span>
          <span className="tf-kpi-value" style={{ color: "#15803D" }}>{fundTypes.length}</span>
          <span className="tf-kpi-hint">Active programmable buckets</span>
        </div>
        <div className="tf-kpi-card">
          <span className="tf-kpi-label">Staff Accounts</span>
          <span className="tf-kpi-value">{staff.length}</span>
          <span className="tf-kpi-hint">Government & auditor operators</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.5rem", alignItems: "start" }}>
        <Card>
          <CardHeader>
            <CardTitle>Issue Programmable Funds</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#11181C" }}>Beneficiary</label>
                <select className="tf-select" value={beneficiaryId} onChange={(e) => setBeneficiaryId(e.target.value)} required>
                  <option value="">Select beneficiary</option>
                  {beneficiaries.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#11181C" }}>Fund Category</label>
                <select className="tf-select" value={fundTypeId} onChange={(e) => setFundTypeId(e.target.value)} required>
                  <option value="">Select fund category</option>
                  {fundTypes.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <Input
                label="Amount (₹)"
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                placeholder="0.00"
              />

              <Button type="submit" fullWidth disabled={submitting}>
                {submitting ? "Processing Issuance..." : "Issue Fund Tokens"}
              </Button>
            </form>
            {message && (
              <p style={{ marginTop: "1rem", padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
                background: message.startsWith("Error") ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
                border: message.startsWith("Error") ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
                color: message.startsWith("Error") ? "var(--accent-danger)" : "var(--accent-success)" }}>
                {message}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Provision Staff Account</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateStaff} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.85rem" }}>
                <Input label="Full Name" value={staffName} onChange={(e) => setStaffName(e.target.value)} required placeholder="e.g. Priya Nair" />
                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#11181C" }}>Role</label>
                  <select className="tf-select" value={staffRole} onChange={(e) => setStaffRole(e.target.value)}>
                    <option value="government">Government</option>
                    <option value="auditor">Auditor</option>
                  </select>
                </div>
              </div>
              <Input label="Email" type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} required placeholder="staff@tracefund.gov" />
              <Input label="Password" type="password" value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} required minLength={4} placeholder="Minimum 4 characters" />
              <Button type="submit" fullWidth disabled={staffSubmitting}>
                {staffSubmitting ? "Creating..." : "Create Staff Account"}
              </Button>
            </form>

            {staffMessage && (
              <p style={{ marginTop: "1rem", padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
                background: staffMessage.type === "error" ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
                border: staffMessage.type === "error" ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
                color: staffMessage.type === "error" ? "var(--accent-danger)" : "var(--accent-success)" }}>
                {staffMessage.text}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Staff Directory ({staff.length})</CardTitle>
        </CardHeader>
        <CardContent style={{ padding: 0 }}>
          {staff.length === 0 ? (
            <p style={{ color: "var(--text-secondary)", textAlign: "center", padding: "2rem" }}>No staff accounts yet</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#{s.id}</TableCell>
                    <TableCell style={{ fontWeight: 500 }}>{s.name}</TableCell>
                    <TableCell style={{ color: "var(--text-secondary)" }}>{s.email}</TableCell>
                    <TableCell>
                      <span className={`tf-pill ${s.role === "government" ? "tf-pill-cyan" : ""}`} style={{ textTransform: "capitalize" }}>
                        {s.role}
                      </span>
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
