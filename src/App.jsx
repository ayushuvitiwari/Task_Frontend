import { useEffect, useState } from 'react';
import AdminPortal from './portals/admin/AdminPortal';
import ClientPortal from './portals/client/ClientPortal';
import PartnerPortal from './portals/partner/PartnerPortal';

function normalizePath(pathname) {
  if (pathname.startsWith('/admin')) return '/admin';
  if (pathname.startsWith('/client')) return '/client';
  if (pathname.startsWith('/partner')) return '/partner';
  return '/';
}

export default function App() {
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(path) {
    const target = normalizePath(path);
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setRoute(target);
  }

  if (route === '/admin') return <AdminPortal onSwitchPortal={navigate} />;
  if (route === '/client') return <ClientPortal onSwitchPortal={navigate} />;
  if (route === '/partner') return <PartnerPortal onSwitchPortal={navigate} />;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(145deg, #0f172a 0%, #1e293b 55%, #0c4a6e 100%)',
      color: '#ffffff',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      padding: '32px 20px'
    }}>
      <div style={{ maxWidth: 1120, margin: '0 auto', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 38 }}>
          <span className="badge badge-blue" style={{ fontSize: 12, padding: '6px 14px', marginBottom: 12 }}>
            GPS-Enabled E-Rickshaw Stepney Advertising Network
          </span>
          <h1 style={{ margin: '8px 0 10px', fontSize: 'clamp(32px, 5vw, 48px)', fontWeight: 800, letterSpacing: '-0.02em' }}>
            eVijay Ads
          </h1>
          <p style={{ margin: 0, fontSize: 17, color: '#cbd5e1' }}>
            Every Ride, A Moving Advertisement. Select your role-based portal below.
          </p>
        </div>

        <div className="grid-3" style={{ gap: 20 }}>
          <div className="card" style={{ background: '#ffffff', color: '#0f172a', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 24 }}>
            <div>
              <span className="badge badge-blue">Operations & Control</span>
              <h2 style={{ margin: '12px 0 8px', fontSize: 20 }}>Admin Web Dashboard</h2>
              <p style={{ fontSize: 13, color: '#475569', margin: '0 0 14px' }}>
                Manage multi-client accounts, campaigns, Stepney Cover creatives, partner approvals, one-active-ad assignments, live GPS fleet map, support queue, payouts & billing.
              </p>
              <ul style={{ margin: '0 0 18px', paddingLeft: 18, fontSize: 12, color: '#334155', lineHeight: 1.8 }}>
                <li>Role-based access (Super, Ops, Finance, Support)</li>
                <li>Optional 2FA & full audit trail</li>
                <li>Single active ad per vehicle enforcement</li>
              </ul>
            </div>
            <button type="button" className="btn btn-primary" style={{ width: '100%', padding: 11 }} onClick={() => navigate('/admin')}>
              Open Admin Dashboard →
            </button>
          </div>

          <div className="card" style={{ background: '#ffffff', color: '#0f172a', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 24 }}>
            <div>
              <span className="badge badge-green">Multi-Tenant Isolated</span>
              <h2 style={{ margin: '12px 0 8px', fontSize: 20 }}>Client / Advertiser Portal</h2>
              <p style={{ fontSize: 13, color: '#475569', margin: '0 0 14px' }}>
                Dedicated isolated workspace for each advertiser to track campaigns, inspect every assigned vehicle, view permitted GPS route history, and download invoices & reports.
              </p>
              <ul style={{ margin: '0 0 18px', paddingLeft: 18, fontSize: 12, color: '#334155', lineHeight: 1.8 }}>
                <li>Strict tenant data & API isolation</li>
                <li>Multiple portal users per client</li>
                <li>Permitted route map, gaps & CSV/Invoice exports</li>
              </ul>
            </div>
            <button type="button" className="btn btn-success" style={{ width: '100%', padding: 11 }} onClick={() => navigate('/client')}>
              Open Client Portal →
            </button>
          </div>

          <div className="card" style={{ background: '#ffffff', color: '#0f172a', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 24 }}>
            <div>
              <span className="badge badge-amber">Driver & Owner Experience</span>
              <h2 style={{ margin: '12px 0 8px', fontSize: 20 }}>Partner Mobile App</h2>
              <p style={{ fontSize: 13, color: '#475569', margin: '0 0 14px' }}>
                Simple 3-tab mobile app for E-Rickshaw drivers & owners: OTP/PIN login, GREEN running ad status, RED "I WANT AN AD" request button, GPS sharing & earnings ledger.
              </p>
              <ul style={{ margin: '0 0 18px', paddingLeft: 18, fontSize: 12, color: '#334155', lineHeight: 1.8 }}>
                <li>Self-registration & encrypted payout profile</li>
                <li>Consent-gated GPS + offline reconnect queue</li>
                <li>Support call, tickets & payout history</li>
              </ul>
            </div>
            <button type="button" className="btn btn-danger" style={{ width: '100%', padding: 11 }} onClick={() => navigate('/partner')}>
              Open Partner App →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
