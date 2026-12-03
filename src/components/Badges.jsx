import { formatDateTime } from '../lib/api';

export function GpsFreshnessBadge({ freshness, showTime = true }) {
  if (!freshness || freshness.status === 'UNAVAILABLE') {
    return (
      <span className="badge badge-slate" title="No recent GPS signal">
        <span>●</span> GPS Unavailable
      </span>
    );
  }
  if (freshness.status === 'ONLINE') {
    return (
      <span className="badge badge-green" title={`Updated ${formatDateTime(freshness.last_gps_at)}`}>
        <span>●</span> Live GPS{showTime && freshness.age_minutes !== null ? ` (${freshness.age_minutes}m ago)` : ''}
      </span>
    );
  }
  return (
    <span className="badge badge-amber" title={`Stale coordinates — last update ${formatDateTime(freshness.last_gps_at)}`}>
      <span>●</span> Stale ({Math.round(freshness.age_minutes || 0)}m ago)
    </span>
  );
}

export function AssignmentStatusBadge({ status }) {
  const map = {
    ACTIVE: ['badge-green', 'RUNNING'],
    RUNNING: ['badge-green', 'RUNNING'],
    PAUSED: ['badge-amber', 'PAUSED'],
    STOPPED: ['badge-red', 'STOPPED'],
    COMPLETED: ['badge-blue', 'COMPLETED'],
    EXPIRED: ['badge-slate', 'EXPIRED'],
    REPLACED: ['badge-slate', 'REPLACED'],
    NONE: ['badge-slate', 'NO AD'],
    NO_AD: ['badge-slate', 'NO AD']
  };
  const [cls, label] = map[status] || ['badge-slate', status || 'UNKNOWN'];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function ApprovalBadge({ status }) {
  const map = {
    APPROVED: 'badge-green',
    ACTIVE: 'badge-green',
    PAID: 'badge-green',
    VERIFIED: 'badge-green',
    PENDING: 'badge-amber',
    PENDING_VERIFICATION: 'badge-amber',
    PARTIALLY_PAID: 'badge-amber',
    IN_PROGRESS: 'badge-blue',
    SCHEDULED: 'badge-blue',
    OPEN: 'badge-red',
    REJECTED: 'badge-red',
    SUSPENDED: 'badge-red',
    ISSUE_REPORTED: 'badge-red',
    OVERDUE: 'badge-red',
    RESOLVED: 'badge-green',
    CLOSED: 'badge-slate',
    DRAFT: 'badge-slate',
    INACTIVE: 'badge-slate'
  };
  return <span className={`badge ${map[status] || 'badge-slate'}`}>{status}</span>;
}
