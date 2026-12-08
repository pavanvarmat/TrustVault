import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters';
import './AuditTable.css';

function getActionBadgeClass(action) {
  switch (action) {
    case 'UPLOAD':
    case 'REGISTER':
    case 'LOGIN':
      return 'audit-action-blue';
    case 'SHARE':
    case 'DOWNLOAD':
      return 'audit-action-green';
    case 'REVOKE':
    case 'DELETE':
    case 'ACCESS_DENIED':
      return 'audit-action-red';
    default:
      return 'audit-action-neutral';
  }
}

/**
 * Read-only audit log table.
 * Intentionally provides zero edit or delete controls (G5).
 */
function AuditTable({ events = [] }) {
  return (
    <div className="table-card card">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Actor</th>
              <th>Action</th>
              <th>Document</th>
              <th>Timestamp</th>
              <th>Event ID</th>
              <th>Integrity</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>
                  <div className="table-owner-cell">
                    <span className="table-owner-name">
                      {event.actorName || event.actorEmail || 'System'}
                    </span>
                    {event.actorEmail && (
                      <span className="table-owner-email">{event.actorEmail}</span>
                    )}
                  </div>
                </td>
                <td>
                  <span
                    className={`audit-action-badge ${getActionBadgeClass(event.action)}`}
                  >
                    {event.action}
                  </span>
                </td>
                <td>
                  <div className="audit-doc-cell">
                    <span className="audit-doc-name">
                      {event.documentName || '—'}
                    </span>
                    {event.targetUserEmail && (
                      <span className="audit-target-meta">
                        Target: {event.targetUserEmail}
                        {event.permission ? ` (${event.permission})` : ''}
                      </span>
                    )}
                  </div>
                </td>
                <td className="table-muted">{formatDateTime(event.timestamp)}</td>
                <td>
                  <span className="audit-event-id" title={event.id}>
                    #{event.sequence ?? '—'} &bull; {event.id.slice(-8)}
                  </span>
                </td>
                <td>
                  {event.integrityVerified === true ? (
                    <span className="audit-integrity-ok">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>Verified</span>
                    </span>
                  ) : event.integrityVerified === false ? (
                    <span className="audit-integrity-bad">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>Mismatch</span>
                    </span>
                  ) : (
                    <span className="table-muted">Recorded</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AuditTable;
