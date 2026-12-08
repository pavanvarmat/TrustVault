import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu, UploadCloud, Bell } from 'lucide-react';
import Sidebar from './Sidebar';
import Footer from './Footer';
import documentService from '../../services/documentService';
import { formatDateTime } from '../../utils/formatters';
import './AppLayout.css';

function AppLayout({ title, subtitle = '', children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    let active = true;
    documentService
      .getDashboardOverview()
      .then((data) => {
        if (!active) return;
        const shareEvents = (data?.recentAuditEvents || []).filter((e) =>
          ['SHARE', 'REVOKE', 'VIEW', 'DOWNLOAD'].includes(e.action)
        );
        setNotifications(shareEvents.slice(0, 5));
      })
      .catch(() => {
        // Silently skip if offline; page content handles main errors
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="app-layout">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-content-shell">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <button
              type="button"
              className="app-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="app-page-title">{title}</h1>
              {subtitle && <p className="app-page-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="app-topbar-actions">
            <div className="notif-wrapper">
              <button
                type="button"
                className="btn btn-outline btn-sm notif-btn"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Sharing notifications"
                aria-expanded={notifOpen}
              >
                <Bell size={16} />
                {notifications.length > 0 && (
                  <span className="notif-count">{notifications.length}</span>
                )}
              </button>

              {notifOpen && (
                <div className="notif-dropdown card" role="region" aria-label="Recent sharing events">
                  <div className="notif-header">
                    <span>Recent Access &amp; Sharing Events</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="notif-empty">No recent sharing events.</p>
                  ) : (
                    <ul className="notif-list">
                      {notifications.map((item) => (
                        <li key={item.id} className="notif-item">
                          <span className="notif-action">
                            {item.action} &bull; {item.documentName || 'Document'}
                          </span>
                          <span className="notif-meta">
                            {item.actorEmail} &bull; {formatDateTime(item.timestamp)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <Link to="/upload" className="btn btn-primary btn-sm">
              <UploadCloud size={16} aria-hidden="true" />
              <span className="app-upload-label">Upload</span>
            </Link>
          </div>
        </header>

        <main className="app-main-content">{children}</main>

        <Footer />
      </div>
    </div>
  );
}

export default AppLayout;
