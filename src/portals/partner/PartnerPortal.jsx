import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiRequest,
  clearStoredSession,
  fileToDataUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  getStoredSession,
  saveStoredSession
} from '../../lib/api';
import { ApprovalBadge, AssignmentStatusBadge, GpsFreshnessBadge } from '../../components/Badges';

export default function PartnerPortal({ onSwitchPortal }) {
  const [session, setSession] = useState(() => getStoredSession('PARTNER'));
  const [authView, setAuthView] = useState('login'); // login | register
  const [loginMode, setLoginMode] = useState('password'); // password | otp
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [regForm, setRegForm] = useState({
    full_name: '',
    mobile: '',
    city: 'Lucknow',
    operating_zone: '',
    vehicle_category: 'E_RICKSHAW',
    registration_number: '',
    payout_method: 'UPI',
    upi_id: '',
    bank_account_name: '',
    bank_account_number: '',
    bank_ifsc: '',
    driver_photo: '',
    vehicle_photo: '',
    identity_doc_photo: '',
    gps_consent_given: true,
    password: ''
  });

  const [tab, setTab] = useState('ads'); // ads | earnings | profile
  const [adsData, setAdsData] = useState(null);
  const [earningsData, setEarningsData] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [ticketsData, setTicketsData] = useState({ tickets: [], ad_requests: [], support_tickets: [] });
  const [ticketForm, setTicketForm] = useState({ category: 'DAMAGED_COVER', subject: '', description: '' });
  const [gpsQueue, setGpsQueue] = useState([]);
  const [offlineSim, setOfflineSim] = useState(false);
  const [liveMode, setLiveMode] = useState('off'); // off | real | sim
  const [liveTelemetry, setLiveTelemetry] = useState(null);
  const [pointsSavedCount, setPointsSavedCount] = useState(0);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', payout_method: 'UPI', notes: '' });
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);

  const gpsQueueRef = useRef([]);
  const offlineSimRef = useRef(false);
  const lastSentAtRef = useRef(0);
  const simCursorRef = useRef(null);

  useEffect(() => { gpsQueueRef.current = gpsQueue; }, [gpsQueue]);
  useEffect(() => { offlineSimRef.current = offlineSim; }, [offlineSim]);

  const loadPartnerData = useCallback(async () => {
    if (!session) return;
    try {
      setError('');
      const [a, e, p, t] = await Promise.all([
        apiRequest('PARTNER', '/api/partner/ads'),
        apiRequest('PARTNER', '/api/partner/earnings'),
        apiRequest('PARTNER', '/api/partner/profile'),
        apiRequest('PARTNER', '/api/partner/tickets')
      ]);
      setAdsData(a);
      setEarningsData(e);
      setProfileData(p);
      setTicketsData(t);
    } catch (err) {
      setError(err.message);
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiRequest('PARTNER', '/api/partner/ads'),
      apiRequest('PARTNER', '/api/partner/earnings'),
      apiRequest('PARTNER', '/api/partner/profile'),
      apiRequest('PARTNER', '/api/partner/tickets')
    ]).then(([a, e, p, t]) => {
      if (!active) return;
      setAdsData(a);
      setEarningsData(e);
      setProfileData(p);
      setTicketsData(t);
      setError('');
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [session]);

  async function handleRequestOtp() {
    setAuthError('');
    setAuthMsg('');
    try {
      const res = await apiRequest(null, '/api/auth/otp/request', {
        method: 'POST',
        body: { portal: 'PARTNER', mobile },
        skipAuth: true
      });
      setDemoOtp(res.demo_otp || '');
      if (res.demo_otp) setOtpCode(res.demo_otp);
      setAuthMsg(`OTP sent to ${mobile}`);
    } catch (err) {
      setAuthError(err.message);
    }
  }

  async function handlePartnerLogin(e) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = loginMode === 'password'
        ? await apiRequest(null, '/api/auth/partner/login', {
            method: 'POST',
            body: { mobile, password },
            skipAuth: true
          })
        : await apiRequest(null, '/api/auth/otp/verify', {
            method: 'POST',
            body: { portal: 'PARTNER', mobile, otp_code: otpCode },
            skipAuth: true
          });
      saveStoredSession('PARTNER', res);
      setSession(res);
    } catch (err) {
      setAuthError(err.message);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiRequest(null, '/api/auth/partner/register', {
        method: 'POST',
        body: regForm,
        skipAuth: true
      });
      setAuthMsg(`Registered ${res.partner_code} (${res.vehicle_code})! Account is PENDING admin approval.`);
      setMobile(regForm.mobile);
      setAuthView('login');
    } catch (err) {
      setAuthError(err.message);
    }
  }

  const intervalSeconds = Math.max(1, Number(profileData?.gps_config?.interval_seconds || 30));
  const areaLabel = profileData?.vehicle?.operating_zone || profileData?.partner?.city || 'Lucknow';

  const uploadSingleOrQueuedPoint = useCallback(async (point) => {
    setLiveTelemetry({
      lat: point.latitude,
      lng: point.longitude,
      speed: point.speed,
      accuracy: point.accuracy,
      recorded_at: point.recorded_at
    });

    if (offlineSimRef.current || !navigator.onLine) {
      setGpsQueue((q) => [...q, point]);
      return;
    }

    try {
      const allPoints = [...gpsQueueRef.current, point];
      const res = await apiRequest('PARTNER', '/api/partner/gps', {
        method: 'POST',
        body: { points: allPoints }
      });
      setGpsQueue([]);
      setPointsSavedCount((c) => c + (res.uploaded_count || 1));
    } catch (err) {
      setGpsQueue((q) => [...q, point]);
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (!session || liveMode === 'off') return;
    if (!profileData?.partner?.gps_consent_given) return;

    const minMs = intervalSeconds * 1000;

    if (liveMode === 'real') {
      if (!navigator.geolocation) {
        return;
      }
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const now = Date.now();
          if (now - lastSentAtRef.current < minMs - 150) return;
          lastSentAtRef.current = now;
          const speedKmh = pos.coords.speed !== null && pos.coords.speed !== undefined
            ? Number((pos.coords.speed * 3.6).toFixed(1))
            : 0;
          uploadSingleOrQueuedPoint({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy || 10),
            speed: speedKmh,
            heading: pos.coords.heading ?? null,
            area_label: areaLabel,
            recorded_at: new Date().toISOString()
          });
        },
        (geoErr) => {
          setError(`Mobile GPS error: ${geoErr.message}`);
          setLiveMode('off');
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }

    if (liveMode === 'sim') {
      if (!simCursorRef.current) {
        simCursorRef.current = {
          lat: profileData?.vehicle?.last_gps_lat || 26.8467,
          lng: profileData?.vehicle?.last_gps_lng || 80.9462,
          angle: 0.4
        };
      }
      const timer = setInterval(() => {
        const cur = simCursorRef.current;
        cur.angle += (Math.random() - 0.45) * 0.25;
        const stepDeg = 0.00018;
        cur.lat = Number((cur.lat + Math.cos(cur.angle) * stepDeg).toFixed(6));
        cur.lng = Number((cur.lng + Math.sin(cur.angle) * stepDeg).toFixed(6));
        uploadSingleOrQueuedPoint({
          latitude: cur.lat,
          longitude: cur.lng,
          accuracy: 6,
          speed: Math.round(14 + Math.random() * 8),
          area_label: areaLabel,
          recorded_at: new Date().toISOString()
        });
      }, minMs);
      return () => clearInterval(timer);
    }
  }, [session, liveMode, intervalSeconds, areaLabel, profileData?.partner?.gps_consent_given, profileData?.vehicle?.last_gps_lat, profileData?.vehicle?.last_gps_lng, uploadSingleOrQueuedPoint]);

  async function handleLogout() {
    setLiveMode('off');
    try { await apiRequest('PARTNER', '/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    clearStoredSession('PARTNER');
    setSession(null);
  }

  async function handleRedButtonTap() {
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('PARTNER', '/api/partner/ad-request', {
        method: 'POST',
        body: { notes: 'Partner tapped red I WANT AN AD button.' }
      });
      setMsg(res.message);
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendGpsPing(useBrowserGeo = false) {
    setError('');
    setMsg('');
    const buildPoint = (lat, lng, speed) => ({
      latitude: Number(lat.toFixed(5)),
      longitude: Number(lng.toFixed(5)),
      accuracy: 9,
      speed,
      area_label: profileData?.vehicle?.operating_zone || profileData?.partner?.city || 'Lucknow',
      recorded_at: new Date().toISOString()
    });

    let point;
    if (useBrowserGeo && navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 })
        );
        point = buildPoint(pos.coords.latitude, pos.coords.longitude, pos.coords.speed || 12);
      } catch {
        setError('Browser location unavailable; use simulated GPS ping instead.');
        return;
      }
    } else {
      const baseLat = profileData?.vehicle?.last_gps_lat || 26.8467;
      const baseLng = profileData?.vehicle?.last_gps_lng || 80.9462;
      point = buildPoint(
        baseLat + (Math.random() - 0.5) * 0.004,
        baseLng + (Math.random() - 0.5) * 0.004,
        Math.round(12 + Math.random() * 12)
      );
    }

    if (offlineSim) {
      setGpsQueue((q) => [...q, point]);
      setMsg('Offline mode: GPS coordinate queued locally for reconnect upload.');
      return;
    }

    try {
      const allPoints = [...gpsQueue, point];
      const res = await apiRequest('PARTNER', '/api/partner/gps', {
        method: 'POST',
        body: { points: allPoints }
      });
      setGpsQueue([]);
      setMsg(`Uploaded ${res.uploaded_count} GPS ping(s) — Status: ${res.gps_freshness.label}`);
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleFlushQueue() {
    if (gpsQueue.length === 0) return;
    try {
      const res = await apiRequest('PARTNER', '/api/partner/gps', {
        method: 'POST',
        body: { points: gpsQueue }
      });
      setGpsQueue([]);
      setOfflineSim(false);
      setMsg(`Reconnected & synced ${res.uploaded_count} queued GPS points!`);
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleConsentToggle(consent) {
    try {
      await apiRequest('PARTNER', '/api/partner/gps-consent', {
        method: 'POST',
        body: { consent_given: consent }
      });
      setMsg(consent ? 'GPS sharing consent enabled' : 'GPS sharing paused');
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleIntervalChange(sec) {
    try {
      await apiRequest('PARTNER', '/api/partner/gps-consent', {
        method: 'POST',
        body: { consent_given: profileData?.partner?.gps_consent_given, gps_interval_seconds: Number(sec) }
      });
      setMsg(`GPS interval set to ${sec}s`);
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateTicket(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('PARTNER', '/api/partner/tickets', {
        method: 'POST',
        body: ticketForm
      });
      setMsg(`Support ticket ${res.ticket.ticket_code} created!`);
      setTicketForm({ category: 'DAMAGED_COVER', subject: '', description: '' });
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRequestWithdrawal(e) {
    e.preventDefault();
    if (submittingWithdraw) return;
    setError('');
    setMsg('');
    const amt = Number(withdrawForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid withdrawal amount greater than ₹0.');
      return;
    }
    setSubmittingWithdraw(true);
    try {
      const key = `WDR-${Date.now()}-${amt}`;
      const res = await apiRequest('PARTNER', '/api/partner/withdrawals', {
        method: 'POST',
        body: {
          amount: amt,
          payout_method: withdrawForm.payout_method,
          notes: withdrawForm.notes,
          idempotency_key: key
        }
      });
      setMsg(`Withdrawal request ${res.withdrawal.withdrawal_code} submitted for ${formatCurrency(res.withdrawal.amount)}.`);
      setWithdrawForm({ amount: '', payout_method: profileData?.partner?.payout_method || 'UPI', notes: '' });
      loadPartnerData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingWithdraw(false);
    }
  }

  if (!session) {
    return (
      <div className="partner-device-wrap">
        <div className="partner-phone">
          <div className="partner-header">
            <div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>eVijay Ads Partner</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>E-Rickshaw Driver & Owner App</div>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onSwitchPortal('/')}>Portals</button>
          </div>

          <div className="partner-body">
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <button type="button" className={`btn btn-sm ${authView === 'login' ? 'btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => setAuthView('login')}>Partner Login</button>
              <button type="button" className={`btn btn-sm ${authView === 'register' ? 'btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => setAuthView('register')}>New Registration</button>
            </div>

            {authError && <div className="alert-banner alert-error">{authError}</div>}
            {authMsg && <div className="alert-banner alert-success">{authMsg}</div>}

            {authView === 'login' ? (
              <div className="card">
                <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                  <button type="button" className={`btn btn-sm ${loginMode === 'password' ? 'btn-primary' : ''}`} onClick={() => setLoginMode('password')}>Mobile + Password</button>
                  <button type="button" className={`btn btn-sm ${loginMode === 'otp' ? 'btn-primary' : ''}`} onClick={() => setLoginMode('otp')}>Mobile + OTP</button>
                </div>

                <form onSubmit={handlePartnerLogin}>
                  <div className="field"><label>Registered Mobile Number</label><input className="input" required placeholder="Enter registered mobile number" value={mobile} onChange={(e) => setMobile(e.target.value)} /></div>

                  {loginMode === 'password' ? (
                    <div className="field"><label>Password</label><input className="input" type="password" required placeholder="Enter password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                  ) : (
                    <>
                      <button type="button" className="btn btn-sm" style={{ marginBottom: 10, width: '100%' }} onClick={handleRequestOtp}>Send OTP</button>
                      {demoOtp && <div className="alert-banner alert-info">Demo OTP: <strong>{demoOtp}</strong></div>}
                      <div className="field"><label>6-Digit OTP</label><input className="input" required placeholder="Enter 6-digit OTP" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} /></div>
                    </>
                  )}

                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Login to Partner App</button>
                </form>
              </div>
            ) : (
              <div className="card">
                <form onSubmit={handleRegister}>
                  <div className="field"><label>Driver / Owner Full Name *</label><input className="input" required value={regForm.full_name} onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })} /></div>
                  <div className="field"><label>Mobile Number *</label><input className="input" required value={regForm.mobile} onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })} /></div>
                  <div className="field">
                    <label>Vehicle Category *</label>
                    <select className="select" value={regForm.vehicle_category} onChange={(e) => setRegForm({ ...regForm, vehicle_category: e.target.value })}>
                      <option value="E_RICKSHAW">E-Rickshaw</option>
                      <option value="TAXI_CAB">Taxi / Cab</option>
                    </select>
                  </div>
                  <div className="field"><label>Vehicle Registration No *</label><input className="input" required value={regForm.registration_number} onChange={(e) => setRegForm({ ...regForm, registration_number: e.target.value })} placeholder="UP32ER7788" /></div>
                  <div className="grid-2">
                    <div className="field"><label>City *</label><input className="input" required value={regForm.city} onChange={(e) => setRegForm({ ...regForm, city: e.target.value })} /></div>
                    <div className="field"><label>Operating Area</label><input className="input" value={regForm.operating_zone} onChange={(e) => setRegForm({ ...regForm, operating_zone: e.target.value })} /></div>
                  </div>
                  <div className="field"><label>UPI ID (Secured)</label><input className="input" value={regForm.upi_id} onChange={(e) => setRegForm({ ...regForm, upi_id: e.target.value })} placeholder="driver@upi" /></div>
                  <div className="field"><label>Vehicle Photo</label><input className="input" type="file" accept="image/*" onChange={async (e) => {
                    if (e.target.files?.[0]) setRegForm({ ...regForm, vehicle_photo: await fileToDataUrl(e.target.files[0]) });
                  }} /></div>
                  <div className="field"><label>Password *</label><input className="input" type="password" required value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} placeholder="Create login password" /></div>
                  <div style={{ background: '#eff6ff', padding: 10, borderRadius: 8, fontSize: 11, marginBottom: 12 }}>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                      <input type="checkbox" checked={regForm.gps_consent_given} onChange={(e) => setRegForm({ ...regForm, gps_consent_given: e.target.checked })} />
                      <span>I consent to eVijay Ads background GPS tracking during active Stepney Cover campaigns to verify route coverage and daily earnings.</span>
                    </label>
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Submit for Admin Approval</button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currentAd = adsData?.current_ad;
  const uiState = adsData?.ui_state;
  const summary = earningsData?.summary;

  return (
    <div className="partner-device-wrap">
      <div className="partner-phone">
        <div className="partner-header">
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>{profileData?.partner?.full_name || session.user?.name}</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>
              {adsData?.vehicle?.vehicle_code} · {adsData?.vehicle?.registration_number}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <ApprovalBadge status={adsData?.partner_approval_status || 'PENDING'} />
            <button type="button" className="btn btn-sm" onClick={() => onSwitchPortal('/')}>Portals</button>
          </div>
        </div>

        <div className="partner-body">
          {error && <div className="alert-banner alert-error">{error}</div>}
          {msg && <div className="alert-banner alert-success">{msg}</div>}

          {adsData?.partner_approval_status === 'PENDING' && (
            <div className="alert-banner alert-info">
              <strong>Account Pending Admin Approval:</strong> Our operations team is verifying your vehicle & documents before assigning your first Stepney Cover ad.
            </div>
          )}

          {tab === 'ads' && adsData && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Simple 1-Active-Ad UI State: GREEN RUNNING vs RED I WANT AN AD */}
              {uiState?.color === 'GREEN' && currentAd ? (
                <div className="card" style={{ border: '2px solid #16a34a', background: '#f0fdf4' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="badge badge-green" style={{ fontSize: 13, padding: '5px 12px' }}>● RUNNING</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#15803d' }}>₹{currentAd.partner_daily_rate}/day</span>
                  </div>

                  {currentAd.artwork_url && (
                    <div style={{ textAlign: 'center', marginBottom: 10 }}>
                      <img src={currentAd.artwork_url} alt={currentAd.creative_title} style={{ width: 150, height: 150, borderRadius: '50%', objectFit: 'cover', border: '4px solid #fff', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                    </div>
                  )}

                  <div style={{ fontWeight: 800, fontSize: 16 }}>{currentAd.brand_name || currentAd.client_name}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>{currentAd.campaign_name}</div>
                  <div style={{ fontSize: 12, color: '#475569' }}>Creative: {currentAd.creative_title}</div>
                  {Array.isArray(currentAd.ad_spaces) && currentAd.ad_spaces.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {currentAd.ad_spaces.map((sp) => (
                        <span key={sp} className="badge badge-blue" style={{ fontSize: 10 }}>{sp}</span>
                      ))}
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>
                    Dates: {formatDate(currentAd.start_at)} → {formatDate(currentAd.planned_end_at)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTop: '1px solid #bbf7d0', fontSize: 13 }}>
                    <span>Active Days: <strong>{currentAd.active_days}</strong></span>
                    <span>Earned: <strong style={{ color: '#15803d' }}>{formatCurrency(currentAd.earned_amount)}</strong></span>
                  </div>

                  <button
                    type="button"
                    className="btn"
                    disabled
                    style={{ width: '100%', marginTop: 12, background: '#e2e8f0', color: '#64748b' }}
                  >
                    I WANT AN AD (Disabled while Ad Running)
                  </button>
                </div>
              ) : (
                <div className="card" style={{ border: '2px solid #dc2626', background: '#fef2f2', textAlign: 'center' }}>
                  <div style={{ marginBottom: 8 }}>
                    <span className="badge badge-red" style={{ fontSize: 12 }}>{uiState?.status_badge || 'NO ACTIVE AD'}</span>
                  </div>
                  <p style={{ fontSize: 13, color: '#7f1d1d', margin: '6px 0 14px' }}>{uiState?.message}</p>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ width: '100%', padding: '14px 16px', fontSize: 16, fontWeight: 800 }}
                    disabled={!uiState?.request_button_enabled}
                    onClick={handleRedButtonTap}
                  >
                    {uiState?.open_request ? `REQUEST RECEIVED (${uiState.open_request.ticket_code})` : 'I WANT AN AD'}
                  </button>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
                    Creates a request for the eVijay Ads admin team to arrange your next Stepney Cover.
                  </div>
                </div>
              )}

              <div className="card">
                <h4 className="card-title" style={{ marginBottom: 8 }}>Previous Ads ({adsData.previous_ads.length})</h4>
                {adsData.previous_ads.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b' }}>No completed or stopped ads yet.</div>
                ) : (
                  adsData.previous_ads.map((pa) => (
                    <div key={pa.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{pa.brand_name || pa.campaign_name}</strong>
                        <AssignmentStatusBadge status={pa.status} />
                      </div>
                      <div style={{ color: '#64748b' }}>{formatDate(pa.start_at)} → {formatDate(pa.actual_end_at)} · {pa.active_days}d · {formatCurrency(pa.earned_amount)}</div>
                      {pa.stop_reason && <div style={{ color: '#b91c1c', fontSize: 11 }}>Reason: {pa.stop_reason}</div>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'earnings' && earningsData && summary && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="stat-card" style={{ padding: 12, borderLeft: '4px solid #0f172a' }}>
                  <div className="stat-label">Total Earnings</div>
                  <div className="stat-value" style={{ fontSize: 20 }}>{formatCurrency(summary.total_earnings ?? summary.gross_earned)}</div>
                  <div className="stat-sub">Completed days earned</div>
                </div>
                <div className="stat-card" style={{ padding: 12, borderLeft: '4px solid #16a34a' }}>
                  <div className="stat-label">Available Balance</div>
                  <div className="stat-value" style={{ fontSize: 20, color: '#15803d' }}>{formatCurrency(summary.available_balance)}</div>
                  <div className="stat-sub">Ready to withdraw</div>
                </div>
                <div className="stat-card" style={{ padding: 12 }}>
                  <div className="stat-label">Withdrawn Amount</div>
                  <div className="stat-value" style={{ fontSize: 18 }}>{formatCurrency(summary.withdrawn_amount ?? summary.paid_amount)}</div>
                </div>
                <div className="stat-card" style={{ padding: 12 }}>
                  <div className="stat-label">Pending Withdrawal</div>
                  <div className="stat-value" style={{ fontSize: 18, color: '#b45309' }}>{formatCurrency(summary.pending_withdrawal)}</div>
                </div>
                <div className="stat-card" style={{ padding: 12 }}>
                  <div className="stat-label">Future Earning</div>
                  <div className="stat-value" style={{ fontSize: 18, color: '#475569' }}>{formatCurrency(summary.future_earning)}</div>
                  <div className="stat-sub">Not withdrawable until days complete</div>
                </div>
                <div className="stat-card" style={{ padding: 12 }}>
                  <div className="stat-label">Active Ads & Validity</div>
                  <div className="stat-value" style={{ fontSize: 18 }}>{summary.active_advertisements ?? 0} Active</div>
                  <div className="stat-sub">
                    {summary.completed_days ?? 0}d done · {summary.remaining_days ?? 0}d left (of {summary.total_valid_days ?? 0}d)
                  </div>
                </div>
              </div>

              {/* Withdrawal Request Card */}
              <div className="card" style={{ padding: 12, border: '1px solid #cbd5e1' }}>
                <h4 className="card-title" style={{ marginBottom: 6 }}>Withdraw to Bank / UPI</h4>
                <div style={{ fontSize: 11.5, color: '#475569', marginBottom: 10 }}>
                  Registered Payout Account: <strong>{profileData?.partner?.payout_masked || 'Default Payout'}</strong> ·{' '}
                  Max Withdrawable: <strong style={{ color: '#15803d' }}>{formatCurrency(summary.available_balance)}</strong>
                </div>
                <form onSubmit={handleRequestWithdrawal}>
                  <div className="grid-2" style={{ gap: 8 }}>
                    <div className="field" style={{ marginBottom: 8 }}>
                      <label>Amount (₹)</label>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        max={Math.max(0, Number(summary.available_balance || 0))}
                        step="1"
                        required
                        placeholder="Enter amount"
                        value={withdrawForm.amount}
                        onChange={(e) => setWithdrawForm({ ...withdrawForm, amount: e.target.value })}
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 8 }}>
                      <label>Method</label>
                      <select className="select" value={withdrawForm.payout_method} onChange={(e) => setWithdrawForm({ ...withdrawForm, payout_method: e.target.value })}>
                        <option value="UPI">UPI</option>
                        <option value="BANK">Registered Bank Account</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="btn btn-success btn-sm"
                    style={{ width: '100%' }}
                    disabled={submittingWithdraw || Number(summary.available_balance || 0) <= 0}
                  >
                    {submittingWithdraw ? 'Submitting Request...' : `Request Withdrawal`}
                  </button>
                </form>
              </div>

              {/* Advertisement-wise Earning Breakdown */}
              <div className="card" style={{ padding: 12 }}>
                <h4 className="card-title" style={{ marginBottom: 8 }}>Advertisement-Wise Earnings ({(summary.ad_wise_earnings || []).length})</h4>
                {(summary.ad_wise_earnings || []).length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b' }}>No advertisements assigned yet.</div>
                ) : (
                  (summary.ad_wise_earnings || []).map((ad) => (
                    <div key={ad.assignment_id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{ad.shop_name || ad.campaign_name}</strong>
                        <AssignmentStatusBadge status={ad.status} />
                      </div>
                      <div style={{ color: '#475569' }}>
                        {ad.campaign_name} · {ad.assignment_code} · ₹{ad.driver_payment_per_day}/day
                      </div>
                      {Array.isArray(ad.ad_spaces) && ad.ad_spaces.length > 0 && (
                        <div style={{ fontSize: 11, color: '#1d4ed8', marginTop: 2 }}>Spaces: {ad.ad_spaces.join(', ')}</div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 11.5 }}>
                        <span>Valid: {ad.total_valid_days}d · Done: <strong>{ad.completed_days}d</strong> · Left: {ad.remaining_days}d</span>
                        <span>Earned: <strong style={{ color: '#15803d' }}>{formatCurrency(ad.earned_to_date)}</strong> · Future: {formatCurrency(ad.future_earning)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Withdrawal History */}
              <div className="card" style={{ padding: 12 }}>
                <h4 className="card-title" style={{ marginBottom: 8 }}>Withdrawal History ({(earningsData.withdrawals || []).length})</h4>
                {(earningsData.withdrawals || []).length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b' }}>No withdrawal requests submitted yet.</div>
                ) : (
                  (earningsData.withdrawals || []).map((w) => (
                    <div key={w.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{formatCurrency(w.amount)} ({w.payment_method || w.payout_method})</strong>
                        <ApprovalBadge status={w.status} />
                      </div>
                      <div style={{ color: '#64748b', fontSize: 11 }}>
                        {w.withdrawal_code} · Requested: {formatDateTime(w.requested_at)}
                        {w.paid_at ? ` · Paid: ${formatDateTime(w.paid_at)}` : ''}
                      </div>
                      {w.transaction_id && <div style={{ color: '#15803d', fontSize: 11 }}>Txn ID: {w.transaction_id}</div>}
                      {w.status === 'REJECTED' && w.rejection_reason && (
                        <div style={{ color: '#b91c1c', fontSize: 11 }}>Rejected: {w.rejection_reason} (Restored to Available Balance)</div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="card" style={{ padding: 12 }}>
                <h4 className="card-title" style={{ marginBottom: 8 }}>Direct Payout Batches ({earningsData.payouts.length})</h4>
                {earningsData.payouts.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b' }}>No direct payouts processed yet.</div>
                ) : (
                  earningsData.payouts.map((py) => (
                    <div key={py.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{formatCurrency(py.amount)} ({py.payment_method})</strong>
                        <span className="badge badge-green">{py.status}</span>
                      </div>
                      <div style={{ color: '#64748b' }}>Ref: {py.transaction_reference} · {formatDateTime(py.paid_at)}</div>
                    </div>
                  ))
                )}
              </div>

              <div className="card" style={{ padding: 12 }}>
                <h4 className="card-title" style={{ marginBottom: 8 }}>Daily Earnings Ledger</h4>
                {earningsData.ledger.slice(0, 10).map((e) => (
                  <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                    <div>
                      <strong>{e.earning_date}</strong> · {e.campaign_name}
                      <div style={{ fontSize: 11, color: '#64748b' }}>{e.policy_note}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatCurrency(e.amount)}</strong>
                      <div><ApprovalBadge status={e.payout_status} /></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'profile' && profileData && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>{profileData.partner.full_name}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{profileData.partner.partner_code} · {profileData.partner.mobile}</div>
                    <div style={{ fontSize: 12 }}>{profileData.partner.city} · {profileData.partner.operating_zone}</div>
                  </div>
                  <button type="button" className="btn btn-sm btn-danger" onClick={handleLogout}>Logout</button>
                </div>
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 12 }}>
                  <strong>Payout Account:</strong> {profileData.partner.payout_masked}
                </div>
              </div>

              {/* GPS Consent, 1s Real Mobile Tracking & Background Sync */}
              <div className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13 }}>Real-Time Mobile GPS Tracking</strong>
                  <GpsFreshnessBadge freshness={profileData.vehicle?.gps_freshness} />
                </div>
                <div style={{ fontSize: 11, color: '#475569', background: '#f8fafc', padding: 8, borderRadius: 8, marginBottom: 8 }}>
                  {profileData.gps_config.battery_guidance}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 12 }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input type="checkbox" checked={Boolean(profileData.partner.gps_consent_given)} onChange={(e) => handleConsentToggle(e.target.checked)} />
                    Location Consent Active
                  </label>
                  <select className="select" style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }} value={profileData.gps_config.interval_seconds} onChange={(e) => handleIntervalChange(e.target.value)}>
                    <option value="1">Every 1s (Live)</option>
                    <option value="2">Every 2s</option>
                    <option value="5">Every 5s</option>
                    <option value="10">Every 10s</option>
                    <option value="15">Every 15s</option>
                    <option value="30">Every 30s</option>
                    <option value="60">Every 60s</option>
                  </select>
                </div>

                {liveMode !== 'off' && (
                  <div className="alert-banner alert-success" style={{ fontSize: 11, marginBottom: 10 }}>
                    <strong>{liveMode === 'real' ? 'LIVE MOBILE GPS ACTIVE' : 'LIVE ROUTE SIMULATION ACTIVE'}</strong> ({intervalSeconds}s interval)
                    {liveTelemetry && (
                      <div style={{ marginTop: 3 }}>
                        Coords: {liveTelemetry.lat}, {liveTelemetry.lng} · Speed: {liveTelemetry.speed} km/h · Saved: {pointsSavedCount} pts
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${liveMode === 'real' ? 'btn-danger' : 'btn-success'}`}
                    disabled={!profileData.partner.gps_consent_given}
                    onClick={() => {
                      if (liveMode === 'real') {
                        setLiveMode('off');
                      } else if (!navigator.geolocation) {
                        setError('Geolocation is not supported on this device/browser.');
                      } else {
                        setError('');
                        setLiveMode('real');
                      }
                    }}
                  >
                    {liveMode === 'real' ? 'Stop Real Mobile GPS' : 'Start Real Mobile GPS'}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${liveMode === 'sim' ? 'btn-danger' : 'btn-primary'}`}
                    disabled={!profileData.partner.gps_consent_given}
                    onClick={() => setLiveMode((m) => (m === 'sim' ? 'off' : 'sim'))}
                  >
                    {liveMode === 'sim' ? 'Stop Auto-Move' : 'Auto-Move Route Test'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm" onClick={() => handleSendGpsPing(false)}>Single Ping (Sim)</button>
                  <button type="button" className="btn btn-sm" onClick={() => handleSendGpsPing(true)}>Single Ping (Device)</button>
                  <button type="button" className="btn btn-sm" onClick={() => setOfflineSim((o) => !o)}>
                    {offlineSim ? 'Offline: ON' : 'Simulate Offline'}
                  </button>
                  {gpsQueue.length > 0 && (
                    <button type="button" className="btn btn-sm btn-success" onClick={handleFlushQueue}>Sync {gpsQueue.length} Queued</button>
                  )}
                </div>
              </div>

              {/* Support Call & Ticket Creation */}
              <div className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong style={{ fontSize: 13 }}>Partner Support</strong>
                  <a href={`tel:${profileData.support_phone}`} className="btn btn-sm btn-success">
                    Call {profileData.support_phone}
                  </a>
                </div>
                <form onSubmit={handleCreateTicket}>
                  <div className="field">
                    <label>Issue Reason</label>
                    <select className="select" value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}>
                      <option value="DAMAGED_COVER">Damaged Stepney Cover</option>
                      <option value="REMOVED_COVER">Cover Removed / Lost</option>
                      <option value="GPS_ISSUE">GPS / App Issue</option>
                      <option value="VEHICLE_MAINTENANCE">Vehicle Maintenance / Downtime</option>
                      <option value="PAYMENT_QUERY">Payment / Earnings Query</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div className="field"><label>Summary *</label><input className="input" required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} placeholder="Brief issue description..." /></div>
                  <button type="submit" className="btn btn-primary btn-sm" style={{ width: '100%' }}>Submit Support Ticket</button>
                </form>

                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>My Ad Requests & Tickets ({ticketsData.tickets.length})</div>
                  {ticketsData.tickets.map((t) => (
                    <div key={t.id} style={{ padding: '7px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{t.ticket_code} · {t.category}</strong>
                        <ApprovalBadge status={t.status} />
                      </div>
                      <div>{t.subject}</div>
                      {t.resolution_notes && <div style={{ color: '#15803d', fontSize: 11 }}>Update: {t.resolution_notes}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <nav className="partner-bottom-nav">
          <button type="button" className={`partner-tab-btn ${tab === 'ads' ? 'active' : ''}`} onClick={() => setTab('ads')}>
            <span>Ads</span>
          </button>
          <button type="button" className={`partner-tab-btn ${tab === 'earnings' ? 'active' : ''}`} onClick={() => setTab('earnings')}>
            <span>Earnings</span>
          </button>
          <button type="button" className={`partner-tab-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
            <span>Profile & Support</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
