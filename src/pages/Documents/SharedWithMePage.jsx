import { useState, useEffect, useCallback } from 'react';
import { Users } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import DocumentTable from '../../components/documents/DocumentTable';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import documentService from '../../services/documentService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import '../WorkspacePages.css';

function SharedWithMePage() {
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchShared = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await documentService.getSharedWithMe({
        q: search.trim(),
        type: typeFilter,
      });
      setDocuments(data.documents || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load shared documents.'));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter]);

  useEffect(() => {
    fetchShared();
  }, [fetchShared]);

  const handleDownload = async (doc) => {
    try {
      await documentService.downloadDocument(doc.id, doc.name);
      toast.success(`Downloaded "${doc.name}".`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Download denied or unavailable.'));
    }
  };

  return (
    <AppLayout
      title="Shared With Me"
      subtitle="Documents other users have shared with your account"
    >
      <div className="ws-section">
        <div className="ws-toolbar card">
          <div className="ws-toolbar-search">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search by document name or owner..."
              ariaLabel="Search shared documents"
            />
          </div>

          <select
            className="ws-select"
            aria-label="Filter shared documents by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="ALL">All Types</option>
            <option value="PDF">PDF</option>
            <option value="IMAGE">Images</option>
            <option value="TEXT">Text / JSON / CSV</option>
            <option value="OFFICE">Office Docs</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading shared documents..." fullHeight />
        ) : error ? (
          <ErrorMessage
            title="Unable to load shared documents"
            message={error}
            onRetry={fetchShared}
          />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No shared documents"
            description="When a document owner grants you VIEW or DOWNLOAD access, it will appear here."
          />
        ) : (
          <DocumentTable
            documents={documents}
            mode="shared"
            onDownload={handleDownload}
          />
        )}
      </div>
    </AppLayout>
  );
}

export default SharedWithMePage;
