import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FolderLock, UploadCloud } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import DocumentTable from '../../components/documents/DocumentTable';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import documentService from '../../services/documentService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import '../WorkspacePages.css';

function MyDocumentsPage() {
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [documents, setDocuments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [docToDelete, setDocToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await documentService.getOwnedDocuments({
        q: search.trim(),
        type: typeFilter,
        sort,
        page,
        limit: 10,
      });
      setDocuments(data.documents || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your documents.'));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, sort, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleDownload = async (doc) => {
    try {
      await documentService.downloadDocument(doc.id, doc.name);
      toast.success(`Downloaded "${doc.name}".`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to download document.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument(docToDelete.id);
      toast.success(`Deleted "${docToDelete.name}" and revoked all active shares.`);
      setDocToDelete(null);
      fetchDocuments();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AppLayout
      title="My Documents"
      subtitle="Manage documents you own, control access, or revoke permissions"
    >
      <div className="ws-section">
        <div className="ws-toolbar card">
          <div className="ws-toolbar-search">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search by document filename..."
              ariaLabel="Search owned documents"
            />
          </div>

          <select
            className="ws-select"
            aria-label="Filter by file type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Types</option>
            <option value="PDF">PDF</option>
            <option value="IMAGE">Images</option>
            <option value="TEXT">Text / JSON / CSV</option>
            <option value="OFFICE">Office Docs</option>
          </select>

          <select
            className="ws-select"
            aria-label="Sort documents"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Name (A–Z)</option>
            <option value="size">Largest First</option>
          </select>

          <Link to="/upload" className="btn btn-primary">
            <UploadCloud size={16} aria-hidden="true" />
            <span>Upload New</span>
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your documents..." fullHeight />
        ) : error ? (
          <ErrorMessage
            title="Unable to load documents"
            message={error}
            onRetry={fetchDocuments}
          />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={FolderLock}
            title="No documents found"
            description={
              search || typeFilter !== 'ALL'
                ? 'Try clearing your search or file type filter.'
                : 'Upload your first private document to store and share it securely.'
            }
            action={
              <Link to="/upload" className="btn btn-primary">
                <UploadCloud size={16} aria-hidden="true" />
                <span>Upload Document</span>
              </Link>
            }
          />
        ) : (
          <>
            <DocumentTable
              documents={documents}
              mode="owned"
              onDownload={handleDownload}
              onDelete={setDocToDelete}
            />

            {pagination.totalPages > 1 && (
              <div className="ws-pagination card">
                <span className="ws-pagination-info">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} documents)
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

      <ConfirmationModal
        isOpen={Boolean(docToDelete)}
        title="Delete Document Permanently"
        message={
          docToDelete
            ? `Are you sure you want to delete "${docToDelete.name}"? This immediately revokes all shared access and removes the file.`
            : ''
        }
        confirmLabel="Delete Document"
        variant="danger"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDocToDelete(null)}
      />
    </AppLayout>
  );
}

export default MyDocumentsPage;
