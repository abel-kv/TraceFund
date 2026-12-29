'use client';

import { Card, CardContent } from '@/components/ui/Card/Card';
import { API_URL } from '@/lib/api';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface VendorProfile {
  id: number;
  business_name: string;
  category: string;
  approval_status?: string;
}

export default function ReceivePayment() {
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);

    fetch(`${API_URL}/vendors?user_id=${user.id}`)
      .then(r => r.json())
      .then((vendors: VendorProfile[]) => {
        if (vendors.length > 0) setVendor(vendors[0]);
      });
  }, [router]);

  useEffect(() => {
    const interval = setInterval(() => setPulse(p => !p), 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="tf-page" style={{ maxWidth: '640px' }}>
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Receive Payment</h1>
          <p className="tf-subtitle">Merchant terminal QR for category-verified TraceFund transfers</p>
        </div>
        {vendor && <span className="tf-pill tf-pill-cyan">{vendor.category} Terminal</span>}
      </div>

      <Card style={{ position: 'relative', overflow: 'hidden' }}>
        <CardContent style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.75rem', padding: '1rem 0' }}>
          {vendor ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', textAlign: 'center', maxWidth: '420px' }}>
              Show this QR code to beneficiaries to accept TraceFund tokens for <strong style={{ color: 'var(--text-primary)' }}>{vendor.category}</strong>.
            </p>
          ) : (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Register as a vendor first to receive payments.
            </p>
          )}

          <div style={{
            width: '260px', height: '260px', background: '#ffffff',
            borderRadius: '22px', display: 'flex', alignItems: 'center',
            justifyContent: 'center',
            boxShadow: pulse ? '0 0 36px rgba(0, 229, 255, 0.35)' : '0 0 18px rgba(0, 229, 255, 0.18)',
            transition: 'box-shadow 1s ease-in-out', padding: '1.25rem', position: 'relative'
          }}>
            <div style={{ position: 'absolute', top: '10px', left: '10px', width: '26px', height: '26px', borderTop: '4px solid #14532D', borderLeft: '4px solid #14532D', borderRadius: '8px 0 0 0' }} />
            <div style={{ position: 'absolute', top: '10px', right: '10px', width: '26px', height: '26px', borderTop: '4px solid #14532D', borderRight: '4px solid #14532D', borderRadius: '0 8px 0 0' }} />
            <div style={{ position: 'absolute', bottom: '10px', left: '10px', width: '26px', height: '26px', borderBottom: '4px solid #14532D', borderLeft: '4px solid #14532D', borderRadius: '0 0 0 8px' }} />
            <div style={{ position: 'absolute', bottom: '10px', right: '10px', width: '26px', height: '26px', borderBottom: '4px solid #14532D', borderRight: '4px solid #14532D', borderRadius: '0 0 8px 0' }} />

            <svg width="200" height="200" viewBox="0 0 200 200" style={{ fill: '#11181C' }}>
              <rect x="10" y="10" width="50" height="50" rx="8" />
              <rect x="20" y="20" width="30" height="30" fill="#fff" rx="4" />
              <rect x="25" y="25" width="20" height="20" rx="4" />
              <rect x="140" y="10" width="50" height="50" rx="8" />
              <rect x="150" y="20" width="30" height="30" fill="#fff" rx="4" />
              <rect x="155" y="25" width="20" height="20" rx="4" />
              <rect x="10" y="140" width="50" height="50" rx="8" />
              <rect x="20" y="150" width="30" height="30" fill="#fff" rx="4" />
              <rect x="25" y="155" width="20" height="20" rx="4" />
              <circle cx="90" cy="35" r="10" />
              <circle cx="115" cy="35" r="10" />
              <rect x="70" y="60" width="60" height="20" rx="10" />
              <circle cx="35" cy="90" r="10" />
              <rect x="70" y="90" width="120" height="20" rx="10" />
              <circle cx="35" cy="115" r="10" />
              <circle cx="175" cy="115" r="10" />
              <rect x="70" y="140" width="20" height="50" rx="10" />
              <circle cx="115" cy="165" r="10" />
              <rect x="140" y="140" width="50" height="20" rx="10" />
              <circle cx="175" cy="175" r="8" fill="#06b6d4" />
            </svg>
          </div>

          {vendor && (
            <div style={{ width: '100%', textAlign: 'center' }}>
              <span className="tf-kpi-label">Merchant Identifier</span>
              <div style={{
                marginTop: '0.5rem', padding: '0.9rem 1.25rem',
                background: '#F7F6F2', borderRadius: '12px',
                border: '1px solid #E4E2DC',
                fontSize: '1rem', fontWeight: 600, color: '#14532D',
              }}>
                {vendor.business_name} · ID #{vendor.id}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
