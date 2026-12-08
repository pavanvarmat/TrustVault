import { Link } from 'react-router-dom';
import { KeyRound, ArrowLeft, Info } from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import './Auth.css';

/**
 * Forgot Password route linked from LoginPage.
 * Explicitly reports pending backend password-reset API integration rather than simulating email delivery.
 */
function ForgotPasswordPage() {
  return (
    <div className="auth-page">
      <Navbar />

      <main className="auth-main">
        <div className="container">
          <div className="card auth-single-card">
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-light)',
                color: 'var(--color-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 'var(--space-4)',
              }}
              aria-hidden="true"
            >
              <KeyRound size={22} />
            </div>

            <h1 className="auth-form-title">Password Recovery</h1>
            <p
              className="auth-form-subtitle"
              style={{ marginBottom: 'var(--space-5)' }}
            >
              Self-service password recovery requires backend token issuance and
              email delivery support.
            </p>

            <div className="auth-alert auth-alert-info" role="status">
              <Info size={18} aria-hidden="true" />
              <span>
                Pending backend integration: connect{' '}
                <code>POST /api/auth/forgot-password</code> and{' '}
                <code>POST /api/auth/reset-password</code> on the Express server
                to enable password reset emails.
              </span>
            </div>

            <Link to="/login" className="btn btn-outline" style={{ width: '100%' }}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Login</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default ForgotPasswordPage;
