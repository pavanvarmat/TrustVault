import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, ExternalLink } from 'lucide-react';
import trustvaultLogo from '../../assets/trustvault-shield.png';
import './Footer.css';

/**
 * Reusable TrustVault footer used across public and authenticated pages.
 * Only renders social links when explicitly configured via environment variables.
 */
function Footer() {
  const location = useLocation();
  const navigate = useNavigate();

  const githubUrl = import.meta.env.VITE_GITHUB_URL;
  const linkedinUrl = import.meta.env.VITE_LINKEDIN_URL;
  const hasSocialLinks = Boolean(githubUrl || linkedinUrl);

  const handleSectionLink = (event, sectionId) => {
    event.preventDefault();

    if (location.pathname === '/') {
      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      navigate(sectionId === 'home' ? '/' : `/#${sectionId}`);
    }
  };

  return (
    <footer className="tv-footer">
      <div className="container">
        <div className="tv-footer-top">
          <div className="tv-footer-brand-col">
            <Link to="/" className="tv-footer-brand">
              <span className="tv-footer-logo-mark" aria-hidden="true">
                <img src={trustvaultLogo} alt="" className="tv-footer-logo-img" />
              </span>
              <span className="tv-footer-brand-name">TRUSTVAULT</span>
            </Link>
            <p className="tv-footer-tagline">
              Secure sharing. Complete control. Trusted access.
            </p>
            <p className="tv-footer-subtag">
              Your Documents. Your Control. Your Security.
            </p>

            {hasSocialLinks && (
              <div className="tv-footer-socials" aria-label="Configured social profiles">
                {githubUrl && (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tv-footer-social-link"
                  >
                    <span>GitHub</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                )}
                {linkedinUrl && (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tv-footer-social-link"
                  >
                    <span>LinkedIn</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="tv-footer-nav-grid">
            <div className="tv-footer-col">
              <h3 className="tv-footer-col-title">Platform</h3>
              <a
                href="/"
                onClick={(e) => handleSectionLink(e, 'home')}
                className="tv-footer-link"
              >
                Home
              </a>
              <a
                href="/#features"
                onClick={(e) => handleSectionLink(e, 'features')}
                className="tv-footer-link"
              >
                Features
              </a>
              <a
                href="/#security"
                onClick={(e) => handleSectionLink(e, 'security')}
                className="tv-footer-link"
              >
                Security
              </a>
              <a
                href="/#about"
                onClick={(e) => handleSectionLink(e, 'about')}
                className="tv-footer-link"
              >
                About
              </a>
              <a
                href="/#contact"
                onClick={(e) => handleSectionLink(e, 'contact')}
                className="tv-footer-link"
              >
                Contact
              </a>
            </div>

            <div className="tv-footer-col">
              <h3 className="tv-footer-col-title">Account</h3>
              <Link to="/login" className="tv-footer-link">
                Login
              </Link>
              <Link to="/register" className="tv-footer-link">
                Sign Up
              </Link>
            </div>

            <div className="tv-footer-col">
              <h3 className="tv-footer-col-title">Legal</h3>
              <Link to="/privacy-policy" className="tv-footer-link">
                Privacy Policy
              </Link>
              <Link to="/terms-of-service" className="tv-footer-link">
                Terms of Service
              </Link>
            </div>
          </div>
        </div>

        <div className="tv-footer-divider" />

        <div className="tv-footer-bottom">
          <div className="tv-footer-legal-row">
            <p className="tv-footer-copy">
              &copy; 2026 TrustVault. All Rights Reserved.
            </p>
            <span className="tv-footer-credit">
              Designed &amp; Developed by{' '}
              <span className="tv-footer-author">@pavangopal</span>
            </span>
          </div>

          <div className="tv-footer-security-badge">
            <Lock size={14} aria-hidden="true" />
            <span>Private Storage &bull; Server-Enforced Permissions</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
