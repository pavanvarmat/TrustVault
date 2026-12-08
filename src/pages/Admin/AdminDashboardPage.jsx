import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  FolderLock,
  Share2,
  FileSearch,
  ShieldCheck,
} from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import DashboardCard from '../../components/documents/DashboardCard';
import AuditTable from '../../components/audit/AuditTable';
import PermissionBadge from '../../components/common/PermissionBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import adminService from '../../services/adminService';
import { extractErrorMessage } from '../../services/api';
import { formatDateTime, formatFileSize } from '../../utils/formatters';
import '../WorkspacePages.css';

function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminService.getDashboard();
      setData(result);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Forbidden. Administrator privileges verified on the server are required.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  return (
    <AppLayout
      title="Admin Console"
      subtitle="System-wide user, document, and tamper-evident audit oversight"
    >
      <div className="ws-section">
        {loading ? (
          <LoadingSpinner label="Verifying administrator privileges..." fullHeight />
        ) : error ? (
          <ErrorMessage
            title="Administrator Access Denied"
            message={error}
            onRetry={loadAdmin}
          />
        ) : data ? (
          <>
            <section className="ws-stats-grid-4">
              <DashboardCard
                title="Registered Users"
                value={data.stats?.totalUsers ?? 0}
                icon={Users}
                accent="navy"
              />
              <DashboardCard
                title="Stored Documents"
                value={data.stats?.totalDocuments ?? 0}
                icon={FolderLock}
                accent="blue"
              />
              <DashboardCard
                title="Active Shares"
                value={data.stats?.activeShares ?? 0}
                icon={Share2}
                accent="green"
              />
              <DashboardCard
                title="Audit Events"
                value={data.stats?.totalAuditEvents ?? 0}
                subtitle={
                  data.stats?.auditChainValid
                    ? 'Hash chain verified'
                    : 'Chain check warning'
                }
                icon={data.stats?.auditChainValid ? ShieldCheck : FileSearch}
                accent="navy"
              />
            </section>

            <div className="ws-two-col">
              <section className="table-card card">
                <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--color-border)' }}>
                  <h2 className="ws-panel-title">User Overview</h2>
                </div>
                <div className="table-scroll">
                  <table className="data-table" style={{ minWidth: '480px' }}>
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Role</th>
                        <th>Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.users || []).map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="table-owner-cell">
                              <span className="table-owner-name">{u.fullName}</span>
                              <span className="table-owner-email">{u.email}</span>
                            </div>
                          </td>
                          <td>
                            <PermissionBadge value={u.role} />
                          </td>
                          <td className="table-muted">{formatDateTime(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="table-card card">
                <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--color-border)' }}>
                  <h2 className="ws-panel-title">Document Metadata Overview</h2>
                </div>
                <div className="table-scroll">
                  <table className="data-table" style={{ minWidth: '480px' }}>
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Owner</th>
                        <th>Size</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.documents || []).map((doc) => (
                        <tr key={doc.id}>
                          <td className="table-doc-name">{doc.name}</td>
                          <td className="table-muted">
                            {doc.owner?.email || 'Unknown'}
                          </td>
                          <td className="table-muted">{formatFileSize(doc.size)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <section className="ws-section">
              <h2 className="ws-panel-title">Recent System Security Activity</h2>
              <AuditTable events={data.recentSecurityEvents || []} />
            </section>
          </>
        ) : null}
      </div>
    </AppLayout>
  );
}

export default AdminDashboardPage;
