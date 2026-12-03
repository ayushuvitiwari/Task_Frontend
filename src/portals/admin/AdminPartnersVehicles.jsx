import { useCallback, useEffect, useState } from 'react';
import { apiRequest, fileToDataUrl, formatDateTime, formatRelativeTime } from '../../lib/api';
import { createPortalSocket } from '../../lib/socket';
import { ApprovalBadge, AssignmentStatusBadge, GpsFreshnessBadge } from '../../components/Badges';
import RouteMap from '../../components/RouteMap';

export default function AdminPartnersVehicles({ mode = 'partners' }) {
  const [partners, setPartners] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [selectedVehicleGps, setSelectedVehicleGps] = useState(null);
  const [selectedMapVehicle, setSelectedMapVehicle] = useState(null);
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [driverFilter, setDriverFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [newPartner, setNewPartner] = useState({
    full_name: '',
    mobile: '',
    city: 'Lucknow',
    operating_zone: 'Gomti Nagar',
    vehicle_category: 'E_RICKSHAW',
    registration_number: '',
    payout_method: 'UPI',
    upi_id: '',
    driver_photo: '',
    vehicle_photo: '',
    auto_approve: true
  });

  const loadData = useCallback(async () => {
    try {
      setError('');
      const [pRes, vRes] = await Promise.all([
        apiRequest('ADMIN', `/api/admin/partners?approval_status=${encodeURIComponent(filterStatus)}&search=${encodeURIComponent(search)}`),
        apiRequest('ADMIN', `/api/admin/vehicles?search=${encodeURIComponent(search)}`)
      ]);
      setPartners(pRes.partners || []);
      setVehicles(vRes.vehicles || []);
    } catch (err) {
      setError(err.message);
    }
  }, [filterStatus, search]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('ADMIN', `/api/admin/partners?approval_status=${encodeURIComponent(filterStatus)}&search=${encodeURIComponent(search)}`),
      apiRequest('ADMIN', `/api/admin/vehicles?search=${encodeURIComponent(search)}`)
    ]).then(([pRes, vRes]) => {
      if (!active) return;
      setPartners(pRes.partners || []);
      setVehicles(vRes.vehicles || []);
      setError('');
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [filterStatus, search]);

  useEffect(() => {
    const socket = createPortalSocket('ADMIN');
    if (!socket) return undefined;
    const onLoc = (payload) => {
      if (!payload?.vehicle_id) return;
      setVehicles((prev) =>
        prev.map((v) =>
          String(v.id) === String(payload.vehicle_id)
            ? {
                ...v,
                last_gps_lat: payload.last_gps_lat,
                last_gps_lng: payload.last_gps_lng,
                last_gps_speed: payload.last_gps_speed,
                last_gps_accuracy: payload.last_gps_accuracy,
                last_gps_at: payload.last_gps_at,
                gps_freshness: payload.gps_freshness
              }
            : v
        )
      );
    };
    socket.on('vehicle:location', onLoc);
    return () => {
      socket.off('vehicle:location', onLoc);
      socket.disconnect();
    };
  }, []);

  async function handlePartnerApproval(partner, nextStatus) {
    let reason = '';
    if (nextStatus === 'REJECTED' || nextStatus === 'SUSPENDED') {
      reason = window.prompt(`Enter reason for ${nextStatus.toLowerCase()} ${partner.partner_code}:`);
      if (!reason) return;
    }
    try {
      await apiRequest('ADMIN', `/api/admin/partners/${partner.id}/approval`, {
        method: 'PATCH',
        body: { approval_status: nextStatus, reason }
      });
      setMsg(`Partner ${partner.partner_code} marked ${nextStatus}`);
      loadData();
      if (selectedPartner?.partner?.id === partner.id) {
        const det = await apiRequest('ADMIN', `/api/admin/partners/${partner.id}`);
        setSelectedPartner(det);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVehicleSuspend(v, nextStatus) {
    let reason = '';
    if (nextStatus === 'SUSPENDED' || nextStatus === 'REJECTED') {
      reason = window.prompt(`Enter reason for ${nextStatus.toLowerCase()} ${v.vehicle_code}:`);
      if (!reason) return;
    }
    try {
      await apiRequest('ADMIN', `/api/admin/vehicles/${v.id}/approval`, {
        method: 'PATCH',
        body: { approval_status: nextStatus, status_reason: reason }
      });
      setMsg(`Vehicle ${v.vehicle_code} updated to ${nextStatus}`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openPartnerDetail(id) {
    try {
      const res = await apiRequest('ADMIN', `/api/admin/partners/${id}`);
      setSelectedPartner(res);
    } catch (err) {
      setError(err.message);
    }
  }

  async function openVehicleGps(id) {
    try {
      const res = await apiRequest('ADMIN', `/api/admin/vehicles/${id}/gps`);
      setSelectedVehicleGps(res);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreatePartner(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('ADMIN', '/api/admin/partners', { method: 'POST', body: newPartner });
      setMsg(`Onboarded ${res.partner.partner_code} & vehicle ${res.vehicle.vehicle_code}`);
      setShowAddPartner(false);
      setNewPartner({
        full_name: '', mobile: '', city: 'Lucknow', operating_zone: 'Gomti Nagar',
        vehicle_category: 'E_RICKSHAW', registration_number: '', payout_method: 'UPI', upi_id: '', driver_photo: '', vehicle_photo: '', auto_approve: true
      });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  const cityOptions = Array.from(new Set(vehicles.map((v) => v.city).filter(Boolean))).sort();
  const driverOptions = Array.from(
    new Map(
      vehicles
        .filter((v) => v.partner_id && v.partner_name)
        .map((v) => [v.partner_id, { id: v.partner_id, name: `${v.partner_name} (${v.partner_code || ''})` }])
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name));

  const filteredVehicles = vehicles.filter((v) => {
    if (cityFilter && String(v.city || '').toLowerCase() !== cityFilter.toLowerCase()) return false;
    if (driverFilter && String(v.partner_id) !== String(driverFilter)) return false;
    if (categoryFilter && (v.vehicle_category || 'E_RICKSHAW') !== categoryFilter) return false;
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ width: 250 }}
            placeholder={mode === 'vehicles' ? 'Filter by vehicle number, code, zone...' : 'Search partner, vehicle ID, reg no...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {mode === 'partners' ? (
            <select className="select" style={{ width: 'auto' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="">All Approval States</option>
              <option value="PENDING">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REJECTED">Rejected</option>
            </select>
          ) : (
            <>
              <select className="select" style={{ width: 'auto' }} value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
                <option value="">All Cities</option>
                {cityOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="select" style={{ width: 'auto' }} value={driverFilter} onChange={(e) => setDriverFilter(e.target.value)}>
                <option value="">All Drivers</option>
                {driverOptions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select className="select" style={{ width: 'auto' }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">All Categories</option>
                <option value="E_RICKSHAW">E-Rickshaw</option>
                <option value="TAXI_CAB">Taxi / Cab</option>
              </select>
            </>
          )}
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAddPartner(true)}>+ Onboard Partner & Vehicle</button>
      </div>

      {mode === 'vehicles' && (
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 className="card-title" style={{ margin: 0 }}>Live Vehicle GPS Tracking ({filteredVehicles.length} Vehicles)</h3>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                Click any marker to inspect Vehicle Number, Driver, Mobile, Location Details & Last Active Time. Updates automatically in real time.
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={loadData}>Refresh GPS</button>
          </div>
          <RouteMap
            vehicles={filteredVehicles}
            cityHint={cityFilter}
            height={360}
            selectedVehicleId={selectedMapVehicle?.id}
            onSelectVehicle={(v) => setSelectedMapVehicle(v)}
          />
          {selectedMapVehicle && (
            <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 12 }}>
              <div>
                <strong>{selectedMapVehicle.registration_number}</strong> ({selectedMapVehicle.vehicle_code} · {selectedMapVehicle.vehicle_category === 'TAXI_CAB' ? 'Taxi / Cab' : 'E-Rickshaw'}) ·
                Driver: <strong>{selectedMapVehicle.partner_name}</strong> ({selectedMapVehicle.partner_mobile}) ·{' '}
                {selectedMapVehicle.operating_zone}, {selectedMapVehicle.city} ·{' '}
                Last Active: <strong>{formatRelativeTime(selectedMapVehicle.last_gps_at)}</strong>
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openVehicleGps(selectedMapVehicle.id)}>Saved Route History →</button>
            </div>
          )}
        </div>
      )}

      {mode === 'partners' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Partner ID</th>
                <th>Driver / Owner</th>
                <th>City & Zone</th>
                <th>Vehicle</th>
                <th>Payout Profile</th>
                <th>GPS Consent</th>
                <th>Approval</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.partner_code}</strong></td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{p.full_name}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{p.mobile}</div>
                  </td>
                  <td>{p.city}<div style={{ fontSize: 11, color: '#64748b' }}>{p.operating_zone || '—'}</div></td>
                  <td><strong>{p.primary_vehicle_code}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{p.primary_registration}</div></td>
                  <td><span style={{ fontSize: 12 }}>{p.payout_masked}</span></td>
                  <td>{p.gps_consent_given ? <span className="badge badge-green">Consented</span> : <span className="badge badge-amber">No Consent</span>}</td>
                  <td><ApprovalBadge status={p.approval_status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-sm" onClick={() => openPartnerDetail(p.id)}>View</button>
                      {p.approval_status === 'PENDING' && (
                        <>
                          <button type="button" className="btn btn-sm btn-success" onClick={() => handlePartnerApproval(p, 'APPROVED')}>Approve</button>
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => handlePartnerApproval(p, 'REJECTED')}>Reject</button>
                        </>
                      )}
                      {p.approval_status === 'APPROVED' && (
                        <button type="button" className="btn btn-sm" onClick={() => handlePartnerApproval(p, 'SUSPENDED')}>Suspend</button>
                      )}
                      {p.approval_status === 'SUSPENDED' && (
                        <button type="button" className="btn btn-sm btn-success" onClick={() => handlePartnerApproval(p, 'APPROVED')}>Reactivate</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vehicle ID & Reg</th>
                <th>Partner</th>
                <th>City / Zone</th>
                <th>Approval</th>
                <th>Ad Assignment (Fact 3)</th>
                <th>Physical Cover (Fact 4)</th>
                <th>GPS & Movement (Facts 1 & 2)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredVehicles.map((v) => (
                <tr key={v.id}>
                  <td>
                    <strong>{v.vehicle_code}</strong> ·{' '}
                    <span className={`badge ${v.vehicle_category === 'TAXI_CAB' ? 'badge-blue' : 'badge-green'}`}>
                      {v.vehicle_category === 'TAXI_CAB' ? 'Taxi / Cab' : 'E-Rickshaw'}
                    </span>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{v.registration_number}</div>
                  </td>
                  <td>{v.partner_name}<div style={{ fontSize: 11, color: '#64748b' }}>{v.partner_code} · {v.partner_mobile}</div></td>
                  <td>{v.city}<div style={{ fontSize: 11, color: '#64748b' }}>{v.operating_zone}</div></td>
                  <td><ApprovalBadge status={v.approval_status} /></td>
                  <td>
                    <AssignmentStatusBadge status={v.facts?.ad_assignment_status} />
                    {v.active_campaign_name && <div style={{ fontSize: 11, marginTop: 3 }}>{v.active_campaign_name}</div>}
                    {Array.isArray(v.active_ad_spaces) && v.active_ad_spaces.length > 0 && (
                      <div style={{ fontSize: 10, color: '#1d4ed8', marginTop: 2 }}>{v.active_ad_spaces.join(', ')}</div>
                    )}
                  </td>
                  <td><ApprovalBadge status={v.physical_cover_status} /></td>
                  <td>
                    <GpsFreshnessBadge freshness={v.gps_freshness} />
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                      Active: {formatRelativeTime(v.last_gps_at)} · {formatDateTime(v.last_gps_at)}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-sm" onClick={() => openVehicleGps(v.id)}>Route Map</button>
                      {v.approval_status === 'APPROVED' ? (
                        <button type="button" className="btn btn-sm" onClick={() => handleVehicleSuspend(v, 'SUSPENDED')}>Suspend</button>
                      ) : (
                        <button type="button" className="btn btn-sm btn-success" onClick={() => handleVehicleSuspend(v, 'APPROVED')}>Approve</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedPartner && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 820 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>{selectedPartner.partner.full_name} ({selectedPartner.partner.partner_code})</h3>
              <button type="button" className="btn btn-sm" onClick={() => setSelectedPartner(null)}>Close</button>
            </div>
            <div className="grid-2" style={{ marginBottom: 12, fontSize: 13 }}>
              <div className="card" style={{ padding: 12 }}>
                <strong>Identity & Location</strong>
                <div>Mobile: {selectedPartner.partner.mobile}</div>
                <div>City / Zone: {selectedPartner.partner.city} · {selectedPartner.partner.operating_zone}</div>
                <div>Status: <ApprovalBadge status={selectedPartner.partner.approval_status} /></div>
                {selectedPartner.partner.approval_reason && <div>Reason: {selectedPartner.partner.approval_reason}</div>}
              </div>
              <div className="card" style={{ padding: 12 }}>
                <strong>Payout Details</strong>
                <div>Masked: {selectedPartner.partner.payout_masked}</div>
                {selectedPartner.partner.payout_details ? (
                  <div style={{ marginTop: 4, color: '#0369a1', fontSize: 12 }}>
                    Authorized View: {selectedPartner.partner.payout_details.upi_id || `${selectedPartner.partner.payout_details.bank_account_number} (${selectedPartner.partner.payout_details.bank_ifsc})`}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Full bank/UPI restricted to Finance/Super Admin</div>
                )}
              </div>
            </div>
            <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>Assignments History ({selectedPartner.assignments.length})</h4>
            <div className="table-wrap" style={{ marginBottom: 12 }}>
              <table className="data-table">
                <thead><tr><th>Code</th><th>Campaign</th><th>Client</th><th>Rate</th><th>Status</th></tr></thead>
                <tbody>
                  {selectedPartner.assignments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.assignment_code}</td><td>{a.campaign_name}</td><td>{a.client_name}</td><td>₹{a.partner_daily_rate}/d</td><td><AssignmentStatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>Payout History ({selectedPartner.payouts.length})</h4>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Payout Code</th><th>Amount</th><th>Method</th><th>Reference</th><th>Date</th></tr></thead>
                <tbody>
                  {selectedPartner.payouts.map((py) => (
                    <tr key={py.id}><td>{py.payout_code}</td><td>₹{py.amount}</td><td>{py.payment_method}</td><td>{py.transaction_reference}</td><td>{formatDateTime(py.paid_at)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {selectedVehicleGps && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 840 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>{selectedVehicleGps.vehicle.vehicle_code} — GPS Route & Freshness</h3>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {selectedVehicleGps.vehicle.registration_number} · Partner: {selectedVehicleGps.vehicle.partner_name} ·{' '}
                  Last Update: {formatDateTime(selectedVehicleGps.vehicle.last_gps_at)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <GpsFreshnessBadge freshness={selectedVehicleGps.vehicle.gps_freshness} />
                <button type="button" className="btn btn-sm" onClick={() => setSelectedVehicleGps(null)}>Close</button>
              </div>
            </div>
            <RouteMap
              vehicles={[selectedVehicleGps.vehicle]}
              routePoints={selectedVehicleGps.points}
              gaps={selectedVehicleGps.gaps}
              height={380}
            />
          </div>
        </div>
      )}

      {showAddPartner && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Admin-Assisted Partner & Vehicle Onboarding</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowAddPartner(false)}>Close</button>
            </div>
            <form onSubmit={handleCreatePartner}>
              <div className="grid-2">
                <div className="field"><label>Driver / Owner Name *</label><input className="input" required value={newPartner.full_name} onChange={(e) => setNewPartner({ ...newPartner, full_name: e.target.value })} /></div>
                <div className="field"><label>Mobile Number *</label><input className="input" required value={newPartner.mobile} onChange={(e) => setNewPartner({ ...newPartner, mobile: e.target.value })} /></div>
                <div className="field">
                  <label>Vehicle Category *</label>
                  <select className="select" value={newPartner.vehicle_category} onChange={(e) => setNewPartner({ ...newPartner, vehicle_category: e.target.value })}>
                    <option value="E_RICKSHAW">E-Rickshaw</option>
                    <option value="TAXI_CAB">Taxi / Cab</option>
                  </select>
                </div>
                <div className="field"><label>Vehicle Registration No *</label><input className="input" required value={newPartner.registration_number} onChange={(e) => setNewPartner({ ...newPartner, registration_number: e.target.value })} placeholder="UP32ER9999" /></div>
                <div className="field"><label>City *</label><input className="input" required value={newPartner.city} onChange={(e) => setNewPartner({ ...newPartner, city: e.target.value })} /></div>
                <div className="field"><label>Operating Zone</label><input className="input" value={newPartner.operating_zone} onChange={(e) => setNewPartner({ ...newPartner, operating_zone: e.target.value })} /></div>
                <div className="field"><label>UPI ID (Encrypted at rest)</label><input className="input" value={newPartner.upi_id} onChange={(e) => setNewPartner({ ...newPartner, upi_id: e.target.value })} placeholder="name@upi" /></div>
                <div className="field"><label>Driver Photo</label><input className="input" type="file" accept="image/*" onChange={async (e) => {
                  if (e.target.files?.[0]) setNewPartner({ ...newPartner, driver_photo: await fileToDataUrl(e.target.files[0]) });
                }} /></div>
                <div className="field"><label>Vehicle Photo</label><input className="input" type="file" accept="image/*" onChange={async (e) => {
                  if (e.target.files?.[0]) setNewPartner({ ...newPartner, vehicle_photo: await fileToDataUrl(e.target.files[0]) });
                }} /></div>
              </div>
              <label style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center', marginBottom: 14 }}>
                <input type="checkbox" checked={newPartner.auto_approve} onChange={(e) => setNewPartner({ ...newPartner, auto_approve: e.target.checked })} />
                Approve partner & vehicle immediately
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowAddPartner(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Onboard Partner</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
