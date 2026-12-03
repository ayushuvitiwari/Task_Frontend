import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatCurrency, formatDate } from '../../lib/api';
import { createPortalSocket } from '../../lib/socket';
import { GpsFreshnessBadge } from '../../components/Badges';
import RouteMap from '../../components/RouteMap';

export default function AdminOverview({ onNavigate }) {
  const [overview, setOverview] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [cityFilter, setCityFilter] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [ov, vh] = await Promise.all([
        apiRequest('ADMIN', '/api/admin/overview'),
        apiRequest('ADMIN', '/api/admin/vehicles')
      ]);
      setOverview(ov);
      setVehicles(vh.vehicles || []);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('ADMIN', '/api/admin/overview'),
      apiRequest('ADMIN', '/api/admin/vehicles')
    ]).then(([ov, vh]) => {
      if (!active) return;
      setOverview(ov);
      setVehicles(vh.vehicles || []);
      setError('');
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, []);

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

  if (error) return <div className="alert-banner alert-error">{error}</div>;
  if (!overview) return <div className="card">Loading platform overview...</div>;

  const { clients, partners, vehicles: vs, campaigns, financials, alerts } = overview;

  const cityPreset = ['Lucknow', 'Gurugram', 'Delhi', 'Noida', 'Kanpur', 'Jaipur', 'Varanasi', 'Agra', 'Ghaziabad', 'Prayagraj'];
  const cityMap = new Map();
  for (const name of cityPreset) cityMap.set(name.toLowerCase(), { label: name, count: 0 });
  for (const v of vehicles) {
    const c = String(v.city || '').trim();
    if (!c) continue;
    const key = c.toLowerCase();
    if (cityMap.has(key)) cityMap.get(key).count += 1;
    else cityMap.set(key, { label: c, count: 1 });
  }
  const cityOptions = Array.from(cityMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const filteredMapVehicles = vehicles.filter((v) => !cityFilter || String(v.city || '').trim().toLowerCase() === cityFilter.toLowerCase());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Clients</div>
          <div className="stat-value">{clients.total}</div>
          <div className="stat-sub">{clients.active} active • {clients.inactive} inactive/suspended</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Partners & Vehicles</div>
          <div className="stat-value">{partners.total} / {vs.total}</div>
          <div className="stat-sub">{partners.pending_approvals} pending approval • {vs.approved} approved vehicles</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Vehicle Ad Status</div>
          <div className="stat-value" style={{ color: '#15803d' }}>{vs.active_ads} Running</div>
          <div className="stat-sub">{vs.stopped_ads} stopped/paused • {vs.no_current_ad} available</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Campaigns</div>
          <div className="stat-value">{campaigns.active} Active</div>
          <div className="stat-sub">{campaigns.completed} completed • {campaigns.draft} draft • {campaigns.ending_soon.length} ending soon</div>
        </div>
      </div>

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">GPS Health (Live vs Stale)</div>
          <div className="stat-value" style={{ fontSize: 18 }}>
            <span style={{ color: '#15803d' }}>{vs.gps_online} Live</span> ·{' '}
            <span style={{ color: '#b45309' }}>{vs.gps_stale} Stale</span> ·{' '}
            <span style={{ color: '#64748b' }}>{vs.gps_unavailable} Off</span>
          </div>
          <div className="stat-sub">Stale coordinates are never labeled live</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Campaign Revenue</div>
          <div className="stat-value">{formatCurrency(financials.campaign_revenue)}</div>
          <div className="stat-sub">Collected: {formatCurrency(financials.client_collected)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Client Outstanding</div>
          <div className="stat-value" style={{ color: financials.client_outstanding_balance > 0 ? '#b45309' : '#0f172a' }}>
            {formatCurrency(financials.client_outstanding_balance)}
          </div>
          <div className="stat-sub">Separate client billing ledger</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Partner Payable / Paid</div>
          <div className="stat-value">{formatCurrency(financials.partner_payable)}</div>
          <div className="stat-sub">Payouts made: {formatCurrency(financials.payouts_made)}</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 className="card-title" style={{ margin: 0 }}>Operational Alerts</h3>
            <button type="button" className="btn btn-sm" onClick={load}>Refresh</button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div style={{ padding: 10, borderRadius: 8, background: alerts.pending_ad_requests > 0 ? '#fef2f2' : '#f8fafc', border: '1px solid #fecaca' }}>
              <strong>Red Button Ad Requests: {alerts.pending_ad_requests}</strong>
              <span style={{ color: '#64748b', marginLeft: 8 }}>Partners waiting for Stepney Cover assignment</span>
              <button type="button" className="btn btn-sm" style={{ float: 'right' }} onClick={() => onNavigate('support')}>Open Queue</button>
            </div>

            <div style={{ padding: 10, borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a' }}>
              <strong>Unresolved Tickets: {alerts.unresolved_tickets}</strong> •{' '}
              <strong>Missing/Stale GPS on Active Ads: {alerts.missing_gps_updates.length}</strong>
              {alerts.missing_gps_updates.slice(0, 3).map((m) => (
                <div key={m.vehicle_id} style={{ fontSize: 12, marginTop: 4, color: '#92400e' }}>
                  • {m.vehicle_code} ({m.registration_number}): {m.gps_status}
                </div>
              ))}
            </div>

            <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <strong>Campaigns Ending Soon ({alerts.campaigns_ending_soon.length})</strong>
              {alerts.campaigns_ending_soon.length === 0 ? (
                <div style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>No active campaigns ending within 14 days.</div>
              ) : (
                alerts.campaigns_ending_soon.map((c) => (
                  <div key={c.id} style={{ fontSize: 12, marginTop: 4 }}>
                    • <strong>{c.name}</strong> ({c.client_name}) — ends {formatDate(c.end_date)}
                  </div>
                ))
              )}
            </div>

            <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <strong>Recently Stopped/Paused Ads ({alerts.stopped_ads.length})</strong>
              {alerts.stopped_ads.slice(0, 4).map((s) => (
                <div key={s.id} style={{ fontSize: 12, marginTop: 4 }}>
                  • {s.vehicle_code} ({s.campaign_name}): {s.stop_reason || 'No reason noted'}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
            <h3 className="card-title" style={{ margin: 0 }}>Live Fleet GPS Map ({filteredMapVehicles.length} Vehicles)</h3>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select className="select" style={{ width: 'auto', padding: '5px 10px', fontSize: 12 }} value={cityFilter} onChange={(e) => { setCityFilter(e.target.value); setSelectedVehicle(null); }}>
                <option value="">All Cities ({vehicles.length})</option>
                {cityOptions.map((ct) => (
                  <option key={ct.label} value={ct.label}>{ct.label} ({ct.count})</option>
                ))}
              </select>
              {selectedVehicle && (
                <GpsFreshnessBadge freshness={selectedVehicle.gps_freshness} />
              )}
            </div>
          </div>
          <RouteMap
            vehicles={filteredMapVehicles}
            cityHint={cityFilter}
            height={320}
            selectedVehicleId={selectedVehicle?.id}
            onSelectVehicle={(v) => setSelectedVehicle(v)}
          />
          {selectedVehicle && (
            <div style={{ marginTop: 10, fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: 10, borderRadius: 8 }}>
              <div>
                <strong>{selectedVehicle.vehicle_code}</strong> ({selectedVehicle.registration_number}) · Partner: {selectedVehicle.partner_name} ·{' '}
                Ad: <strong>{selectedVehicle.ad_state}</strong> · Cover: <strong>{selectedVehicle.physical_cover_status}</strong>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => onNavigate('vehicles')}>Inspect Fleet</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
