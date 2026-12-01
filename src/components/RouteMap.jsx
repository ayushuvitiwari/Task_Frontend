import { useMemo, useState } from 'react';
import { formatDateTime } from '../lib/api';
import { GpsFreshnessBadge } from './Badges';

/**
 * Interactive offline-safe SVG geo map supporting:
 * 1) Fleet overview mode (multiple vehicle pins with Live/Stale/Unavailable indicators)
 * 2) Route history mode (polyline trail, numbered stops, tracking gaps, and Area-Only privacy circle)
 */
export default function RouteMap({
  vehicles = [],
  routePoints = [],
  gaps = [],
  gpsDetailLevel = 'PRECISE',
  height = 360,
  onSelectVehicle = null,
  selectedVehicleId = null
}) {
  const [zoom, setZoom] = useState(1);
  const [hovered, setHovered] = useState(null);

  const coords = useMemo(() => {
    const list = [];
    for (const v of vehicles) {
      if (v.last_gps_lat !== null && v.last_gps_lat !== undefined && v.last_gps_lng !== null && v.last_gps_lng !== undefined) {
        list.push({ lat: Number(v.last_gps_lat), lng: Number(v.last_gps_lng) });
      }
    }
    for (const pt of routePoints) {
      if (pt.latitude !== undefined && pt.longitude !== undefined) {
        list.push({ lat: Number(pt.latitude), lng: Number(pt.longitude) });
      }
    }
    return list;
  }, [vehicles, routePoints]);

  const bounds = useMemo(() => {
    if (coords.length === 0) {
      return { minLat: 26.80, maxLat: 26.90, minLng: 80.89, maxLng: 81.03 };
    }
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const c of coords) {
      if (c.lat < minLat) minLat = c.lat;
      if (c.lat > maxLat) maxLat = c.lat;
      if (c.lng < minLng) minLng = c.lng;
      if (c.lng > maxLng) maxLng = c.lng;
    }
    const padLat = Math.max(0.012, (maxLat - minLat) * 0.22);
    const padLng = Math.max(0.012, (maxLng - minLng) * 0.22);
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng
    };
  }, [coords]);

  const width = 760;
  const mapH = 400;

  function project(lat, lng) {
    const xRatio = (lng - bounds.minLng) / (bounds.maxLng - bounds.minLng || 0.01);
    const yRatio = 1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat || 0.01);
    const cx = width / 2;
    const cy = mapH / 2;
    return {
      x: cx + (xRatio * width - cx) * zoom,
      y: cy + (yRatio * mapH - cy) * zoom
    };
  }

  const routeSvgPoints = routePoints.map((pt) => {
    const p = project(Number(pt.latitude), Number(pt.longitude));
    return { ...pt, x: p.x, y: p.y };
  });

  const polylineStr = routeSvgPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  if (gpsDetailLevel === 'DISABLED') {
    return (
      <div style={{
        height,
        borderRadius: 12,
        border: '1px dashed #cbd5e1',
        background: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        color: '#64748b',
        textAlign: 'center'
      }}>
        <strong>GPS Location Sharing Disabled for Client Policy</strong>
        <p style={{ margin: '6px 0 0', fontSize: 13 }}>
          Admin has configured this client account with location detail level: DISABLED.
        </p>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid #cbd5e1', background: '#e8eef5' }}>
      <div style={{
        position: 'absolute',
        top: 10,
        left: 10,
        zIndex: 4,
        background: 'rgba(255,255,255,0.94)',
        padding: '6px 10px',
        borderRadius: 8,
        fontSize: 11,
        fontWeight: 600,
        boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
        display: 'flex',
        gap: 10,
        alignItems: 'center',
        flexWrap: 'wrap'
      }}>
        <span style={{ color: '#15803d' }}>● Live GPS</span>
        <span style={{ color: '#b45309' }}>● Stale GPS</span>
        <span style={{ color: '#475569' }}>● Unavailable</span>
        {gpsDetailLevel === 'AREA_ONLY' && (
          <span className="badge badge-blue">Zone-Only Privacy Mode</span>
        )}
      </div>

      <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 4, display: 'flex', gap: 4 }}>
        <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.25).toFixed(2))))}>+</button>
        <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}>-</button>
        <button type="button" className="btn btn-sm" onClick={() => setZoom(1)}>Reset</button>
      </div>

      <svg viewBox={`0 0 ${width} ${mapH}`} style={{ width: '100%', height, display: 'block', background: '#eef3f8' }}>
        <defs>
          <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#dbe4ee" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={mapH} fill="url(#cityGrid)" />

        {/* Subtle arterial road aesthetics */}
        <path d={`M 0 ${mapH * 0.52} Q ${width * 0.45} ${mapH * 0.42}, ${width} ${mapH * 0.55}`} fill="none" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
        <path d={`M ${width * 0.38} 0 Q ${width * 0.42} ${mapH * 0.5}, ${width * 0.52} ${mapH}`} fill="none" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />

        {/* Route polyline */}
        {routeSvgPoints.length > 1 && gpsDetailLevel !== 'AREA_ONLY' && (
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylineStr}
          />
        )}

        {/* Route waypoints or Area-Only Privacy Zones */}
        {routeSvgPoints.map((pt, idx) => {
          if (gpsDetailLevel === 'AREA_ONLY') {
            return (
              <g key={pt.id || idx}>
                <circle cx={pt.x} cy={pt.y} r="36" fill="rgba(37, 99, 235, 0.14)" stroke="#2563eb" strokeDasharray="4 4" />
                <text x={pt.x} y={pt.y + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e40af">
                  {pt.area_label || 'Zone'}
                </text>
              </g>
            );
          }
          const isStart = idx === 0;
          const isEnd = idx === routeSvgPoints.length - 1;
          return (
            <g
              key={pt.id || idx}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHovered({ type: 'point', data: pt, idx })}
              onMouseLeave={() => setHovered(null)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isEnd ? 8 : isStart ? 7 : 5}
                fill={isEnd ? '#16a34a' : isStart ? '#0f172a' : '#2563eb'}
                stroke="#ffffff"
                strokeWidth="2"
              />
              {(isStart || isEnd) && (
                <text x={pt.x} y={pt.y - 12} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
                  {isEnd ? 'Latest' : 'Start'}
                </text>
              )}
            </g>
          );
        })}

        {/* Fleet vehicle pins */}
        {vehicles.map((v) => {
          if (v.last_gps_lat === null || v.last_gps_lat === undefined) return null;
          const { x, y } = project(Number(v.last_gps_lat), Number(v.last_gps_lng));
          const status = v.gps_freshness?.status || 'UNAVAILABLE';
          const color = status === 'ONLINE' ? '#16a34a' : status === 'STALE' ? '#d97706' : '#64748b';
          const isSelected = selectedVehicleId && Number(selectedVehicleId) === Number(v.id);

          return (
            <g
              key={v.id}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectVehicle && onSelectVehicle(v)}
              onMouseEnter={() => setHovered({ type: 'vehicle', data: v })}
              onMouseLeave={() => setHovered(null)}
            >
              {status === 'ONLINE' && (
                <circle cx={x} cy={y} r="14" fill="rgba(22, 163, 74, 0.2)" />
              )}
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 10 : 7.5}
                fill={color}
                stroke={isSelected ? '#0f172a' : '#ffffff'}
                strokeWidth={isSelected ? 3 : 2}
              />
              <text x={x} y={y + 18} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e293b">
                {v.vehicle_code}
              </text>
            </g>
          );
        })}

        {coords.length === 0 && (
          <text x={width / 2} y={mapH / 2} textAnchor="middle" fill="#64748b" fontSize="14" fontWeight="600">
            No GPS coordinates recorded for this selection yet
          </text>
        )}
      </svg>

      {hovered && (
        <div style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          right: 10,
          background: 'rgba(15, 23, 42, 0.94)',
          color: '#fff',
          padding: '10px 14px',
          borderRadius: 10,
          fontSize: 12,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8
        }}>
          {hovered.type === 'vehicle' ? (
            <>
              <div>
                <strong>{hovered.data.vehicle_code}</strong> • {hovered.data.operating_zone || hovered.data.city}
                {hovered.data.active_campaign_name ? ` • Ad: ${hovered.data.active_campaign_name}` : ' • No Active Ad'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <GpsFreshnessBadge freshness={hovered.data.gps_freshness} />
                <span>Last: {formatDateTime(hovered.data.last_gps_at)}</span>
              </div>
            </>
          ) : (
            <>
              <div>
                <strong>Stop #{hovered.idx + 1}</strong> • {hovered.data.area_label || 'Route point'} ({hovered.data.latitude}, {hovered.data.longitude})
              </div>
              <div>
                Speed: {hovered.data.speed ?? 0} km/h • {formatDateTime(hovered.data.recorded_at)}
              </div>
            </>
          )}
        </div>
      )}

      {gaps.length > 0 && (
        <div style={{ background: '#fffbeb', borderTop: '1px solid #fde68a', padding: '8px 12px', fontSize: 12, color: '#92400e' }}>
          <strong>Tracking Gaps Detected ({gaps.length}):</strong>{' '}
          {gaps.map((g, i) => (
            <span key={i}>
              {i > 0 ? ' | ' : ''}
              {g.duration_minutes} min gap ({formatDateTime(g.from_time)} → {formatDateTime(g.to_time)})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
