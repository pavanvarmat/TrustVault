import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Share2,
  Trash2,
  Eye,
  Lock,
} from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import PermissionBadge from '../../components/common/PermissionBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import ProtectedImageViewer from '../../components/documents/ProtectedImageViewer';
import ProtectedPdfViewer from '../../components/documents/ProtectedPdfViewer';
import documentService from '../../services/documentService';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  formatFileSize,
  formatDateTime,
  formatFileType,
} from '../../utils/formatters';
import '../WorkspacePages.css';

function DocumentDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [previewState, setPreviewState] = useState({
    loading: false,
    url: '',
    blob: null,
    textContent: '',
    mimeType: '',
    error: '',
  });

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadDocument = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await documentService.getDocumentById(id);
      setDoc(data.document);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'You do not have permission to view this document or it does not exist.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  const loadSecurePreview = useCallback(async (documentMeta) => {
    if (!documentMeta) return;
    setPreviewState({
      loading: true,
      url: '',
      blob: null,
      textContent: '',
      mimeType: documentMeta.mimeType,
      error: '',
    });

    try {
      const { blob, contentType } = await documentService.fetchViewBlob(
        documentMeta.id
      );
      const mime = contentType || documentMeta.mimeType;

      if (mime.startsWith('text/') || mime === 'application/json') {
        const text = await blob.text();
        setPreviewState({
          loading: false,
          url: '',
          blob: null,
          textContent: text,
          mimeType: mime,
          error: '',
        });
      } else if (mime.startsWith('image/') || mime === 'application/pdf') {
        setPreviewState({
          loading: false,
          url: '',
          blob,
          textContent: '',
          mimeType: mime,
          error: '',
        });
      } else {
        const objectUrl = URL.createObjectURL(blob);
        setPreviewState({
          loading: false,
          url: objectUrl,
          blob: null,
          textContent: '',
          mimeType: mime,
          error: '',
        });
      }
    } catch (err) {
      setPreviewState({
        loading: false,
        url: '',
        blob: null,
        textContent: '',
        mimeType: '',
        error: extractErrorMessage(err, 'Unable to stream document preview.'),
      });
    }
  }, []);

  useEffect(() => {
    if (doc) {
      loadSecurePreview(doc);
    }
  }, [doc, loadSecurePreview]);

  useEffect(() => {
    return () => {
      if (previewState.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState.url]);

  const canDownload = doc?.isOwner || doc?.permission === 'DOWNLOAD';

  // Disable right-click context menu ("Save as..." / "Save image as...") on Document Details
  useEffect(() => {
    const handleContextMenu = (event) => {
      event.preventDefault();
    };

    document.addEventListener('contextmenu', handleContextMenu);
    return () => document.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  // Block casual Ctrl+S / Cmd+S / Ctrl+P save & print shortcuts in VIEW-only mode
  useEffect(() => {
    if (!doc || canDownload) return undefined;

    const handleKeyDown = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        ['s', 'p', 'u'].includes(event.key.toLowerCase())
      ) {
        event.preventDefault();
        toast.info('Saving or printing is disabled in VIEW-only mode.');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, canDownload, toast]);

  const handleDownload = async () => {
    if (!doc) return;
    try {
      await documentService.downloadDocument(doc.id, doc.name);
      toast.success(`Downloaded "${doc.name}".`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Download refused by server.'));
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument(doc.id);
      toast.success(`Deleted "${doc.name}".`);
      navigate('/documents', { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete document.'));
      setIsDeleting(false);
    }
  };

  return (
    <AppLayout
      title="Document Details"
      subtitle="Verified metadata and authorized document preview"
    >
      <div className="ws-section">
        <Link to="/documents" className="ws-back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to My Documents</span>
        </Link>

        {loading ? (
          <LoadingSpinner label="Verifying authorization and loading document..." fullHeight />
        ) : error ? (
          <ErrorMessage
            title="Access Denied or Document Unavailable"
            message={error}
            onRetry={loadDocument}
          />
        ) : doc ? (
          <>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="doc-details-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                    <h2 style={{ fontSize: '1.375rem', color: 'var(--color-primary)', wordBreak: 'break-word' }}>
                      {doc.name}
                    </h2>
                    <PermissionBadge value={doc.permission} />
                    {doc.sharingStatus && <PermissionBadge value={doc.sharingStatus} />}
                  </div>
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                    Served through authenticated backend authorization without exposing storage paths.
                  </p>
                </div>

                <div className="doc-details-actions">
                  {canDownload && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleDownload}
                    >
                      <Download size={16} aria-hidden="true" />
                      <span>Download</span>
                    </button>
                  )}

                  {doc.isOwner && (
                    <>
                      <Link
                        to={`/documents/${doc.id}/share`}
                        className="btn btn-outline"
                      >
                        <Share2 size={16} aria-hidden="true" />
                        <span>Manage Access</span>
                      </Link>

                      <button
                        type="button"
                        className="btn btn-outline doc-btn-danger"
                        onClick={() => setDeleteOpen(true)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="doc-details-meta-grid">
                <div>
                  <span className="doc-meta-label">Owner</span>
                  <span className="doc-meta-value">
                    {doc.owner?.fullName || doc.owner?.email || 'Owner'}
                  </span>
                </div>
                <div>
                  <span className="doc-meta-label">Upload Date</span>
                  <span className="doc-meta-value">{formatDateTime(doc.createdAt)}</span>
                </div>
                <div>
                  <span className="doc-meta-label">File Type</span>
                  <span className="doc-meta-value">{formatFileType(doc.mimeType)}</span>
                </div>
                <div>
                  <span className="doc-meta-label">File Size</span>
                  <span className="doc-meta-value">{formatFileSize(doc.size)}</span>
                </div>
              </div>
            </div>

            {/* Secure Inline Viewer */}
            <section
              className={`doc-viewer-card card${!canDownload ? ' is-view-only' : ''}`}
              aria-label="Document preview"
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              onCopy={(e) => {
                if (!canDownload) e.preventDefault();
              }}
            >
              <div className="doc-viewer-bar">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Eye size={16} aria-hidden="true" />
                  <span>Authorized Document Preview</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                  <Lock size={13} aria-hidden="true" />
                  <span>
                    {canDownload
                      ? 'No-cache stream • Right-click disabled'
                      : 'VIEW-ONLY • Save & right-click disabled'}
                  </span>
                </span>
              </div>

              {previewState.loading ? (
                <LoadingSpinner label="Streaming document preview..." />
              ) : previewState.error ? (
                <div style={{ padding: 'var(--space-6)' }}>
                  <ErrorMessage
                    title="Preview unavailable"
                    message={previewState.error}
                    onRetry={() => loadSecurePreview(doc)}
                  />
                </div>
              ) : previewState.textContent !== '' ? (
                <pre className="doc-viewer-text">{previewState.textContent}</pre>
              ) : previewState.mimeType === 'application/pdf' && previewState.blob ? (
                <ProtectedPdfViewer
                  blob={previewState.blob}
                  showWatermark={!canDownload}
                  viewerLabel={user?.email || 'AUTHORIZED VIEWER'}
                />
              ) : previewState.mimeType.startsWith('image/') && previewState.blob ? (
                <div className="doc-viewer-image-wrap">
                  <ProtectedImageViewer
                    blob={previewState.blob}
                    showWatermark={!canDownload}
                    viewerLabel={user?.email || 'AUTHORIZED VIEWER'}
                    alt={doc.name}
                  />
                </div>
              ) : (
                <div style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                  <p style={{ marginBottom: 'var(--space-3)' }}>
                    Inline browser preview is not supported for this binary format ({previewState.mimeType}).
                  </p>
                  {canDownload ? (
                    <button type="button" className="btn btn-primary" onClick={handleDownload}>
                      <Download size={16} aria-hidden="true" />
                      <span>Download File</span>
                    </button>
                  ) : (
                    <p style={{ fontSize: '0.875rem' }}>
                      Your permission level is VIEW-only, so file export is restricted.
                    </p>
                  )}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>

      <ConfirmationModal
        isOpen={deleteOpen}
        title="Delete Document Permanently"
        message={
          doc
            ? `Delete "${doc.name}"? All shared access will be immediately revoked.`
            : ''
        }
        confirmLabel="Delete Document"
        variant="danger"
        isProcessing={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </AppLayout>
  );
}

export default DocumentDetailsPage;
