import {
  Lock,
  Share2,
  Eye,
  Download,
  Ban,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import './CommonComponents.css';

const BADGE_CONFIG = {
  PRIVATE: { label: 'PRIVATE', className: 'badge-navy', icon: Lock },
  SHARED: { label: 'SHARED', className: 'badge-blue', icon: Share2 },
  OWNER: { label: 'OWNER', className: 'badge-navy', icon: ShieldCheck },
  VIEW: { label: 'VIEW', className: 'badge-blue', icon: Eye },
  DOWNLOAD: { label: 'DOWNLOAD', className: 'badge-green', icon: Download },
  ACTIVE: { label: 'ACTIVE', className: 'badge-green', icon: CheckCircle2 },
  REVOKED: { label: 'REVOKED', className: 'badge-red', icon: Ban },
};

function PermissionBadge({ value }) {
  const normalized = String(value || 'PRIVATE').toUpperCase();
  const config = BADGE_CONFIG[normalized] || {
    label: normalized,
    className: 'badge-neutral',
    icon: Lock,
  };
  const Icon = config.icon;

  return (
    <span className={`permission-badge ${config.className}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

export default PermissionBadge;
