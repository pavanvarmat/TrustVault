import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import trustvaultLogo from '../../assets/trustvault-shield.png';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

const NAV_SECTIONS = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'security', label: 'Security' },
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact' },
];

/**
 * Sticky, responsive top navigation bar with smooth section scrolling
 * and active state indicators across landing and auth routes.
 */
function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const isLandingPage = location.pathname === '/';

  useEffect(() => {
    if (!isLandingPage) {
      setActiveSection('');
      return;
    }

    const handleScroll = () => {
      const scrollPosition = window.scrollY + 120;
      let current = 'home';

      for (const item of NAV_SECTIONS) {
        const element = document.getElementById(item.id);
        if (element && element.offsetTop <= scrollPosition) {
          current = item.id;
        }
      }

      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isLandingPage]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  const handleSectionNavigation = (event, sectionId) => {
    event.preventDefault();
    setMobileMenuOpen(false);

    if (isLandingPage) {
      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setActiveSection('home');
        return;
      }

      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveSection(sectionId);
      }
    } else {
      navigate(sectionId === 'home' ? '/' : `/#${sectionId}`);
    }
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link
          to="/"
          className="navbar-brand"
          onClick={(e) => {
            if (isLandingPage) {
              handleSectionNavigation(e, 'home');
            }
          }}
        >
          <span className="navbar-logo-mark" aria-hidden="true">
            <img src={trustvaultLogo} alt="" className="navbar-logo-img" />
          </span>
          <span className="navbar-brand-text">
            <span className="brand-trust">Trust</span>
            <span className="brand-vault">Vault</span>
          </span>
        </Link>

        <nav className="navbar-links" aria-label="Primary navigation">
          {NAV_SECTIONS.map((item) => {
            const isActive = isLandingPage && activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.id === 'home' ? '/' : `/#${item.id}`}
                onClick={(e) => handleSectionNavigation(e, item.id)}
                className={`navbar-link${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="navbar-actions">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              <LayoutDashboard size={16} aria-hidden="true" />
              <span>Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`btn btn-ghost btn-sm${
                  location.pathname === '/login' ? ' navbar-btn-active' : ''
                }`}
              >
                Login
              </Link>
              <Link
                to="/register"
                className={`btn btn-primary btn-sm${
                  location.pathname === '/register' ? ' navbar-btn-signup-active' : ''
                }`}
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="navbar-toggle"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="navbar-mobile-panel">
          <nav className="container navbar-mobile-nav" aria-label="Mobile navigation">
            {NAV_SECTIONS.map((item) => {
              const isActive = isLandingPage && activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.id === 'home' ? '/' : `/#${item.id}`}
                  onClick={(e) => handleSectionNavigation(e, item.id)}
                  className={`navbar-mobile-link${isActive ? ' is-active' : ''}`}
                >
                  {item.label}
                </a>
              );
            })}

            <div className="navbar-mobile-actions">
              {isAuthenticated ? (
                <Link to="/dashboard" className="btn btn-primary">
                  <LayoutDashboard size={16} aria-hidden="true" />
                  <span>Go to Dashboard</span>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="btn btn-outline">
                    Login
                  </Link>
                  <Link to="/register" className="btn btn-primary">
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

export default Navbar;
