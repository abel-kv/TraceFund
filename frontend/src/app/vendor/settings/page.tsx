"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";
import styles from "./page.module.css";

interface VendorProfile {
  id: number;
  user_id: number;
  business_name: string;
  category: string;
  approval_status: string;
  user_email?: string;
}

type SettingsTab = "profile" | "payouts" | "compliance" | "notifications";

export default function VendorSettings() {
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [web3Enabled, setWeb3Enabled] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");
  const [bankLabel, setBankLabel] = useState("TraceFund Instant Ledger");

  const [emailReceipts, setEmailReceipts] = useState(true);
  const [autoSettle, setAutoSettle] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(false);

  const [status, setStatus] = useState<"idle" | "processing" | "success">("idle");
  const [supportNote, setSupportNote] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) {
      router.push("/login");
      return;
    }
    const user = JSON.parse(raw);

    fetch(`${API_URL}/vendors?user_id=${user.id}`)
      .then((r) => r.json())
      .then((vendors: VendorProfile[]) => {
        if (vendors.length === 0) {
          setVendor(null);
          return;
        }
        const v = vendors[0];
        setVendor({ ...v, user_email: user.email });
        const savedEmail = localStorage.getItem(`vendor_email_${v.id}`);
        setEmail(savedEmail || user.email || "");

        try {
          const prefsRaw = localStorage.getItem(`vendor_prefs_${v.id}`);
          if (prefsRaw) {
            const p = JSON.parse(prefsRaw);
            if (p.phone) setPhone(p.phone);
            if (p.address) setAddress(p.address);
            if (typeof p.web3Enabled === "boolean") setWeb3Enabled(p.web3Enabled);
            if (p.walletAddress) setWalletAddress(p.walletAddress);
            if (p.bankLabel) setBankLabel(p.bankLabel);
            if (typeof p.emailReceipts === "boolean") setEmailReceipts(p.emailReceipts);
            if (typeof p.autoSettle === "boolean") setAutoSettle(p.autoSettle);
            if (typeof p.smsAlerts === "boolean") setSmsAlerts(p.smsAlerts);
          }
        } catch {
          // ignore malformed local prefs
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setStatus("processing");
    if (vendor) {
      localStorage.setItem(`vendor_email_${vendor.id}`, email);
      localStorage.setItem(
        `vendor_prefs_${vendor.id}`,
        JSON.stringify({
          phone,
          address,
          web3Enabled,
          walletAddress,
          bankLabel,
          emailReceipts,
          autoSettle,
          smsAlerts,
        })
      );
    }
    setTimeout(() => setStatus("success"), 300);
  };

  const handleDiscard = () => {
    if (!vendor) return;
    setEmail(localStorage.getItem(`vendor_email_${vendor.id}`) || vendor.user_email || "");
    setStatus("idle");
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>
        Loading...
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="tf-page" style={{ maxWidth: "640px" }}>
        <div className="tf-header">
          <div className="tf-header-left">
            <h1 className="tf-title">Vendor Settings</h1>
            <p className="tf-subtitle">Business profile and contact preferences</p>
          </div>
        </div>
        <div className={styles.glassCard} style={{ textAlign: "center", padding: "2.5rem" }}>
          <p style={{ color: "var(--text-secondary)" }}>
            You haven&apos;t registered as a vendor yet.{" "}
            <Link href="/vendor/register" style={{ color: "#38bdf8", textDecoration: "underline" }}>
              Register now
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const isApproved = vendor.approval_status === "approved";
  const healthPct = isApproved ? 100 : vendor.approval_status === "pending" ? 60 : 0;

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerMain}>
          <div>
            <h1 className={styles.title}>Vendor Settings</h1>
            <p className={styles.subtitle}>Verified merchant profile and contact preferences</p>
          </div>
          <div className={styles.complianceMeta}>
            <StatusBadge status={vendor.approval_status} />
            <span className={styles.complianceSub}>
              Government Compliance: {isApproved ? "Certified" : vendor.approval_status} • ID: #TF-{vendor.id}
            </span>
          </div>
        </div>

        <div className={styles.headerActions}>
          <Link href="/public" className={styles.secondaryBtn}>
            View Public Ledger
          </Link>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => handleSave()}
            disabled={status === "processing"}
          >
            {status === "processing" ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabBar}>
        <button
          type="button"
          className={`${styles.tab} ${tab === "profile" ? styles.tabActive : ""}`}
          onClick={() => setTab("profile")}
        >
          Business Profile {tab === "profile" ? "(Active)" : ""}
        </button>
        <button
          type="button"
          className={`${styles.tab} ${tab === "payouts" ? styles.tabActive : ""}`}
          onClick={() => setTab("payouts")}
        >
          Bank &amp; Payouts
        </button>
        <button
          type="button"
          className={`${styles.tab} ${tab === "compliance" ? styles.tabActive : ""}`}
          onClick={() => setTab("compliance")}
        >
          Compliance &amp; KYC
        </button>
        <button
          type="button"
          className={`${styles.tab} ${tab === "notifications" ? styles.tabActive : ""}`}
          onClick={() => setTab("notifications")}
        >
          Security &amp; Notifications
        </button>
      </div>

      <div className={styles.grid}>
        {/* Left Column */}
        <div className={styles.leftCol}>
          {tab === "profile" && (
            <>
              <section className={styles.glassCard}>
                <h2 className={styles.cardTitle}>Business Profile</h2>
                <p className={styles.cardSub}>View and manage your verified business identity</p>

                <form onSubmit={handleSave} className={styles.form}>
                  <div className={styles.row2}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.label}>Business Name</label>
                      <div className={styles.lockedBox}>
                        <div className={styles.lockedLeft}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {vendor.business_name}
                          </span>
                        </div>
                        <span className={styles.verifiedTag}>{isApproved ? "Verified" : vendor.approval_status}</span>
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.label}>Registered Category</label>
                      <div className={styles.lockedBox}>
                        <div className={styles.lockedLeft}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <span>{vendor.category}</span>
                        </div>
                        <span className={styles.verifiedTag}>Government Verified</span>
                      </div>
                    </div>
                  </div>
                  <p className={styles.helper} style={{ marginTop: "-0.4rem" }}>
                    Business name and category are verified by the government and cannot be edited directly.
                  </p>

                  <div className={styles.row2}>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="contact-email" className={styles.label}>
                        Contact Email
                      </label>
                      <input
                        id="contact-email"
                        className={styles.input}
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      <span className={styles.helper}>Primary contact for disbursements</span>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label htmlFor="business-phone" className={styles.label}>
                        Business Phone
                      </label>
                      <input
                        id="business-phone"
                        className={styles.input}
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>Wallet Address</label>
                    <div className={styles.walletBar}>
                      {web3Enabled ? (
                        <input
                          className={styles.input}
                          style={{ flex: 1, minWidth: "200px" }}
                          placeholder="0x..."
                          value={walletAddress}
                          onChange={(e) => setWalletAddress(e.target.value)}
                        />
                      ) : (
                        <span style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                          Not configured (on-chain layer disabled)
                        </span>
                      )}
                      <div className={styles.toggleWrap} onClick={() => setWeb3Enabled((p) => !p)}>
                        <span className={`${styles.toggleSwitch} ${web3Enabled ? styles.toggleSwitchActive : ""}`}>
                          <span className={styles.toggleKnob} />
                        </span>
                        <span className={styles.toggleText}>Enable Web3 Settlement (Optional)</span>
                      </div>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="business-address" className={styles.label}>
                      Business Address
                    </label>
                    <input
                      id="business-address"
                      className={styles.input}
                      type="text"
                      placeholder="Registered storefront address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <div className={styles.actionsRow}>
                    <button type="submit" className={styles.primaryBtn} disabled={status === "processing"}>
                      {status === "processing" ? "Saving..." : "Save Changes"}
                    </button>
                    <button type="button" className={styles.discardBtn} onClick={handleDiscard}>
                      Discard
                    </button>
                  </div>

                  {status === "success" && (
                    <div className={styles.feedback}>Settings updated successfully.</div>
                  )}
                </form>
              </section>

              <section className={styles.glassCard}>
                <h2 className={styles.cardTitle}>Disbursement &amp; Receiving Preferences</h2>
                <div className={styles.prefsGrid}>
                  <div className={styles.toggleWrap} onClick={() => setEmailReceipts((p) => !p)}>
                    <span className={`${styles.toggleSwitch} ${emailReceipts ? styles.toggleSwitchActive : ""}`}>
                      <span className={styles.toggleKnob} />
                    </span>
                    <span className={styles.toggleText}>Email receipts on payout</span>
                  </div>

                  <div className={styles.toggleWrap} onClick={() => setAutoSettle((p) => !p)}>
                    <span className={`${styles.toggleSwitch} ${autoSettle ? styles.toggleSwitchActive : ""}`}>
                      <span className={styles.toggleKnob} />
                    </span>
                    <span className={styles.toggleText}>Enable automated settlement</span>
                  </div>

                  <div className={styles.toggleWrap} onClick={() => setSmsAlerts((p) => !p)}>
                    <span className={`${styles.toggleSwitch} ${smsAlerts ? styles.toggleSwitchActive : ""}`}>
                      <span className={styles.toggleKnob} />
                    </span>
                    <span className={styles.toggleText}>Send SMS disbursement alerts</span>
                  </div>
                </div>
              </section>
            </>
          )}

          {tab === "payouts" && (
            <section className={styles.glassCard}>
              <h2 className={styles.cardTitle}>Bank &amp; Payouts</h2>
              <p className={styles.cardSub}>Configure your default settlement destination</p>
              <div className={styles.form}>
                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Settlement Account Label</label>
                  <input
                    className={styles.input}
                    value={bankLabel}
                    onChange={(e) => setBankLabel(e.target.value)}
                  />
                </div>
                <div className={styles.actionsRow}>
                  <button type="button" className={styles.primaryBtn} onClick={() => handleSave()}>
                    Save Payout Account
                  </button>
                </div>
                {status === "success" && (
                  <div className={styles.feedback}>Payout preferences saved.</div>
                )}
              </div>
            </section>
          )}

          {tab === "compliance" && (
            <section className={styles.glassCard}>
              <h2 className={styles.cardTitle}>Compliance &amp; KYC</h2>
              <p className={styles.cardSub}>Government category enforcement and merchant audit status</p>
              <div className={styles.statRow}>
                <span className={styles.statKey}>Registered Entity</span>
                <span className={styles.statVal}>{vendor.business_name}</span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statKey}>Approved Fund Bucket</span>
                <span className={styles.statVal}>{vendor.category}</span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statKey}>Verification State</span>
                <StatusBadge status={vendor.approval_status} />
              </div>
            </section>
          )}

          {tab === "notifications" && (
            <section className={styles.glassCard}>
              <h2 className={styles.cardTitle}>Security &amp; Notifications</h2>
              <p className={styles.cardSub}>Manage payout alerts and settlement notifications</p>
              <div className={styles.prefsGrid}>
                <div className={styles.toggleWrap} onClick={() => setEmailReceipts((p) => !p)}>
                  <span className={`${styles.toggleSwitch} ${emailReceipts ? styles.toggleSwitchActive : ""}`}>
                    <span className={styles.toggleKnob} />
                  </span>
                  <span className={styles.toggleText}>Email receipts on payout</span>
                </div>
                <div className={styles.toggleWrap} onClick={() => setSmsAlerts((p) => !p)}>
                  <span className={`${styles.toggleSwitch} ${smsAlerts ? styles.toggleSwitchActive : ""}`}>
                    <span className={styles.toggleKnob} />
                  </span>
                  <span className={styles.toggleText}>Send SMS disbursement alerts</span>
                </div>
              </div>
              <div className={styles.actionsRow} style={{ marginTop: "1.25rem" }}>
                <button type="button" className={styles.primaryBtn} onClick={() => handleSave()}>
                  Save Notification Settings
                </button>
              </div>
              {status === "success" && (
                <div className={styles.feedback}>Notification settings saved.</div>
              )}
            </section>
          )}
        </div>

        {/* Right Sidebar */}
        <aside className={styles.rightCol}>
          <section className={styles.glassCard}>
            <h3 className={styles.cardTitle}>Verification Status</h3>
            <div style={{ margin: "0.75rem 0" }}>
              <span className={styles.verifiedTag}>
                {isApproved ? "Fully Verified Vendor" : `Status: ${vendor.approval_status}`}
              </span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statKey}>Category</span>
              <span className={styles.statVal}>{vendor.category}</span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statKey}>Merchant ID</span>
              <span className={styles.statVal}>#TF-{vendor.id}</span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statKey}>Account User ID</span>
              <span className={styles.statVal}>#{vendor.user_id}</span>
            </div>
            <div className={styles.healthWrap}>
              <div className={styles.statRow} style={{ padding: 0 }}>
                <span className={styles.statKey}>Compliance Health</span>
                <span className={styles.statVal} style={{ color: "#34d399" }}>{healthPct}%</span>
              </div>
              <div className={styles.healthTrack}>
                <div className={styles.healthFill} style={{ width: `${healthPct}%` }} />
              </div>
            </div>
          </section>

          <section className={styles.glassCard}>
            <h3 className={styles.cardTitle}>Payment Settlement Accounts</h3>
            <div className={styles.accountCard}>
              <div>
                <div style={{ fontSize: "0.88rem", fontWeight: 500 }}>{bankLabel}</div>
                <div className={styles.helper}>Default Settlement Channel</div>
              </div>
              <span className={styles.verifiedTag}>Verified</span>
            </div>
            <button
              type="button"
              className={styles.addAccountBtn}
              onClick={() => setTab("payouts")}
            >
              + Configure Payout Method
            </button>
          </section>

          <section className={styles.glassCard}>
            <h3 className={styles.cardTitle}>Need help changing locked data?</h3>
            <p className={styles.cardSub} style={{ marginBottom: "0.9rem" }}>
              To update your registered business name or restricted category, please contact a Government Administrator.
            </p>
            <button
              type="button"
              className={styles.addAccountBtn}
              onClick={() =>
                setSupportNote("Re-verification requests are reviewed by Government Administrators via the Vendor Approval portal.")
              }
            >
              Contact Support / Request Update
            </button>
            {supportNote && (
              <p className={styles.helper} style={{ marginTop: "0.65rem", lineHeight: 1.45 }}>
                {supportNote}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
