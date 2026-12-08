import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  FileLock2,
  Ban,
} from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import GoogleSignInButton from '../../components/common/GoogleSignInButton';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/api';
import './Auth.css';

const REMEMBER_EMAIL_KEY = 'trustvault_remembered_email';

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginWithGoogle, isAuthenticated } = useAuth();

  const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
  const registeredEmail = location.state?.registeredEmail || '';
  const registrationMessage = location.state?.successMessage || '';

  const [email, setEmail] = useState(registeredEmail || savedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(Boolean(savedEmail));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);

  const redirectTarget = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  const validateForm = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!validateEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });

      // Remember email address only — never store passwords or session tokens
      if (rememberEmail) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }

      navigate(redirectTarget, { replace: true });
    } catch (error) {
      const status = error.response?.status;
      if (status === 401) {
        setServerError('Invalid email or password. Please check your credentials and try again.');
      } else if (status === 403) {
        setServerError('Access to this account is currently restricted. Please contact an administrator.');
      } else {
        setServerError(extractErrorMessage(error, 'Unable to sign in right now. Please try again.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setServerError('');
    setIsGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setServerError(error.message || 'Google sign-in failed. Please try again.');
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <Navbar />

      <main className="auth-main">
        <div className="container">
          <div className="auth-shell">
            {/* Subtle Security Illustration Panel */}
            <aside className="auth-visual-panel" aria-label="TrustVault security highlights">
              <div>
                <div className="auth-visual-badge">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>TRUSTVAULT SECURITY</span>
                </div>
                <h2 className="auth-visual-heading">
                  Your documents deserve a secure home.
                </h2>
                <p className="auth-visual-text">
                  Sign in to access your private document vault, manage explicit
                  recipient permissions, and monitor every file event.
                </p>
              </div>

              <div className="auth-illustration-box">
                <div className="auth-illustration-item">
                  <span className="auth-illustration-icon" aria-hidden="true">
                    <KeyRound size={17} />
                  </span>
                  <span>Session verified via HttpOnly server cookies</span>
                </div>
                <div className="auth-illustration-item">
                  <span className="auth-illustration-icon" aria-hidden="true">
                    <FileLock2 size={17} />
                  </span>
                  <span>Private document isolation by default</span>
                </div>
                <div className="auth-illustration-item">
                  <span className="auth-illustration-icon" aria-hidden="true">
                    <Ban size={17} />
                  </span>
                  <span>Immediate permission revocation at any time</span>
                </div>
              </div>

              <p className="auth-visual-footer">
                Your Documents. Your Control. Your Security.
              </p>
            </aside>

            {/* Login Form Panel */}
            <section className="auth-form-panel" aria-labelledby="login-heading">
              <div className="auth-form-header">
                <h1 id="login-heading" className="auth-form-title">
                  Sign in to TrustVault
                </h1>
                <p className="auth-form-subtitle">
                  Enter your account credentials to continue to your workspace.
                </p>
              </div>

              {registrationMessage && !serverError && (
                <div className="auth-alert auth-alert-success" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>{registrationMessage}</span>
                </div>
              )}

              {serverError && (
                <div className="auth-alert auth-alert-error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="form-field">
                  <label htmlFor="login-email" className="form-label">
                    Email address
                  </label>
                  <div className="input-wrapper">
                    <Mail size={17} className="input-icon-left" aria-hidden="true" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      className={`form-input has-left-icon${
                        fieldErrors.email ? ' is-invalid' : ''
                      }`}
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) {
                          setFieldErrors((prev) => ({ ...prev, email: '' }));
                        }
                      }}
                    />
                  </div>
                  {fieldErrors.email && (
                    <span className="field-error-text" role="alert">
                      {fieldErrors.email}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <div className="form-label-row">
                    <label htmlFor="login-password" className="form-label">
                      Password
                    </label>
                    <Link to="/forgot-password" className="form-link-inline">
                      Forgot Password?
                    </Link>
                  </div>
                  <div className="input-wrapper">
                    <Lock size={17} className="input-icon-left" aria-hidden="true" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className={`form-input has-left-icon has-right-toggle${
                        fieldErrors.password ? ' is-invalid' : ''
                      }`}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: '' }));
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span className="field-error-text" role="alert">
                      {fieldErrors.password}
                    </span>
                  )}
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) => setRememberEmail(e.target.checked)}
                  />
                  <span>Remember my email on this device (email address only)</span>
                </label>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg auth-submit-btn"
                  disabled={isSubmitting || isGoogleSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={18} className="spin-icon" aria-hidden="true" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <span>Login</span>
                  )}
                </button>
              </form>

              <div className="auth-divider">
                <span>or</span>
              </div>

              <GoogleSignInButton
                onClick={handleGoogleSignIn}
                isLoading={isGoogleSubmitting}
                disabled={isSubmitting}
                label="Sign in with Google"
              />

              <p className="auth-switch-text">
                Don&apos;t have an account?{' '}
                <Link to="/register" className="auth-switch-link">
                  Sign Up
                </Link>
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default LoginPage;
