/* Beneficiary Pay Vendor page (route: /beneficiary/pay) — lets a beneficiary spend allocated tokens at an approved vendor within the same fund category. Calls GET /wallet/{user_id}, GET /fund-types, GET /vendors, GET /spend-rules, GET /transactions?user_id=, and POST /spend to execute the payment. */
'use client';

import { useState, useEffect, useCallback } from 'react';
import { API_URL } from '@/lib/api';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';

interface Balance {
  fund_type: string;
  balance: number;
  frozen?: boolean;
  wallet_id?: number;
}

interface FundType {
  id: number;
  name: string;
}

interface SpendRule {
  fund_type: string;
  max_amount: number | null;
  max_count: number | null;
  window_days: number | null;
  enabled: boolean;
}

interface Vendor {
  id: number;
  business_name: string;
  category: string;
}

interface RecentTx {
  id: number;
  amount: number;
  fund_type: string;
  vendor_name: string;
  status: string;
  date: string;
}

const DRAFT_KEY = 'tracefund_pay_draft';

// Builds a human-readable summary of an auditor-set spend rule for dropdown/hint display
function ruleSummary(rule: SpendRule | undefined): string {
  if (!rule || !rule.enabled) return '';
  if (rule.max_amount != null && rule.max_count != null && rule.window_days != null) {
    return `Max ₹${rule.max_amount.toLocaleString('en-IN')} per spend · max ${rule.max_count} spends per ${rule.window_days} days`;
  }
  if (rule.max_amount != null) return `Max ₹${rule.max_amount.toLocaleString('en-IN')} per spend`;
  if (rule.max_count != null && rule.window_days != null) {
    return `Max ${rule.max_count} spends per ${rule.window_days} days`;
  }
  return '';
}

