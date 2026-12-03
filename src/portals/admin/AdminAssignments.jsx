import { useCallback, useEffect, useState } from 'react';
import { apiRequest, fileToDataUrl, formatCurrency, formatDateTime } from '../../lib/api';
import { AssignmentStatusBadge, GpsFreshnessBadge } from '../../components/Badges';

const DEFAULT_SPACES = {
  E_RICKSHAW: ['Back Side'],
  TAXI_CAB: ['Roof / Luggage Carrier']
};

export default function AdminAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [clients, setClients] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignDetail, setCampaignDetail] = useState(null);
  const [allVehicles, setAllVehicles] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [cityPricing, setCityPricing] = useState([]);
  const [pricingPreview, setPricingPreview] = useState(null);

  const [filterCity, setFilterCity] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [selectedHistory, setSelectedHistory] = useState(null);
  const [verifyModal, setVerifyModal] = useState(null);
  const [editSpacesModal, setEditSpacesModal] = useState(null);
  const [editSpacesSelection, setEditSpacesSelection] = useState([]);
  const [showAssign, setShowAssign] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState(() => ({
    client_id: '',
    campaign_id: '',
    creative_id: '',
    city: 'Lucknow',
    vehicle_category: 'E_RICKSHAW',
    ad_spaces: ['Back Side'],
    vehicle_ids: [],
    start_at: new Date().toISOString().slice(0, 10),
    planned_end_at: new Date(Date.now() + 29 * 86400000).toISOString().slice(0, 10),
    package_type: 'DAILY',
    partner_daily_rate: '',
    advertiser_price_per_day: '',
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
      const qs = new URLSearchParams();
      if (filterCity) qs.set('city', filterCity);
      if (filterCategory) qs.set('vehicle_category', filterCategory);
      if (filterStatus) qs.set('status', filterStatus);

      const [asRes, clRes, cmRes, vhRes, spRes, prRes] = await Promise.all([
        apiRequest('ADMIN', `/api/admin/assignments?${qs.toString()}`),
        apiRequest('ADMIN', '/api/admin/clients'),
        apiRequest('ADMIN', '/api/admin/campaigns'),
        apiRequest('ADMIN', '/api/admin/vehicles'),
        apiRequest('ADMIN', '/api/admin/spaces?active_only=true'),
        apiRequest('ADMIN', '/api/admin/pricing?status=ACTIVE')
      ]);
      setAssignments(asRes.assignments || []);
      setClients(clRes.clients || []);
      setCampaigns(cmRes.campaigns || []);
      setAllVehicles(vhRes.vehicles || []);
      setSpaces(spRes.spaces || []);
      setCityPricing(prRes.pricing || []);
    } catch (err) {
      setError(err.message);
    }
  }, [filterCity, filterCategory, filterStatus]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (filterCity) qs.set('city', filterCity);
    if (filterCategory) qs.set('vehicle_category', filterCategory);
    if (filterStatus) qs.set('status', filterStatus);

    Promise.all([
      apiRequest('ADMIN', `/api/admin/assignments?${qs.toString()}`),
      apiRequest('ADMIN', '/api/admin/clients'),
      apiRequest('ADMIN', '/api/admin/campaigns'),
      apiRequest('ADMIN', '/api/admin/vehicles'),
      apiRequest('ADMIN', '/api/admin/spaces?active_only=true'),
      apiRequest('ADMIN', '/api/admin/pricing?status=ACTIVE')
    ])
      .then(([asRes, clRes, cmRes, vhRes, spRes, prRes]) => {
        if (!active) return;
        setAssignments(asRes.assignments || []);
        setClients(clRes.clients || []);
        setCampaigns(cmRes.campaigns || []);
        setAllVehicles(vhRes.vehicles || []);
        setSpaces(spRes.spaces || []);
        setCityPricing(prRes.pricing || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, [filterCity, filterCategory, filterStatus]);

  // Recalculate city-wise pricing preview whenever city, category, spaces, dates, or package changes
  useEffect(() => {
    if (!showAssign || !form.city || !form.vehicle_category || form.ad_spaces.length === 0) {
      return;
    }
    let active = true;
    const qs = new URLSearchParams({
      city: form.city,
      vehicle_category: form.vehicle_category,
      spaces: form.ad_spaces.join(','),
      package_type: form.package_type,
      start_date: form.start_at,
      end_date: form.planned_end_at
    });
    apiRequest('ADMIN', `/api/admin/pricing/calculate?${qs.toString()}`)
      .then((res) => {
        if (!active) return;
        setPricingPreview(res);
      })
      .catch(() => {
        if (active) setPricingPreview(null);
      });
    return () => { active = false; };
  }, [showAssign, form.city, form.vehicle_category, form.ad_spaces, form.package_type, form.start_at, form.planned_end_at]);

  async function handleSelectCampaign(campaignId) {
    setForm((f) => ({ ...f, campaign_id: campaignId, creative_id: '' }));
    if (!campaignId) {
      setCampaignDetail(null);
      return;
    }
    try {
      const det = await apiRequest('ADMIN', `/api/admin/campaigns/${campaignId}`);
      setCampaignDetail(det);
      setForm((f) => ({
        ...f,
        campaign_id: campaignId,
        city: det.campaign.city || f.city,
        creative_id: det.creatives?.length > 0 ? String(det.creatives[0].id) : ''
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleFormSpace(spaceName) {
    setForm((f) => {
      const exists = f.ad_spaces.includes(spaceName);
      const next = exists ? f.ad_spaces.filter((s) => s !== spaceName) : [...f.ad_spaces, spaceName];
      return { ...f, ad_spaces: next };
    });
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
    if (form.ad_spaces.length === 0) {
      setError('Select at least one advertisement space.');
      return;
    }
    try {
      const res = await apiRequest('ADMIN', '/api/admin/assignments', {
        method: 'POST',
        body: {
          client_id: form.client_id,
          campaign_id: form.campaign_id,
          creative_id: form.creative_id,
          city: form.city,
          vehicle_category: form.vehicle_category,
          ad_spaces: form.ad_spaces,
          vehicle_ids: form.vehicle_ids,
          start_at: new Date(`${form.start_at}T00:00:00Z`).toISOString(),
          planned_end_at: new Date(`${form.planned_end_at}T23:59:59Z`).toISOString(),
          package_type: form.package_type,
          partner_daily_rate: form.partner_daily_rate !== '' ? Number(form.partner_daily_rate) : undefined,
          advertiser_price_per_day: form.advertiser_price_per_day !== '' ? Number(form.advertiser_price_per_day) : undefined,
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

  async function handleUpdateSpacesSubmit(e) {
    e.preventDefault();
    if (!editSpacesModal || editSpacesSelection.length === 0) return;
    try {
      setError('');
      await apiRequest('ADMIN', `/api/admin/assignments/${editSpacesModal.id}/spaces`, {
        method: 'PATCH',
        body: { ad_spaces: editSpacesSelection }
      });
      setMsg(`Updated advertisement spaces for ${editSpacesModal.assignment_code} (${editSpacesModal.client_name})`);
      setEditSpacesModal(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExpireOverdue() {
    try {
      setError('');
      const res = await apiRequest('ADMIN', '/api/admin/assignments/expire-overdue', { method: 'POST', body: {} });
      setMsg(res.message);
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
  const categoryVehicles = allVehicles.filter(
    (v) => v.approval_status === 'APPROVED' && (v.vehicle_category || 'E_RICKSHAW') === form.vehicle_category
  );
  const eligibleFreeVehicles = categoryVehicles.filter((v) => !v.active_assignment_id);
  const busyVehicles = categoryVehicles.filter((v) => Boolean(v.active_assignment_id));
  const categorySpaces = spaces.filter((s) => s.vehicle_category === form.vehicle_category);
  const cityList = Array.from(new Set(['Lucknow', 'Kanpur', 'Delhi', 'Gurugram', ...cityPricing.map((p) => p.city)]));

  const getSpacePriceLabel = (spaceName, cat) => {
    const match = cityPricing.find(
      (p) =>
        p.city.toLowerCase() === String(form.city || '').toLowerCase() &&
        p.vehicle_category === cat &&
        p.ad_space.toLowerCase() === spaceName.toLowerCase()
    );
    const sp = spaces.find((s) => s.vehicle_category === cat && s.name.toLowerCase() === spaceName.toLowerCase());
    const adv = match ? match.advertiser_price_per_day : sp?.default_advertiser_price_per_day;
    return adv !== undefined ? `₹${adv}/d` : '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Advertisement Management & Vehicle Assignments</h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            One shop/company per vehicle strictly enforced. Multiple spaces allowed per shop. Free approved vehicles: <strong>{allVehicles.filter((v) => v.approval_status === 'APPROVED' && !v.active_assignment_id).length}</strong>.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={handleExpireOverdue}>Expire Overdue Ads</button>
          <button type="button" className="btn btn-primary" onClick={() => setShowAssign(true)}>+ Create / Assign Advertisement</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: 12 }}>
        <select className="select" style={{ width: 'auto' }} value={filterCity} onChange={(e) => setFilterCity(e.target.value)}>
          <option value="">All Cities</option>
          {cityList.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="select" style={{ width: 'auto' }} value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          <option value="">All Vehicle Categories</option>
          <option value="E_RICKSHAW">E-Rickshaw</option>
          <option value="TAXI_CAB">Taxi / Cab</option>
        </select>
        <select className="select" style={{ width: 'auto' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PAUSED">PAUSED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="STOPPED">STOPPED</option>
          <option value="EXPIRED">EXPIRED</option>
        </select>
        <span style={{ fontSize: 12, color: '#64748b' }}>Showing {assignments.length} advertisement(s)</span>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Shop / Campaign</th>
              <th>Vehicle & Driver</th>
              <th>Spaces & City</th>
              <th>Validity & Progress</th>
              <th>Advertiser & Driver ₹</th>
              <th>Status</th>
              <th>GPS</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.assignment_code}</strong></td>
                <td>
                  <div style={{ fontWeight: 700 }}>{a.client_name}</div>
                  <div style={{ fontSize: 11, color: '#475569' }}>{a.campaign_name} · {a.creative_title}</div>
                </td>
                <td>
                  <strong>{a.vehicle_code}</strong> ({a.registration_number})
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {a.vehicle_category === 'TAXI_CAB' ? 'Taxi / Cab' : 'E-Rickshaw'} · {a.partner_name}
                  </div>
                </td>
                <td style={{ fontSize: 11 }}>
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>{a.city || 'Lucknow'}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                    {(a.ad_spaces || []).map((sp) => (
                      <span key={sp} className="badge badge-blue" style={{ fontSize: 10 }}>{sp}</span>
                    ))}
                  </div>
                </td>
                <td style={{ fontSize: 11 }}>
                  <div>{formatDateTime(a.start_at)}</div>
                  <div style={{ color: '#64748b' }}>→ {formatDateTime(a.actual_end_at || a.planned_end_at)}</div>
                  <div style={{ marginTop: 2, fontWeight: 600 }}>
                    {a.total_valid_days || 0}d total · {a.completed_days || 0}d done · {a.remaining_days || 0}d left
                  </div>
                </td>
                <td style={{ fontSize: 12 }}>
                  <div>Adv: <strong>{formatCurrency(a.advertiser_price_per_day)}/d</strong> ({formatCurrency(a.total_advertiser_price)})</div>
                  <div style={{ color: '#15803d', fontSize: 11 }}>
                    Driver: {formatCurrency(a.partner_daily_rate)}/d · Earned: {formatCurrency(a.earned_to_date ?? a.total_earned)}
                  </div>
                </td>
                <td>
                  <AssignmentStatusBadge status={a.status} />
                  <div style={{ marginTop: 4 }}>
                    {a.physical_verified ? <span className="badge badge-green">Cover Verified</span> : <span className="badge badge-amber">Pending Photo</span>}
                  </div>
                </td>
                <td><GpsFreshnessBadge freshness={a.gps_freshness} showTime={false} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-sm" onClick={() => openHistory(a.id)}>History</button>
                    {['ACTIVE', 'PAUSED'].includes(a.status) && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setEditSpacesModal(a);
                            setEditSpacesSelection(a.ad_spaces || []);
                          }}
                        >
                          Spaces
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => setVerifyModal(a)}>Verify Cover</button>
                      </>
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
          <div className="modal-box" style={{ maxWidth: 820 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Create Advertisement & Assign Vehicle</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowAssign(false)}>Close</button>
            </div>
            <form onSubmit={handleAssignSubmit}>
              <div className="grid-3">
                <div className="field">
                  <label>1. Shop / Company *</label>
                  <select className="select" required value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value, campaign_id: '', creative_id: '' })}>
                    <option value="">Select shop / client...</option>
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
                <div className="field">
                  <label>4. City *</label>
                  <input className="input" list="asn-city-list" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  <datalist id="asn-city-list">
                    {cityList.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div className="field">
                  <label>5. Vehicle Category *</label>
                  <select
                    className="select"
                    value={form.vehicle_category}
                    onChange={(e) => setForm({
                      ...form,
                      vehicle_category: e.target.value,
                      ad_spaces: DEFAULT_SPACES[e.target.value] || [],
                      vehicle_ids: []
                    })}
                  >
                    <option value="E_RICKSHAW">E-Rickshaw</option>
                    <option value="TAXI_CAB">Taxi / Cab</option>
                  </select>
                </div>
                <div className="field">
                  <label>Package Option</label>
                  <select className="select" value={form.package_type} onChange={(e) => setForm({ ...form, package_type: e.target.value })}>
                    <option value="DAILY">Daily Pricing</option>
                    <option value="MONTHLY">Monthly Package</option>
                    <option value="QUARTERLY">3-Month Package</option>
                    <option value="HALF_YEARLY">6-Month Package</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>6. Select Advertisement Spaces (Single Shop Can Book Multiple Spaces)</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {categorySpaces.map((sp) => {
                    const checked = form.ad_spaces.includes(sp.name);
                    return (
                      <label key={sp.id} style={{
                        display: 'flex', alignItems: 'center', gap: 6, fontSize: 12,
                        padding: '7px 10px', borderRadius: 8, cursor: 'pointer',
                        border: `1px solid ${checked ? '#2563eb' : '#cbd5e1'}`,
                        background: checked ? '#eff6ff' : '#f8fafc'
                      }}>
                        <input type="checkbox" checked={checked} onChange={() => toggleFormSpace(sp.name)} />
                        <span><strong>{sp.name}</strong> ({getSpacePriceLabel(sp.name, form.vehicle_category)})</span>
                      </label>
                    );
                  })}
                  {form.vehicle_category === 'E_RICKSHAW' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setForm((f) => ({ ...f, ad_spaces: categorySpaces.map((s) => s.name) }))}
                    >
                      Select All 4 Spaces (₹200/day)
                    </button>
                  )}
                </div>
              </div>

              <div className="grid-4" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', display: 'grid', gap: 10 }}>
                <div className="field"><label>Start Date *</label><input className="input" type="date" required value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} /></div>
                <div className="field"><label>End Date *</label><input className="input" type="date" required value={form.planned_end_at} onChange={(e) => setForm({ ...form, planned_end_at: e.target.value })} /></div>
                <div className="field"><label>Advertiser ₹/Day (Auto)</label><input className="input" type="number" placeholder={pricingPreview ? String(pricingPreview.advertiser_price_per_day) : 'Auto'} value={form.advertiser_price_per_day} onChange={(e) => setForm({ ...form, advertiser_price_per_day: e.target.value })} /></div>
                <div className="field"><label>Driver ₹/Day (Auto)</label><input className="input" type="number" placeholder={pricingPreview ? String(pricingPreview.driver_payment_per_day) : 'Auto'} value={form.partner_daily_rate} onChange={(e) => setForm({ ...form, partner_daily_rate: e.target.value })} /></div>
              </div>

              {pricingPreview && (
                <div className="alert-banner alert-info" style={{ fontSize: 12, marginBottom: 12 }}>
                  <strong>Calculated Summary ({form.city}):</strong>{' '}
                  {pricingPreview.total_valid_days} Valid Days · Advertiser: <strong>{formatCurrency(pricingPreview.advertiser_price_per_day)}/day</strong> (Total <strong>{formatCurrency(pricingPreview.total_advertiser_price)}</strong>) · Driver: <strong>{formatCurrency(pricingPreview.driver_payment_per_day)}/day</strong> (Total <strong>{formatCurrency(pricingPreview.total_driver_earning)}</strong>)
                </div>
              )}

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
                <label>7. Assign {form.vehicle_category === 'TAXI_CAB' ? 'Taxi / Cab' : 'E-Rickshaw'} ({form.vehicle_ids.length} selected · {eligibleFreeVehicles.length} available)</label>
                {eligibleFreeVehicles.length === 0 ? (
                  <div className="alert-banner alert-info" style={{ margin: 0 }}>
                    No free approved vehicles in category {form.vehicle_category}. Expire, complete, or stop an active ad first.
                  </div>
                ) : (
                  <div style={{ maxHeight: 165, overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: 8, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 6 }}>
                    {eligibleFreeVehicles.map((v) => (
                      <label key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: 6, borderRadius: 6, background: form.vehicle_ids.includes(v.id) ? '#eff6ff' : '#f8fafc', cursor: 'pointer' }}>
                        <input type="checkbox" checked={form.vehicle_ids.includes(v.id)} onChange={() => toggleVehicleSelection(v.id)} />
                        <span>
                          <strong>{v.vehicle_code}</strong> ({v.registration_number})
                          <div style={{ fontSize: 10, color: '#64748b' }}>{v.partner_name} · {v.city}</div>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                {busyVehicles.length > 0 && (
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
                    Busy vehicles (blocked from second shop):{' '}
                    {busyVehicles.slice(0, 4).map((bv) => `${bv.vehicle_code} (${bv.active_client_name || 'Active'})`).join(', ')}
                    {busyVehicles.length > 4 ? ` +${busyVehicles.length - 4} more` : ''}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowAssign(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={form.vehicle_ids.length === 0 || form.ad_spaces.length === 0}>
                  Confirm & Assign Advertisement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editSpacesModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Update Ad Spaces — {editSpacesModal.vehicle_code}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setEditSpacesModal(null)}>Close</button>
            </div>
            <p style={{ fontSize: 12, color: '#475569' }}>
              Active Shop/Company: <strong>{editSpacesModal.client_name}</strong> ({editSpacesModal.assignment_code}). Only this shop&apos;s spaces can run on this vehicle.
            </p>
            <form onSubmit={handleUpdateSpacesSubmit}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                {spaces
                  .filter((s) => s.vehicle_category === (editSpacesModal.vehicle_category || 'E_RICKSHAW'))
                  .map((sp) => {
                    const checked = editSpacesSelection.includes(sp.name);
                    return (
                      <label key={sp.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: checked ? '#eff6ff' : '#f8fafc', fontSize: 12, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditSpacesSelection((prev) =>
                              prev.includes(sp.name) ? prev.filter((x) => x !== sp.name) : [...prev, sp.name]
                            )
                          }
                        />
                        <span>{sp.name}</span>
                      </label>
                    );
                  })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEditSpacesModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={editSpacesSelection.length === 0}>Save Spaces</button>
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
