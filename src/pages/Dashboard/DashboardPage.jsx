import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FolderLock,
  Share2,
  Users,
  UploadCloud,
  ArrowRight,
  FileText,
} from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import DashboardCard from '../../components/documents/DashboardCard';
import PermissionBadge from '../../components/common/PermissionBadge';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import { useAuth } from '../../context/AuthContext';
import documentService from '../../services/documentService';
import { extractErrorMessage } from '../../services/api';
import { formatDateTime, formatFileSize } from '../../utils/formatters';
import '../WorkspacePages.css';

function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quickSearch, setQuickSearch] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await documentService.getDashboardOverview();
      setOverview(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleQuickSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = quickSearch.trim();
    navigate(trimmed ? `/documents?q=${encodeURIComponent(trimmed)}` : '/documents');
  };

  return (
    <AppLayout
      title="Overview"
      subtitle="Monitor your private vault, shared access, and recent security events"
    >
      <div className="ws-section">
        {/* Welcome Banner */}
        <section className="ws-welcome-banner">
          <div>
            <h2 className="ws-welcome-title">
              Welcome back, {user?.fullName || user?.name || 'User'}
            </h2>
            <p className="ws-welcome-sub">
              Your documents remain private by default and under server-enforced access control.
            </p>
          </div>
          <Link to="/upload" className="btn btn-secondary">
            <UploadCloud size={18} aria-hidden="true" />
            <span>Quick Upload</span>
          </Link>
        </section>

        {/* Quick Document Search */}
        <form className="ws-toolbar card" onSubmit={handleQuickSearchSubmit}>
          <div className="ws-toolbar-search">
            <SearchBar
              value={quickSearch}
              onChange={setQuickSearch}
              placeholder="Search your documents by filename..."
              ariaLabel="Quick search documents"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search Documents
          </button>
        </form>

        {loading ? (
          <LoadingSpinner label="Loading workspace overview..." fullHeight />
        ) : error ? (
          <ErrorMessage
            title="Could not load dashboard metrics"
            message={error}
            onRetry={loadOverview}
          />
        ) : (
          <>
            {/* Real Backend Stats */}
            <section className="ws-stats-grid" aria-label="Document summary statistics">
              <DashboardCard
                title="Documents Owned"
                value={overview?.stats?.totalOwned ?? 0}
                subtitle="Private and shared files you own"
                icon={FolderLock}
                accent="navy"
              />
              <DashboardCard
                title="Shared With Others"
                value={overview?.stats?.sharedWithOthers ?? 0}
                subtitle="Owned documents with active recipients"
                icon={Share2}
                accent="blue"
              />
              <DashboardCard
                title="Shared With Me"
                value={overview?.stats?.sharedWithMe ?? 0}
                subtitle="Documents colleagues shared with you"
                icon={Users}
                accent="green"
              />
            </section>

            {/* Recent Document Activity & Recent Audit Events */}
            <div className="ws-two-col">
              <section className="ws-panel card" aria-labelledby="recent-docs-heading">
                <div className="ws-panel-header">
                  <h2 id="recent-docs-heading" className="ws-panel-title">
                    Recent Document Activity
                  </h2>
                  <Link to="/documents" className="ws-panel-link">
                    View all <ArrowRight size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
                  </Link>
                </div>

                {!overview?.recentDocuments?.length ? (
                  <p className="ws-activity-secondary">
                    No documents yet. Upload a confidential file to get started.
                  </p>
                ) : (
                  <ul className="ws-activity-list">
                    {overview.recentDocuments.map((doc) => (
                      <li key={`${doc.relationship}-${doc.id}`} className="ws-activity-item">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                          <FileText size={18} style={{ color: 'var(--color-secondary)', flexShrink: 0 }} aria-hidden="true" />
                          <div style={{ minWidth: 0 }}>
                            <Link
                              to={`/documents/${doc.id}`}
                              className="ws-activity-primary"
                            >
                              {doc.name}
                            </Link>
                            <p className="ws-activity-secondary">
                              {formatFileSize(doc.size)} &bull; {formatDateTime(doc.createdAt)}
                            </p>
                          </div>
                        </div>
                        <PermissionBadge
                          value={
                            doc.relationship === 'OWNER'
                              ? doc.sharingStatus || 'PRIVATE'
                              : doc.permission
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="ws-panel card" aria-labelledby="recent-audit-heading">
                <div className="ws-panel-header">
                  <h2 id="recent-audit-heading" className="ws-panel-title">
                    Recent Audit Events
                  </h2>
                  <Link to="/audit" className="ws-panel-link">
                    Full audit trail <ArrowRight size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
                  </Link>
                </div>

                {!overview?.recentAuditEvents?.length ? (
                  <p className="ws-activity-secondary">
                    No audit events recorded yet.
                  </p>
                ) : (
                  <ul className="ws-activity-list">
                    {overview.recentAuditEvents.map((event) => (
                      <li key={event.id} className="ws-activity-item">
                        <div style={{ minWidth: 0 }}>
                          <p className="ws-activity-primary">
                            {event.action}{' '}
                            {event.documentName ? `— ${event.documentName}` : ''}
                          </p>
                          <p className="ws-activity-secondary">
                            {event.actorEmail} &bull; {formatDateTime(event.timestamp)}
                          </p>
                        </div>
                        <span className="file-type-chip">#{event.sequence}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

export default DashboardPage;
