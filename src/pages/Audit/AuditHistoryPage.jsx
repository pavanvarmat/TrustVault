import { useState, useEffect, useCallback } from 'react';
import { FileSearch, ShieldCheck, AlertTriangle } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import AuditTable from '../../components/audit/AuditTable';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import auditService from '../../services/auditService';
import { extractErrorMessage } from '../../services/api';
import '../WorkspacePages.css';

const EVENT_TYPES = [
  'ALL',
  'LOGIN',
  'REGISTER',
  'UPLOAD',
  'SHARE',
  'REVOKE',
  'VIEW',
  'DOWNLOAD',
  'DELETE',
  'ACCESS_DENIED',
];

function AuditHistoryPage() {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState([]);
  const [chainIntegrity, setChainIntegrity] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await auditService.getAuditLogs({
        q: search.trim(),
        action: actionFilter,
        page,
        limit: 15,
      });
      setEvents(data.events || []);
      setChainIntegrity(data.chainIntegrity || null);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load audit history.'));
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter, page]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  return (
    <AppLayout
      title="Audit History"
      subtitle="Immutable, hash-chained record of security-relevant actions"
    >
      <div className="ws-section">
        {chainIntegrity && (
          <div
            className={`integrity-banner ${
              chainIntegrity.valid
                ? 'integrity-banner-ok'
                : 'integrity-banner-bad'
            }`}
            role="status"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
              {chainIntegrity.valid ? (
                <ShieldCheck size={18} aria-hidden="true" />
              ) : (
                <AlertTriangle size={18} aria-hidden="true" />
              )}
              <span>
                {chainIntegrity.valid
                  ? `Cryptographic SHA-256 hash chain verified across ${chainIntegrity.checkedCount} audit entries.`
                  : `Audit chain integrity warning detected at sequence #${chainIntegrity.brokenAtSequence}.`}
              </span>
            </div>
            <span style={{ fontSize: '0.8125rem' }}>Append-only &bull; Read-only</span>
          </div>
        )}

        <div className="ws-toolbar card">
          <div className="ws-toolbar-search">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search by actor, document, or event ID..."
              ariaLabel="Search audit events"
            />
          </div>

          <select
            className="ws-select"
            aria-label="Filter by event type"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
          >
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === 'ALL' ? 'All Event Types' : type}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Verifying and loading audit history..." fullHeight />
        ) : error ? (
          <ErrorMessage
            title="Unable to load audit trail"
            message={error}
            onRetry={loadAudit}
          />
        ) : events.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="No matching audit events"
            description="Security actions such as logins, uploads, shares, views, downloads, and revocations appear here automatically."
          />
        ) : (
          <>
            <AuditTable events={events} />

            {pagination.totalPages > 1 && (
              <div className="ws-pagination card">
                <span className="ws-pagination-info">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
                </span>
                <div className="ws-pagination-btns">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

export default AuditHistoryPage;
