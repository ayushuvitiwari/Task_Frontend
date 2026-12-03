import { useState } from 'react';
import { apiRequest, clearStoredSession, getStoredSession, saveStoredSession } from '../../lib/api';
import AdminOverview from './AdminOverview';
import AdminClients from './AdminClients';
import AdminCampaigns from './AdminCampaigns';
import AdminPartnersVehicles from './AdminPartnersVehicles';
import AdminAssignments from './AdminAssignments';
import AdminPricing from './AdminPricing';
import { AdminFinance, AdminSettingsAudit, AdminSupport } from './AdminFinanceSupport';

export default function AdminPortal({ onSwitchPortal }) {
  const [session, setSession] = useState(() => getStoredSession('ADMIN'));
  const [activeTab, setActiveTab] = useState('overview');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [twoFaChallenge, setTwoFaChallenge] = useState(null);
  const [twoFaOtp, setTwoFaOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest(null, '/api/auth/admin/login', {
        method: 'POST',
        body: { identifier, password },
        skipAuth: true
      });
      if (res.requires_2fa) {
        setTwoFaChallenge(res);
        setTwoFaOtp(res.demo_otp || '');
      } else {
        saveStoredSession('ADMIN', res);
        setSession(res);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2FA(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest(null, '/api/auth/admin/verify-2fa', {
        method: 'POST',
        body: { challenge_token: twoFaChallenge.challenge_token, otp_code: twoFaOtp },
        skipAuth: true
      });
      saveStoredSession('ADMIN', res);
      setSession(res);
      setTwoFaChallenge(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('ADMIN', '/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    clearStoredSession('ADMIN');
    setSession(null);
  }

  if (!session) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: '#0f172a' }}>
        <div className="card" style={{ maxWidth: 440, width: '100%', padding: 26 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span className="badge badge-blue">Admin Web Dashboard</span>
            <button type="button" className="btn btn-sm" onClick={() => onSwitchPortal('/')}>All Portals</button>
          </div>
          <h2 style={{ margin: '0 0 4px' }}>eVijay Ads Admin Login</h2>
          <p style={{ margin: '0 0 18px', fontSize: 13, color: '#64748b' }}>Super Admin, Operations, Finance & Support Staff access</p>

          {error && <div className="alert-banner alert-error">{error}</div>}

          {!twoFaChallenge ? (
            <form onSubmit={handleLogin}>
              <div className="field">
                <label>Email or Mobile</label>
                <input className="input" required placeholder="Enter admin email or mobile" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
              </div>
              <div className="field">
                <label>Password</label>
                <input className="input" type="password" required placeholder="Enter password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In to Admin Portal'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify2FA}>
              <div className="alert-banner alert-info">
                2FA OTP required. {twoFaChallenge.demo_otp ? `Demo OTP: ${twoFaChallenge.demo_otp}` : ''}
              </div>
              <div className="field">
                <label>6-Digit Verification Code</label>
                <input className="input" required value={twoFaOtp} onChange={(e) => setTwoFaOtp(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Verify 2FA & Enter</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const user = session.user;
  const perms = new Set(user?.permissions || []);
  const isSuper = user?.role_code === 'SUPER_ADMIN';
  const can = (p) => isSuper || perms.has(p);

  const navItems = [
    { id: 'overview', label: 'Overview & Alerts', show: can('admin:overview') },
    { id: 'clients', label: 'Clients & Users', show: can('clients:read') },
    { id: 'campaigns', label: 'Campaigns & Creatives', show: can('campaigns:read') },
    { id: 'partners', label: 'Partners & Onboarding', show: can('partners:read') },
    { id: 'vehicles', label: 'Fleet & GPS Map', show: can('vehicles:read') },
    { id: 'pricing', label: 'City Pricing & Spaces', show: can('campaigns:read') },
    { id: 'assignments', label: 'Ad Assignments', show: can('assignments:read') },
    { id: 'support', label: 'Support & Ad Requests', show: can('support:read') },
    { id: 'finance', label: 'Earnings & Billing', show: can('finance:read') },
    { id: 'settings', label: 'Staff, Settings & Audit', show: isSuper }
  ].filter((n) => n.show);

  return (
    <div className="portal-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>eVijay Ads</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>Admin Operations Platform</div>
        </div>
        <div className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12, marginTop: 12, fontSize: 12 }}>
          <div style={{ fontWeight: 700, color: '#fff' }}>{user?.name}</div>
          <div style={{ color: '#94a3b8', marginBottom: 8 }}>{user?.role_display_name}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => onSwitchPortal('/')}>Portals</button>
            <button type="button" className="btn btn-sm btn-danger" onClick={handleLogout}>Logout</button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <strong style={{ fontSize: 15 }}>{navItems.find((i) => i.id === activeTab)?.label || 'Admin Dashboard'}</strong>
            <span style={{ marginLeft: 10, fontSize: 12, color: '#64748b' }}>Every Ride, A Moving Advertisement.</span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="badge badge-blue">{user?.role_code}</span>
          </div>
        </header>
        <div className="content-pad">
          {activeTab === 'overview' && <AdminOverview onNavigate={setActiveTab} />}
          {activeTab === 'clients' && <AdminClients />}
          {activeTab === 'campaigns' && <AdminCampaigns />}
          {activeTab === 'partners' && <AdminPartnersVehicles mode="partners" />}
          {activeTab === 'vehicles' && <AdminPartnersVehicles mode="vehicles" />}
          {activeTab === 'pricing' && <AdminPricing />}
          {activeTab === 'assignments' && <AdminAssignments />}
          {activeTab === 'support' && <AdminSupport />}
          {activeTab === 'finance' && <AdminFinance />}
          {activeTab === 'settings' && <AdminSettingsAudit />}
        </div>
      </main>
    </div>
  );
}
