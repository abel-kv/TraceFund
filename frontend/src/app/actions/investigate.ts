/*
 * Server action: investigateTransaction (powers the auditor Investigate modal)
 * Fetches one transaction, the beneficiary's own transaction history,
 * the vendor's other counterparties, and the auditor-set spend rules —
 * then computes a real heuristic fraud report: high-value outliers vs
 * the beneficiary's baseline, spend-cap and rolling-frequency rule
 * breaches, velocity spikes, non-approved statuses, and vendor
 * concentration (potential mule staging). The risk score is capped at 95.
 * API endpoints: GET /transactions/{id}, GET /transactions?user_id=,
 * GET /transactions?vendor_id=, GET /spend-rules.
 */
"use server";

// Backend base URL for the server-side fetches below.
const API_URL =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000";

// The fraud report returned to the Investigate modal: score, triggered rules, narrative, and the raw transaction.
export interface FraudReport {
  txId: string;
  riskScore: number;
  flags: string[];
  analysis: string;
  tx: {
    id: number;
    sender_id: number;
    sender_name: string;
    vendor_name: string;
    fund_type: string;
    amount: number;
    status: string;
  };
}

// Statuses treated as active money movement (Refunded is excluded from baselines and frequency checks).
const ACTIVE_STATUSES = ["Approved", "Disputed"];
// Milliseconds in one day, used for the rolling frequency window.
const DAY_MS = 24 * 60 * 60 * 1000;

// Programmable spend rule for one category, as returned by GET /spend-rules.
interface SpendRule {
  id: number;
  fund_type: string;
  max_amount: number | null;
  max_count: number | null;
  window_days: number | null;
  enabled: boolean;
}

