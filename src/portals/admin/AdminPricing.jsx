import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatCurrency } from '../../lib/api';

const PRESET_CITIES = ['Lucknow', 'Kanpur', 'Delhi', 'Gurugram', 'Noida', 'Jaipur', 'Varanasi', 'Agra'];

export default function AdminPricing() {
  const [spaces, setSpaces] = useState([]);
  const [pricingRows, setPricingRows] = useState([]);
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [pricingForm, setPricingForm] = useState({
    id: '',
    city: 'Lucknow',
    vehicle_category: 'E_RICKSHAW',
    ad_space: 'Back Side',
    advertiser_price_per_day: '50',
    driver_payment_per_day: '30',
    monthly_discount_pct: '0',
    quarterly_discount_pct: '5',
    half_yearly_discount_pct: '10',
    status: 'ACTIVE'
  });

  const [spaceForm, setSpaceForm] = useState({
    vehicle_category: 'TAXI_CAB',
    name: '',
    default_advertiser_price_per_day: '150',
    default_driver_payment_per_day: '90',
    description: ''
  });

  const loadAll = useCallback(async () => {
    try {
      setError('');
      const qs = new URLSearchParams();
      if (cityFilter) qs.set('city', cityFilter);
      if (categoryFilter) qs.set('vehicle_category', categoryFilter);

      const [spRes, prRes] = await Promise.all([
        apiRequest('ADMIN', '/api/admin/spaces'),
        apiRequest('ADMIN', `/api/admin/pricing?${qs.toString()}`)
      ]);
      setSpaces(spRes.spaces || []);
      setPricingRows(prRes.pricing || []);
    } catch (err) {
      setError(err.message);
    }
  }, [cityFilter, categoryFilter]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (cityFilter) qs.set('city', cityFilter);
    if (categoryFilter) qs.set('vehicle_category', categoryFilter);

    Promise.all([
      apiRequest('ADMIN', '/api/admin/spaces'),
      apiRequest('ADMIN', `/api/admin/pricing?${qs.toString()}`)
    ])
      .then(([spRes, prRes]) => {
        if (!active) return;
        setSpaces(spRes.spaces || []);
        setPricingRows(prRes.pricing || []);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, [cityFilter, categoryFilter]);

  function openNewPricingModal() {
    const defaultCat = 'E_RICKSHAW';
    const matchingSpaces = spaces.filter((s) => s.vehicle_category === defaultCat && s.is_active);
    const firstSpace = matchingSpaces[0];
    setPricingForm({
      id: '',
      city: cityFilter || 'Lucknow',
      vehicle_category: defaultCat,
      ad_space: firstSpace?.name || 'Back Side',
      advertiser_price_per_day: String(firstSpace?.default_advertiser_price_per_day ?? 50),
      driver_payment_per_day: String(firstSpace?.default_driver_payment_per_day ?? 30),
      monthly_discount_pct: '0',
      quarterly_discount_pct: '5',
      half_yearly_discount_pct: '10',
      status: 'ACTIVE'
    });
    setShowPricingModal(true);
  }

  function openEditPricingModal(row) {
    setPricingForm({
      id: row.id,
      city: row.city,
      vehicle_category: row.vehicle_category,
      ad_space: row.ad_space,
      advertiser_price_per_day: String(row.advertiser_price_per_day),
      driver_payment_per_day: String(row.driver_payment_per_day),
      monthly_discount_pct: String(row.monthly_discount_pct ?? 0),
      quarterly_discount_pct: String(row.quarterly_discount_pct ?? 0),
      half_yearly_discount_pct: String(row.half_yearly_discount_pct ?? 0),
      status: row.status || 'ACTIVE'
    });
    setShowPricingModal(true);
  }

  async function handleSavePricing(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      if (pricingForm.id) {
        await apiRequest('ADMIN', `/api/admin/pricing/${pricingForm.id}`, {
          method: 'PUT',
          body: {
            advertiser_price_per_day: Number(pricingForm.advertiser_price_per_day),
            driver_payment_per_day: Number(pricingForm.driver_payment_per_day),
            monthly_discount_pct: Number(pricingForm.monthly_discount_pct || 0),
            quarterly_discount_pct: Number(pricingForm.quarterly_discount_pct || 0),
            half_yearly_discount_pct: Number(pricingForm.half_yearly_discount_pct || 0),
            status: pricingForm.status
          }
        });
        setMsg(`Updated pricing for ${pricingForm.city} · ${pricingForm.ad_space}`);
      } else {
        await apiRequest('ADMIN', '/api/admin/pricing', {
          method: 'POST',
          body: {
            city: pricingForm.city,
            vehicle_category: pricingForm.vehicle_category,
            ad_space: pricingForm.ad_space,
            advertiser_price_per_day: Number(pricingForm.advertiser_price_per_day),
            driver_payment_per_day: Number(pricingForm.driver_payment_per_day),
            monthly_discount_pct: Number(pricingForm.monthly_discount_pct || 0),
            quarterly_discount_pct: Number(pricingForm.quarterly_discount_pct || 0),
            half_yearly_discount_pct: Number(pricingForm.half_yearly_discount_pct || 0),
            status: pricingForm.status
          }
        });
        setMsg(`Saved city pricing for ${pricingForm.city} · ${pricingForm.ad_space}`);
      }
      setShowPricingModal(false);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function togglePricingStatus(row) {
    try {
      const nextStatus = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await apiRequest('ADMIN', `/api/admin/pricing/${row.id}`, {
        method: 'PUT',
        body: { status: nextStatus }
      });
      setMsg(`${row.city} · ${row.ad_space} marked ${nextStatus}`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateSpace(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('ADMIN', '/api/admin/spaces', {
        method: 'POST',
        body: {
          vehicle_category: spaceForm.vehicle_category,
          name: spaceForm.name,
          default_advertiser_price_per_day: Number(spaceForm.default_advertiser_price_per_day),
          default_driver_payment_per_day: Number(spaceForm.default_driver_payment_per_day),
          description: spaceForm.description
        }
      });
      setMsg(`Added advertisement space "${res.space.name}" (${res.space.space_code})`);
      setShowSpaceModal(false);
      setSpaceForm({
        vehicle_category: 'TAXI_CAB',
        name: '',
        default_advertiser_price_per_day: '150',
        default_driver_payment_per_day: '90',
        description: ''
      });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const cityChoices = Array.from(new Set([...PRESET_CITIES, ...pricingRows.map((p) => p.city)]));
  const categorySpacesForModal = spaces.filter((s) => s.vehicle_category === pricingForm.vehicle_category && s.is_active);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>City-Wise Pricing & Advertisement Spaces</h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            Configure daily advertiser price, driver payout/day, package discounts, and vehicle spaces per city.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => setShowSpaceModal(true)}>+ Add New Ad Space</button>
          <button type="button" className="btn btn-primary" onClick={openNewPricingModal}>+ Configure City Pricing</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: 12 }}>
        <select className="select" style={{ width: 'auto' }} value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
          <option value="">All Cities</option>
          {cityChoices.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select className="select" style={{ width: 'auto' }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All Vehicle Categories</option>
          <option value="E_RICKSHAW">E-Rickshaw</option>
          <option value="TAXI_CAB">Taxi / Cab</option>
        </select>
        <span style={{ fontSize: 12, color: '#64748b' }}>
          Showing {pricingRows.length} city pricing rule(s)
        </span>
      </div>

      {/* City Pricing Table */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>City</th>
              <th>Vehicle Category</th>
              <th>Advertisement Space</th>
              <th>Advertiser / Day</th>
              <th>Driver / Day</th>
              <th>Discounts (1M / 3M / 6M)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pricingRows.length === 0 ? (
              <tr><td colSpan={9} className="empty-state">No city pricing rules found for this filter.</td></tr>
            ) : (
              pricingRows.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.pricing_code}</strong></td>
                  <td><strong>{row.city}</strong></td>
                  <td>
                    <span className={`badge ${row.vehicle_category === 'TAXI_CAB' ? 'badge-blue' : 'badge-green'}`}>
                      {row.vehicle_category === 'TAXI_CAB' ? 'Taxi / Cab' : 'E-Rickshaw'}
                    </span>
                  </td>
                  <td><strong>{row.ad_space}</strong></td>
                  <td style={{ fontWeight: 700, color: '#0f172a' }}>{formatCurrency(row.advertiser_price_per_day)}</td>
                  <td style={{ fontWeight: 700, color: '#15803d' }}>{formatCurrency(row.driver_payment_per_day)}</td>
                  <td style={{ fontSize: 12, color: '#475569' }}>
                    {row.monthly_discount_pct || 0}% · {row.quarterly_discount_pct || 0}% · {row.half_yearly_discount_pct || 0}%
                  </td>
                  <td>
                    <span className={`badge ${row.status === 'ACTIVE' ? 'badge-green' : 'badge-gray'}`}>{row.status}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-sm" onClick={() => openEditPricingModal(row)}>Edit</button>
                      <button type="button" className="btn btn-sm" onClick={() => togglePricingStatus(row)}>
                        {row.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Advertisement Spaces Catalog */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h4 className="card-title" style={{ margin: 0 }}>Advertisement Space Catalog ({spaces.length})</h4>
          <span style={{ fontSize: 12, color: '#64748b' }}>E-Rickshaw supports 4-space combo (₹200/day default); Taxi/Cab supports extensible spaces.</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
          {spaces.map((sp) => (
            <div key={sp.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#f8fafc', fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong>{sp.name}</strong>
                <span className={`badge ${sp.vehicle_category === 'TAXI_CAB' ? 'badge-blue' : 'badge-green'}`}>
                  {sp.vehicle_category === 'TAXI_CAB' ? 'Taxi / Cab' : 'E-Rickshaw'}
                </span>
              </div>
              <div style={{ color: '#475569', marginBottom: 4 }}>{sp.description || sp.space_code}</div>
              <div>
                Default Advertiser: <strong>{formatCurrency(sp.default_advertiser_price_per_day)}/d</strong> · Driver: <strong style={{ color: '#15803d' }}>{formatCurrency(sp.default_driver_payment_per_day)}/d</strong>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showPricingModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{pricingForm.id ? `Edit Pricing: ${pricingForm.city} (${pricingForm.ad_space})` : 'Configure City-Wise Pricing'}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowPricingModal(false)}>Close</button>
            </div>
            <form onSubmit={handleSavePricing}>
              {!pricingForm.id && (
                <div className="grid-3">
                  <div className="field">
                    <label>City *</label>
                    <input className="input" list="evijay-city-list" required value={pricingForm.city} onChange={(e) => setPricingForm({ ...pricingForm, city: e.target.value })} />
                    <datalist id="evijay-city-list">
                      {PRESET_CITIES.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </div>
                  <div className="field">
                    <label>Vehicle Category *</label>
                    <select
                      className="select"
                      value={pricingForm.vehicle_category}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        const first = spaces.find((s) => s.vehicle_category === nextCat && s.is_active);
                        setPricingForm({
                          ...pricingForm,
                          vehicle_category: nextCat,
                          ad_space: first?.name || '',
                          advertiser_price_per_day: String(first?.default_advertiser_price_per_day ?? 50),
                          driver_payment_per_day: String(first?.default_driver_payment_per_day ?? 30)
                        });
                      }}
                    >
                      <option value="E_RICKSHAW">E-Rickshaw</option>
                      <option value="TAXI_CAB">Taxi / Cab</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Advertisement Space *</label>
                    <select
                      className="select"
                      required
                      value={pricingForm.ad_space}
                      onChange={(e) => {
                        const sp = categorySpacesForModal.find((s) => s.name === e.target.value);
                        setPricingForm({
                          ...pricingForm,
                          ad_space: e.target.value,
                          advertiser_price_per_day: sp ? String(sp.default_advertiser_price_per_day) : pricingForm.advertiser_price_per_day,
                          driver_payment_per_day: sp ? String(sp.default_driver_payment_per_day) : pricingForm.driver_payment_per_day
                        });
                      }}
                    >
                      {categorySpacesForModal.map((s) => (
                        <option key={s.id} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid-2">
                <div className="field">
                  <label>Advertiser Price Per Day (₹) *</label>
                  <input className="input" type="number" min="0" step="0.01" required value={pricingForm.advertiser_price_per_day} onChange={(e) => setPricingForm({ ...pricingForm, advertiser_price_per_day: e.target.value })} />
                </div>
                <div className="field">
                  <label>Driver Payment Per Day (₹) *</label>
                  <input className="input" type="number" min="0" step="0.01" required value={pricingForm.driver_payment_per_day} onChange={(e) => setPricingForm({ ...pricingForm, driver_payment_per_day: e.target.value })} />
                </div>
              </div>

              <div className="grid-3">
                <div className="field"><label>Monthly Discount %</label><input className="input" type="number" min="0" max="100" value={pricingForm.monthly_discount_pct} onChange={(e) => setPricingForm({ ...pricingForm, monthly_discount_pct: e.target.value })} /></div>
                <div className="field"><label>3-Month Discount %</label><input className="input" type="number" min="0" max="100" value={pricingForm.quarterly_discount_pct} onChange={(e) => setPricingForm({ ...pricingForm, quarterly_discount_pct: e.target.value })} /></div>
                <div className="field"><label>6-Month Discount %</label><input className="input" type="number" min="0" max="100" value={pricingForm.half_yearly_discount_pct} onChange={(e) => setPricingForm({ ...pricingForm, half_yearly_discount_pct: e.target.value })} /></div>
              </div>

              <div className="field">
                <label>Status</label>
                <select className="select" value={pricingForm.status} onChange={(e) => setPricingForm({ ...pricingForm, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowPricingModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save City Pricing</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSpaceModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Add Future Advertisement Space</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowSpaceModal(false)}>Close</button>
            </div>
            <form onSubmit={handleCreateSpace}>
              <div className="grid-2">
                <div className="field">
                  <label>Vehicle Category *</label>
                  <select className="select" value={spaceForm.vehicle_category} onChange={(e) => setSpaceForm({ ...spaceForm, vehicle_category: e.target.value })}>
                    <option value="TAXI_CAB">Taxi / Cab</option>
                    <option value="E_RICKSHAW">E-Rickshaw</option>
                  </select>
                </div>
                <div className="field">
                  <label>Advertisement Space Name *</label>
                  <input className="input" required placeholder="e.g. Side Door Panel / Rear Bumper" value={spaceForm.name} onChange={(e) => setSpaceForm({ ...spaceForm, name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Default Advertiser Price/Day (₹) *</label>
                  <input className="input" type="number" min="0" required value={spaceForm.default_advertiser_price_per_day} onChange={(e) => setSpaceForm({ ...spaceForm, default_advertiser_price_per_day: e.target.value })} />
                </div>
                <div className="field">
                  <label>Default Driver Payment/Day (₹) *</label>
                  <input className="input" type="number" min="0" required value={spaceForm.default_driver_payment_per_day} onChange={(e) => setSpaceForm({ ...spaceForm, default_driver_payment_per_day: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Description</label>
                <input className="input" value={spaceForm.description} onChange={(e) => setSpaceForm({ ...spaceForm, description: e.target.value })} placeholder="Placement size & visibility description" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowSpaceModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Ad Space</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
