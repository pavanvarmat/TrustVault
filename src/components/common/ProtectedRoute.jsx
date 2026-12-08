import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/**
 * Route guard that redirects unauthenticated visitors to /login.
 * Note: Backend endpoints must still independently enforce session & permission checks.
 */
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
          backgroundColor: 'var(--color-bg)',
          color: 'var(--color-text-secondary)',
        }}
        role="status"
        aria-live="polite"
      >
        <Loader2 size={28} className="spin-icon" aria-hidden="true" />
        <span>Verifying secure session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export default ProtectedRoute;
