import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Loader2 } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import '../WorkspacePages.css';

function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const isGoogleOnly = user?.authProvider === 'google';

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setIsUpdating(true);
    try {
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
      });
      toast.success(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to update password.'));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <AppLayout
      title="Settings"
      subtitle="Manage account password security and active sessions"
    >
      <div className="ws-section">
        <section className="ws-form-card card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <KeyRound size={20} style={{ color: 'var(--color-secondary)' }} aria-hidden="true" />
            <h2 className="ws-panel-title">Change Password</h2>
          </div>

          {isGoogleOnly ? (
            <p style={{ fontSize: '0.9375rem', color: 'var(--color-text-secondary)' }}>
              Your account signs in with Google Authentication. Password management is handled by your Google account security settings.
            </p>
          ) : (
            <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="form-field">
                <label htmlFor="current-pw" className="form-label">
                  Current Password
                </label>
                <input
                  id="current-pw"
                  type="password"
                  className="form-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="new-pw" className="form-label">
                  New Password
                </label>
                <input
                  id="new-pw"
                  type="password"
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="confirm-new-pw" className="form-label">
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-pw"
                  type="password"
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={isUpdating} style={{ width: 'fit-content' }}>
                {isUpdating ? (
                  <>
                    <Loader2 size={16} className="spin-icon" aria-hidden="true" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </form>
          )}
        </section>

        <section className="ws-form-card card">
          <h2 className="ws-panel-title">Active Session</h2>
          <p style={{ fontSize: '0.9375rem', color: 'var(--color-text-secondary)' }}>
            Signing out immediately revokes your server-side session record.
          </p>
          <button
            type="button"
            className="btn btn-outline doc-btn-danger"
            onClick={handleLogout}
            style={{ width: 'fit-content' }}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out of TrustVault</span>
          </button>
        </section>
      </div>
    </AppLayout>
  );
}

export default SettingsPage;
