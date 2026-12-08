import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Footer from '../../components/layout/Footer';

/**
 * Protected authenticated landing target after login.
 * Full Dashboard, Documents, Sharing, Audit, and Admin views are scheduled in the next phases.
 */
function DashboardShellPlaceholder() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-bg)' }}>
      <header
        style={{
          backgroundColor: 'var(--color-surface)',
          borderBottom: '1px solid var(--color-border)',
          padding: '1rem 0',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 700, color: 'var(--color-primary)' }}>
            <ShieldCheck size={22} />
            <span>TRUSTVAULT WORKSPACE</span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="container" style={{ flex: 1, paddingTop: 'var(--space-12)', paddingBottom: 'var(--space-12)' }}>
        <div className="card" style={{ padding: 'var(--space-8)', maxWidth: '640px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: 'var(--space-4)' }}>
            {user?.photoURL && (
              <img
                src={user.photoURL}
                alt={user.fullName || user.name || 'User avatar'}
                referrerPolicy="no-referrer"
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid var(--color-border)',
                }}
              />
            )}
            <div>
              <h1 style={{ fontSize: '1.5rem', color: 'var(--color-primary)' }}>
                Welcome{user?.fullName || user?.name ? `, ${user.fullName || user.name}` : ''}
              </h1>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9375rem' }}>
                {user?.email}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.375rem 0.75rem',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--color-success-bg)',
              color: 'var(--color-success)',
              border: '1px solid var(--color-success-border)',
              fontSize: '0.8125rem',
              fontWeight: 600,
              marginBottom: 'var(--space-4)',
            }}
          >
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>
              Authenticated via {user?.authProvider === 'google' ? 'Google Sign-In (Firebase)' : 'Session Cookie'}
            </span>
          </div>

          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            The full dashboard sidebar, document vault, sharing management, and audit history modules will be built next.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default DashboardShellPlaceholder;
