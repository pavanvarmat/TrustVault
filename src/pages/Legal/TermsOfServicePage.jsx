import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import './LegalPage.css';

function TermsOfServicePage() {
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

            <h1 className="legal-title">Terms of Service</h1>
            <p className="legal-updated">Effective Date: 2026 &bull; TrustVault</p>

            <section className="legal-section">
              <h2>1. Authorized Workspace Use</h2>
              <p>
                You are responsible for keeping your account credentials
                confidential and only uploading or sharing documents you have
                the legal right to distribute within your workspace.
              </p>
            </section>

            <section className="legal-section">
              <h2>2. Permission Governance</h2>
              <p>
                Document owners control who receives VIEW or DOWNLOAD access
                and may revoke permissions at any time. All access attempts are
                subject to backend authorization checks and audit logging.
              </p>
            </section>

            <section className="legal-section">
              <h2>3. Prohibited Conduct</h2>
              <p>
                Users must not attempt to bypass server-side authorization
                controls, tamper with audit records, or access documents beyond
                explicitly granted permissions.
              </p>
            </section>
          </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default TermsOfServicePage;
