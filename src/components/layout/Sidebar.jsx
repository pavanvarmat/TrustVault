import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderLock,
  Users,
  UploadCloud,
  Share2,
  FileSearch,
  User,
  Settings,
  ShieldAlert,
  LogOut,
  X,
} from 'lucide-react';
import trustvaultLogo from '../../assets/trustvault-shield.png';
import { useAuth } from '../../context/AuthContext';
import './Sidebar.css';

function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/documents', label: 'My Documents', icon: FolderLock },
    { to: '/shared', label: 'Shared With Me', icon: Users },
    { to: '/upload', label: 'Upload Document', icon: UploadCloud },
    { to: '/sharing', label: 'Manage Sharing', icon: Share2 },
    { to: '/audit', label: 'Audit History', icon: FileSearch },
    { to: '/profile', label: 'Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  if (user?.role === 'ADMIN') {
    navItems.push({ to: '/admin', label: 'Admin Console', icon: ShieldAlert });
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar${isOpen ? ' is-open' : ''}`}
        aria-label="Workspace navigation"
      >
        <div className="sidebar-header">
          <NavLink to="/dashboard" className="sidebar-brand" onClick={onClose}>
            <span className="sidebar-logo-mark" aria-hidden="true">
              <img src={trustvaultLogo} alt="" className="sidebar-logo-img" />
            </span>
            <span className="sidebar-brand-text">TRUSTVAULT</span>
          </NavLink>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `sidebar-link${isActive ? ' is-active' : ''}`
                }
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-chip">
            <div className="sidebar-user-avatar" aria-hidden="true">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span>
                  {(user?.fullName || user?.email || 'U')[0].toUpperCase()}
                </span>
              )}
            </div>
            <div className="sidebar-user-meta">
              <span className="sidebar-user-name">
                {user?.fullName || user?.name || 'User'}
              </span>
              <span className="sidebar-user-email">{user?.email}</span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
