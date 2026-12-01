import { useCallback, useEffect, useState } from 'react';
import { apiRequest, fileToDataUrl, formatCurrency, formatDate } from '../../lib/api';
import { ApprovalBadge } from '../../components/Badges';

export default function AdminCampaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [clients, setClients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    client_id: '',
    name: '',
    objective: '',
    city: 'Lucknow',
    target_areas: '',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    target_vehicle_capacity: 15,
    billing_model: 'PER_VEHICLE_PER_DAY',
    client_billing_rate: 180,
    campaign_budget: 81000,
    default_partner_daily_rate: 75,
    creative_title: '',
    creative_artwork: '',
    cover_size: '12-inch Rear Stepney Cover',
    material: 'Weatherproof Vinyl Flex',
    print_vendor: ''
  });

  const [creativeForm, setCreativeForm] = useState({
    title: '',
    version: 'v1.0',
    artwork: '',
    cover_size: '12-inch Rear Stepney Cover',
    material: 'Weatherproof Vinyl Flex',
    print_vendor: '',
    production_batch: '',
    installation_notes: ''
  });

  const loadAll = useCallback(async () => {
    try {
      const [cm, cl] = await Promise.all([
        apiRequest('ADMIN', '/api/admin/campaigns'),
        apiRequest('ADMIN', '/api/admin/clients')
      ]);
      setCampaigns(cm.campaigns || []);
      setClients(cl.clients || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  async function openCampaign(id) {
    try {
      const res = await apiRequest('ADMIN', `/api/admin/campaigns/${id}`);
      setSelected(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('ADMIN', '/api/admin/campaigns'),
      apiRequest('ADMIN', '/api/admin/clients')
    ]).then(([cm, cl]) => {
      if (!active) return;
      setCampaigns(cm.campaigns || []);
      setClients(cl.clients || []);
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, []);

  async function handleCreateCampaign(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const payload = {
        client_id: Number(form.client_id),
        name: form.name,
        objective: form.objective,
        city: form.city,
        target_areas: form.target_areas,
        start_date: form.start_date,
        end_date: form.end_date,
        status: 'ACTIVE',
        target_vehicle_capacity: Number(form.target_vehicle_capacity),
        billing_model: form.billing_model,
        client_billing_rate: Number(form.client_billing_rate),
        campaign_budget: Number(form.campaign_budget),
        default_partner_daily_rate: Number(form.default_partner_daily_rate),
        initial_creative: form.creative_title ? {
          title: form.creative_title,
          artwork: form.creative_artwork || undefined,
          cover_size: form.cover_size,
          material: form.material,
          print_vendor: form.print_vendor
        } : undefined
      };
      const res = await apiRequest('ADMIN', '/api/admin/campaigns', { method: 'POST', body: payload });
      setMsg(`Campaign ${res.campaign.campaign_code} created!`);
      setShowCreate(false);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddCreative(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiRequest('ADMIN', `/api/admin/campaigns/${selected.campaign.id}/creatives`, {
        method: 'POST',
        body: creativeForm
      });
      setMsg('Creative added to campaign');
      setCreativeForm({ title: '', version: 'v1.0', artwork: '', cover_size: '12-inch Rear Stepney Cover', material: 'Weatherproof Vinyl Flex', print_vendor: '', production_batch: '', installation_notes: '' });
      openCampaign(selected.campaign.id);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Campaigns & Stepney Cover Creatives</h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>Each campaign belongs to one client. Partner daily rate is configured independently from client billing.</div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Create Campaign</button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Campaign & Client</th>
              <th>City / Areas</th>
              <th>Dates</th>
              <th>Capacity / Running / Remaining</th>
              <th>Client Billing</th>
              <th>Partner Rate</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.campaign_code}</strong></td>
                <td>
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{c.client_name} ({c.client_code})</div>
                </td>
                <td>{c.city}<div style={{ fontSize: 11, color: '#64748b' }}>{c.target_areas || 'All zones'}</div></td>
                <td>{formatDate(c.start_date)} → {formatDate(c.end_date)}</td>
                <td>
                  <strong>{c.running_count}</strong> running / {c.target_vehicle_capacity} target
                  <div style={{ fontSize: 11, color: '#64748b' }}>{c.stopped_count} stopped · {c.remaining_inventory} remaining</div>
                </td>
                <td>{c.billing_model}<div style={{ fontSize: 11, color: '#64748b' }}>Budget: {formatCurrency(c.campaign_budget)}</div></td>
                <td>{formatCurrency(c.default_partner_daily_rate)}/day</td>
                <td><ApprovalBadge status={c.status} /></td>
                <td><button type="button" className="btn btn-sm" onClick={() => openCampaign(c.id)}>Details & Creatives</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h3 className="card-title" style={{ margin: 0 }}>{selected.campaign.name} ({selected.campaign.campaign_code})</h3>
              <div style={{ fontSize: 12, color: '#64748b' }}>Client: {selected.campaign.client_name} · Objective: {selected.campaign.objective}</div>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => setSelected(null)}>Close</button>
          </div>

          <div className="grid-2">
            <div>
              <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>Stepney Cover Creatives ({selected.creatives.length})</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                {selected.creatives.map((cr) => (
                  <div key={cr.id} style={{ display: 'flex', gap: 12, padding: 10, border: '1px solid #e2e8f0', borderRadius: 10, alignItems: 'center' }}>
                    {cr.artwork_url && <img src={cr.artwork_url} alt={cr.title} style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover' }} />}
                    <div style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 700 }}>{cr.creative_code} · {cr.title} ({cr.version})</div>
                      <div>{cr.cover_size} · {cr.material}</div>
                      <div style={{ color: '#64748b' }}>Vendor: {cr.print_vendor || 'N/A'} · Batch: {cr.production_batch || 'N/A'}</div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddCreative} style={{ background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Upload Creative & Production Details</div>
                <div className="grid-2">
                  <div className="field"><label>Creative Title *</label><input className="input" required value={creativeForm.title} onChange={(e) => setCreativeForm({ ...creativeForm, title: e.target.value })} /></div>
                  <div className="field"><label>Version</label><input className="input" value={creativeForm.version} onChange={(e) => setCreativeForm({ ...creativeForm, version: e.target.value })} /></div>
                  <div className="field"><label>Print Vendor</label><input className="input" value={creativeForm.print_vendor} onChange={(e) => setCreativeForm({ ...creativeForm, print_vendor: e.target.value })} /></div>
                  <div className="field"><label>Artwork Image</label><input className="input" type="file" accept="image/*" onChange={async (e) => {
                    if (e.target.files?.[0]) setCreativeForm({ ...creativeForm, artwork: await fileToDataUrl(e.target.files[0]) });
                  }} /></div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm">Add Creative</button>
              </form>
            </div>

            <div>
              <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>Assigned Vehicles ({selected.assignments.length})</h4>
              <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead><tr><th>Vehicle</th><th>Partner</th><th>Rate</th><th>Status</th><th>GPS</th></tr></thead>
                  <tbody>
                    {selected.assignments.map((a) => (
                      <tr key={a.id}>
                        <td><strong>{a.vehicle_code}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{a.registration_number}</div></td>
                        <td>{a.partner_name}</td>
                        <td>{formatCurrency(a.partner_daily_rate)}/d</td>
                        <td><ApprovalBadge status={a.status} /></td>
                        <td><span className="badge badge-slate">{a.gps_freshness?.status}</span></td>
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
              <h3 style={{ margin: 0 }}>Create Campaign</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowCreate(false)}>Close</button>
            </div>
            <form onSubmit={handleCreateCampaign}>
              <div className="grid-2">
                <div className="field">
                  <label>Client *</label>
                  <select className="select" required value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })}>
                    <option value="">Select client...</option>
                    {clients.map((cl) => <option key={cl.id} value={cl.id}>{cl.company_name} ({cl.client_code})</option>)}
                  </select>
                </div>
                <div className="field"><label>Campaign Name *</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="field"><label>City *</label><input className="input" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
                <div className="field"><label>Target Areas</label><input className="input" value={form.target_areas} onChange={(e) => setForm({ ...form, target_areas: e.target.value })} placeholder="Gomti Nagar, Hazratganj..." /></div>
                <div className="field"><label>Start Date *</label><input className="input" type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
                <div className="field"><label>End Date *</label><input className="input" type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
                <div className="field"><label>Vehicle Capacity</label><input className="input" type="number" value={form.target_vehicle_capacity} onChange={(e) => setForm({ ...form, target_vehicle_capacity: e.target.value })} /></div>
                <div className="field">
                  <label>Client Billing Model</label>
                  <select className="select" value={form.billing_model} onChange={(e) => setForm({ ...form, billing_model: e.target.value })}>
                    <option value="PER_VEHICLE_PER_DAY">Per Vehicle Per Day</option>
                    <option value="FIXED_PACKAGE">Fixed Package</option>
                    <option value="NEGOTIATED">Negotiated Amount</option>
                  </select>
                </div>
                <div className="field"><label>Client Billing Rate (₹)</label><input className="input" type="number" value={form.client_billing_rate} onChange={(e) => setForm({ ...form, client_billing_rate: e.target.value })} /></div>
                <div className="field"><label>Campaign Budget (₹)</label><input className="input" type="number" value={form.campaign_budget} onChange={(e) => setForm({ ...form, campaign_budget: e.target.value })} /></div>
                <div className="field"><label>Default Partner Daily Rate (₹)</label><input className="input" type="number" value={form.default_partner_daily_rate} onChange={(e) => setForm({ ...form, default_partner_daily_rate: e.target.value })} /></div>
              </div>
              <div className="field"><label>Objective / Description</label><textarea className="textarea" rows={2} value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} /></div>
              <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '12px 0' }} />
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Initial Stepney Cover Creative (Optional)</div>
              <div className="grid-2">
                <div className="field"><label>Creative Title</label><input className="input" value={form.creative_title} onChange={(e) => setForm({ ...form, creative_title: e.target.value })} /></div>
                <div className="field"><label>Artwork Upload</label><input className="input" type="file" accept="image/*" onChange={async (e) => {
                  if (e.target.files?.[0]) setForm({ ...form, creative_artwork: await fileToDataUrl(e.target.files[0]) });
                }} /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Campaign</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
