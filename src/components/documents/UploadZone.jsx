import { useRef, useState } from 'react';
import { UploadCloud, FileText, X, Lock, Loader2 } from 'lucide-react';
import { formatFileSize } from '../../utils/formatters';
import './Documents.css';

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

function UploadZone({ onUpload, isUploading = false, progress = 0 }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState('');

  const validateAndSelect = (file) => {
    setValidationError('');
    if (!file) return;

    if (file.size === 0) {
      setValidationError('Cannot upload an empty file.');
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setValidationError('File exceeds the maximum allowed size of 15 MB.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (isUploading) return;
    const droppedFile = event.dataTransfer?.files?.[0];
    validateAndSelect(droppedFile);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedFile || isUploading) return;
    const succeeded = await onUpload(selectedFile);
    if (succeeded) {
      setSelectedFile(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  return (
    <form className="upload-zone-card card" onSubmit={handleSubmit}>
      <div
        className={`upload-dropzone${dragActive ? ' is-drag-active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isUploading) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        <div className="upload-drop-icon" aria-hidden="true">
          <UploadCloud size={28} />
        </div>
        <h2 className="upload-drop-title">
          Drag and drop your confidential document here
        </h2>
        <p className="upload-drop-sub">
          Supported up to 15 MB &bull; PDF, Office documents, CSV, JSON, text, or images
        </p>

        <input
          ref={inputRef}
          type="file"
          id="trustvault-file-input"
          className="sr-only-input"
          disabled={isUploading}
          onChange={(e) => validateAndSelect(e.target.files?.[0])}
        />

        <button
          type="button"
          className="btn btn-outline"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
        >
          Browse Files
        </button>
      </div>

      {validationError && (
        <div className="upload-error-banner" role="alert">
          {validationError}
        </div>
      )}

      {selectedFile && (
        <div className="upload-selected-file">
          <div className="upload-file-meta">
            <FileText size={20} className="upload-file-icon" aria-hidden="true" />
            <div>
              <p className="upload-file-name">{selectedFile.name}</p>
              <p className="upload-file-size">{formatFileSize(selectedFile.size)}</p>
            </div>
          </div>
          {!isUploading && (
            <button
              type="button"
              className="upload-clear-btn"
              aria-label="Remove selected file"
              onClick={() => {
                setSelectedFile(null);
                if (inputRef.current) inputRef.current.value = '';
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}

      {isUploading && (
        <div className="upload-progress-wrap" role="status" aria-live="polite">
          <div className="upload-progress-header">
            <span>Uploading privately to encrypted vault storage...</span>
            <span>{progress}%</span>
          </div>
          <div className="upload-progress-track">
            <div
              className="upload-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="upload-footer-row">
        <div className="upload-privacy-note">
          <Lock size={15} aria-hidden="true" />
          <span>
            Newly uploaded documents are <strong>private by default</strong> and unreachable by anyone else until you explicitly share them.
          </span>
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={!selectedFile || isUploading}
        >
          {isUploading ? (
            <>
              <Loader2 size={16} className="spin-icon" aria-hidden="true" />
              <span>Uploading...</span>
            </>
          ) : (
            <span>Upload Document</span>
          )}
        </button>
      </div>
    </form>
  );
}

export default UploadZone;
