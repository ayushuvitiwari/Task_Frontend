import { useCallback, useEffect, useState } from 'react';
import {
  apiRequest,
  apiUrl,
  clearStoredSession,
  formatCurrency,
  formatDate,
  formatDateTime,
  getStoredSession,
  saveStoredSession
} from '../../lib/api';
import { ApprovalBadge, AssignmentStatusBadge, GpsFreshnessBadge } from '../../components/Badges';
import RouteMap from '../../components/RouteMap';

export default function ClientPortal({ onSwitchPortal }) {
  const [session, setSession] = useState(() => getStoredSession('CLIENT'));
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState('home'); // home | campaigns | billing | requests
  const [homeData, setHomeData] = useState(null);
  const [campaignsData, setCampaignsData] = useState([]);
  const [billingData, setBillingData] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [dateFilter, setDateFilter] = useState({ start_date: '', end_date: '' });
  const [searchFilter, setSearchFilter] = useState({ campaign_id: '', city: '', area: '', status: '', search: '' });
  const [reqForm, setReqForm] = useState({ category: 'ASSIGNMENT_REQUEST', subject: '', description: '' });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadClientWorkspace = useCallback(async () => {
    if (!session) return;
    try {
      setError('');
      const [h, c, b, r] = await Promise.all([
        apiRequest('CLIENT', '/api/client/home'),
        apiRequest('CLIENT', `/api/client/campaigns?campaign_id=${encodeURIComponent(searchFilter.campaign_id)}&city=${encodeURIComponent(searchFilter.city)}&area=${encodeURIComponent(searchFilter.area)}&status=${encodeURIComponent(searchFilter.status)}&search=${encodeURIComponent(searchFilter.search)}`),
        apiRequest('CLIENT', '/api/client/billing'),
        apiRequest('CLIENT', '/api/client/requests')
      ]);
      setHomeData(h);
      setCampaignsData(c.campaigns || []);
      setBillingData(b);
      setTickets(r.tickets || []);
    } catch (err) {
      setError(err.message);
    }
  }, [session, searchFilter]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiRequest('CLIENT', '/api/client/home'),
      apiRequest('CLIENT', `/api/client/campaigns?campaign_id=${encodeURIComponent(searchFilter.campaign_id)}&city=${encodeURIComponent(searchFilter.city)}&area=${encodeURIComponent(searchFilter.area)}&status=${encodeURIComponent(searchFilter.status)}&search=${encodeURIComponent(searchFilter.search)}`),
      apiRequest('CLIENT', '/api/client/billing'),
      apiRequest('CLIENT', '/api/client/requests')
    ]).then(([h, c, b, r]) => {
      if (!active) return;
      setHomeData(h);
      setCampaignsData(c.campaigns || []);
      setBillingData(b);
      setTickets(r.tickets || []);
      setError('');
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [session, searchFilter]);

  async function openVehicleDetail(assignmentId, customDates = dateFilter) {
    try {
      setError('');
      const qs = new URLSearchParams();
      if (customDates.start_date) qs.set('start_date', customDates.start_date);
      if (customDates.end_date) qs.set('end_date', customDates.end_date);
      const res = await apiRequest('CLIENT', `/api/client/vehicles/${assignmentId}?${qs.toString()}`);
      setSelectedVehicle(res);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePasswordLogin(e) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiRequest(null, '/api/auth/client/login', {
        method: 'POST',
        body: { identifier, password },
        skipAuth: true
      });
      saveStoredSession('CLIENT', res);
      setSession(res);
    } catch (err) {
      setAuthError(err.message);
    }
  }

  async function handleLogout() {
    try { await apiRequest('CLIENT', '/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    clearStoredSession('CLIENT');
    setSession(null);
    setSelectedVehicle(null);
  }

  function triggerDownload(urlPath) {
    const token = getStoredSession('CLIENT')?.access_token;
    window.open(`${apiUrl(urlPath)}?token=${encodeURIComponent(token)}`, '_blank');
  }

  async function submitClientRequest(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('CLIENT', '/api/client/requests', { method: 'POST', body: reqForm });
      setMsg('Request submitted to eVijay Ads team.');
      setReqForm({ category: 'ASSIGNMENT_REQUEST', subject: '', description: '' });
      loadClientWorkspace();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!session) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'linear-gradient(135deg, #0c4a6e 0%, #1e3a8a 100%)' }}>
        <div className="card" style={{ maxWidth: 460, width: '100%', padding: 26 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span className="badge badge-blue">Client / Advertiser Portal</span>
            <button type="button" className="btn btn-sm" onClick={() => onSwitchPortal('/')}>All Portals</button>
          </div>
          <h2 style={{ margin: '0 0 4px' }}>Advertiser Workspace Login</h2>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748b' }}>Strict multi-tenant isolated campaign & GPS route tracking</p>

          {authError && <div className="alert-banner alert-error">{authError}</div>}

          <form onSubmit={handlePasswordLogin}>
            <div className="field"><label>Email or Mobile</label><input className="input" required placeholder="Enter client email or mobile" value={identifier} onChange={(e) => setIdentifier(e.target.value)} /></div>
            <div className="field"><label>Password</label><input className="input" type="password" required placeholder="Enter password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Sign In to Client Portal</button>
          </form>
        </div>
      </div>
    );
  }

  const user = session.user;
  const client = homeData?.client;
  const summary = homeData?.summary;

  return (
    <div className="portal-shell">
      <aside className="sidebar" style={{ background: '#0c2340' }}>
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {client?.logo_url && <img src={client.logo_url} alt="" style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }} />}
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#fff' }}>{client?.brand_name || user?.client_name}</div>
              <div style={{ fontSize: 11, color: '#93c5fd' }}>{user?.client_code} • Advertiser Portal</div>
            </div>
          </div>
        </div>
        <div className="sidebar-nav">
          <button type="button" className={`nav-item ${tab === 'home' ? 'active' : ''}`} onClick={() => { setTab('home'); setSelectedVehicle(null); }}>Home Overview</button>
          <button type="button" className={`nav-item ${tab === 'campaigns' ? 'active' : ''}`} onClick={() => setTab('campaigns')}>Campaigns & Vehicles</button>
          <button type="button" className={`nav-item ${tab === 'billing' ? 'active' : ''}`} onClick={() => { setTab('billing'); setSelectedVehicle(null); }}>Billing & Invoices</button>
          {user?.client_settings?.allow_support_requests && (
            <button type="button" className={`nav-item ${tab === 'requests' ? 'active' : ''}`} onClick={() => { setTab('requests'); setSelectedVehicle(null); }}>Requests & Support</button>
          )}
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12, marginTop: 12, fontSize: 12 }}>
          <div style={{ fontWeight: 700, color: '#fff' }}>{user?.name}</div>
          <div style={{ color: '#93c5fd', marginBottom: 8 }}>{user?.client_role}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => onSwitchPortal('/')}>Portals</button>
            <button type="button" className="btn btn-sm btn-danger" onClick={handleLogout}>Logout</button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <strong style={{ fontSize: 15 }}>{client?.company_name || 'Advertiser Workspace'}</strong>
            <span className="badge badge-blue" style={{ marginLeft: 10 }}>GPS Policy: {client?.gps_detail_level}</span>
          </div>
          <div style={{ fontSize: 12, color: '#64748b' }}>Tenant Isolated Workspace • eVijay Ads</div>
        </header>

        <div className="content-pad">
          {error && <div className="alert-banner alert-error">{error}</div>}
          {msg && <div className="alert-banner alert-success">{msg}</div>}

          {tab === 'home' && summary && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="grid-4">
                <div className="stat-card"><div className="stat-label">Active Campaigns</div><div className="stat-value">{summary.active_campaigns}</div><div className="stat-sub">{summary.total_campaigns} total campaigns</div></div>
                <div className="stat-card"><div className="stat-label">Assigned Vehicles</div><div className="stat-value">{summary.assigned_vehicles}</div><div className="stat-sub">All assigned vehicles listed</div></div>
                <div className="stat-card"><div className="stat-label">Running vs Stopped Ads</div><div className="stat-value" style={{ color: '#15803d' }}>{summary.running_ads} Running</div><div className="stat-sub">{summary.stopped_ads} stopped / paused</div></div>
                <div className="stat-card"><div className="stat-label">Billing Balance</div><div className="stat-value">{formatCurrency(summary.outstanding_balance)}</div><div className="stat-sub">Invoiced: {formatCurrency(summary.total_invoiced)} · Paid: {formatCurrency(summary.total_paid)}</div></div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3 className="card-title">Your Campaigns & Downloadable Reports</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Campaign</th><th>Dates</th><th>Vehicles</th><th>Status</th><th>Report</th></tr></thead>
                      <tbody>
                        {homeData.campaigns.map((c) => (
                          <tr key={c.id}>
                            <td><strong>{c.name}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{c.campaign_code} · {c.city}</div></td>
                            <td style={{ fontSize: 12 }}>{formatDate(c.start_date)} → {formatDate(c.end_date)}</td>
                            <td>{c.running_ads} / {c.assigned_vehicles}</td>
                            <td><ApprovalBadge status={c.status} /></td>
                            <td>
                              <button type="button" className="btn btn-sm" onClick={() => triggerDownload(`/api/client/campaigns/${c.id}/report`)}>
                                Download CSV
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <h3 className="card-title">Recent Vehicle Ad Activity</h3>
                  {homeData.recent_activity.map((act) => (
                    <div key={act.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <strong>{act.masked_identifier}</strong> · {act.campaign_name}
                        <div style={{ color: '#64748b' }}>{act.old_status || 'NEW'} → <strong>{act.new_status}</strong> {act.reason ? `(${act.reason})` : ''}</div>
                      </div>
                      <span style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{formatDateTime(act.changed_at)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'campaigns' && !selectedVehicle && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ maxWidth: 260 }}
                  placeholder="Search vehicle ID, zone..."
                  value={searchFilter.search}
                  onChange={(e) => setSearchFilter({ ...searchFilter, search: e.target.value })}
                />
                <input
                  className="input"
                  style={{ maxWidth: 160 }}
                  placeholder="Filter area..."
                  value={searchFilter.area}
                  onChange={(e) => setSearchFilter({ ...searchFilter, area: e.target.value })}
                />
                <select className="select" style={{ width: 'auto' }} value={searchFilter.status} onChange={(e) => setSearchFilter({ ...searchFilter, status: e.target.value })}>
                  <option value="">All Campaign Status</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>

              {campaignsData.map((camp) => (
                <div key={camp.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h3 className="card-title" style={{ margin: 0 }}>{camp.name} ({camp.campaign_code})</h3>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {camp.city} · {camp.target_areas} · {formatDate(camp.start_date)} to {formatDate(camp.end_date)} ·{' '}
                        <strong>Showing all {camp.vehicles.length} assigned vehicles</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <ApprovalBadge status={camp.status} />
                      <button type="button" className="btn btn-sm" onClick={() => triggerDownload(`/api/client/campaigns/${camp.id}/report`)}>Export CSV</button>
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Vehicle Identifier</th>
                          <th>Zone</th>
                          <th>Ad Status</th>
                          <th>Ad Dates</th>
                          <th>Active Days</th>
                          <th>Cover Verified</th>
                          <th>GPS Freshness & Last Update</th>
                          <th>Inspect</th>
                        </tr>
                      </thead>
                      <tbody>
                        {camp.vehicles.map((v, idx) => (
                          <tr key={v.assignment_id}>
                            <td>{idx + 1}</td>
                            <td><strong>{v.masked_identifier}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{v.creative_title}</div></td>
                            <td>{v.operating_zone || v.city}</td>
                            <td><AssignmentStatusBadge status={v.status} /></td>
                            <td style={{ fontSize: 12 }}>{formatDate(v.start_at)} → {formatDate(v.actual_end_at || v.planned_end_at)}</td>
                            <td><strong>{v.active_days}</strong> days</td>
                            <td>{v.physical_verified ? <span className="badge badge-green">Verified</span> : <span className="badge badge-amber">Pending</span>}</td>
                            <td>
                              <GpsFreshnessBadge freshness={v.gps_freshness} />
                              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{formatDateTime(v.last_gps_at)}</div>
                            </td>
                            <td>
                              <button type="button" className="btn btn-sm btn-primary" onClick={() => openVehicleDetail(v.assignment_id)}>
                                Route & Timeline
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'campaigns' && selectedVehicle && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <button type="button" className="btn btn-sm" style={{ marginBottom: 6 }} onClick={() => setSelectedVehicle(null)}>← Back to All Vehicles</button>
                  <h3 className="card-title" style={{ margin: 0 }}>
                    {selectedVehicle.vehicle_assignment.masked_identifier} · {selectedVehicle.vehicle_assignment.campaign_name}
                  </h3>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    Active Days: <strong>{selectedVehicle.vehicle_assignment.active_days}</strong> ·{' '}
                    Permitted Route Window: {formatDate(selectedVehicle.gps_policy.permitted_from)} → {formatDate(selectedVehicle.gps_policy.permitted_to)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <AssignmentStatusBadge status={selectedVehicle.vehicle_assignment.status} />
                  <GpsFreshnessBadge freshness={selectedVehicle.vehicle_assignment.gps_freshness} />
                </div>
              </div>

              <div className="alert-banner alert-info" style={{ margin: 0 }}>
                <strong>Privacy & Verification Notice:</strong> {selectedVehicle.gps_policy.privacy_notice} (GPS Detail Level: <strong>{selectedVehicle.gps_policy.detail_level}</strong>)
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <h4 className="card-title" style={{ margin: 0 }}>Permitted Route History ({selectedVehicle.route_points.length} points)</h4>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="date" className="input" style={{ width: 'auto' }} value={dateFilter.start_date} onChange={(e) => setDateFilter({ ...dateFilter, start_date: e.target.value })} />
                    <input type="date" className="input" style={{ width: 'auto' }} value={dateFilter.end_date} onChange={(e) => setDateFilter({ ...dateFilter, end_date: e.target.value })} />
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => openVehicleDetail(selectedVehicle.vehicle_assignment.assignment_id, dateFilter)}>Filter Dates</button>
                  </div>
                </div>
                <RouteMap
                  vehicles={selectedVehicle.vehicle_assignment.latest_location ? [{
                    id: selectedVehicle.vehicle_assignment.vehicle_id,
                    vehicle_code: selectedVehicle.vehicle_assignment.vehicle_code,
                    operating_zone: selectedVehicle.vehicle_assignment.operating_zone,
                    last_gps_lat: selectedVehicle.vehicle_assignment.latest_location.latitude,
                    last_gps_lng: selectedVehicle.vehicle_assignment.latest_location.longitude,
                    last_gps_at: selectedVehicle.vehicle_assignment.gps_freshness?.last_gps_at,
                    gps_freshness: selectedVehicle.vehicle_assignment.gps_freshness
                  }] : []}
                  routePoints={selectedVehicle.route_points}
                  gaps={selectedVehicle.tracking_gaps}
                  gpsDetailLevel={selectedVehicle.gps_policy.detail_level}
                  height={360}
                />
              </div>

              <div className="grid-2">
                <div className="card">
                  <h4 className="card-title">Assignment Status Timeline</h4>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Status Change</th><th>Reason</th><th>Timestamp</th></tr></thead>
                      <tbody>
                        {selectedVehicle.timeline.map((t) => (
                          <tr key={t.id}>
                            <td>{t.old_status || 'NEW'} → <strong>{t.new_status}</strong></td>
                            <td>{t.reason}</td>
                            <td style={{ fontSize: 12 }}>{formatDateTime(t.changed_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <h4 className="card-title">Stepney Cover Installation Evidence</h4>
                  {selectedVehicle.verifications.length === 0 ? (
                    <div style={{ color: '#64748b', fontSize: 13 }}>Installation photo evidence pending.</div>
                  ) : (
                    selectedVehicle.verifications.map((ver) => (
                      <div key={ver.id} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                        {ver.photo_url && <img src={ver.photo_url} alt="" style={{ width: 72, height: 72, borderRadius: 10, objectFit: 'cover' }} />}
                        <div style={{ fontSize: 12 }}>
                          <strong>{ver.verification_type}</strong> · {formatDateTime(ver.verified_at)}
                          <div>{ver.notes}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'billing' && billingData && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="alert-banner alert-info" style={{ margin: 0 }}>
                Client billing records are read-only. Download invoices and campaign reports below.
              </div>
              <div className="card">
                <h3 className="card-title">Invoices</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Invoice #</th><th>Campaign</th><th>Subtotal</th><th>GST</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Status</th><th>Download</th></tr></thead>
                    <tbody>
                      {billingData.invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td><strong>{inv.invoice_number}</strong></td>
                          <td>{inv.campaign_name}</td>
                          <td>{formatCurrency(inv.subtotal_amount)}</td>
                          <td>{formatCurrency(inv.tax_amount)} ({inv.tax_percent}%)</td>
                          <td><strong>{formatCurrency(inv.total_amount)}</strong></td>
                          <td>{formatCurrency(inv.paid_amount)}</td>
                          <td><strong>{formatCurrency(inv.outstanding_balance)}</strong></td>
                          <td><ApprovalBadge status={inv.status} /></td>
                          <td><button type="button" className="btn btn-sm" onClick={() => triggerDownload(`/api/client/invoices/${inv.id}/download`)}>Invoice HTML</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <h3 className="card-title">Payment Receipts</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Receipt #</th><th>Invoice #</th><th>Amount</th><th>Method</th><th>Transaction Ref</th><th>Received At</th></tr></thead>
                    <tbody>
                      {billingData.receipts.map((r) => (
                        <tr key={r.id}>
                          <td><strong>{r.receipt_number}</strong></td><td>{r.invoice_number}</td><td>{formatCurrency(r.amount)}</td>
                          <td>{r.payment_method}</td><td>{r.transaction_reference}</td><td>{formatDateTime(r.received_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'requests' && (
            <div className="grid-2">
              <div className="card">
                <h3 className="card-title">Submit Campaign / Support Request</h3>
                <form onSubmit={submitClientRequest}>
                  <div className="field">
                    <label>Request Type</label>
                    <select className="select" value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })}>
                      <option value="ASSIGNMENT_REQUEST">Request More Vehicles / Assignment</option>
                      <option value="DAMAGED_COVER">Report Cover Issue</option>
                      <option value="PAYMENT_QUERY">Billing / Invoice Query</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div className="field"><label>Subject *</label><input className="input" required value={reqForm.subject} onChange={(e) => setReqForm({ ...reqForm, subject: e.target.value })} /></div>
                  <div className="field"><label>Details</label><textarea className="textarea" rows={3} value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} /></div>
                  <button type="submit" className="btn btn-primary">Send Request</button>
                </form>
              </div>
              <div className="card">
                <h3 className="card-title">Your Request History</h3>
                {tickets.map((t) => (
                  <div key={t.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{t.ticket_code} · {t.subject}</strong>
                      <ApprovalBadge status={t.status} />
                    </div>
                    <div style={{ color: '#64748b', fontSize: 12 }}>{t.resolution_notes || t.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
