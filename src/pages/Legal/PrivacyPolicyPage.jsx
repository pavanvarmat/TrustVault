import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import './LegalPage.css';

function PrivacyPolicyPage() {
  return (
    <div className="legal-page">
      <Navbar />

      <main className="legal-main">
        <div className="container">
          <article className="card legal-card">
            <Link to="/" className="legal-back-link">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Home</span>
            </Link>

            <h1 className="legal-title">Privacy Policy</h1>
            <p className="legal-updated">Effective Date: 2026 &bull; TrustVault</p>

            <section className="legal-section">
              <h2>1. Account &amp; Session Data</h2>
              <p>
                TrustVault collects your name and email address to identify your
                workspace account and authorize document sharing. Authentication
                relies on server-issued HttpOnly sessions rather than storing
                session secrets in browser localStorage.
              </p>
            </section>

            <section className="legal-section">
              <h2>2. Private Document Handling</h2>
              <p>
                Uploaded documents remain private to the document owner by
                default. Internal file storage paths are managed exclusively on
                the backend server and are never exposed to client browsers.
              </p>
            </section>

            <section className="legal-section">
              <h2>3. Audit Trail &amp; Accountability</h2>
              <p>
                Security-relevant actions such as logins, uploads, shares,
                permission revocations, views, and downloads are logged in an
                audit history to help document owners verify authorized usage.
              </p>
            </section>
          </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default PrivacyPolicyPage;
