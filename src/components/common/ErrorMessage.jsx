import { AlertCircle, RefreshCw } from 'lucide-react';
import './CommonComponents.css';

function ErrorMessage({
  title = 'Unable to load data',
  message = 'Something went wrong while communicating with the server.',
  onRetry = null,
}) {
  return (
    <div className="error-message-box" role="alert">
      <div className="error-message-body">
        <AlertCircle size={20} className="error-message-icon" aria-hidden="true" />
        <div>
          <h3 className="error-message-title">{title}</h3>
          <p className="error-message-text">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export default ErrorMessage;
