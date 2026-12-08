import { Link } from 'react-router-dom';
import { FileText, Eye, Download, Share2, Trash2 } from 'lucide-react';
import PermissionBadge from '../common/PermissionBadge';
import { formatFileSize, formatDateTime, formatFileType } from '../../utils/formatters';
import './Documents.css';

function DocumentCard({
  document,
  mode = 'owned', // 'owned' | 'shared'
  onDownload,
  onDelete,
}) {
  const canDownload = mode === 'owned' || document.permission === 'DOWNLOAD';

  return (
    <article className="doc-card card">
      <div className="doc-card-header">
        <div className="doc-card-icon" aria-hidden="true">
          <FileText size={20} />
        </div>
        <div className="doc-card-title-group">
          <Link to={`/documents/${document.id}`} className="doc-card-title">
            {document.name}
          </Link>
          <span className="doc-card-meta">
            {formatFileType(document.mimeType)} &bull; {formatFileSize(document.size)}
          </span>
        </div>
        <PermissionBadge
          value={mode === 'owned' ? document.sharingStatus || 'PRIVATE' : document.permission}
        />
      </div>

      <div className="doc-card-details">
        {mode === 'shared' && document.owner && (
          <span>Owner: {document.owner.fullName || document.owner.email}</span>
        )}
        <span>
          {mode === 'shared' ? 'Shared' : 'Uploaded'}:{' '}
          {formatDateTime(document.sharedAt || document.createdAt)}
        </span>
      </div>

      <div className="doc-card-actions">
        <Link to={`/documents/${document.id}`} className="btn btn-outline btn-sm">
          <Eye size={14} aria-hidden="true" />
          <span>View</span>
        </Link>

        {canDownload && onDownload && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onDownload(document)}
          >
            <Download size={14} aria-hidden="true" />
            <span>Download</span>
          </button>
        )}

        {mode === 'owned' && (
          <>
            <Link
              to={`/documents/${document.id}/share`}
              className="btn btn-outline btn-sm"
            >
              <Share2 size={14} aria-hidden="true" />
              <span>Share</span>
            </Link>

            {onDelete && (
              <button
                type="button"
                className="btn btn-outline btn-sm doc-btn-danger"
                onClick={() => onDelete(document)}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}

export default DocumentCard;
