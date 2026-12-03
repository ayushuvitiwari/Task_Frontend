import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatCurrency, formatDateTime } from '../../lib/api';
import { ApprovalBadge } from '../../components/Badges';

export function AdminSupport() {
  const [tickets, setTickets] = useState([]);
  const [filterType, setFilterType] = useState('');
  const [staff, setStaff] = useState([]);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const tRes = await apiRequest('ADMIN', `/api/admin/tickets?ticket_type=${encodeURIComponent(filterType)}`);
      setTickets(tRes.tickets || []);
      try {
        const sRes = await apiRequest('ADMIN', '/api/admin/staff');
        setStaff(sRes.staff || []);
      } catch {
        // non-super-admin staff may not have admin:users:manage permission
      }
    } catch (err) {
      setError(err.message);
    }
  }, [filterType]);

  useEffect(() => {
    let active = true;
    apiRequest('ADMIN', `/api/admin/tickets?ticket_type=${encodeURIComponent(filterType)}`)
      .then((tRes) => {
        if (!active) return;
        setTickets(tRes.tickets || []);
      })
      .catch((err) => { if (active) setError(err.message); });
    apiRequest('ADMIN', '/api/admin/staff')
      .then((sRes) => { if (active) setStaff(sRes.staff || []); })
      .catch(() => { /* optional permission */ });
    return () => { active = false; };
  }, [filterType]);

  async function saveTicketUpdate(e) {
    e.preventDefault();
    try {
      await apiRequest('ADMIN', `/api/admin/tickets/${editing.id}`, {
        method: 'PATCH',
        body: {
          status: editing.status,
          priority: editing.priority,
          assigned_to: editing.assigned_to || null,
          call_notes: editing.call_notes,
          visit_scheduled_at: editing.visit_scheduled_at,
          resolution_notes: editing.resolution_notes
        }
      });
      setMsg(`Ticket ${editing.ticket_code} updated`);
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Operations Support & Red-Button Ad Requests</h3>
          <div style={{ fontSize: 12, color: '#64748b' }}>Includes requests from partner app's red "I WANT AN AD" button, damaged cover, GPS issues, and client requests.</div>
        </div>
        <select className="select" style={{ width: 'auto' }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
          <option value="">All Requests & Tickets</option>
          <option value="AD_REQUEST">Partner "I WANT AN AD" Requests</option>
          <option value="SUPPORT">Partner Support Tickets</option>
          <option value="CLIENT_REQUEST">Client Requests</option>
        </select>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Type & Category</th>
              <th>Subject & Notes</th>
              <th>Partner / Client</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Updated</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.ticket_code}</strong></td>
                <td>
                  <span className={`badge ${t.ticket_type === 'AD_REQUEST' ? 'badge-red' : 'badge-blue'}`}>{t.ticket_type}</span>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{t.category}</div>
                </td>
                <td>
                  <div style={{ fontWeight: 700 }}>{t.subject}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{t.description}</div>
                  {t.call_notes && <div style={{ fontSize: 11, color: '#0369a1' }}>Call: {t.call_notes}</div>}
                </td>
                <td>
                  {t.partner_name ? `${t.partner_name} (${t.partner_mobile})` : t.client_name || '—'}
                  {t.vehicle_code && <div style={{ fontSize: 11, color: '#64748b' }}>{t.vehicle_code}</div>}
                </td>
                <td><ApprovalBadge status={t.priority === 'HIGH' || t.priority === 'URGENT' ? 'OPEN' : 'IN_PROGRESS'} /></td>
                <td><ApprovalBadge status={t.status} /></td>
                <td style={{ fontSize: 12 }}>{formatDateTime(t.updated_at)}</td>
                <td><button type="button" className="btn btn-sm" onClick={() => setEditing({ ...t })}>Update / Log Call</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Update Ticket {editing.ticket_code}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setEditing(null)}>Close</button>
            </div>
            <form onSubmit={saveTicketUpdate}>
              <div className="grid-2">
                <div className="field">
                  <label>Status</label>
                  <select className="select" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="SCHEDULED">SCHEDULED</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
                <div className="field">
                  <label>Assign Staff</label>
                  <select className="select" value={editing.assigned_to || ''} onChange={(e) => setEditing({ ...editing, assigned_to: e.target.value })}>
                    <option value="">Unassigned</option>
                    {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role_code})</option>)}
                  </select>
                </div>
              </div>
              <div className="field"><label>Visit Scheduled At</label><input className="input" type="datetime-local" value={editing.visit_scheduled_at || ''} onChange={(e) => setEditing({ ...editing, visit_scheduled_at: e.target.value })} /></div>
              <div className="field"><label>Call Log Notes</label><textarea className="textarea" rows={2} value={editing.call_notes || ''} onChange={(e) => setEditing({ ...editing, call_notes: e.target.value })} /></div>
              <div className="field"><label>Resolution Notes</label><textarea className="textarea" rows={2} value={editing.resolution_notes || ''} onChange={(e) => setEditing({ ...editing, resolution_notes: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Update</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminFinance() {
  const [tab, setTab] = useState('withdrawals');
  const [earningsData, setEarningsData] = useState({ earnings: [], partner_summaries: [] });
  const [payouts, setPayouts] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [invoicesData, setInvoicesData] = useState({ invoices: [], receipts: [] });
  const [clients, setClients] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [payoutModal, setPayoutModal] = useState(null);
  const [withdrawPayModal, setWithdrawPayModal] = useState(null);
  const [paymentModal, setPaymentModal] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [payoutForm, setPayoutForm] = useState({ payment_method: 'UPI', transaction_reference: '', batch_label: 'Weekly Cycle', notes: '' });
  const [withdrawPayForm, setWithdrawPayForm] = useState({ payment_method: 'UPI', transaction_id: '', notes: '' });
  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'NEFT', transaction_reference: '', notes: '' });
  const [invForm, setInvForm] = useState({ client_id: '', campaign_id: '', subtotal_amount: '', tax_percent: '18', notes: '' });

  const loadAll = useCallback(async () => {
    try {
      const [eRes, pRes, wRes, iRes, cRes, cmRes] = await Promise.all([
        apiRequest('ADMIN', '/api/admin/finance/partner-earnings'),
        apiRequest('ADMIN', '/api/admin/finance/payouts'),
        apiRequest('ADMIN', '/api/admin/finance/withdrawals'),
        apiRequest('ADMIN', '/api/admin/finance/invoices'),
        apiRequest('ADMIN', '/api/admin/clients'),
        apiRequest('ADMIN', '/api/admin/campaigns')
      ]);
      setEarningsData(eRes);
      setPayouts(pRes.payouts || []);
      setWithdrawals(wRes.withdrawals || []);
      setInvoicesData(iRes);
      setClients(cRes.clients || []);
      setCampaigns(cmRes.campaigns || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('ADMIN', '/api/admin/finance/partner-earnings'),
      apiRequest('ADMIN', '/api/admin/finance/payouts'),
      apiRequest('ADMIN', '/api/admin/finance/withdrawals'),
      apiRequest('ADMIN', '/api/admin/finance/invoices'),
      apiRequest('ADMIN', '/api/admin/clients'),
      apiRequest('ADMIN', '/api/admin/campaigns')
    ]).then(([eRes, pRes, wRes, iRes, cRes, cmRes]) => {
      if (!active) return;
      setEarningsData(eRes);
      setPayouts(pRes.payouts || []);
      setWithdrawals(wRes.withdrawals || []);
      setInvoicesData(iRes);
      setClients(cRes.clients || []);
      setCampaigns(cmRes.campaigns || []);
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, []);

  async function handleSyncAccruals() {
    try {
      const res = await apiRequest('ADMIN', '/api/admin/finance/partner-earnings/sync', { method: 'POST', body: {} });
      setMsg(`Synced ${res.processed_assignments} active assignments: +${res.accrued_days} days (${formatCurrency(res.added_amount)})`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleProcessPayout(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('ADMIN', '/api/admin/finance/payouts', {
        method: 'POST',
        body: {
          partner_id: payoutModal.partner_id,
          ...payoutForm
        }
      });
      setMsg(`Payout ${res.payout.payout_code} recorded (${formatCurrency(res.payout.amount)})`);
      setPayoutModal(null);
      setPayoutForm({ payment_method: 'UPI', transaction_reference: '', batch_label: 'Weekly Cycle', notes: '' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('ADMIN', '/api/admin/finance/invoices', {
        method: 'POST',
        body: {
          client_id: invForm.client_id,
          campaign_id: invForm.campaign_id,
          subtotal_amount: Number(invForm.subtotal_amount),
          tax_percent: Number(invForm.tax_percent),
          notes: invForm.notes
        }
      });
      setMsg(`Invoice ${res.invoice.invoice_number} created`);
      setShowInvoiceModal(false);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRecordReceipt(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('ADMIN', `/api/admin/finance/invoices/${paymentModal.id}/payments`, {
        method: 'POST',
        body: {
          amount: Number(payForm.amount),
          payment_method: payForm.payment_method,
          transaction_reference: payForm.transaction_reference,
          notes: payForm.notes
        }
      });
      setMsg(`Receipt ${res.receipt.receipt_number} recorded`);
      setPaymentModal(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleWithdrawalAction(w, action) {
    let rejection_reason = '';
    if (action === 'REJECT') {
      rejection_reason = window.prompt(`Enter rejection reason for ${w.withdrawal_code} (amount ₹${w.amount} will be restored to driver wallet):`);
      if (!rejection_reason) return;
    }
    try {
      setError('');
      await apiRequest('ADMIN', `/api/admin/finance/withdrawals/${w.id}`, {
        method: 'PATCH',
        body: { action, rejection_reason }
      });
      setMsg(`Withdrawal ${w.withdrawal_code} marked ${action === 'APPROVE' ? 'APPROVED' : 'REJECTED'}`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleConfirmWithdrawalPay(e) {
    e.preventDefault();
    if (!withdrawPayModal) return;
    try {
      setError('');
      await apiRequest('ADMIN', `/api/admin/finance/withdrawals/${withdrawPayModal.id}`, {
        method: 'PATCH',
        body: {
          action: 'MARK_PAID',
          payment_method: withdrawPayForm.payment_method,
          transaction_id: withdrawPayForm.transaction_id,
          notes: withdrawPayForm.notes
        }
      });
      setMsg(`Withdrawal ${withdrawPayModal.withdrawal_code} marked PAID (${withdrawPayForm.transaction_id})`);
      setWithdrawPayModal(null);
      setWithdrawPayForm({ payment_method: 'UPI', transaction_id: '', notes: '' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const pendingWithdrawalCount = withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`btn ${tab === 'withdrawals' ? 'btn-primary' : ''}`} onClick={() => setTab('withdrawals')}>
            Driver Withdrawals {pendingWithdrawalCount > 0 ? `(${pendingWithdrawalCount})` : ''}
          </button>
          <button type="button" className={`btn ${tab === 'partner' ? 'btn-primary' : ''}`} onClick={() => setTab('partner')}>Partner Earnings & Payouts</button>
          <button type="button" className={`btn ${tab === 'client' ? 'btn-primary' : ''}`} onClick={() => setTab('client')}>Client Invoices & Receipts</button>
        </div>
        {tab !== 'client' ? (
          <button type="button" className="btn btn-success" onClick={handleSyncAccruals}>Run Daily Earnings Accrual</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setShowInvoiceModal(true)}>+ Create Client Invoice</button>
        )}
      </div>

      {tab === 'withdrawals' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Driver & Account</th>
                <th>Amount</th>
                <th>Request Date</th>
                <th>Payment / Txn ID</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.length === 0 ? (
                <tr><td colSpan={7} className="empty-state">No driver withdrawal requests yet.</td></tr>
              ) : (
                withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td><strong>{w.withdrawal_code}</strong></td>
                    <td>
                      <strong>{w.partner_name}</strong> ({w.partner_code})
                      <div style={{ fontSize: 11, color: '#64748b' }}>{w.partner_mobile} · {w.payout_masked}</div>
                    </td>
                    <td style={{ fontWeight: 800 }}>{formatCurrency(w.amount)}</td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(w.requested_at)}</td>
                    <td style={{ fontSize: 12 }}>
                      {w.status === 'PAID' ? (
                        <>
                          <strong>{w.payment_method}</strong> · {w.transaction_id}
                          <div style={{ color: '#15803d', fontSize: 11 }}>Paid: {formatDateTime(w.paid_at)}</div>
                        </>
                      ) : w.status === 'REJECTED' ? (
                        <span style={{ color: '#b91c1c' }}>{w.rejection_reason || 'Rejected'}</span>
                      ) : (
                        <span style={{ color: '#64748b' }}>{w.payout_method} requested</span>
                      )}
                    </td>
                    <td><ApprovalBadge status={w.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {w.status === 'PENDING' && (
                          <button type="button" className="btn btn-sm" onClick={() => handleWithdrawalAction(w, 'APPROVE')}>Approve</button>
                        )}
                        {['PENDING', 'APPROVED'].includes(w.status) && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              onClick={() => {
                                setWithdrawPayModal(w);
                                setWithdrawPayForm({ payment_method: w.payout_method || 'UPI', transaction_id: '', notes: '' });
                              }}
                            >
                              Mark Paid
                            </button>
                            <button type="button" className="btn btn-sm btn-danger" onClick={() => handleWithdrawalAction(w, 'REJECT')}>Reject</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'partner' ? (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Partner</th><th>Payout Profile</th><th>Gross Earned</th><th>Pending</th><th>Paid</th><th>Action</th></tr></thead>
              <tbody>
                {earningsData.partner_summaries.map((s) => (
                  <tr key={s.partner_id}>
                    <td><strong>{s.full_name}</strong> ({s.partner_code})</td>
                    <td>{s.payout_masked}</td>
                    <td>{formatCurrency(s.gross_earned)}</td>
                    <td style={{ fontWeight: 700, color: s.pending_payout > 0 ? '#b45309' : '#64748b' }}>{formatCurrency(s.pending_payout)}</td>
                    <td style={{ color: '#15803d' }}>{formatCurrency(s.paid_amount)}</td>
                    <td>
                      <button type="button" className="btn btn-sm btn-primary" disabled={s.pending_payout <= 0} onClick={() => setPayoutModal(s)}>
                        Pay Pending
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h4 className="card-title">Recent Payout Batches ({payouts.length})</h4>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Payout Code</th><th>Partner</th><th>Amount</th><th>Method</th><th>Transaction Ref</th><th>Date</th></tr></thead>
                <tbody>
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.payout_code}</strong></td>
                      <td>{p.partner_name} ({p.partner_code})</td>
                      <td>{formatCurrency(p.amount)}</td>
                      <td>{p.payment_method}</td>
                      <td>{p.transaction_reference}</td>
                      <td>{formatDateTime(p.paid_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Invoice #</th><th>Client & Campaign</th><th>Subtotal + GST</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {invoicesData.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td><strong>{inv.invoice_number}</strong></td>
                    <td>{inv.client_name}<div style={{ fontSize: 11, color: '#64748b' }}>{inv.campaign_name}</div></td>
                    <td>{formatCurrency(inv.subtotal_amount)} + {formatCurrency(inv.tax_amount)} ({inv.tax_percent}%)</td>
                    <td><strong>{formatCurrency(inv.total_amount)}</strong></td>
                    <td>{formatCurrency(inv.paid_amount)}</td>
                    <td style={{ fontWeight: 700 }}>{formatCurrency(inv.outstanding_balance)}</td>
                    <td><ApprovalBadge status={inv.status} /></td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        disabled={inv.outstanding_balance <= 0}
                        onClick={() => {
                          setPaymentModal(inv);
                          setPayForm({ amount: String(inv.outstanding_balance), payment_method: 'NEFT', transaction_reference: '', notes: '' });
                        }}
                      >
                        Record Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h4 className="card-title">Client Payment Receipts ({invoicesData.receipts.length})</h4>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Receipt #</th><th>Client</th><th>Invoice #</th><th>Amount</th><th>Method</th><th>Ref</th><th>Date</th></tr></thead>
                <tbody>
                  {invoicesData.receipts.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.receipt_number}</strong></td><td>{r.client_name}</td><td>{r.invoice_number}</td>
                      <td>{formatCurrency(r.amount)}</td><td>{r.payment_method}</td><td>{r.transaction_reference}</td><td>{formatDateTime(r.received_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {withdrawPayModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3 style={{ marginTop: 0 }}>Mark Withdrawal Paid — {withdrawPayModal.withdrawal_code}</h3>
            <p style={{ fontSize: 13 }}>
              Driver: <strong>{withdrawPayModal.partner_name}</strong> · Amount: <strong>{formatCurrency(withdrawPayModal.amount)}</strong> ({withdrawPayModal.payout_masked})
            </p>
            <form onSubmit={handleConfirmWithdrawalPay}>
              <div className="grid-2">
                <div className="field">
                  <label>Payment Method *</label>
                  <select className="select" value={withdrawPayForm.payment_method} onChange={(e) => setWithdrawPayForm({ ...withdrawPayForm, payment_method: e.target.value })}>
                    <option value="UPI">UPI</option><option value="IMPS">IMPS</option><option value="NEFT">NEFT</option><option value="BANK">BANK</option>
                  </select>
                </div>
                <div className="field">
                  <label>Transaction ID / UTR *</label>
                  <input className="input" required value={withdrawPayForm.transaction_id} onChange={(e) => setWithdrawPayForm({ ...withdrawPayForm, transaction_id: e.target.value })} placeholder="UTR / UPI Ref No." />
                </div>
              </div>
              <div className="field"><label>Notes</label><input className="input" value={withdrawPayForm.notes} onChange={(e) => setWithdrawPayForm({ ...withdrawPayForm, notes: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setWithdrawPayModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-success">Confirm Payment & Record Txn</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payoutModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3 style={{ marginTop: 0 }}>Mark Partner Payout — {payoutModal.full_name}</h3>
            <p style={{ fontSize: 13 }}>Pending Payout Amount: <strong>{formatCurrency(payoutModal.pending_payout)}</strong> ({payoutModal.payout_masked})</p>
            <form onSubmit={handleProcessPayout}>
              <div className="grid-2">
                <div className="field">
                  <label>Payment Method</label>
                  <select className="select" value={payoutForm.payment_method} onChange={(e) => setPayoutForm({ ...payoutForm, payment_method: e.target.value })}>
                    <option value="UPI">UPI</option><option value="IMPS">IMPS</option><option value="NEFT">NEFT</option><option value="BANK_TRANSFER">BANK_TRANSFER</option><option value="CASH">CASH</option>
                  </select>
                </div>
                <div className="field"><label>Transaction Reference *</label><input className="input" required value={payoutForm.transaction_reference} onChange={(e) => setPayoutForm({ ...payoutForm, transaction_reference: e.target.value })} placeholder="UTR / UPI Ref" /></div>
              </div>
              <div className="field"><label>Batch Label</label><input className="input" value={payoutForm.batch_label} onChange={(e) => setPayoutForm({ ...payoutForm, batch_label: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setPayoutModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-success">Confirm Payout</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInvoiceModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3 style={{ marginTop: 0 }}>Create Client Campaign Invoice</h3>
            <form onSubmit={handleCreateInvoice}>
              <div className="grid-2">
                <div className="field">
                  <label>Client *</label>
                  <select className="select" required value={invForm.client_id} onChange={(e) => setInvForm({ ...invForm, client_id: e.target.value, campaign_id: '' })}>
                    <option value="">Select client...</option>
                    {clients.map((cl) => <option key={cl.id} value={cl.id}>{cl.company_name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Campaign *</label>
                  <select className="select" required value={invForm.campaign_id} onChange={(e) => setInvForm({ ...invForm, campaign_id: e.target.value })}>
                    <option value="">Select campaign...</option>
                    {campaigns.filter((c) => String(c.client_id) === String(invForm.client_id)).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field"><label>Subtotal (₹) *</label><input className="input" type="number" required value={invForm.subtotal_amount} onChange={(e) => setInvForm({ ...invForm, subtotal_amount: e.target.value })} /></div>
                <div className="field"><label>GST %</label><input className="input" type="number" value={invForm.tax_percent} onChange={(e) => setInvForm({ ...invForm, tax_percent: e.target.value })} /></div>
              </div>
              <div className="field"><label>Notes</label><input className="input" value={invForm.notes} onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowInvoiceModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Issue Invoice</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {paymentModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3 style={{ marginTop: 0 }}>Record Client Receipt — {paymentModal.invoice_number}</h3>
            <form onSubmit={handleRecordReceipt}>
              <div className="grid-2">
                <div className="field"><label>Amount (₹) *</label><input className="input" type="number" step="0.01" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></div>
                <div className="field"><label>Method</label><input className="input" value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })} /></div>
              </div>
              <div className="field"><label>Transaction Reference *</label><input className="input" required value={payForm.transaction_reference} onChange={(e) => setPayForm({ ...payForm, transaction_reference: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setPaymentModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-success">Record Receipt</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminSettingsAudit() {
  const [staff, setStaff] = useState([]);
  const [settings, setSettings] = useState({});
  const [logs, setLogs] = useState([]);
  const [staffForm, setStaffForm] = useState({ name: '', email: '', password: '', role_code: 'OPERATIONS_ADMIN', two_factor_enabled: false });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [sRes, cfgRes, logRes] = await Promise.all([
        apiRequest('ADMIN', '/api/admin/staff'),
        apiRequest('ADMIN', '/api/admin/settings'),
        apiRequest('ADMIN', '/api/admin/audit-logs?limit=60')
      ]);
      setStaff(sRes.staff || []);
      setSettings(cfgRes.settings || {});
      setLogs(logRes.audit_logs || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('ADMIN', '/api/admin/staff'),
      apiRequest('ADMIN', '/api/admin/settings'),
      apiRequest('ADMIN', '/api/admin/audit-logs?limit=60')
    ]).then(([sRes, cfgRes, logRes]) => {
      if (!active) return;
      setStaff(sRes.staff || []);
      setSettings(cfgRes.settings || {});
      setLogs(logRes.audit_logs || []);
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, []);

  async function saveSettings(e) {
    e.preventDefault();
    try {
      await apiRequest('ADMIN', '/api/admin/settings', { method: 'PUT', body: settings });
      setMsg('System settings updated');
    } catch (err) { setError(err.message); }
  }

  async function createStaff(e) {
    e.preventDefault();
    try {
      await apiRequest('ADMIN', '/api/admin/staff', { method: 'POST', body: staffForm });
      setMsg('Admin staff user created');
      setStaffForm({ name: '', email: '', password: '', role_code: 'OPERATIONS_ADMIN', two_factor_enabled: false });
      load();
    } catch (err) { setError(err.message); }
  }

  async function toggle2FA(u) {
    try {
      await apiRequest('ADMIN', `/api/admin/staff/${u.id}`, {
        method: 'PATCH',
        body: { two_factor_enabled: !u.two_factor_enabled }
      });
      load();
    } catch (err) { setError(err.message); }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert-banner alert-error">{error}</div>}
      {msg && <div className="alert-banner alert-success">{msg}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Admin Staff & 2FA Controls</h3>
          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table className="data-table">
              <thead><tr><th>Name</th><th>Role</th><th>2FA</th><th>Status</th></tr></thead>
              <tbody>
                {staff.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}<div style={{ fontSize: 11, color: '#64748b' }}>{u.email}</div></td>
                    <td><span className="badge badge-blue">{u.role_code}</span></td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => toggle2FA(u)}>
                        {u.two_factor_enabled ? '2FA On' : '2FA Off'}
                      </button>
                    </td>
                    <td><ApprovalBadge status={u.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form onSubmit={createStaff} style={{ background: '#f8fafc', padding: 12, borderRadius: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Add Staff User</div>
            <div className="grid-2">
              <div className="field"><label>Name</label><input className="input" required value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} /></div>
              <div className="field"><label>Email</label><input className="input" type="email" required value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} /></div>
              <div className="field"><label>Password</label><input className="input" required value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} /></div>
              <div className="field"><label>Role</label>
                <select className="select" value={staffForm.role_code} onChange={(e) => setStaffForm({ ...staffForm, role_code: e.target.value })}>
                  <option value="OPERATIONS_ADMIN">Operations Admin</option>
                  <option value="FINANCE_ADMIN">Finance Admin</option>
                  <option value="SUPPORT_STAFF">Support Staff</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Create Staff User</button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title">GPS, Retention & Support Settings</h3>
          <form onSubmit={saveSettings}>
            <div className="grid-2">
              <div className="field"><label>Support Phone</label><input className="input" value={settings.support_phone || ''} onChange={(e) => setSettings({ ...settings, support_phone: e.target.value })} /></div>
              <div className="field"><label>GPS Update Interval (sec)</label><input className="input" type="number" value={settings.gps_default_interval_seconds || ''} onChange={(e) => setSettings({ ...settings, gps_default_interval_seconds: e.target.value })} /></div>
              <div className="field"><label>GPS Stale Threshold (min)</label><input className="input" type="number" value={settings.gps_stale_minutes || ''} onChange={(e) => setSettings({ ...settings, gps_stale_minutes: e.target.value })} /></div>
              <div className="field"><label>GPS Unavailable Threshold (min)</label><input className="input" type="number" value={settings.gps_unavailable_minutes || ''} onChange={(e) => setSettings({ ...settings, gps_unavailable_minutes: e.target.value })} /></div>
              <div className="field"><label>Route Gap Threshold (min)</label><input className="input" type="number" value={settings.gps_gap_minutes || ''} onChange={(e) => setSettings({ ...settings, gps_gap_minutes: e.target.value })} /></div>
              <div className="field"><label>GPS Data Retention (days)</label><input className="input" type="number" value={settings.gps_retention_days || ''} onChange={(e) => setSettings({ ...settings, gps_retention_days: e.target.value })} /></div>
            </div>
            <div className="field"><label>Partner & Client Privacy Notice</label><textarea className="textarea" rows={3} value={settings.privacy_notice_text || ''} onChange={(e) => setSettings({ ...settings, privacy_notice_text: e.target.value })} /></div>
            <button type="submit" className="btn btn-primary">Save Settings</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Immutable Audit Trail ({logs.length})</h3>
        <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
          <table className="data-table">
            <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Entity</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td style={{ fontSize: 12 }}>{formatDateTime(l.created_at)}</td>
                  <td>{l.actor_name} <span style={{ fontSize: 11, color: '#64748b' }}>({l.actor_role || 'SYS'})</span></td>
                  <td><strong>{l.action}</strong></td>
                  <td>{l.entity_type} #{l.entity_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
