import { Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from '../pages/Landing/LandingPage';
import LoginPage from '../pages/Auth/LoginPage';
import RegisterPage from '../pages/Auth/RegisterPage';
import ForgotPasswordPage from '../pages/Auth/ForgotPasswordPage';
import PrivacyPolicyPage from '../pages/Legal/PrivacyPolicyPage';
import TermsOfServicePage from '../pages/Legal/TermsOfServicePage';
import DashboardPage from '../pages/Dashboard/DashboardPage';
import MyDocumentsPage from '../pages/Documents/MyDocumentsPage';
import SharedWithMePage from '../pages/Documents/SharedWithMePage';
import UploadDocumentPage from '../pages/Documents/UploadDocumentPage';
import DocumentDetailsPage from '../pages/Documents/DocumentDetailsPage';
import ShareManagementPage from '../pages/Sharing/ShareManagementPage';
import AuditHistoryPage from '../pages/Audit/AuditHistoryPage';
import ProfilePage from '../pages/Profile/ProfilePage';
import SettingsPage from '../pages/Profile/SettingsPage';
import AdminDashboardPage from '../pages/Admin/AdminDashboardPage';
import ProtectedRoute from '../components/common/ProtectedRoute';

/**
 * Central application routing configuration.
 */
function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="/terms-of-service" element={<TermsOfServicePage />} />

      {/* Authenticated Workspace Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents"
        element={
          <ProtectedRoute>
            <MyDocumentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/shared"
        element={
          <ProtectedRoute>
            <SharedWithMePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/upload"
        element={
          <ProtectedRoute>
            <UploadDocumentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/:id"
        element={
          <ProtectedRoute>
            <DocumentDetailsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/:id/share"
        element={
          <ProtectedRoute>
            <ShareManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sharing"
        element={
          <ProtectedRoute>
            <ShareManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/audit"
        element={
          <ProtectedRoute>
            <AuditHistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRoutes;
