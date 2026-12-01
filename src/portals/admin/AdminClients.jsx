import { useCallback, useEffect, useState } from 'react';
import { apiRequest, fileToDataUrl, formatCurrency } from '../../lib/api';
import { ApprovalBadge } from '../../components/Badges';

export default function AdminClients() {
  const [clients, setClients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    company_name: '',
    brand_name: '',
    contact_person: '',
    mobile: '',
    email: '',
    billing_address: '',
    gstin: '',
    gps_detail_level: 'PRECISE',
    allow_campaign_creation: false,
    allow_assignment_requests: true,
    allow_support_requests: true,
    logo: '',
    owner_name: '',
    owner_email: '',
    owner_password: ''
  });

  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    client_role: 'VIEWER'
  });

  const loadClients = useCallback(async () => {
    try {
      const res = await apiRequest('ADMIN', `/api/admin/clients?search=${encodeURIComponent(search)}`);
      setClients(res.clients || []);
    } catch (err) {
      setError(err.message);
    }
  }, [search]);

  async function openClient(id) {
    try {
      const res = await apiRequest('ADMIN', `/api/admin/clients/${id}`);
      setSelected(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest('ADMIN', `/api/admin/clients?search=${encodeURIComponent(search)}`)
      .then((res) => { if (active) setClients(res.clients || []); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [search]);

  async function handleCreateClient(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const payload = {
        company_name: form.company_name,
        brand_name: form.brand_name || form.company_name,
        contact_person: form.contact_person,
        mobile: form.mobile,
        email: form.email,
        billing_address: form.billing_address,
        gstin: form.gstin,
        gps_detail_level: form.gps_detail_level,
        allow_campaign_creation: form.allow_campaign_creation,
        allow_assignment_requests: form.allow_assignment_requests,
        allow_support_requests: form.allow_support_requests,
        logo: form.logo || undefined,
        initial_user: form.owner_email ? {
          name: form.owner_name || form.contact_person,
          email: form.owner_email,
          mobile: form.mobile,
          password: form.owner_password || undefined,
          client_role: 'CLIENT_OWNER'
        } : undefined
      };
      const res = await apiRequest('ADMIN', '/api/admin/clients', { method: 'POST', body: payload });
      setMsg(`Created client ${res.client.client_code}${res.initial_user?.invite_token ? ` (Invite token: ${res.initial_user.invite_token})` : ''}`);
      setShowCreate(false);
      setForm({
        company_name: '', brand_name: '', contact_person: '', mobile: '', email: '',
        billing_address: '', gstin: '', gps_detail_level: 'PRECISE',
        allow_campaign_creation: false, allow_assignment_requests: true, allow_support_requests: true,
        logo: '', owner_name: '', owner_email: '', owner_password: ''
      });
      loadClients();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleStatus(client, newStatus) {
    try {
      await apiRequest('ADMIN', `/api/admin/clients/${client.id}`, {
        method: 'PATCH',
        body: { status: newStatus }
      });
      setMsg(`Client ${client.client_code} updated to ${newStatus}`);
      loadClients();
      if (selected?.client?.id === client.id) openClient(client.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateGpsPolicy(client, level) {
    try {
      await apiRequest('ADMIN', `/api/admin/clients/${client.id}`, {
        method: 'PATCH',
        body: { gps_detail_level: level }
      });
      setMsg(`GPS policy updated to ${level}`);
      openClient(client.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddClientUser(e) {
    e.preventDefault();
    if (!selected) return;
    setError('');
    try {
      const res = await apiRequest('ADMIN', `/api/admin/clients/${selected.client.id}/users`, {
        method: 'POST',
        body: userForm
      });
      setMsg(`Added client user ${res.user.name}${res.user.invite_token ? ` — Invite Token: ${res.user.invite_token}` : ''}`);
      setUserForm({ name: '', email: '', mobile: '', password: '', client_role: 'VIEWER' });
      openClient(selected.client.id);
      loadClients();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flex: 1 }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            placeholder="Search clients by company, code, contact..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Add New Client</button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Client ID</th>
              <th>Company / Brand</th>
              <th>Contact</th>
              <th>Status</th>
              <th>GPS Policy</th>
              <th>Campaigns</th>
              <th>Active Vehicles</th>
              <th>Users</th>
              <th>Outstanding</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.client_code}</strong></td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {c.logo_url && <img src={c.logo_url} alt="" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }} />}
                    <div>
                      <div style={{ fontWeight: 700 }}>{c.company_name}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>GSTIN: {c.gstin || 'N/A'}</div>
                    </div>
                  </div>
                </td>
                <td>{c.contact_person}<div style={{ fontSize: 11, color: '#64748b' }}>{c.email} · {c.mobile}</div></td>
                <td><ApprovalBadge status={c.status} /></td>
                <td><span className="badge badge-blue">{c.gps_detail_level}</span></td>
                <td>{c.active_campaign_count} / {c.campaign_count}</td>
                <td>{c.active_vehicle_count}</td>
                <td>{c.user_count}</td>
                <td>{formatCurrency(c.outstanding_balance)}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={() => openClient(c.id)}>Manage</button>
                    {c.status === 'ACTIVE' ? (
                      <button type="button" className="btn btn-sm" onClick={() => handleToggleStatus(c, 'SUSPENDED')}>Suspend</button>
                    ) : (
                      <button type="button" className="btn btn-sm btn-success" onClick={() => handleToggleStatus(c, 'ACTIVE')}>Activate</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h3 className="card-title" style={{ margin: 0 }}>{selected.client.company_name} ({selected.client.client_code})</h3>
              <div style={{ fontSize: 12, color: '#64748b' }}>{selected.client.billing_address} · GSTIN: {selected.client.gstin || 'N/A'}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={selected.client.gps_detail_level}
                onChange={(e) => handleUpdateGpsPolicy(selected.client, e.target.value)}
              >
                <option value="PRECISE">GPS: Precise Route</option>
                <option value="AREA_ONLY">GPS: Area/Zone Only</option>
                <option value="DISABLED">GPS: Disabled</option>
              </select>
              <button type="button" className="btn btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Client Portal Users ({selected.users.length})</h4>
              <div className="table-wrap" style={{ marginBottom: 12 }}>
                <table className="data-table">
                  <thead>
                    <tr><th>Name</th><th>Email / Mobile</th><th>Role</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {selected.users.map((u) => (
                      <tr key={u.id}>
                        <td>{u.name}</td>
                        <td>{u.email || u.mobile}{u.invite_token ? <div style={{ fontSize: 10, color: '#2563eb' }}>Invite: {u.invite_token.slice(0, 12)}...</div> : null}</td>
                        <td><span className="badge badge-blue">{u.client_role}</span></td>
                        <td><ApprovalBadge status={u.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={handleAddClientUser} style={{ background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Add / Invite Client Portal User</div>
                <div className="grid-2">
                  <div className="field"><label>Full Name</label><input className="input" required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} /></div>
                  <div className="field"><label>Role</label>
                    <select className="select" value={userForm.client_role} onChange={(e) => setUserForm({ ...userForm, client_role: e.target.value })}>
                      <option value="CLIENT_OWNER">Client Owner</option>
                      <option value="CAMPAIGN_MANAGER">Campaign Manager</option>
                      <option value="VIEWER">Reporting Viewer</option>
                    </select>
                  </div>
                  <div className="field"><label>Email</label><input className="input" type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} /></div>
                  <div className="field"><label>Password (leave blank for invite link)</label><input className="input" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} /></div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm">Add User to Client</button>
              </form>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Campaigns ({selected.campaigns.length}) & Billing ({selected.invoices.length})</h4>
              <div className="table-wrap" style={{ marginBottom: 12 }}>
                <table className="data-table">
                  <thead><tr><th>Campaign</th><th>City</th><th>Status</th><th>Active Vehicles</th></tr></thead>
                  <tbody>
                    {selected.campaigns.map((cm) => (
                      <tr key={cm.id}>
                        <td><strong>{cm.campaign_code}</strong> · {cm.name}</td>
                        <td>{cm.city}</td>
                        <td><ApprovalBadge status={cm.status} /></td>
                        <td>{cm.active_assignments}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Invoice</th><th>Total</th><th>Paid</th><th>Status</th></tr></thead>
                  <tbody>
                    {selected.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td><strong>{inv.invoice_number}</strong></td>
                        <td>{formatCurrency(inv.total_amount)}</td>
                        <td>{formatCurrency(inv.paid_amount)}</td>
                        <td><ApprovalBadge status={inv.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Create New Client Account</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowCreate(false)}>Close</button>
            </div>
            <form onSubmit={handleCreateClient}>
              <div className="grid-2">
                <div className="field"><label>Company Name *</label><input className="input" required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} /></div>
                <div className="field"><label>Brand Name</label><input className="input" value={form.brand_name} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} /></div>
                <div className="field"><label>Contact Person *</label><input className="input" required value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
                <div className="field"><label>Mobile *</label><input className="input" required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
                <div className="field"><label>Email *</label><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div className="field"><label>GSTIN (Optional)</label><input className="input" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></div>
              </div>
              <div className="field"><label>Billing Address</label><input className="input" value={form.billing_address} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} /></div>
              <div className="grid-2">
                <div className="field">
                  <label>Client GPS Detail Policy</label>
                  <select className="select" value={form.gps_detail_level} onChange={(e) => setForm({ ...form, gps_detail_level: e.target.value })}>
                    <option value="PRECISE">PRECISE (Permitted Route Coordinates)</option>
                    <option value="AREA_ONLY">AREA_ONLY (Operating Zone Only)</option>
                    <option value="DISABLED">DISABLED</option>
                  </select>
                </div>
                <div className="field">
                  <label>Client Logo</label>
                  <input className="input" type="file" accept="image/*" onChange={async (e) => {
                    if (e.target.files?.[0]) setForm({ ...form, logo: await fileToDataUrl(e.target.files[0]) });
                  }} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 14, fontSize: 12 }}>
                <label><input type="checkbox" checked={form.allow_campaign_creation} onChange={(e) => setForm({ ...form, allow_campaign_creation: e.target.checked })} /> Allow self-campaign creation</label>
                <label><input type="checkbox" checked={form.allow_support_requests} onChange={(e) => setForm({ ...form, allow_support_requests: e.target.checked })} /> Allow support requests</label>
              </div>
              <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '12px 0' }} />
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Initial Client Portal Owner Login</div>
              <div className="grid-3">
                <div className="field"><label>Owner Name</label><input className="input" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} /></div>
                <div className="field"><label>Login Email</label><input className="input" type="email" value={form.owner_email} onChange={(e) => setForm({ ...form, owner_email: e.target.value })} /></div>
                <div className="field"><label>Initial Password</label><input className="input" value={form.owner_password} onChange={(e) => setForm({ ...form, owner_password: e.target.value })} placeholder="Blank = invite token" /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Client</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
