import { Loader2 } from 'lucide-react';
import './CommonComponents.css';

function LoadingSpinner({ label = 'Loading...', fullHeight = false }) {
  return (
    <div
      className={`loading-spinner-box${fullHeight ? ' is-full-height' : ''}`}
      role="status"
      aria-live="polite"
    >
      <Loader2 size={26} className="spin-icon loading-spinner-icon" aria-hidden="true" />
      <span className="loading-spinner-text">{label}</span>
    </div>
  );
}

export default LoadingSpinner;
