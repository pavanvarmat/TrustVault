import { Link } from 'react-router-dom';
import { FileText, Eye, Download, Share2, Trash2 } from 'lucide-react';
import PermissionBadge from '../common/PermissionBadge';
import DocumentCard from './DocumentCard';
import { formatFileSize, formatDateTime, formatFileType } from '../../utils/formatters';
import './Documents.css';

function DocumentTable({
  documents = [],
  mode = 'owned', // 'owned' | 'shared'
  onDownload,
  onDelete,
}) {
  return (
    <>
      <div className="table-card card doc-desktop-table">
        <div className="table-scroll">
          <table className="data-table">
          <thead>
            <tr>
              <th>Document Name</th>
              {mode === 'shared' ? <th>Owner</th> : <th>Type</th>}
              <th>Size</th>
              <th>{mode === 'shared' ? 'Shared Date' : 'Upload Date'}</th>
              <th>{mode === 'shared' ? 'Permission' : 'Status'}</th>
              <th className="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const canDownload =
                mode === 'owned' || doc.permission === 'DOWNLOAD';

              return (
                <tr key={doc.shareId || doc.id}>
                  <td>
                    <Link to={`/documents/${doc.id}`} className="table-doc-link">
                      <FileText size={16} className="table-doc-icon" aria-hidden="true" />
                      <span className="table-doc-name">{doc.name}</span>
                    </Link>
                  </td>

                  {mode === 'shared' ? (
                    <td>
                      <div className="table-owner-cell">
                        <span className="table-owner-name">
                          {doc.owner?.fullName || 'Unknown'}
                        </span>
                        {doc.owner?.email && (
                          <span className="table-owner-email">{doc.owner.email}</span>
                        )}
                      </div>
                    </td>
                  ) : (
                    <td>
                      <span className="file-type-chip">
                        {formatFileType(doc.mimeType)}
                      </span>
                    </td>
                  )}

                  <td className="table-muted">{formatFileSize(doc.size)}</td>
                  <td className="table-muted">
                    {formatDateTime(doc.sharedAt || doc.createdAt)}
                  </td>
                  <td>
                    <PermissionBadge
                      value={
                        mode === 'owned'
                          ? doc.sharingStatus || 'PRIVATE'
                          : doc.permission
                      }
                    />
                  </td>

                  <td>
                    <div className="table-actions">
                      <Link
                        to={`/documents/${doc.id}`}
                        className="btn btn-outline btn-sm"
                        title="View document"
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>View</span>
                      </Link>

                      {canDownload && onDownload && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onDownload(doc)}
                          title="Download document"
                        >
                          <Download size={14} aria-hidden="true" />
                          <span>Download</span>
                        </button>
                      )}

                      {mode === 'owned' && (
                        <>
                          <Link
                            to={`/documents/${doc.id}/share`}
                            className="btn btn-outline btn-sm"
                            title="Share and manage access"
                          >
                            <Share2 size={14} aria-hidden="true" />
                            <span>Manage</span>
                          </Link>

                          {onDelete && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm doc-btn-danger"
                              onClick={() => onDelete(doc)}
                              title="Delete document"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>

      {/* Stacked Card Layout for Mobile Viewports */}
      <div className="doc-mobile-cards">
        {documents.map((doc) => (
          <DocumentCard
            key={`card-${doc.shareId || doc.id}`}
            document={doc}
            mode={mode}
            onDownload={onDownload}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  );
}

export default DocumentTable;
