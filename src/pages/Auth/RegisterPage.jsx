import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  UserCheck,
  FileSearch,
} from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import GoogleSignInButton from '../../components/common/GoogleSignInButton';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/api';
import './Auth.css';

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Evaluate password strength across length and character variety.
 */
function evaluatePasswordStrength(password) {
  if (!password) {
    return { score: 0, label: '', levelClass: '', hint: 'Use at least 8 characters with mixed case, numbers, and symbols.' };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 8) {
    score = Math.min(score, 1);
  }

  const levels = [
    { label: 'Too short', levelClass: 'level-weak', hint: 'Minimum 8 characters required.' },
    { label: 'Weak', levelClass: 'level-weak', hint: 'Add uppercase letters, numbers, or symbols.' },
    { label: 'Fair', levelClass: 'level-fair', hint: 'Add numbers or special characters to strengthen.' },
    { label: 'Good', levelClass: 'level-good', hint: 'Almost there—add a special character for maximum strength.' },
    { label: 'Strong', levelClass: 'level-strong', hint: 'Strong password.' },
  ];

  return { score, ...levels[score] };
}

function RegisterPage() {
  const navigate = useNavigate();
  const { register, loginWithGoogle, isAuthenticated } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);

  const strength = evaluatePasswordStrength(password);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const validateForm = () => {
    const errors = {};

    if (!fullName.trim()) {
      errors.fullName = 'Full name is required.';
    } else if (fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }

    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!validateEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (!acceptedTerms) {
      errors.acceptedTerms = 'You must accept the Terms of Service and Privacy Policy to continue.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setSuccessMessage('');

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await register({
        fullName: fullName.trim(),
        email: normalizedEmail,
        password,
      });

      const msg = 'Account created successfully. Please sign in with your credentials.';
      setSuccessMessage(msg);

      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: {
            registeredEmail: normalizedEmail,
            successMessage: msg,
          },
        });
      }, 1200);
    } catch (error) {
      const status = error.response?.status;
      const msg = extractErrorMessage(error, 'Registration failed. Please try again.');

      if (status === 409 || /already exists|duplicate|in use/i.test(msg)) {
        setFieldErrors((prev) => ({
          ...prev,
          email: 'An account with this email address already exists.',
        }));
        setServerError('This email is already registered. Try signing in or use another email.');
      } else {
        setServerError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setServerError('');
    setIsGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate('/dashboard', { replace: true });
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
            {/* Left Security Illustration Panel */}
            <aside className="auth-visual-panel" aria-label="Workspace setup benefits">
              <div>
                <div className="auth-visual-badge">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>TRUSTVAULT WORKSPACE</span>
                </div>
                <h2 className="auth-visual-heading">
                  Create your secure workspace.
                </h2>
                <p className="auth-visual-text">
                  Set up your account to store confidential documents privately
                  and share access strictly under your rules.
                </p>
              </div>

              <div className="auth-illustration-box">
                <div className="auth-illustration-item">
                  <span className="auth-illustration-icon" aria-hidden="true">
                    <FileCheck2 size={17} />
                  </span>
                  <span>Uploads remain private until you share them</span>
                </div>
                <div className="auth-illustration-item">
                  <span className="auth-illustration-icon" aria-hidden="true">
                    <UserCheck size={17} />
                  </span>
                  <span>Grant VIEW or DOWNLOAD permissions per user</span>
                </div>
                <div className="auth-illustration-item">
                  <span className="auth-illustration-icon" aria-hidden="true">
                    <FileSearch size={17} />
                  </span>
                  <span>Full audit trail of every access and revocation</span>
                </div>
              </div>

              <p className="auth-visual-footer">
                Your Documents. Your Control. Your Security.
              </p>
            </aside>

            {/* Sign-Up Form Panel */}
            <section className="auth-form-panel" aria-labelledby="register-heading">
              <div className="auth-form-header">
                <h1 id="register-heading" className="auth-form-title">
                  Create your account
                </h1>
                <p className="auth-form-subtitle">
                  Create your secure workspace.
                </p>
              </div>

              {successMessage && (
                <div className="auth-alert auth-alert-success" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>{successMessage} Redirecting to login...</span>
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
                  <label htmlFor="register-fullname" className="form-label">
                    Full name
                  </label>
                  <div className="input-wrapper">
                    <User size={17} className="input-icon-left" aria-hidden="true" />
                    <input
                      id="register-fullname"
                      type="text"
                      autoComplete="name"
                      className={`form-input has-left-icon${
                        fieldErrors.fullName ? ' is-invalid' : ''
                      }`}
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fieldErrors.fullName) {
                          setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                        }
                      }}
                    />
                  </div>
                  {fieldErrors.fullName && (
                    <span className="field-error-text" role="alert">
                      {fieldErrors.fullName}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="register-email" className="form-label">
                    Email address
                  </label>
                  <div className="input-wrapper">
                    <Mail size={17} className="input-icon-left" aria-hidden="true" />
                    <input
                      id="register-email"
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
                  <label htmlFor="register-password" className="form-label">
                    Password
                  </label>
                  <div className="input-wrapper">
                    <Lock size={17} className="input-icon-left" aria-hidden="true" />
                    <input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={`form-input has-left-icon has-right-toggle${
                        fieldErrors.password ? ' is-invalid' : ''
                      }`}
                      placeholder="Create a strong password"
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

                  {password && (
                    <div className="strength-meter" aria-live="polite">
                      <div className="strength-bars">
                        {[1, 2, 3, 4].map((barIndex) => (
                          <span
                            key={barIndex}
                            className={`strength-bar${
                              strength.score >= barIndex ? ` ${strength.levelClass}` : ''
                            }`}
                          />
                        ))}
                      </div>
                      <div className="strength-meta">
                        <span className={`strength-label ${strength.levelClass}`}>
                          {strength.label}
                        </span>
                        <span>{strength.hint}</span>
                      </div>
                    </div>
                  )}

                  {fieldErrors.password && (
                    <span className="field-error-text" role="alert">
                      {fieldErrors.password}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="register-confirm-password" className="form-label">
                    Confirm password
                  </label>
                  <div className="input-wrapper">
                    <Lock size={17} className="input-icon-left" aria-hidden="true" />
                    <input
                      id="register-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={`form-input has-left-icon has-right-toggle${
                        fieldErrors.confirmPassword ? ' is-invalid' : ''
                      }`}
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (fieldErrors.confirmPassword) {
                          setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span className="field-error-text" role="alert">
                      {fieldErrors.confirmPassword}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => {
                        setAcceptedTerms(e.target.checked);
                        if (fieldErrors.acceptedTerms) {
                          setFieldErrors((prev) => ({ ...prev, acceptedTerms: '' }));
                        }
                      }}
                    />
                    <span>
                      I agree to the{' '}
                      <Link to="/terms-of-service">Terms of Service</Link> and{' '}
                      <Link to="/privacy-policy">Privacy Policy</Link>.
                    </span>
                  </label>
                  {fieldErrors.acceptedTerms && (
                    <span className="field-error-text" role="alert">
                      {fieldErrors.acceptedTerms}
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg auth-submit-btn"
                  disabled={isSubmitting || isGoogleSubmitting || Boolean(successMessage)}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={18} className="spin-icon" aria-hidden="true" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <span>Sign Up</span>
                  )}
                </button>
              </form>

              <div className="auth-divider">
                <span>or</span>
              </div>

              <GoogleSignInButton
                onClick={handleGoogleSignUp}
                isLoading={isGoogleSubmitting}
                disabled={isSubmitting || Boolean(successMessage)}
                label="Continue with Google"
              />

              <p className="auth-switch-text">
                Already have an account?{' '}
                <Link to="/login" className="auth-switch-link">
                  Login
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

export default RegisterPage;
