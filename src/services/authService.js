import api from './api';

/**
 * Normalize a Firebase User object into the TrustVault user shape.
 */
export function mapFirebaseUser(firebaseUser) {
  if (!firebaseUser) return null;
  return {
    uid: firebaseUser.uid,
    fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'TrustVault User',
    name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'TrustVault User',
    email: firebaseUser.email,
    photoURL: firebaseUser.photoURL || null,
    emailVerified: Boolean(firebaseUser.emailVerified),
    authProvider: 'google',
  };
}

/**
 * Authentication API service.
 * Endpoints must be backed by the Express server using HttpOnly session cookies.
 */
const authService = {
  /**
   * Register a new user account.
   * POST /api/auth/register
   */
  async register({ fullName, email, password }) {
    const response = await api.post('/api/auth/register', {
      fullName,
      name: fullName,
      email,
      password,
    });
    return response.data;
  },

  /**
   * Authenticate an existing user and establish a server session.
   * POST /api/auth/login
   */
  async login({ email, password }) {
    const response = await api.post('/api/auth/login', {
      email,
      password,
    });
    return response.data;
  },

  /**
   * Exchange a Firebase Google ID token for an Express HttpOnly server session.
   * POST /api/auth/google
   */
  async googleLogin(idToken) {
    const response = await api.post('/api/auth/google', { idToken });
    return response.data;
  },

  /**
   * Terminate the current server session.
   * POST /api/auth/logout
   */
  async logout() {
    const response = await api.post('/api/auth/logout');
    return response.data;
  },

  /**
   * Retrieve the currently authenticated user from the active session.
   * GET /api/auth/me
   */
  async getCurrentUser() {
    const response = await api.get('/api/auth/me');
    return response.data;
  },

  /**
   * Update authenticated user's profile display name.
   * PATCH /api/auth/profile
   */
  async updateProfile({ fullName }) {
    const response = await api.patch('/api/auth/profile', { fullName });
    return response.data;
  },

  /**
   * Change password for local email/password accounts.
   * POST /api/auth/change-password
   */
  async changePassword({ currentPassword, newPassword }) {
    const response = await api.post('/api/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data;
  },
};

export default authService;
