/*
 * Component: InvestigateButton (rendered on /auditor fraud dashboard rows)
 * An "Investigate" button that opens a modal with a deep-dive analysis of
 * a single transaction. The analysis comes from the investigateTransaction
 * server action (app/actions/investigate.ts), which compares the
 * transaction against the beneficiary's own history and the auditor-set
 * spend rules.
 * API endpoints (called inside the server action): GET /transactions/{id},
 * GET /transactions?user_id=, GET /transactions?vendor_id=, GET /spend-rules.
 */
'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button/Button';
import { investigateTransaction, FraudReport } from '@/app/actions/investigate';

// Props: the transaction id to investigate (passed as a string).
interface Props {
  txId: string;
}

// Renders the Investigate button and (when open) the investigation modal via a React portal.
export function InvestigateButton({ txId }: Props) {
  // Modal visibility, analysis loading state, error text, the computed fraud report,
  // and a client-hydration flag (createPortal needs document, which is server-unsafe).
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<FraudReport | null>(null);
  const [mounted, setMounted] = useState(false);

  // Marks the component as hydrated so the modal portal only renders on the client.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Opens the modal and invokes the server action to compute the real fraud report for this transaction.
  const handleInvestigate = async () => {
    setIsOpen(true);
    setLoading(true);
    setError('');
    setReport(null);

    try {
      const data = await investigateTransaction(txId);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analysis');
    } finally {
      setLoading(false);
    }
  };

  // Modal overlay + card: transaction details, heuristic risk score, triggered rules, and the narrative analysis.
  const modalContent = isOpen ? (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: 'var(--bg-primary)',
        border: '1px solid var(--border-light)',
        borderRadius: 'var(--radius-lg)',
        width: '90%', maxWidth: '560px',
        padding: '2rem',
        position: 'relative',
        boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
      }}>
        <button
          onClick={() => setIsOpen(false)}
          style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.5rem' }}
        >
          &times;
        </button>

        <h2 style={{ fontSize: '1.5rem', marginBottom: '1.5rem', fontWeight: 600 }}>Transaction Investigation</h2>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--accent-primary)' }}>
            <div className="animate-pulse">Analyzing against beneficiary history...</div>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--accent-danger)' }}>{error}</div>
        ) : report ? (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', fontSize: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Vendor</span>
                <span style={{ fontWeight: 600 }}>{report.tx.vendor_name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Beneficiary</span>
                <span style={{ fontWeight: 600 }}>{report.tx.sender_name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Category</span>
                <span style={{ fontWeight: 600 }}>{report.tx.fund_type}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Amount</span>
                <span style={{ fontWeight: 600 }}>₹{report.tx.amount.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(248, 113, 113, 0.25)' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Heuristic Risk Score</p>
              <p style={{ fontSize: '2rem', fontWeight: 700, color: report.riskScore >= 60 ? 'var(--accent-danger)' : report.riskScore >= 30 ? 'var(--accent-warning)' : 'var(--accent-success)' }}>
                {report.riskScore}
              </p>
            </div>

            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Triggered Rules</h4>
              <ul style={{ listStyleType: 'disc', paddingLeft: '1.5rem', color: 'var(--text-secondary)' }}>
                {report.flags.map((flag, idx) => (
                  <li key={idx} style={{ marginBottom: '0.25rem' }}>{flag}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Analysis</h4>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.875rem', background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                {report.analysis}
              </p>
            </div>

            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
              This analysis is computed from the beneficiary's transaction history. Enforcement actions are handled on the Disputes screen.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  ) : null;

  return (
    <>
      <Button variant="secondary" onClick={handleInvestigate} style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}>
        Investigate
      </Button>

      {/* Portal the modal into document.body once hydrated and open */}
      {mounted && isOpen && createPortal(modalContent, document.body)}
    </>
  );
}