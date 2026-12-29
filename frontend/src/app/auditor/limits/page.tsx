/*
 * Route: /auditor/limits (Auditor Spend Rules Editor)
 */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card/Card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { Button } from "@/components/ui/Button/Button";
import { API_URL } from "@/lib/api";

interface FundType {
  id: number;
  name: string;
  description: string;
}

interface SpendRule {
  id: number;
  fund_type_id: number;
  fund_type: string;
  max_amount: number | null;
  max_count: number | null;
  window_days: number | null;
  description: string;
  enabled: boolean;
}

interface Draft {
  max_amount: string;
  max_count: string;
  window_days: string;
  enabled: boolean;
}

function summary(cat: string, max_amount: number | null, max_count: number | null, window_days: number | null): string {
  if (max_amount !== null && max_count !== null && window_days !== null) {
    return `No more than ₹${max_amount} per spend · max ${max_count} ${cat} spends per ${window_days} days`;
  }
  if (max_amount !== null) return `No more than ₹${max_amount} per spend`;
  if (max_count !== null && window_days !== null) return `Max ${max_count} ${cat} spends per ${window_days} days`;
  return "";
}

export default function AuditorSpendRulesPage() {
  const router = useRouter();
  const [types, setTypes] = useState<FundType[]>([]);
  const [rules, setRules] = useState<Record<number, SpendRule>>({});
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "auditor") { router.push("/beneficiary"); return; }
    loadAll();
  }, [router]);

  function loadAll() {
    setLoading(true);
    setMessage(null);
    Promise.all([
      fetch(`${API_URL}/fund-types`).then((r) => r.json()),
      fetch(`${API_URL}/spend-rules`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([fts, ruleList]: [FundType[], SpendRule[]]) => {
      const ruleMap: Record<number, SpendRule> = {};
      ruleList.forEach((r) => { ruleMap[r.fund_type_id] = r; });
      const draftMap: Record<number, Draft> = {};
      fts.forEach((t) => {
        const r = ruleMap[t.id];
        draftMap[t.id] = {
          max_amount: r?.max_amount != null ? String(r.max_amount) : "",
          max_count: r?.max_count != null ? String(r.max_count) : "",
          window_days: r?.window_days != null ? String(r.window_days) : "",
          enabled: r ? r.enabled : true,
        };
      });
      setTypes(fts);
      setRules(ruleMap);
      setDrafts(draftMap);
    }).catch(() => {
      setMessage({ text: "Failed to load categories/rules.", error: true });
    }).finally(() => setLoading(false));
  }

  async function save(id: number) {
    setBusyId(id);
    setMessage(null);
    const d = drafts[id];
    const name = types.find((t) => t.id === id)?.name || "Category";

    const amount = d.max_amount.trim();
    const count = d.max_count.trim();
    const window_ = d.window_days.trim();

    const max_amount = amount === "" || Number(amount) === 0 ? null : Number(amount);
    const max_count = count === "" || Number(count) === 0 ? null : Number(count);
    const window_days = window_ === "" || Number(window_) === 0 ? null : Number(window_);

    if (max_amount !== null && (isNaN(max_amount) || max_amount < 0)) {
      setMessage({ text: "Spend cap must be a positive number (or blank for no cap).", error: true });
      setBusyId(null);
      return;
    }
    if ((max_count === null) !== (window_days === null)) {
      setMessage({ text: "Max spends and window days must be set together (or both blank).", error: true });
      setBusyId(null);
      return;
    }
    if (max_count !== null && (isNaN(max_count) || max_count < 1 || isNaN(window_days!) || window_days! < 1)) {
      setMessage({ text: "Max spends and window days must be at least 1 when set.", error: true });
      setBusyId(null);
      return;
    }

    try {
      const body = {
        max_amount,
        max_count,
        window_days,
        enabled: d.enabled,
        description: summary(name, max_amount, max_count, window_days),
      };
      const res = await fetch(`${API_URL}/spend-rules/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ text: data.detail || "Failed to save rule", error: true });
      } else {
        setRules((prev) => ({ ...prev, [id]: data }));
        setMessage({
          text: d.enabled
            ? (data.description ? `${name} rule updated: ${data.description}. Auto-enforced on spend.` : `${name} has no restriction (rule saved as unlimited).`)
            : `${name} rule paused — spending checks for this category are disabled.`,
          error: false,
        });
      }
    } catch {
      setMessage({ text: "Failed to save rule", error: true });
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  const enforcedCount = types.filter((t) => {
    const r = rules[t.id];
    return r && r.enabled && (r.max_amount !== null || r.max_count !== null);
  }).length;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Category Spend Rules</h1>
          <p className="tf-subtitle">
            Programmable amount caps and rolling frequency limits auto-enforced by the rules engine on every spend
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <span className="tf-pill tf-pill-cyan">{enforcedCount} of {types.length} Enforced</span>
          <Button variant="secondary" onClick={loadAll}>Refresh</Button>
        </div>
      </div>

      {message && (
        <div style={{ padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
          background: message.error ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
          border: message.error ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
          color: message.error ? "var(--accent-danger)" : "var(--accent-success)" }}>
          {message.text}
        </div>
      )}

      <Card>
        <CardContent style={{ padding: 0 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Spend Cap (₹)</TableHead>
                <TableHead>Max Spends</TableHead>
                <TableHead>Within (days)</TableHead>
                <TableHead>Current Rule</TableHead>
                <TableHead>Enabled</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {types.map((t) => {
                const d = drafts[t.id] || { max_amount: "", max_count: "", window_days: "", enabled: true };
                const r = rules[t.id];
                const active = r && r.enabled && (r.max_amount !== null || r.max_count !== null);
                return (
                  <TableRow key={t.id}>
                    <TableCell style={{ fontWeight: 600 }}>{t.name}</TableCell>
                    <TableCell>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={d.max_amount}
                        placeholder="Unlimited"
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [t.id]: { ...d, max_amount: e.target.value } }))}
                        style={inputStyle}
                      />
                    </TableCell>
                    <TableCell>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={d.max_count}
                        placeholder="—"
                        disabled={!d.window_days && r?.window_days == null}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [t.id]: { ...d, max_count: e.target.value } }))}
                        style={{ ...inputStyle, width: "74px", opacity: !d.window_days && r?.window_days == null ? 0.4 : 1 }}
                      />
                    </TableCell>
                    <TableCell>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={d.window_days}
                        placeholder="—"
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [t.id]: { ...d, window_days: e.target.value } }))}
                        style={{ ...inputStyle, width: "74px" }}
                      />
                    </TableCell>
                    <TableCell>
                      <span className={`tf-pill ${active ? "tf-pill-cyan" : ""}`} style={{
                        maxWidth: "260px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        ...(active ? {} : { background: "#F7F6F2", borderColor: "#E4E2DC", color: "#525866" }),
                      }}>
                        {r?.description ? r.description : (r && !r.enabled ? "Paused" : "No restriction")}
                      </span>
                    </TableCell>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={d.enabled}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [t.id]: { ...d, enabled: e.target.checked } }))}
                        style={{ width: "18px", height: "18px", accentColor: "var(--accent-primary)", cursor: "pointer" }}
                      />
                    </TableCell>
                    <TableCell>
                      <Button onClick={() => save(t.id)} disabled={busyId === t.id} style={{ padding: "0.45rem 1rem", fontSize: "0.84rem" }}>
                        {busyId === t.id ? "Saving..." : "Save"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "105px",
  padding: "0.48rem 0.7rem",
  borderRadius: "8px",
  background: "#FFFFFF",
  border: "1px solid #E4E2DC",
  color: "#11181C",
  fontSize: "0.9rem",
  outline: "none",
};
