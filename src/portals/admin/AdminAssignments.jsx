import { useCallback, useEffect, useState } from 'react';
import { apiRequest, fileToDataUrl, formatCurrency, formatDateTime } from '../../lib/api';
import { AssignmentStatusBadge, GpsFreshnessBadge } from '../../components/Badges';

export default function AdminAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [clients, setClients] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignDetail, setCampaignDetail] = useState(null);
  const [eligibleVehicles, setEligibleVehicles] = useState([]);
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [verifyModal, setVerifyModal] = useState(null);
  const [showAssign, setShowAssign] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState(() => ({
    client_id: '',
    campaign_id: '',
    creative_id: '',
    vehicle_ids: [],
    start_at: new Date().toISOString().slice(0, 16),
    planned_end_at: new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 16),
    partner_daily_rate: '',
    earning_policy: 'ACTIVE_DAYS_ONLY',
    special_terms: ''
  }));

  const [verifyForm, setVerifyForm] = useState({
    verification_type: 'INSTALLATION',
    installer_name: '',
    photo: '',
    geo_lat: '26.8467',
    geo_lng: '80.9462',
    notes: ''
  });

  const loadAll = useCallback(async () => {
    try {
      const [asRes, clRes, cmRes, vhRes] = await Promise.all([
        apiRequest('ADMIN', '/api/admin/assignments'),
        apiRequest('ADMIN', '/api/admin/clients'),
        apiRequest('ADMIN', '/api/admin/campaigns'),
        apiRequest('ADMIN', '/api/admin/vehicles?eligible_only=true')
      ]);
      setAssignments(asRes.assignments || []);
      setClients(clRes.clients || []);
      setCampaigns(cmRes.campaigns || []);
      setEligibleVehicles(vhRes.vehicles || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('ADMIN', '/api/admin/assignments'),
      apiRequest('ADMIN', '/api/admin/clients'),
      apiRequest('ADMIN', '/api/admin/campaigns'),
      apiRequest('ADMIN', '/api/admin/vehicles?eligible_only=true')
    ]).then(([asRes, clRes, cmRes, vhRes]) => {
      if (!active) return;
      setAssignments(asRes.assignments || []);
      setClients(clRes.clients || []);
      setCampaigns(cmRes.campaigns || []);
      setEligibleVehicles(vhRes.vehicles || []);
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, []);

  async function handleSelectCampaign(campaignId) {
    setForm((f) => ({ ...f, campaign_id: campaignId, creative_id: '' }));
    if (!campaignId) {
      setCampaignDetail(null);
      return;
    }
    try {
      const det = await apiRequest('ADMIN', `/api/admin/campaigns/${campaignId}`);
      setCampaignDetail(det);
      if (det.creatives?.length > 0) {
        setForm((f) => ({
          ...f,
          campaign_id: campaignId,
          creative_id: String(det.creatives[0].id),
          partner_daily_rate: String(det.campaign.default_partner_daily_rate)
        }));
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleVehicleSelection(id) {
    setForm((f) => {
      const exists = f.vehicle_ids.includes(id);
      return {
        ...f,
        vehicle_ids: exists ? f.vehicle_ids.filter((v) => v !== id) : [...f.vehicle_ids, id]
      };
    });
  }

  async function handleAssignSubmit(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('ADMIN', '/api/admin/assignments', {
        method: 'POST',
        body: {
          client_id: Number(form.client_id),
          campaign_id: Number(form.campaign_id),
          creative_id: Number(form.creative_id),
          vehicle_ids: form.vehicle_ids,
          start_at: new Date(form.start_at).toISOString(),
          planned_end_at: new Date(form.planned_end_at).toISOString(),
          partner_daily_rate: form.partner_daily_rate ? Number(form.partner_daily_rate) : undefined,
          earning_policy: form.earning_policy,
          special_terms: form.special_terms
        }
      });
      setMsg(res.message);
      setShowAssign(false);
      setForm((f) => ({ ...f, vehicle_ids: [] }));
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStateAction(assignment, action) {
    let reason = '';
    if (action === 'STOP' || action === 'REPLACE' || action === 'PAUSE') {
      reason = window.prompt(`Enter reason for ${action} (${assignment.assignment_code}):`);
      if ((action === 'STOP' || action === 'REPLACE') && !reason) return;
      if (reason === null) return;
    }
    try {
      setError('');
      await apiRequest('ADMIN', `/api/admin/assignments/${assignment.id}/status`, {
        method: 'PATCH',
        body: { action, reason }
      });
      setMsg(`Assignment ${assignment.assignment_code} updated (${action})`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVerifySubmit(e) {
    e.preventDefault();
    if (!verifyModal) return;
    try {
      await apiRequest('ADMIN', `/api/admin/assignments/${verifyModal.id}/verifications`, {
        method: 'POST',
        body: {
          verification_type: verifyForm.verification_type,
          installer_name: verifyForm.installer_name,
          photo: verifyForm.photo || undefined,
          geo_lat: verifyForm.geo_lat ? Number(verifyForm.geo_lat) : undefined,
          geo_lng: verifyForm.geo_lng ? Number(verifyForm.geo_lng) : undefined,
          notes: verifyForm.notes
        }
      });
      setMsg(`Physical cover verification recorded for ${verifyModal.vehicle_code}`);
      setVerifyModal(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openHistory(id) {
    try {
      const res = await apiRequest('ADMIN', `/api/admin/assignments/${id}/history`);
      setSelectedHistory(res);
    } catch (err) {
      setError(err.message);
    }
  }

  const clientCampaigns = campaigns.filter((c) => !form.client_id || String(c.client_id) === String(form.client_id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Advertisement Assignments & Cover Verification</h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            One active ad per E-Rickshaw strictly enforced. Eligible un-assigned vehicles available: <strong>{eligibleVehicles.length}</strong>.
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAssign(true)}>+ Assign Campaign to Vehicles</button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Client & Campaign</th>
              <th>Vehicle & Partner</th>
              <th>Dates</th>
              <th>Rate & Earned</th>
              <th>Status</th>
              <th>Cover Verified</th>
              <th>GPS</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.assignment_code}</strong></td>
                <td>
                  <div style={{ fontWeight: 700 }}>{a.campaign_name}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{a.client_name} · {a.creative_title}</div>
                </td>
                <td>
                  <strong>{a.vehicle_code}</strong> ({a.registration_number})
                  <div style={{ fontSize: 11, color: '#64748b' }}>{a.partner_name}</div>
                </td>
                <td style={{ fontSize: 12 }}>
                  {formatDateTime(a.start_at)}
                  <div style={{ color: '#64748b' }}>→ {formatDateTime(a.actual_end_at || a.planned_end_at)}</div>
                </td>
                <td>
                  {formatCurrency(a.partner_daily_rate)}/d
                  <div style={{ fontSize: 11, color: '#15803d' }}>{a.eligible_days}d · {formatCurrency(a.total_earned)}</div>
                </td>
                <td><AssignmentStatusBadge status={a.status} /></td>
                <td>
                  {a.physical_verified ? <span className="badge badge-green">Verified</span> : <span className="badge badge-amber">Pending Photo</span>}
                </td>
                <td><GpsFreshnessBadge freshness={a.gps_freshness} showTime={false} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-sm" onClick={() => openHistory(a.id)}>History</button>
                    {['ACTIVE', 'PAUSED'].includes(a.status) && (
                      <button type="button" className="btn btn-sm" onClick={() => setVerifyModal(a)}>Verify Cover</button>
                    )}
                    {a.status === 'ACTIVE' && (
                      <>
                        <button type="button" className="btn btn-sm" onClick={() => handleStateAction(a, 'PAUSE')}>Pause</button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => handleStateAction(a, 'STOP')}>Stop</button>
                        <button type="button" className="btn btn-sm btn-success" onClick={() => handleStateAction(a, 'COMPLETE')}>Complete</button>
                      </>
                    )}
                    {a.status === 'PAUSED' && (
                      <>
                        <button type="button" className="btn btn-sm btn-success" onClick={() => handleStateAction(a, 'RESUME')}>Resume</button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => handleStateAction(a, 'STOP')}>Stop</button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAssign && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 760 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Assign Campaign: Client → Campaign → Creative → Vehicles</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowAssign(false)}>Close</button>
            </div>
            <form onSubmit={handleAssignSubmit}>
              <div className="grid-3">
                <div className="field">
                  <label>1. Client *</label>
                  <select className="select" required value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value, campaign_id: '', creative_id: '' })}>
                    <option value="">Select client...</option>
                    {clients.filter((c) => c.status === 'ACTIVE').map((cl) => (
                      <option key={cl.id} value={cl.id}>{cl.company_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>2. Campaign *</label>
                  <select className="select" required value={form.campaign_id} onChange={(e) => handleSelectCampaign(e.target.value)}>
                    <option value="">Select campaign...</option>
                    {clientCampaigns.map((cm) => (
                      <option key={cm.id} value={cm.id}>{cm.name} ({cm.city})</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>3. Creative *</label>
                  <select className="select" required value={form.creative_id} onChange={(e) => setForm({ ...form, creative_id: e.target.value })}>
                    <option value="">Select creative...</option>
                    {(campaignDetail?.creatives || []).map((cr) => (
                      <option key={cr.id} value={cr.id}>{cr.title} ({cr.version})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-3">
                <div className="field"><label>Start Date/Time *</label><input className="input" type="datetime-local" required value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} /></div>
                <div className="field"><label>Planned End Date/Time *</label><input className="input" type="datetime-local" required value={form.planned_end_at} onChange={(e) => setForm({ ...form, planned_end_at: e.target.value })} /></div>
                <div className="field"><label>Partner Daily Rate (₹)</label><input className="input" type="number" required value={form.partner_daily_rate} onChange={(e) => setForm({ ...form, partner_daily_rate: e.target.value })} /></div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Earning Policy Snapshot</label>
                  <select className="select" value={form.earning_policy} onChange={(e) => setForm({ ...form, earning_policy: e.target.value })}>
                    <option value="ACTIVE_DAYS_ONLY">Active Days Only (Stops on Pause/Stop)</option>
                    <option value="PRORATED_HOURS">Prorated Partial Days</option>
                    <option value="FIXED_TERM">Fixed Assignment Term</option>
                  </select>
                </div>
                <div className="field"><label>Special Terms</label><input className="input" value={form.special_terms} onChange={(e) => setForm({ ...form, special_terms: e.target.value })} /></div>
              </div>

              <div className="field">
                <label>4. Select Eligible Vehicles ({form.vehicle_ids.length} selected of {eligibleVehicles.length} free)</label>
                {eligibleVehicles.length === 0 ? (
                  <div className="alert-banner alert-info" style={{ margin: 0 }}>
                    No idle approved vehicles available. Stop/complete an existing assignment or approve a pending partner.
                  </div>
                ) : (
                  <div style={{ maxHeight: 170, overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: 8, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
                    {eligibleVehicles.map((v) => (
                      <label key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: 6, borderRadius: 6, background: form.vehicle_ids.includes(v.id) ? '#eff6ff' : '#f8fafc', cursor: 'pointer' }}>
                        <input type="checkbox" checked={form.vehicle_ids.includes(v.id)} onChange={() => toggleVehicleSelection(v.id)} />
                        <span><strong>{v.vehicle_code}</strong> ({v.registration_number}) · {v.operating_zone}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowAssign(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={form.vehicle_ids.length === 0}>Assign Selected Vehicles</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {verifyModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Record Physical Installation Verification ({verifyModal.vehicle_code})</h3>
              <button type="button" className="btn btn-sm" onClick={() => setVerifyModal(null)}>Close</button>
            </div>
            <form onSubmit={handleVerifySubmit}>
              <div className="grid-2">
                <div className="field">
                  <label>Verification Type</label>
                  <select className="select" value={verifyForm.verification_type} onChange={(e) => setVerifyForm({ ...verifyForm, verification_type: e.target.value })}>
                    <option value="INSTALLATION">Initial Installation</option>
                    <option value="REPLACEMENT">Replacement Cover</option>
                    <option value="SPOT_CHECK">Field Spot Check</option>
                    <option value="REMOVAL">Removal</option>
                  </select>
                </div>
                <div className="field"><label>Installer Name *</label><input className="input" required value={verifyForm.installer_name} onChange={(e) => setVerifyForm({ ...verifyForm, installer_name: e.target.value })} /></div>
                <div className="field"><label>Geo Latitude (Optional)</label><input className="input" value={verifyForm.geo_lat} onChange={(e) => setVerifyForm({ ...verifyForm, geo_lat: e.target.value })} /></div>
                <div className="field"><label>Geo Longitude (Optional)</label><input className="input" value={verifyForm.geo_lng} onChange={(e) => setVerifyForm({ ...verifyForm, geo_lng: e.target.value })} /></div>
              </div>
              <div className="field">
                <label>Photo Evidence</label>
                <input className="input" type="file" accept="image/*" onChange={async (e) => {
                  if (e.target.files?.[0]) setVerifyForm({ ...verifyForm, photo: await fileToDataUrl(e.target.files[0]) });
                }} />
              </div>
              <div className="field"><label>Notes</label><textarea className="textarea" rows={2} value={verifyForm.notes} onChange={(e) => setVerifyForm({ ...verifyForm, notes: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setVerifyModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-success">Confirm Physical Installation</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedHistory && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Assignment History — {selectedHistory.assignment.assignment_code}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setSelectedHistory(null)}>Close</button>
            </div>
            <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>Status Changes</h4>
            <div className="table-wrap" style={{ marginBottom: 14 }}>
              <table className="data-table">
                <thead><tr><th>From → To</th><th>Reason</th><th>By</th><th>Timestamp</th></tr></thead>
                <tbody>
                  {selectedHistory.status_history.map((h) => (
                    <tr key={h.id}>
                      <td>{h.old_status || 'NEW'} → <strong>{h.new_status}</strong></td>
                      <td>{h.reason}</td>
                      <td>{h.changed_by_name}</td>
                      <td>{formatDateTime(h.changed_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>Installation Verifications ({selectedHistory.verifications.length})</h4>
            {selectedHistory.verifications.map((v) => (
              <div key={v.id} style={{ display: 'flex', gap: 12, padding: 10, border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 8 }}>
                {v.photo_url && <img src={v.photo_url} alt="" style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover' }} />}
                <div style={{ fontSize: 12 }}>
                  <strong>{v.verification_type}</strong> by {v.installer_name} · {formatDateTime(v.verified_at)}
                  <div>{v.notes}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
