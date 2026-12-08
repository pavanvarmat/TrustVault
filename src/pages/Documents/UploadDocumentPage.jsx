import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Share2 } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import UploadZone from '../../components/documents/UploadZone';
import documentService from '../../services/documentService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import '../WorkspacePages.css';

function UploadDocumentPage() {
  const toast = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadedDoc, setUploadedDoc] = useState(null);
  const [uploadError, setUploadError] = useState('');

  const handleUpload = async (file) => {
    setIsUploading(true);
    setProgress(0);
    setUploadError('');
    setUploadedDoc(null);

    try {
      const data = await documentService.uploadDocument(file, (pct) =>
        setProgress(pct)
      );
      setUploadedDoc(data.document);
      toast.success(`"${data.document.name}" uploaded privately.`);
      return true;
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to upload document.');
      setUploadError(msg);
      toast.error(msg);
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <AppLayout
      title="Upload Document"
      subtitle="Store confidential files in private vault storage"
    >
      <div className="ws-section" style={{ maxWidth: '820px' }}>
        {uploadError && (
          <div className="auth-alert auth-alert-error" role="alert">
            <span>{uploadError}</span>
          </div>
        )}

        {uploadedDoc && (
          <div
            className="card"
            style={{
              padding: 'var(--space-5)',
              borderColor: 'var(--color-success-border)',
              backgroundColor: 'var(--color-success-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 'var(--space-4)',
            }}
            role="status"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#166534' }}>
              <CheckCircle2 size={22} aria-hidden="true" />
              <div>
                <p style={{ fontWeight: 700 }}>
                  Uploaded &ldquo;{uploadedDoc.name}&rdquo;
                </p>
                <p style={{ fontSize: '0.84375rem' }}>
                  Access is currently set to PRIVATE (owner-only).
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Link to={`/documents/${uploadedDoc.id}`} className="btn btn-outline btn-sm">
                <span>View Details</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link to={`/documents/${uploadedDoc.id}/share`} className="btn btn-primary btn-sm">
                <Share2 size={14} aria-hidden="true" />
                <span>Share Access</span>
              </Link>
            </div>
          </div>
        )}

        <UploadZone
          onUpload={handleUpload}
          isUploading={isUploading}
          progress={progress}
        />
      </div>
    </AppLayout>
  );
}

export default UploadDocumentPage;
