import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Share2,
  Eye,
  Ban,
  FileSearch,
  Server,
  KeyRound,
  UserCheck,
  Activity,
  UserPlus,
  UploadCloud,
  SlidersHorizontal,
  ArrowRight,
  ChevronDown,
  FileLock2,
  CheckCircle2,
  Mail,
} from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import './LandingPage.css';

const FEATURES = [
  {
    id: 'private-storage',
    icon: Lock,
    title: 'Private Document Storage',
    description:
      'Every uploaded file is stored privately without public URLs or open directory access.',
  },
  {
    id: 'secure-sharing',
    icon: Share2,
    title: 'Secure Document Sharing',
    description:
      'Share confidential documents selectively with verified users instead of distributing open links.',
  },
  {
    id: 'view-download-permissions',
    icon: Eye,
    title: 'View & Download Permissions',
    description:
      'Assign explicit VIEW or DOWNLOAD permissions per recipient based on what they need.',
  },
  {
    id: 'instant-revocation',
    icon: Ban,
    title: 'Instant Access Revocation',
    description:
      'Withdraw shared access immediately whenever collaboration ends or requirements change.',
  },
  {
    id: 'audit-trail',
    icon: FileSearch,
    title: 'Tamper-Evident Audit Trail',
    description:
      'Keep an immutable, read-only log of logins, uploads, shares, revocations, views, and downloads.',
  },
  {
    id: 'server-access-control',
    icon: Server,
    title: 'Server-Side Access Control',
    description:
      'Every document request is authorized independently on the backend before content is served.',
  },
  {
    id: 'secure-auth',
    icon: KeyRound,
    title: 'Secure Authentication',
    description:
      'Session-based authentication protects user accounts without exposing secrets in browser storage.',
  },
  {
    id: 'document-ownership',
    icon: UserCheck,
    title: 'Document Ownership',
    description:
      'Document owners retain exclusive authority to manage shares, revoke recipients, or delete files.',
  },
  {
    id: 'activity-monitoring',
    icon: Activity,
    title: 'Activity Monitoring',
    description:
      'Review chronological document interactions across actors and timestamps for full accountability.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: UserPlus,
    title: 'Create your account.',
    description:
      'Register your workspace credentials and sign in through a verified session.',
  },
  {
    step: '02',
    icon: UploadCloud,
    title: 'Upload your confidential document.',
    description:
      'Add sensitive files to private storage where access defaults strictly to you as owner.',
  },
  {
    step: '03',
    icon: Share2,
    title: 'Share it with selected users.',
    description:
      'Choose specific registered recipients and assign either VIEW or DOWNLOAD permissions.',
  },
  {
    step: '04',
    icon: SlidersHorizontal,
    title: 'Manage permissions and revoke access whenever required.',
    description:
      'Monitor audit activity and revoke any recipient’s access immediately when needed.',
  },
];

const SECURITY_PILLARS = [
  {
    icon: KeyRound,
    title: 'Password Hashing',
    description:
      'User credentials are verified securely on the backend; plaintext passwords are never stored in browser storage.',
  },
  {
    icon: Server,
    title: 'Server-Side Authorisation',
    description:
      'UI controls guide workflow, while backend middleware enforces ownership and role permissions on every request.',
  },
  {
    icon: FileLock2,
    title: 'Private File Storage',
    description:
      'Internal storage paths and raw file locations remain hidden on the server and are never exposed to clients.',
  },
  {
    icon: CheckCircle2,
    title: 'Permission Verification',
    description:
      'Each VIEW and DOWNLOAD endpoint validates active recipient permissions before streaming document data.',
  },
  {
    icon: Ban,
    title: 'Immediate Revocation',
    description:
      'Revoking a share invalidates recipient access on subsequent requests with no stale link windows.',
  },
  {
    icon: FileSearch,
    title: 'Tamper-Evident Audit Records',
    description:
      'Security events are appended chronologically without frontend edit or delete controls.',
  },
];

