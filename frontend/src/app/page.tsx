/*
 * TraceFund — Creative Landing Page (route: /)
 * Features a floating glass navigation bar, an editorial hero with a live
 * programmable-token pipeline diagram, an interactive "Test the Rules Engine"
 * simulator, and direct portal cards for all 5 system roles.
 */
"use client";

import { useState } from "react";
import Link from "next/link";
import "./landing.css";

interface SimVendor {
  name: string;
  category: string;
  approved: boolean;
}

const TOKEN_CAPS: Record<string, number> = {
  Food: 1000,
  Medicine: 2000,
  Education: 30000,
};

const SIM_VENDORS: SimVendor[] = [
  { name: "Fresh Grocers", category: "Food", approved: true },
  { name: "City Pharmacy", category: "Medicine", approved: true },
  { name: "National Bookstore", category: "Education", approved: true },
  { name: "Unverified Mart", category: "Food", approved: false },
];

export default function Home() {
  const [simCategory, setSimCategory] = useState<string>("Food");
  const [simVendor, setSimVendor] = useState<SimVendor>(SIM_VENDORS[0]);
  const [simAmount, setSimAmount] = useState<number>(650);

  const cap = TOKEN_CAPS[simCategory] ?? 1000;
  const categoryMatch = simVendor.category === simCategory;
  const vendorApproved = simVendor.approved;
  const withinCap = simAmount > 0 && simAmount <= cap;
  const isApproved = categoryMatch && vendorApproved && withinCap;

  const rejectionReasons: string[] = [];
  if (!categoryMatch) {
    rejectionReasons.push(`${simCategory} tokens cannot be spent at a ${simVendor.category} vendor`);
  }
  if (!vendorApproved) {
    rejectionReasons.push(`${simVendor.name} is not government-approved`);
  }
  if (!withinCap) {
    rejectionReasons.push(`₹${simAmount.toLocaleString("en-IN")} exceeds the ₹${cap.toLocaleString("en-IN")} ${simCategory} spend cap`);
  }

  return (
    <div className="tf-landing">
      <div className="tf-grid-bg" />

      {/* Top Glass Navigation */}
      <div className="tf-nav-wrap">
        <nav className="tf-nav">
          <Link href="/" className="tf-brand">
            <span className="tf-brand-mark">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </span>
            <span>TraceFund</span>
          </Link>

          <div className="tf-nav-links">
            <a href="#simulator" className="tf-nav-link">Rules Simulator</a>
            <a href="#portals" className="tf-nav-link">Portals</a>
            <a href="#architecture" className="tf-nav-link">How It Works</a>
            <Link href="/public" className="tf-nav-link">Public Ledger</Link>
          </div>

          <div className="tf-nav-actions">
            <Link href="/login" className="tf-btn-ghost">Sign In</Link>
            <Link href="/register" className="tf-btn-primary">Get Started</Link>
          </div>
        </nav>
      </div>

      <main className="tf-main">
        {/* Hero Section */}
        <section className="tf-hero">
          <div>
            <div className="tf-hero-badge">
              <span className="tf-pulse-dot" />
              <span>Programmable Public Welfare Infrastructure</span>
            </div>

            <h1 className="tf-hero-title">
              Every Rupee Has a Purpose.{" "}
              <span className="tf-hero-gradient">Every Purpose Has a Rule.</span>
            </h1>

            <p className="tf-hero-desc">
              TraceFund replaces leak-prone cash subsidies with programmable digital tokens.
              Category restrictions, vendor verification, spend caps, and fraud heuristics are
              enforced automatically—before a single rupee leaves the ledger.
            </p>

            <div className="tf-hero-ctas">
              <Link href="/login" className="tf-cta-lg-primary">
                <span>Launch Portal</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
              <Link href="/public" className="tf-cta-lg-secondary">
                Explore Public Transparency
              </Link>
            </div>

            <div className="tf-trust-row">
              <div className="tf-trust-item">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Zero Manual Interference</span>
              </div>
              <div className="tf-trust-item">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Immutable Audit Trail</span>
              </div>
              <div className="tf-trust-item">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Real-Time Fraud Scoring</span>
              </div>
            </div>
          </div>

          {/* Live Token Enforcement Pipeline Diagram */}
          <div className="tf-pipeline-card">
            <div className="tf-pipe-header">
              <span>LIVE ENFORCEMENT PIPELINE</span>
              <span style={{ color: "#B45309", fontWeight: 600 }}>● Auto-Enforced</span>
            </div>

            <div className="tf-pipe-node">
              <div>
                <div style={{ fontSize: "0.75rem", color: "#525866" }}>1. Treasury Issuance</div>
                <div style={{ fontWeight: 600, marginTop: "0.15rem", color: "#11181C" }}>Government → Beneficiary Wallet</div>
              </div>
              <span style={{ fontSize: "0.8rem", color: "#B45309", fontWeight: 600 }}>Food · ₹1,000 Cap</span>
            </div>

            <div className="tf-pipe-connector">↓ Spend Attempt Initiated</div>

            <div className="tf-pipe-node tf-pipe-node-active">
              <div>
                <div style={{ fontSize: "0.75rem", color: "#525866" }}>2. Rules Engine &amp; Smart Contract</div>
                <div style={{ fontWeight: 600, marginTop: "0.15rem", color: "#11181C" }}>
                  Category + Vendor Approval + Frequency Check
                </div>
              </div>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14532D" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>

            <div className="tf-pipe-connector">↓ Deterministic Verdict</div>

            <div className="tf-pipe-split">
              <div className="tf-outcome-ok">
                <div style={{ fontWeight: 700, color: "#15803D", marginBottom: "0.2rem" }}>✓ Approved Vendor</div>
                <div style={{ color: "#11181C" }}>Fresh Grocers (Food) — settled &amp; logged on-chain.</div>
              </div>
              <div className="tf-outcome-block">
                <div style={{ fontWeight: 700, color: "#B91C1C", marginBottom: "0.2rem" }}>✕ Blocked Mismatch</div>
                <div style={{ color: "#11181C" }}>Diversion attempt rejected automatically.</div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Rules Engine Simulator */}
        <section id="simulator">
          <div className="tf-section-head">
            <span className="tf-eyebrow">Interactive Demo</span>
            <h2 className="tf-section-title">Test the Programmable Rules Engine</h2>
            <p className="tf-section-sub">
              Pick a token category, select a merchant, and choose an amount to see how TraceFund
              automatically approves valid welfare spending or blocks diversion.
            </p>
          </div>

          <div className="tf-sim-grid">
            <div className="tf-card">
              <span className="tf-sim-label">1. Beneficiary Token Category</span>
              <div className="tf-chip-row">
                {Object.keys(TOKEN_CAPS).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`tf-sim-chip ${simCategory === cat ? "tf-sim-chip-active" : ""}`}
                    onClick={() => setSimCategory(cat)}
                  >
                    {cat} (Cap ₹{TOKEN_CAPS[cat].toLocaleString("en-IN")})
                  </button>
                ))}
              </div>

              <span className="tf-sim-label">2. Target Merchant</span>
              <div className="tf-chip-row">
                {SIM_VENDORS.map((v) => (
                  <button
                    key={v.name}
                    type="button"
                    className={`tf-sim-chip ${simVendor.name === v.name ? "tf-sim-chip-active" : ""}`}
                    onClick={() => setSimVendor(v)}
                  >
                    {v.name} · {v.category}{!v.approved ? " (Pending)" : ""}
                  </button>
                ))}
              </div>

              <span className="tf-sim-label">3. Spend Amount</span>
              <div className="tf-chip-row" style={{ marginBottom: 0 }}>
                {[450, 650, 1500, 3500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={`tf-sim-chip ${simAmount === amt ? "tf-sim-chip-active" : ""}`}
                    onClick={() => setSimAmount(amt)}
                  >
                    ₹{amt.toLocaleString("en-IN")}
                  </button>
                ))}
              </div>
            </div>

            <div className="tf-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <span style={{ fontWeight: 600, fontSize: "1.02rem", color: "#11181C" }}>Real-Time Rule Evaluation</span>
                  <span style={{ fontSize: "0.78rem", color: "#525866" }}>
                    {simCategory} → {simVendor.name}
                  </span>
                </div>

                <div className="tf-check-list">
                  <div className="tf-check-row">
                    <span>Category Match ({simCategory} == {simVendor.category})</span>
                    <span style={{ color: categoryMatch ? "#15803D" : "#B91C1C", fontWeight: 700 }}>
                      {categoryMatch ? "PASS" : "FAIL"}
                    </span>
                  </div>
                  <div className="tf-check-row">
                    <span>Vendor Approval Status</span>
                    <span style={{ color: vendorApproved ? "#15803D" : "#B91C1C", fontWeight: 700 }}>
                      {vendorApproved ? "APPROVED" : "UNVERIFIED"}
                    </span>
                  </div>
                  <div className="tf-check-row">
                    <span>Auditor Spend Cap (≤ ₹{cap.toLocaleString("en-IN")})</span>
                    <span style={{ color: withinCap ? "#15803D" : "#B91C1C", fontWeight: 700 }}>
                      {withinCap ? "WITHIN CAP" : "OVER CAP"}
                    </span>
                  </div>
                </div>
              </div>

              <div className={isApproved ? "tf-verdict-pass" : "tf-verdict-fail"}>
                {isApproved
                  ? `✓ TRANSACTION APPROVED — ₹${simAmount.toLocaleString("en-IN")} settled to ${simVendor.name} and recorded on the audit ledger.`
                  : `✕ AUTO-REJECTED — ${rejectionReasons.join(" · ")}.`}
              </div>
            </div>
          </div>
        </section>

        {/* Role Portals */}
        <section id="portals">
          <div className="tf-section-head">
            <span className="tf-eyebrow">Ecosystem Portals</span>
            <h2 className="tf-section-title">Purpose-Built Interfaces for Every Role</h2>
            <p className="tf-section-sub">
              Each participant accesses a dedicated workspace with role-enforced permissions.
            </p>
          </div>

          <div className="tf-portals-grid">
            <Link href="/admin" className="tf-portal-card">
              <div className="tf-portal-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 21h18M5 21V7l7-4 7 4v14" />
                </svg>
              </div>
              <div className="tf-portal-name">Government Admin</div>
              <p className="tf-portal-desc">
                Issue programmable tokens, approve subsidy requests, verify vendors, and monitor utilization.
              </p>
              <span className="tf-portal-cta">Open Admin Portal →</span>
            </Link>

            <Link href="/beneficiary" className="tf-portal-card">
              <div className="tf-portal-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
              </div>
              <div className="tf-portal-name">Beneficiary Wallet</div>
              <p className="tf-portal-desc">
                View category balances, pay approved merchants, apply for relief funds, and track analytics.
              </p>
              <span className="tf-portal-cta">Open Wallet →</span>
            </Link>

            <Link href="/vendor" className="tf-portal-card">
              <div className="tf-portal-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </div>
              <div className="tf-portal-name">Verified Vendor</div>
              <p className="tf-portal-desc">
                Complete KYC onboarding, display merchant QR terminals, and track instant token settlements.
              </p>
              <span className="tf-portal-cta">Open Vendor Portal →</span>
            </Link>

            <Link href="/auditor" className="tf-portal-card">
              <div className="tf-portal-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="tf-portal-name">Auditor &amp; Compliance</div>
              <p className="tf-portal-desc">
                Detect velocity &amp; mule anomalies, set spend caps, freeze wallets, and resolve disputes.
              </p>
              <span className="tf-portal-cta">Open Auditor Portal →</span>
            </Link>

            <Link href="/public" className="tf-portal-card">
              <div className="tf-portal-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              </div>
              <div className="tf-portal-name">Public Transparency</div>
              <p className="tf-portal-desc">
                Inspect aggregate category-wise utilization and verified payouts with zero personal data exposed.
              </p>
              <span className="tf-portal-cta">View Public Stats →</span>
            </Link>
          </div>
        </section>

        {/* How It Works */}
        <section id="architecture">
          <div className="tf-section-head">
            <span className="tf-eyebrow">Architecture</span>
            <h2 className="tf-section-title">How TraceFund Eliminates Fund Leakage</h2>
          </div>

          <div className="tf-steps-grid">
            <div className="tf-card">
              <span className="tf-step-num">Step 01 · Tokenize</span>
              <h3 style={{ fontSize: "1.08rem", fontWeight: 600, margin: "0.5rem 0", color: "#11181C" }}>
                Purpose-Bound Issuance
              </h3>
              <p style={{ fontSize: "0.86rem", lineHeight: 1.55, color: "#525866" }}>
                Government admins issue tokens tagged to specific categories like Food, Medicine, or
                Education—never fungible cash.
              </p>
            </div>
            <div className="tf-card">
              <span className="tf-step-num">Step 02 · Enforce</span>
              <h3 style={{ fontSize: "1.08rem", fontWeight: 600, margin: "0.5rem 0", color: "#11181C" }}>
                Smart Contract &amp; Spend Rules
              </h3>
              <p style={{ fontSize: "0.86rem", lineHeight: 1.55, color: "#525866" }}>
                Every payment is checked against vendor approval, category match, wallet freeze
                status, and auditor-set frequency caps.
              </p>
            </div>
            <div className="tf-card">
              <span className="tf-step-num">Step 03 · Audit</span>
              <h3 style={{ fontSize: "1.08rem", fontWeight: 600, margin: "0.5rem 0", color: "#11181C" }}>
                Proactive Fraud Detection
              </h3>
              <p style={{ fontSize: "0.86rem", lineHeight: 1.55, color: "#525866" }}>
                Outliers, rapid velocity bursts, and mule-vendor concentration are flagged in real
                time while aggregate metrics stay public.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="tf-footer">
        <span>TraceFund — Blockchain-Based Transparent Fund Disbursement &amp; Fraud Detection</span>
        <div style={{ display: "flex", gap: "1.25rem" }}>
          <Link href="/public">Public Dashboard</Link>
          <Link href="/login">Login</Link>
          <Link href="/register">Register</Link>
        </div>
      </footer>
    </div>
  );
}