// Server action: builds the full heuristic fraud report for one transaction id.
export async function investigateTransaction(txId: string): Promise<FraudReport> {
  // Load the transaction under investigation (no-store so the analysis is always fresh).
  const res = await fetch(`${API_URL}/transactions/${txId}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Transaction not found");
  }
  const tx = await res.json();

  const amount = Number(tx.amount) || 0;

  // Fetch the beneficiary's own history so the analysis is real, not scripted.
  const hist = await fetch(`${API_URL}/transactions?user_id=${tx.sender_id}`, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  const past = hist
    .filter((t: { status: string }) => ACTIVE_STATUSES.includes(t.status))
    .map((t: { amount: string | number }) => Number(t.amount) || 0);

  // Baseline statistics over the beneficiary's active spend amounts (personal mean + stddev).
  const mean = past.length ? past.reduce((a: number, b: number) => a + b, 0) / past.length : 0;
  const stdDev = past.length > 1
    ? Math.sqrt(past.reduce((a: number, b: number) => a + (b - mean) ** 2, 0) / past.length)
    : 0;

  const flags: string[] = [];
  let score = 0;

  // Auditor-set programmable spend rules (amount cap + rolling frequency cap)
  const rulesRes = await fetch(`${API_URL}/spend-rules`, { cache: "no-store" }).catch(() => null);
  let rule: SpendRule | null = null;
  if (rulesRes && rulesRes.ok) {
    const all = await rulesRes.json();
    rule = all.find((r: SpendRule) => r.fund_type === tx.fund_type && r.enabled) || null;
  }
  // The category's auditor-set amount cap, when one exists and the rule is enabled.
  const cap = rule && rule.max_amount != null ? rule.max_amount : null;

  // 1. High-value outlier vs the beneficiary's own history
  if (past.length > 1 && stdDev > 0 && amount > mean + 1.5 * stdDev) {
    score += 45;
    flags.push(`High-value anomaly — ₹${amount.toFixed(2)} is above ${(mean + 1.5 * stdDev).toFixed(2)} (±1.5σ of their history).`);
  } else if (cap !== null && amount > cap) {
    score += 25;
    flags.push(`Exceeds the ${tx.fund_type} spend cap of ₹${cap} set by the auditor.`);
  } else if (amount > 5000) {
    score += 20;
    flags.push("Large single transfer (over ₹5,000).");
  }

  // 1b. A transaction over its category cap is flagged regardless of the beneficiary's personal baseline.
  if (cap !== null && amount > cap) {
    score += 25;
    flags.push(`Exceeds the ${tx.fund_type} spend cap of ₹${cap} set by the auditor.`);
  }

  // 1c. Frequency rule — more than max_count active spends in the same category within the rolling window.
  if (rule && rule.max_count != null && rule.window_days != null) {
    const txTime = new Date(tx.date).getTime();
    const since = txTime - rule.window_days * DAY_MS;
    const sameCat = hist.filter((t: { fund_type: string; date: string; status: string }) => {
      if (t.fund_type !== tx.fund_type) return false;
      if (!ACTIVE_STATUSES.includes(t.status)) return false;
      const tt = new Date(t.date).getTime();
      return tt >= since && tt <= txTime;
    }).length;
    if (sameCat > rule.max_count) {
      score += 30;
      flags.push(`${tx.fund_type} frequency rule — ${sameCat} spends in the last ${rule.window_days} days (max ${rule.max_count}).`);
    }
  }

  // 2. Velocity — rapid successive spends by the same beneficiary
  const currentTime = new Date(tx.date).getTime();
  const rapid = hist.filter((t: { date: string; status: string }) => {
    if (!ACTIVE_STATUSES.includes(t.status)) return false;
    return Math.abs(new Date(t.date).getTime() - currentTime) <= 10 * 60 * 1000;
  }).length;
  if (rapid >= 3) {
    score += 35;
    flags.push(`Velocity anomaly — ${rapid} transactions within 10 minutes.`);
  }

  // 3. Non-approved status
  if (tx.status && !ACTIVE_STATUSES.includes(tx.status)) {
    score += 15;
    flags.push(`Non-Approved status: ${tx.status}.`);
  }

  // 4. Vendor concentration — multiple beneficiaries routing funds into one vendor
  const vendorTxs: { id: number }[] = await fetch(
    `${API_URL}/transactions?vendor_id=${tx.vendor_id}`,
    { cache: "no-store" }
  )
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  const vendorSenders = new Set<number>();
  await Promise.all(
    vendorTxs.slice(0, 60).map(async (vt: { id: number }) => {
      const d = await fetch(`${API_URL}/transactions/${vt.id}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (d && d.sender_id) vendorSenders.add(d.sender_id);
    })
  );
  if (vendorSenders.size >= 3) {
    score += 20;
    flags.push(
      `Vendor concentration — ${vendorSenders.size} distinct beneficiaries have paid this vendor (potential mule staging).`
    );
  }

  if (flags.length === 0) {
    flags.push("No automatic red flags raised within the heuristic rules.");
  }

  // Clamp the accumulated score to 95 and compute the spend multiple vs the beneficiary's average.
  const riskScore = Math.min(95, score);
  const multiple = mean > 0 && amount > 0 ? (amount / mean).toFixed(1) : null;

  return {
    txId,
    riskScore,
    flags,
    analysis: multiple
      ? `Transaction #${tx.id} by ${tx.sender_name} to ${tx.vendor_name} (${tx.fund_type}, ₹${amount.toFixed(2)}) is ${multiple}× their average spend of ₹${mean.toFixed(2)} across ${past.length} past transaction(s).`
      : `Transaction #${tx.id} by ${tx.sender_name} to ${tx.vendor_name} (${tx.fund_type}, ₹${amount.toFixed(2)}). ${
          past.length
            ? `Compared against ${past.length} past transaction(s) averaging ₹${mean.toFixed(2)}.`
            : "No prior spending history on record."
        }`,
    tx: {
      id: tx.id,
      sender_id: tx.sender_id,
      sender_name: tx.sender_name,
      vendor_name: tx.vendor_name,
      fund_type: tx.fund_type,
      amount,
      status: tx.status,
    },
  };
}