function formatINR(value: number): string {
  return value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function PayVendor() {
  const router = useRouter();
  const [userId, setUserId] = useState<number | null>(null);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [fundTypes, setFundTypes] = useState<FundType[]>([]);
  const [rules, setRules] = useState<Record<string, SpendRule>>({});
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [recentTxs, setRecentTxs] = useState<RecentTx[]>([]);

  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedVendor, setSelectedVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [attachReceipt, setAttachReceipt] = useState(false);
  const [receiptName, setReceiptName] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [lastTraceId, setLastTraceId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (uid: number) => {
    const [wallet, ft, v, ruleList, txs] = await Promise.all([
      fetch(`${API_URL}/wallet/${uid}`).then((r) => r.json()),
      fetch(`${API_URL}/fund-types`).then((r) => r.json()),
      fetch(`${API_URL}/vendors`).then((r) => r.json()),
      fetch(`${API_URL}/spend-rules`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${API_URL}/transactions?user_id=${uid}`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]);

    setBalances((wallet.balances || []).filter((b: Balance) => b.balance > 0));
    setFundTypes(ft || []);
    setVendors(v || []);

    const ruleMap: Record<string, SpendRule> = {};
    (ruleList as SpendRule[]).forEach((r) => {
      ruleMap[r.fund_type] = r;
    });
    setRules(ruleMap);
    setRecentTxs(Array.isArray(txs) ? txs : []);
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem('user');
    if (!raw) {
      router.push('/login');
      return;
    }
    const user = JSON.parse(raw);
    setUserId(user.id);

    // Restore saved draft if present
    try {
      const draftRaw = localStorage.getItem(DRAFT_KEY);
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        if (draft.selectedCategory) setSelectedCategory(draft.selectedCategory);
        if (draft.selectedVendor) setSelectedVendor(draft.selectedVendor);
        if (draft.amount) setAmount(draft.amount);
        if (draft.reference) setReference(draft.reference);
      }
    } catch {
      // ignore malformed draft
    }

    loadData(user.id).finally(() => setLoading(false));
  }, [router, loadData]);

  const selectedWallet = balances.find((b) => b.fund_type === selectedCategory);
  const selectedRule = selectedCategory ? rules[selectedCategory] : undefined;
  const activeRuleText = ruleSummary(selectedRule);
  const availableVendors = selectedCategory ? vendors.filter((v) => v.category === selectedCategory) : [];

  const parsedAmount = Number(amount);
  const displayAmount = !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  // Max approved amount is capped by both wallet balance and any active per-spend rule cap
  const maxApprovedAmount = selectedWallet
    ? selectedRule?.enabled && selectedRule.max_amount != null
      ? Math.min(selectedWallet.balance, selectedRule.max_amount)
      : selectedWallet.balance
    : 0;

  const recentCategoryPayouts = (
    selectedCategory
      ? recentTxs.filter((tx) => tx.fund_type === selectedCategory && tx.status !== 'Refunded')
      : recentTxs.filter((tx) => tx.status !== 'Refunded')
  ).slice(0, 3);

  function handleSaveDraft() {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ selectedCategory, selectedVendor, amount, reference })
    );
    setMessage('Draft saved locally.');
  }

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');
    setIsSubmitting(true);

    const vendor = vendors.find((v) => v.business_name === selectedVendor);
    if (!vendor) {
      setMessage('Error: Please select an approved vendor');
      setIsSubmitting(false);
      return;
    }

    const ft = fundTypes.find((f) => f.name === selectedCategory);
    if (!ft) {
      setMessage('Error: Please select a valid fund category');
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/spend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_id: userId,
          vendor_id: vendor.id,
          fund_type_id: ft.id,
          amount: Number(amount),
        }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (res.ok) {
        setLastTraceId(data.transaction_id ?? null);
        setMessage(`Paid ₹${formatINR(Number(amount))} to ${data.vendor} from ${data.fund_type}`);
        setAmount('');
        setSelectedVendor('');
        setReference('');
        setAttachReceipt(false);
        setReceiptName('');
        localStorage.removeItem(DRAFT_KEY);
        if (userId) {
          await loadData(userId);
        }
      } else {
        setMessage(`Error: ${data.detail}`);
      }
    } catch {
      setIsSubmitting(false);
      setMessage('Error: Unable to reach payment server.');
    }
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)' }}>
        Loading...
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Pay Approved Vendor</h1>
        <p className={styles.subtitle}>
          Disburse funds securely to verified vendors within allocated budgets
        </p>
        <div
          className={`${styles.compliancePill} ${
            selectedWallet?.frozen ? styles.compliancePillFrozen : ''
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            {selectedWallet?.frozen ? (
              <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            ) : (
              <>
                <circle cx="12" cy="12" r="10" />
                <path d="m9 12 2 2 4-4" />
              </>
            )}
          </svg>
          <span>
            {selectedWallet?.frozen
              ? `${selectedCategory} Wallet Frozen • Blocked by Auditor`
              : 'Rules Engine Active • Compliant'}
          </span>
        </div>
      </div>

      <form id="pay-vendor-form" onSubmit={handlePayment} className={styles.grid}>
        {/* Left: Transfer Details */}
        <section className={styles.glassCard}>
          <h2 className={styles.cardTitle}>Transfer Details</h2>

          <div className={styles.form}>
            {/* Fund Category */}
            <div className={styles.fieldGroup}>
              <label htmlFor="fund-category" className={styles.label}>
                Fund Category
              </label>
              <div className={styles.selectWrapper}>
                <select
                  id="fund-category"
                  className={styles.select}
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setSelectedVendor('');
                    setMessage('');
                  }}
                  required
                >
                  <option value="" disabled style={{ background: '#FFFFFF', color: '#11181C' }}>
                    Select category
                  </option>
                  {balances.map((b) => (
                    <option key={b.fund_type} value={b.fund_type} style={{ background: '#FFFFFF', color: '#11181C' }}>
                      {b.fund_type} (₹{formatINR(b.balance)})
                    </option>
                  ))}
                </select>
                <svg
                  className={styles.selectChevron}
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
              <span className={styles.helperChip}>
                {selectedWallet
                  ? `Available: ₹${formatINR(selectedWallet.balance)} • ${selectedCategory} Fund`
                  : balances.length > 0
                  ? 'Select a category to view available balance'
                  : 'No funded categories available'}
              </span>
            </div>

            {/* Select Vendor */}
            <div className={styles.fieldGroup}>
              <label htmlFor="vendor-select" className={styles.label}>
                Select Vendor
              </label>
              <div className={styles.selectWrapper}>
                <select
                  id="vendor-select"
                  className={styles.select}
                  value={selectedVendor}
                  onChange={(e) => setSelectedVendor(e.target.value)}
                  disabled={!selectedCategory}
                  required
                >
                  <option value="" disabled style={{ background: '#FFFFFF', color: '#11181C' }}>
                    {selectedCategory ? 'Select a vendor' : 'Select a category first'}
                  </option>
                  {availableVendors.map((v) => (
                    <option key={v.id} value={v.business_name} style={{ background: '#FFFFFF', color: '#11181C' }}>
                      {v.business_name}
                    </option>
                  ))}
                </select>
                <svg
                  className={styles.selectChevron}
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
              <span className={styles.helperChip}>Only pre-approved vendors are visible</span>
            </div>

            {/* Payment Amount */}
            <div className={styles.fieldGroup}>
              <label htmlFor="payment-amount" className={styles.label}>
                Payment Amount
              </label>
              <div className={styles.amountBox}>
                <span className={styles.currencyPrefix}>₹</span>
                <input
                  id="payment-amount"
                  className={styles.amountInput}
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <div className={styles.quickRow}>
                {[100, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={styles.quickPill}
                    disabled={!selectedWallet || preset > selectedWallet.balance}
                    onClick={() => setAmount(String(preset))}
                  >
                    ₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.quickPill}
                  disabled={!selectedWallet || maxApprovedAmount <= 0}
                  onClick={() => setAmount(String(maxApprovedAmount))}
                >
                  Max Approved
                </button>
              </div>

              <div className={styles.limitBanner}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>
                  {activeRuleText
                    ? `${selectedCategory} Rule: ${activeRuleText}`
                    : selectedWallet
                    ? `Wallet Balance: ₹${formatINR(selectedWallet.balance)} remaining`
                    : 'Auditor spend rules are enforced automatically on every transfer'}
                </span>
              </div>
            </div>

            {/* Transfer Purpose / Reference */}
            <div className={styles.fieldGroup}>
              <label htmlFor="transfer-reference" className={styles.label}>
                Transfer Purpose / Reference <span style={{ color: '#71717a' }}>(Optional)</span>
              </label>
              <input
                id="transfer-reference"
                className={styles.textInput}
                type="text"
                placeholder="e.g. Monthly groceries or prescription invoice #104"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>

            {/* Attach invoice/receipt toggle */}
            <div className={styles.fieldGroup}>
              <div className={styles.toggleRow}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={attachReceipt}
                  className={`${styles.toggleSwitch} ${attachReceipt ? styles.toggleSwitchActive : ''}`}
                  onClick={() => setAttachReceipt((prev) => !prev)}
                >
                  <span className={styles.toggleKnob} />
                </button>
                <span
                  className={styles.toggleLabel}
                  onClick={() => setAttachReceipt((prev) => !prev)}
                >
                  Attach invoice/receipt (PDF, JPEG)
                </span>
              </div>
              {attachReceipt && (
                <div className={styles.fileRow}>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setReceiptName(e.target.files?.[0]?.name || '')}
                  />
                  {receiptName && <span>Selected: {receiptName}</span>}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: Payment Preview + Recent Category Payouts */}
        <div className={styles.rightCol}>
          <section className={styles.glassCard}>
            <h2 className={styles.cardTitle}>Payment Preview</h2>

            <div className={styles.previewRows}>
              <div className={styles.previewRow}>
                <span className={styles.previewKey}>Recipient</span>
                <span className={styles.previewVal}>{selectedVendor || '—'}</span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewKey}>Category</span>
                <span className={styles.previewVal}>{selectedCategory || '—'}</span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewKey}>Estimated Processing</span>
                <span className={styles.previewVal}>Instant Ledger</span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewKey}>Platform Fee</span>
                <span className={styles.previewVal}>₹0.00</span>
              </div>
            </div>

            <div className={styles.divider} />

            <div className={styles.totalRow}>
              <span>Total Disbursed</span>
              <span>₹{formatINR(displayAmount)}</span>
            </div>

            <div className={styles.auditBox}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span>
                Immutable Ledger Audit • TraceID: {lastTraceId ? `#TX-${lastTraceId}` : 'Pending'}
              </span>
            </div>

            <button
              type="submit"
              className={styles.confirmBtn}
              disabled={isSubmitting || Boolean(selectedWallet?.frozen)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>{isSubmitting ? 'Processing Transaction...' : 'Review & Confirm Payment'}</span>
            </button>

            <button type="button" className={styles.draftBtn} onClick={handleSaveDraft}>
              Save Draft
            </button>

            {message && (
              <div
                className={`${styles.feedback} ${
                  message.startsWith('Error') ? styles.feedbackError : styles.feedbackSuccess
                }`}
              >
                {message}
              </div>
            )}
          </section>

          <section className={styles.glassCard}>
            <div className={styles.recentHeader}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#14532D"
                strokeWidth="2"
                style={{ marginTop: '2px', flexShrink: 0 }}
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <div>
                <h3 className={styles.recentTitle}>Recent Category Payouts</h3>
                <p className={styles.recentSub}>
                  {selectedCategory
                    ? `Recent ${selectedCategory} transfers to help prevent duplicates`
                    : 'Recent transfers to help prevent duplicate payments'}
                </p>
              </div>
            </div>

            {recentCategoryPayouts.length > 0 ? (
              <div className={styles.recentList}>
                {recentCategoryPayouts.map((tx) => (
                  <div key={tx.id} className={styles.recentItem}>
                    <span className={styles.recentVendor}>{tx.vendor_name}</span>
                    <span className={styles.recentAmount}>₹{tx.amount.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.emptyRecent}>
                {selectedCategory
                  ? `No recent payouts in ${selectedCategory}.`
                  : 'No recent payouts recorded yet.'}
              </p>
            )}
          </section>
        </div>
      </form>
    </div>
  );
}
