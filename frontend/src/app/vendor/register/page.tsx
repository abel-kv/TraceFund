'use client';

import { useState, useEffect } from 'react';
import { API_URL } from '@/lib/api';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './page.module.css';

interface FundType {
  id: number;
  name: string;
}

const DRAFT_KEY = 'tracefund_vendor_reg_draft';

export default function VendorRegistration() {
  const router = useRouter();
  const [userId, setUserId] = useState<number | null>(null);
  const [categories, setCategories] = useState<string[]>(['Food', 'Medicine', 'Education']);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('');
  const [taxId, setTaxId] = useState('');
  const [website, setWebsite] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [zip, setZip] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [signerName, setSignerName] = useState('');
  const [licenseFile, setLicenseFile] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [helpNote, setHelpNote] = useState('');

  useEffect(() => {
    const raw = localStorage.getItem('user');
    if (!raw) {
      router.push('/login');
      return;
    }
    const user = JSON.parse(raw);
    setUserId(user.id);
    setContactName(user.name || '');
    setContactEmail(user.email || '');

    fetch(`${API_URL}/fund-types`)
      .then((r) => (r.ok ? r.json() : []))
      .then((fts: FundType[]) => {
        if (Array.isArray(fts) && fts.length > 0) {
          setCategories(fts.map((f) => f.name));
        }
      })
      .catch(() => {});

    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const d = JSON.parse(saved);
        if (d.businessName) setBusinessName(d.businessName);
        if (d.category) setCategory(d.category);
        if (d.taxId) setTaxId(d.taxId);
        if (d.website) setWebsite(d.website);
        if (d.street) setStreet(d.street);
        if (d.city) setCity(d.city);
        if (d.zip) setZip(d.zip);
        if (d.contactName) setContactName(d.contactName);
        if (d.contactEmail) setContactEmail(d.contactEmail);
        if (d.signerName) setSignerName(d.signerName);
        if (d.licenseFile) setLicenseFile(d.licenseFile);
      }
    } catch {
      // ignore invalid draft
    }
  }, [router]);

  function handleSaveDraft() {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        businessName,
        category,
        taxId,
        website,
        street,
        city,
        zip,
        contactName,
        contactEmail,
        signerName,
        licenseFile,
      })
    );
    setFeedback({ type: 'success', text: 'Draft saved locally.' });
  }

  function handleNextFromStep1(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!businessName.trim() || !category) {
      setFeedback({ type: 'error', text: 'Legal Business Name and Restricted Category are required.' });
      return;
    }
    setStep(2);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!businessName.trim() || !category) {
      setFeedback({ type: 'error', text: 'Please complete Business Name and Restricted Category.' });
      setStep(1);
      return;
    }
    setIsSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          business_name: businessName.trim(),
          category,
        }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (res.ok) {
        localStorage.removeItem(DRAFT_KEY);
        if (contactEmail) {
          localStorage.setItem(`vendor_email_${data.id}`, contactEmail);
        }
        setFeedback({
          type: 'success',
          text: `Vendor "${data.business_name}" registered! Status: ${data.approval_status}. Redirecting...`,
        });
        setTimeout(() => router.push('/vendor'), 900);
      } else {
        setFeedback({ type: 'error', text: data.detail || 'Registration failed' });
      }
    } catch {
      setIsSubmitting(false);
      setFeedback({ type: 'error', text: 'Network error. Is the backend running?' });
    }
  }

  const stepLabel =
    step === 1
      ? 'Step 1 of 3: Business & Classification'
      : step === 2
      ? 'Step 2 of 3: Documents & Verification'
      : 'Step 3 of 3: Review & Submit';

  const hasName = businessName.trim().length > 1;
  const hasCategory = Boolean(category);
  const hasTaxOrDoc = taxId.trim().length > 0 || licenseFile.length > 0;
  const hasSigner = contactName.trim().length > 0 || signerName.trim().length > 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>Vendor Registration</h1>
          <div className={styles.subtitleRow}>
            <p className={styles.subtitle}>
              Submit your merchant profile for government category verification
            </p>
            <span className={styles.kycPill}>KYC Onboarding</span>
          </div>
        </div>
        <span className={styles.stepCounter}>{stepLabel}</span>
      </div>

      {/* Stepper */}
      <div className={styles.stepperBar}>
        <button
          type="button"
          className={`${styles.stepBtn} ${step === 1 ? styles.stepBtnActive : step > 1 ? styles.stepBtnDone : ''}`}
          onClick={() => setStep(1)}
        >
          1. Business Details {step === 1 ? '(Active)' : ''}
        </button>
        <span className={styles.stepArrow}>→</span>
        <button
          type="button"
          className={`${styles.stepBtn} ${step === 2 ? styles.stepBtnActive : step > 2 ? styles.stepBtnDone : ''}`}
          onClick={() => hasName && hasCategory && setStep(2)}
        >
          2. Documents &amp; Verification {step === 2 ? '(Active)' : ''}
        </button>
        <span className={styles.stepArrow}>→</span>
        <button
          type="button"
          className={`${styles.stepBtn} ${step === 3 ? styles.stepBtnActive : ''}`}
          onClick={() => hasName && hasCategory && setStep(3)}
        >
          3. Review &amp; Submit {step === 3 ? '(Active)' : ''}
        </button>
      </div>

      <div className={styles.grid}>
        {/* Left Main Form Card */}
        <section className={styles.glassCard}>
          {step === 1 && (
            <>
              <h2 className={styles.cardTitle}>Business Details</h2>
              <form onSubmit={handleNextFromStep1} className={styles.form}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="legal-business-name" className={styles.label}>
                    Legal Business Name
                  </label>
                  <div className={styles.inputWrap}>
                    <input
                      id="legal-business-name"
                      className={styles.input}
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Enter your registered business name (e.g. National Bookstore Ltd.)"
                      required
                    />
                    {hasName && (
                      <span className={styles.validIcon} title="Valid business name">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <circle cx="12" cy="12" r="10" />
                          <path d="m9 12 2 2 4-4" />
                        </svg>
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="restricted-category" className={styles.label}>
                    Restricted Category
                  </label>
                  <span className={styles.helper}>
                    Select the category of goods you sell (Required for government compliance check)
                  </span>
                  <select
                    id="restricted-category"
                    className="tf-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Select business category...
                    </option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.row2}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="tax-id" className={styles.label}>
                      Tax ID / Business Registration Number (GST/TIN)
                    </label>
                    <input
                      id="tax-id"
                      className={styles.input}
                      type="text"
                      value={taxId}
                      onChange={(e) => setTaxId(e.target.value)}
                      placeholder="Enter registration number"
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="business-website" className={styles.label}>
                      Business Website / Storefront URL (Optional)
                    </label>
                    <input
                      id="business-website"
                      className={styles.input}
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://yourbusiness.com"
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Registered Business Address</label>
                  <div className={styles.row3}>
                    <input
                      className={styles.input}
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Street / Business Address"
                    />
                    <input
                      className={styles.input}
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                    />
                    <input
                      className={styles.input}
                      type="text"
                      value={zip}
                      onChange={(e) => setZip(e.target.value)}
                      placeholder="PIN / ZIP"
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Primary Business Contact</label>
                  <div className={styles.row2}>
                    <input
                      className={styles.input}
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Primary Name"
                    />
                    <input
                      className={styles.input}
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="email@tracefund.gov"
                    />
                  </div>
                </div>

                <div className={styles.actionsRow}>
                  <button type="submit" className={styles.primaryBtn}>
                    Save &amp; Continue
                  </button>
                  <button type="button" className={styles.secondaryBtn} onClick={handleSaveDraft}>
                    Save Draft
                  </button>
                </div>
              </form>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className={styles.cardTitle}>Documents &amp; Verification</h2>
              <div className={styles.form}>
                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Upload Business Registration / Trade License</label>
                  <label className={styles.dropzone}>
                    <div className={styles.dropzoneIcon}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 500, color: '#e4e4e7' }}>
                        {licenseFile ? `Attached: ${licenseFile}` : 'Select registration / Trade License'}
                      </div>
                      <div className={styles.helper}>Supports PDF, JPEG, PNG · Max 10MB</div>
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      style={{ display: 'none' }}
                      onChange={(e) => setLicenseFile(e.target.files?.[0]?.name || '')}
                    />
                  </label>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="signer-name" className={styles.label}>
                    Authorized Signer Name &amp; Designation
                  </label>
                  <input
                    id="signer-name"
                    className={styles.input}
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar, Managing Partner"
                  />
                </div>

                <div className={styles.actionsRow}>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setStep(1)}>
                    Back
                  </button>
                  <button type="button" className={styles.primaryBtn} onClick={() => setStep(3)}>
                    Save &amp; Continue
                  </button>
                  <button type="button" className={styles.secondaryBtn} onClick={handleSaveDraft}>
                    Save Draft
                  </button>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className={styles.cardTitle}>Review &amp; Submit</h2>
              <form onSubmit={handleRegister} className={styles.form}>
                <div className={styles.reviewGrid}>
                  <div>
                    <div className={styles.reviewLabel}>Legal Business Name</div>
                    <div className={styles.reviewValue}>{businessName || '—'}</div>
                  </div>
                  <div>
                    <div className={styles.reviewLabel}>Restricted Category</div>
                    <div className={styles.reviewValue} style={{ color: '#38bdf8' }}>{category || '—'}</div>
                  </div>
                  <div>
                    <div className={styles.reviewLabel}>Tax / Registration ID</div>
                    <div className={styles.reviewValue}>{taxId || 'Not provided'}</div>
                  </div>
                  <div>
                    <div className={styles.reviewLabel}>Primary Contact</div>
                    <div className={styles.reviewValue}>{contactName || contactEmail || '—'}</div>
                  </div>
                  <div>
                    <div className={styles.reviewLabel}>Business Address</div>
                    <div className={styles.reviewValue}>
                      {[street, city, zip].filter(Boolean).join(', ') || 'Not provided'}
                    </div>
                  </div>
                  <div>
                    <div className={styles.reviewLabel}>Trade License</div>
                    <div className={styles.reviewValue}>{licenseFile || 'Not attached'}</div>
                  </div>
                </div>

                <p className={styles.infoText}>
                  Once submitted, your merchant profile enters <strong>pending</strong> status until a Government Administrator approves it for {category || 'your selected'} token acceptance.
                </p>

                <div className={styles.actionsRow}>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setStep(2)}>
                    Back
                  </button>
                  <button type="submit" className={styles.primaryBtn} disabled={isSubmitting || !userId}>
                    {isSubmitting ? 'Submitting Registration...' : 'Submit Registration'}
                  </button>
                </div>
              </form>
            </>
          )}

          {feedback && (
            <div
              className={`${styles.feedback} ${
                feedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess
              }`}
            >
              {feedback.text}
            </div>
          )}
        </section>

        {/* Right Sidebar Cards */}
        <aside className={styles.rightCol}>
          <section className={styles.glassCard}>
            <h3 className={styles.cardTitle}>Registration Checklist</h3>
            <div className={styles.checklist}>
              <div className={styles.checkItem}>
                {hasName ? (
                  <svg className={styles.checkDone} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <span className={styles.checkPending} />
                )}
                <span>Valid business entity name</span>
              </div>
              <div className={styles.checkItem}>
                {hasCategory ? (
                  <svg className={styles.checkDone} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <span className={styles.checkPending} />
                )}
                <span>Government classification selected</span>
              </div>
              <div className={styles.checkItem}>
                {hasTaxOrDoc ? (
                  <svg className={styles.checkDone} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <span className={styles.checkPending} />
                )}
                <span>Tax ID / Trade license uploaded</span>
              </div>
              <div className={styles.checkItem}>
                {hasSigner ? (
                  <svg className={styles.checkDone} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <span className={styles.checkPending} />
                )}
                <span>Authorized signer details</span>
              </div>
            </div>
          </section>

          <section className={styles.glassCard}>
            <h3 className={styles.cardTitle}>Why Category Verification Matters</h3>
            <p className={styles.infoText}>
              TraceFund smart contracts enforce purpose-bound spending. Vendors can only receive tokens from beneficiaries whose fund category matches their verified classification.
            </p>
            <div className={styles.catTags}>
              {categories.map((cat) => (
                <span key={cat} className={styles.catTag}>
                  {cat}
                </span>
              ))}
            </div>
          </section>

          <section className={styles.glassCard}>
            <h3 className={styles.cardTitle}>Need Assistance?</h3>
            <div className={styles.helpLinks}>
              <button
                type="button"
                className={styles.helpLink}
                onClick={() =>
                  setHelpNote('KYC requires your legal business name and matching fund category. Government admins review pending requests.')
                }
              >
                KYC Guidelines
              </button>
              <button
                type="button"
                className={styles.helpLink}
                onClick={() =>
                  setHelpNote(`Permitted categories: ${categories.join(', ')}.`)
                }
              >
                Permitted Categories List
              </button>
              <Link href="/vendor/settings" className={styles.helpLink}>
                Vendor Settings &amp; Support
              </Link>
            </div>
            {helpNote && (
              <p className={styles.infoText} style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                {helpNote}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
