import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Share2,
  UserPlus,
  Ban,
  ArrowLeft,
  Loader2,
  FolderLock,
} from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import SearchBar from '../../components/common/SearchBar';
import PermissionBadge from '../../components/common/PermissionBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import documentService from '../../services/documentService';
import sharingService from '../../services/sharingService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import '../WorkspacePages.css';

function ShareManagementPage() {
  const { id: routeDocId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [ownedDocs, setOwnedDocs] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(routeDocId || '');
  const [docsLoading, setDocsLoading] = useState(true);

  const [shares, setShares] = useState([]);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [sharesError, setSharesError] = useState('');

  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [permission, setPermission] = useState('VIEW');
  const [isGranting, setIsGranting] = useState(false);

  const [shareToRevoke, setShareToRevoke] = useState(null);
  const [isRevoking, setIsRevoking] = useState(false);

  // Load owned documents for selector when navigating to /sharing or switching docs
  useEffect(() => {
    let active = true;
    setDocsLoading(true);
    documentService
      .getOwnedDocuments({ limit: 50 })
      .then((data) => {
        if (!active) return;
        const docs = data.documents || [];
        setOwnedDocs(docs);
        if (!routeDocId && docs.length > 0) {
          setSelectedDocId(docs[0].id);
        }
      })
      .catch(() => {
        // Error handled on shares panel if routeDocId present
      })
      .finally(() => {
        if (active) setDocsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [routeDocId]);

  useEffect(() => {
    if (routeDocId) {
      setSelectedDocId(routeDocId);
    }
  }, [routeDocId]);

  const loadShares = useCallback(async (docId) => {
    if (!docId) return;
    setSharesLoading(true);
    setSharesError('');
    try {
      const data = await sharingService.getDocumentShares(docId);
      setShares(data.shares || []);
    } catch (err) {
      setSharesError(
        extractErrorMessage(
          err,
          'Only the document owner can view and manage sharing settings.'
        )
      );
      setShares([]);
    } finally {
      setSharesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDocId) {
      loadShares(selectedDocId);
    }
  }, [selectedDocId, loadShares]);

  // Debounced user search
  useEffect(() => {
    const q = userQuery.trim();
    if (q.length < 2) {
      setUserResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const data = await sharingService.searchUsers(q);
        setUserResults(data.users || []);
      } catch {
        setUserResults([]);
      } finally {
        setSearchingUsers(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [userQuery]);

  const handleGrantAccess = async (event) => {
    event.preventDefault();
    if (!selectedDocId || !selectedRecipient) return;

    setIsGranting(true);
    try {
      const data = await sharingService.grantAccess(selectedDocId, {
        recipientId: selectedRecipient.id,
        permission,
      });
      toast.success(data.message || 'Access granted.');
      setSelectedRecipient(null);
      setUserQuery('');
      setUserResults([]);
      loadShares(selectedDocId);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to grant access.'));
    } finally {
      setIsGranting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!selectedDocId || !shareToRevoke) return;
    setIsRevoking(true);
    try {
      await sharingService.revokeAccess(selectedDocId, shareToRevoke.id);
      toast.success(
        `Access revoked immediately for ${shareToRevoke.recipient?.email || 'recipient'}.`
      );
      setShareToRevoke(null);
      loadShares(selectedDocId);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to revoke access.'));
    } finally {
      setIsRevoking(false);
    }
  };

  const activeDoc = ownedDocs.find((d) => d.id === selectedDocId);

  return (
    <AppLayout
      title="Share Management"
      subtitle="Grant VIEW or DOWNLOAD permissions and revoke access immediately"
    >
      <div className="ws-section">
        <Link to="/documents" className="ws-back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to My Documents</span>
        </Link>

        {/* Document Selector */}
        {ownedDocs.length > 0 && (
          <div className="ws-toolbar card">
            <label
              htmlFor="share-doc-select"
              style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-primary)' }}
            >
              Document:
            </label>
            <select
              id="share-doc-select"
              className="ws-select"
              style={{ flex: 1, minWidth: 0, width: '100%' }}
              value={selectedDocId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDocId(nextId);
                navigate(`/documents/${nextId}/share`);
              }}
            >
              {ownedDocs.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.sharingStatus})
                </option>
              ))}
            </select>
          </div>
        )}

        {docsLoading && !selectedDocId ? (
          <LoadingSpinner label="Loading your documents..." fullHeight />
        ) : !selectedDocId ? (
          <EmptyState
            icon={FolderLock}
            title="No owned documents to share"
            description="Upload a confidential document first to configure recipient permissions."
            action={
              <Link to="/upload" className="btn btn-primary">
                Upload Document
              </Link>
            }
          />
        ) : sharesError ? (
          <ErrorMessage
            title="Access Denied"
            message={sharesError}
            onRetry={() => loadShares(selectedDocId)}
          />
        ) : (
          <div className="share-layout-grid">
            {/* Grant Access Form */}
            <form className="share-card card" onSubmit={handleGrantAccess}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                <UserPlus size={20} style={{ color: 'var(--color-secondary)' }} aria-hidden="true" />
                <h2 className="ws-panel-title">
                  Grant Access {activeDoc ? `to "${activeDoc.name}"` : ''}
                </h2>
              </div>

              <div className="form-field">
                <label className="form-label">Search registered recipient</label>
                <SearchBar
                  value={userQuery}
                  onChange={(val) => {
                    setUserQuery(val);
                    if (selectedRecipient) setSelectedRecipient(null);
                  }}
                  placeholder="Type at least 2 characters (name or email)..."
                  ariaLabel="Search registered users"
                />

                {searchingUsers && (
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                    Searching registered users...
                  </p>
                )}

                {userResults.length > 0 && !selectedRecipient && (
                  <div className="user-search-results" role="listbox" aria-label="Matching users">
                    {userResults.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className="user-search-item"
                        onClick={() => {
                          setSelectedRecipient(u);
                          setUserQuery(`${u.fullName} (${u.email})`);
                          setUserResults([]);
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {u.fullName}
                        </span>
                        <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                          {u.email}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {userQuery.trim().length >= 2 &&
                  !searchingUsers &&
                  userResults.length === 0 &&
                  !selectedRecipient && (
                    <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                      No matching registered users found.
                    </p>
                  )}
              </div>

              <div className="form-field">
                <label htmlFor="share-permission-select" className="form-label">
                  Permission Level
                </label>
                <select
                  id="share-permission-select"
                  className="ws-select"
                  value={permission}
                  onChange={(e) => setPermission(e.target.value)}
                >
                  <option value="VIEW">VIEW — Read-only preview in browser</option>
                  <option value="DOWNLOAD">DOWNLOAD — View and export file</option>
                </select>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={!selectedRecipient || isGranting}
              >
                {isGranting ? (
                  <>
                    <Loader2 size={16} className="spin-icon" aria-hidden="true" />
                    <span>Granting Access...</span>
                  </>
                ) : (
                  <>
                    <Share2 size={16} aria-hidden="true" />
                    <span>Grant Access</span>
                  </>
                )}
              </button>
            </form>

            {/* Active & Revoked Shares List */}
            <section className="share-card card" aria-labelledby="shares-list-heading">
              <h2 id="shares-list-heading" className="ws-panel-title">
                Recipient Access List
              </h2>

              {sharesLoading ? (
                <LoadingSpinner label="Loading shares..." />
              ) : shares.length === 0 ? (
                <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                  No users have been granted access to this document yet. It remains private to you.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {shares.map((share) => {
                    const isActive = share.status === 'ACTIVE';
                    return (
                      <div key={share.id} className="share-list-row">
                        <div>
                          <p style={{ fontWeight: 600, fontSize: '0.9375rem' }}>
                            {share.recipient?.fullName || 'Unknown User'}
                          </p>
                          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                            {share.recipient?.email} &bull;{' '}
                            {isActive
                              ? `Granted ${formatDateTime(share.updatedAt || share.createdAt)}`
                              : `Revoked ${formatDateTime(share.revokedAt)}`}
                          </p>
                        </div>

                        <div className="share-list-row-actions">
                          <PermissionBadge
                            value={isActive ? share.permission : 'REVOKED'}
                          />
                          {isActive && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm doc-btn-danger"
                              onClick={() => setShareToRevoke(share)}
                            >
                              <Ban size={14} aria-hidden="true" />
                              <span>Revoke</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={Boolean(shareToRevoke)}
        title="Revoke Document Access"
        message={
          shareToRevoke
            ? `Immediately revoke ${shareToRevoke.recipient?.email || 'this user'}'s ${shareToRevoke.permission} access? Every view and download path will be refused right away.`
            : ''
        }
        confirmLabel="Revoke Immediately"
        variant="danger"
        isProcessing={isRevoking}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setShareToRevoke(null)}
      />
    </AppLayout>
  );
}

export default ShareManagementPage;
