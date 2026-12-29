/*
 * Route: /auditor/logs (Auditor Audit Log Viewer)
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from "@/lib/api";

interface AuditLog {
  id: number;
  user_id: number | null;
  action: string;
  target_type: string;
  target_id: number | null;
  details: string;
  date: string;
}

const ACTION_COLORS: Record<string, string> = {
  register: "rgba(6, 182, 212, 0.2)",
  issue_fund: "rgba(168, 85, 247, 0.2)",
  spend: "rgba(52, 211, 153, 0.2)",
  approve_vendor: "rgba(52, 211, 153, 0.2)",
  reject_vendor: "rgba(248, 113, 113, 0.2)",
  register_vendor: "rgba(251, 191, 36, 0.2)",
  create_fund_type: "rgba(168, 85, 247, 0.2)",
  update_fund_type: "rgba(168, 85, 247, 0.2)",
  update_spend_rule: "rgba(34, 211, 238, 0.2)",
  delete_fund_type: "rgba(248, 113, 113, 0.2)",
  admin_create_user: "rgba(6, 182, 212, 0.2)",
  apply_fund: "rgba(6, 182, 212, 0.2)",
  approve_fund_request: "rgba(52, 211, 153, 0.2)",
  deny_fund_request: "rgba(248, 113, 113, 0.2)",
  dispute: "rgba(251, 191, 36, 0.2)",
  resolve_dispute: "rgba(52, 211, 153, 0.2)",
  flag_transaction: "rgba(251, 191, 36, 0.2)",
  resolve_flag: "rgba(168, 85, 247, 0.2)",
  freeze_wallet: "rgba(248, 113, 113, 0.2)",
  unfreeze_wallet: "rgba(52, 211, 153, 0.2)",
};

export default function AuditLogsPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const fetchLogs = useCallback((actionFilter: string) => {
    setRefreshing(true);
    const url = actionFilter ? `${API_URL}/audit-logs?action=${actionFilter}` : `${API_URL}/audit-logs`;
    fetch(url)
      .then((r) => r.json())
      .then(setLogs)
      .finally(() => { setLoading(false); setRefreshing(false); });
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "auditor") { router.push("/beneficiary"); return; }
    fetchLogs(filter);
  }, [router, filter, fetchLogs]);

  function formatDate(iso: string) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  const actions = ["register", "admin_create_user", "issue_fund", "apply_fund", "approve_fund_request", "deny_fund_request", "spend", "dispute", "resolve_dispute", "register_vendor", "approve_vendor", "reject_vendor", "create_fund_type", "update_fund_type", "update_spend_rule", "delete_fund_type", "flag_transaction", "resolve_flag", "freeze_wallet", "unfreeze_wallet"];

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Audit Logs</h1>
          <p className="tf-subtitle">Immutable server-side trail of every system action</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <span className="tf-pill tf-pill-cyan">{logs.length} Log Entries</span>
          <Button variant="secondary" onClick={() => fetchLogs(filter)} disabled={refreshing}>
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>

      <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
        <select
          className="tf-select"
          style={{ width: "260px" }}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All Actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{a.replace(/_/g, " ")}</option>
          ))}
        </select>
      </div>

      <Card>
        <CardContent style={{ padding: 0 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>User ID</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Target ID</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2.5rem" }}>
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.84rem", whiteSpace: "nowrap" }}>
                      {formatDate(log.date)}
                    </TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
                      {log.user_id !== null ? `#${log.user_id}` : "—"}
                    </TableCell>
                    <TableCell>
                      <span style={{
                        display: "inline-block",
                        padding: "0.24rem 0.7rem",
                        borderRadius: "999px",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        background: ACTION_COLORS[log.action] || "rgba(255,255,255,0.06)",
                        textTransform: "capitalize",
                      }}>
                        {log.action.replace(/_/g, " ")}
                      </span>
                    </TableCell>
                    <TableCell style={{ textTransform: "capitalize" }}>{log.target_type}</TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
                      {log.target_id !== null ? `#${log.target_id}` : "—"}
                    </TableCell>
                    <TableCell style={{ color: "var(--text-secondary)", fontSize: "0.84rem", maxWidth: "320px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {log.details || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