function LandingPage() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  }, [location.hash]);

  const handleExploreFeatures = (event) => {
    event.preventDefault();
    const target = document.getElementById('features');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="landing-page" id="home">
      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="hero-section">
          <div className="container hero-grid">
            <div className="hero-content">
              <div className="hero-badge">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Your Documents. Your Control. Your Security.</span>
              </div>

              <h1 className="hero-title">
                Share Documents. Not Security Risks.
              </h1>

              <p className="hero-description">
                TrustVault gives you complete control over your confidential
                documents with secure sharing, flexible permissions and
                immediate access revocation.
              </p>

              <div className="hero-actions">
                <Link to="/register" className="btn btn-primary btn-lg">
                  <span>Get Started</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <a
                  href="#features"
                  onClick={handleExploreFeatures}
                  className="btn btn-outline btn-lg"
                >
                  <span>Explore Features</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </a>
              </div>

              <div className="hero-trust-row">
                <span className="hero-trust-item">
                  <Lock size={15} aria-hidden="true" />
                  Private by default
                </span>
                <span className="hero-trust-item">
                  <Eye size={15} aria-hidden="true" />
                  VIEW &amp; DOWNLOAD controls
                </span>
                <span className="hero-trust-item">
                  <Ban size={15} aria-hidden="true" />
                  Immediate revocation
                </span>
              </div>
            </div>

            {/* Security & Document Architecture Illustration */}
            <aside
              className="hero-illustration card"
              aria-label="TrustVault security and document permission illustration"
            >
              <div className="illustration-topbar">
                <div className="illustration-title">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>TrustVault Access Guard</span>
                </div>
                <span className="illustration-pill">Server Verified</span>
              </div>

              <div className="illustration-schematic">
                <div className="schematic-node">
                  <div className="schematic-icon schematic-icon-navy" aria-hidden="true">
                    <FileLock2 size={22} />
                  </div>
                  <div className="schematic-meta">
                    <span className="schematic-name">Confidential Document</span>
                    <span className="schematic-sub">Stored privately &bull; Owner controlled</span>
                  </div>
                  <span className="policy-tag policy-tag-navy">PRIVATE</span>
                </div>

                <div className="schematic-connector" aria-hidden="true">
                  <span className="connector-line" />
                  <span className="connector-label">Backend Permission Check</span>
                  <span className="connector-line" />
                </div>

                <div className="schematic-rules">
                  <div className="schematic-rule-row">
                    <div>
                      <span className="rule-title">Read-Only Access</span>
                      <span className="rule-desc">In-app document inspection</span>
                    </div>
                    <span className="policy-tag policy-tag-blue">VIEW</span>
                  </div>

                  <div className="schematic-rule-row">
                    <div>
                      <span className="rule-title">Authorized Export</span>
                      <span className="rule-desc">Controlled server download stream</span>
                    </div>
                    <span className="policy-tag policy-tag-green">DOWNLOAD</span>
                  </div>

                  <div className="schematic-rule-row">
                    <div>
                      <span className="rule-title">Revoked Recipient</span>
                      <span className="rule-desc">Access blocked immediately</span>
                    </div>
                    <span className="policy-tag policy-tag-red">REVOKED</span>
                  </div>
                </div>
              </div>

              <div className="illustration-footer">
                <FileSearch size={15} aria-hidden="true" />
                <span>Every access decision is recorded in the audit trail</span>
              </div>
            </aside>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="section section-alt">
          <div className="container">
            <div className="section-header">
              <span className="section-eyebrow">Platform Capabilities</span>
              <h2 className="section-title">
                Designed around ownership, permissions, and accountability
              </h2>
              <p className="section-subtitle">
                Every workflow in TrustVault enforces clear boundaries between
                owners, authorized recipients, and system logs.
              </p>
            </div>

            <div className="features-grid">
              {FEATURES.map((feature) => {
                const IconComponent = feature.icon;
                return (
                  <article key={feature.id} className="feature-card card">
                    <div className="feature-icon-wrap" aria-hidden="true">
                      <IconComponent size={22} />
                    </div>
                    <h3 className="feature-title">{feature.title}</h3>
                    <p className="feature-description">{feature.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="section">
          <div className="container">
            <div className="section-header">
              <span className="section-eyebrow">How It Works</span>
              <h2 className="section-title">
                Four clear steps from upload to revocation
              </h2>
              <p className="section-subtitle">
                Keep sensitive documents private while sharing access only with
                the users you explicitly authorize.
              </p>
            </div>

            <div className="workflow-grid">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const StepIcon = item.icon;
                return (
                  <article key={item.step} className="workflow-card card">
                    <div className="workflow-top">
                      <span className="workflow-step-num">{item.step}</span>
                      <span className="workflow-icon-wrap" aria-hidden="true">
                        <StepIcon size={20} />
                      </span>
                    </div>
                    <h3 className="workflow-title">{item.title}</h3>
                    <p className="workflow-description">{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section id="security" className="section section-navy">
          <div className="container">
            <div className="security-header">
              <span className="security-eyebrow">Security Architecture</span>
              <h2 className="security-title">
                Security Is Not an Add-on. It&apos;s Our Foundation.
              </h2>
              <p className="security-subtitle">
                Frontend permission views work alongside mandatory server-side
                verification so access rules are never bypassed.
              </p>
            </div>

            <div className="security-grid">
              {SECURITY_PILLARS.map((pillar) => {
                const PillarIcon = pillar.icon;
                return (
                  <article key={pillar.title} className="security-card">
                    <div className="security-icon" aria-hidden="true">
                      <PillarIcon size={20} />
                    </div>
                    <h3 className="security-card-title">{pillar.title}</h3>
                    <p className="security-card-detail">{pillar.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* About TrustVault Section */}
        <section id="about" className="section section-alt">
          <div className="container about-grid">
            <div className="about-content">
              <span className="section-eyebrow">About TrustVault</span>
              <h2 className="section-title">
                Built for deliberate, permission-controlled document sharing
              </h2>
              <p className="about-paragraph">
                Conventional file sharing often relies on forwarded attachments
                or broad links that leave owners guessing who still has access.
                TrustVault was created to solve that gap with a security-first
                document workspace.
              </p>
              <p className="about-paragraph">
                Every file uploaded to TrustVault starts private to its owner.
                Permissions are granted explicitly per registered user, verified
                on the server for every view or download, recorded in an
                append-only audit history, and revocable in a single action.
              </p>
            </div>

            <div className="about-summary card">
              <h3 className="about-summary-title">Core Design Principles</h3>
              <ul className="about-list">
                <li className="about-list-item">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>Zero public file links or exposed storage paths</span>
                </li>
                <li className="about-list-item">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>Distinct VIEW and DOWNLOAD access levels</span>
                </li>
                <li className="about-list-item">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>Owner-controlled sharing and instant revocation</span>
                </li>
                <li className="about-list-item">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>Read-only audit visibility for security accountability</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Contact Section */}
        <section id="contact" className="section contact-section">
          <div className="container">
            <div className="contact-card card">
              <div className="contact-info">
                <span className="section-eyebrow">Contact &amp; Support</span>
                <h2 className="contact-title">Questions about TrustVault deployment?</h2>
                <p className="contact-description">
                  For workspace access requests, permission inquiries, or
                  security reviews, reach out through your organization&apos;s
                  TrustVault administrator or project repository channel.
                </p>
              </div>
              <div className="contact-actions">
                <div className="contact-status-note">
                  <Mail size={16} aria-hidden="true" />
                  <span>Direct inquiry form pending backend integration</span>
                </div>
                <Link to="/register" className="btn btn-outline">
                  Get Started With Your Account
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Call to Action Section */}
        <section className="cta-section">
          <div className="container cta-inner">
            <div className="cta-text-group">
              <h2 className="cta-title">
                Take Control of Your Documents Today.
              </h2>
              <p className="cta-subtitle">
                Set up your workspace to store private files, assign explicit
                permissions, and track every document event.
              </p>
            </div>
            <Link to="/register" className="btn btn-secondary btn-lg">
              <span>Create Your Free Account</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default LandingPage;
