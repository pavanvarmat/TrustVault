import { useState } from 'react';
import { User, Save, Loader2 } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import PermissionBadge from '../../components/common/PermissionBadge';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import '../WorkspacePages.css';

function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.fullName || user?.name || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event) => {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    try {
      await authService.updateProfile({ fullName: fullName.trim() });
      await refreshUser();
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppLayout
      title="Profile"
      subtitle="View your verified account identity and update display name"
    >
      <div className="ws-section">
        <form className="ws-form-card card" onSubmit={handleSave}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.fullName || 'Profile'}
                referrerPolicy="no-referrer"
                style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)' }}
              />
            ) : (
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                aria-hidden="true"
              >
                <User size={24} />
              </div>
            )}

            <div>
              <h2 style={{ fontSize: '1.125rem', color: 'var(--color-primary)' }}>
                {user?.fullName || user?.name}
              </h2>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
                {user?.email}
              </p>
              <PermissionBadge value={user?.role || 'USER'} />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="profile-fullname" className="form-label">
              Full Name
            </label>
            <input
              id="profile-fullname"
              type="text"
              className="form-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-input"
              value={user?.email || ''}
              disabled
              readOnly
            />
          </div>

          <div className="form-field">
            <label className="form-label">Authentication Provider</label>
            <input
              type="text"
              className="form-input"
              value={user?.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password'}
              disabled
              readOnly
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={isSaving} style={{ width: 'fit-content' }}>
            {isSaving ? (
              <>
                <Loader2 size={16} className="spin-icon" aria-hidden="true" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={16} aria-hidden="true" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

export default ProfilePage;
