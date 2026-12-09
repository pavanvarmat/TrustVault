import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import authService from '../services/authService';
import { useToast } from './ToastContext';
import {
  setUnauthorizedHandler,
  setCsrfToken,
  extractErrorMessage,
} from '../services/api';

const AuthContext = createContext(null);

function formatFirebaseAuthError(error) {
  const code = error?.code;
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/cancelled-popup-request':
      return 'Only one sign-in window can be open at a time.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication settings.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Console (Authentication > Sign-in method).';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google authentication.';
    default:
      return extractErrorMessage(error, 'Google sign-in failed. Please try again.');
  }
}

/**
 * Provides server-verified session authentication state across the application.
 * Both password login and Google Sign-In establish a real MongoDB-backed HttpOnly session.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const toast = useToast();

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await authService.getCurrentUser();
      if (data?.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      const backendUser = data?.user || data || null;
      setUser(backendUser && backendUser.email ? backendUser : null);
    } catch {
      setCsrfToken('');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCsrfToken('');
      setUser(null);
      toast.error('Your session expired or was rejected. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [toast]);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      if (data?.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      const resolvedUser = data?.user || data;
      if (resolvedUser && (resolvedUser.email || resolvedUser.id)) {
        setUser(resolvedUser);
      } else {
        await refreshUser();
      }
      return data;
    },
    [refreshUser]
  );

  const loginWithGoogle = useCallback(async () => {
    let credential;
    try {
      credential = await signInWithPopup(auth, googleProvider);
    } catch (error) {
      throw new Error(formatFirebaseAuthError(error));
    }

    const idToken = await credential.user.getIdToken();

    try {
      const backendData = await authService.googleLogin(idToken);
      if (backendData?.csrfToken) {
        setCsrfToken(backendData.csrfToken);
      }
      const backendUser = backendData?.user || backendData;
      if (!backendUser?.email) {
        throw new Error('Server did not return an authenticated user profile.');
      }
      setUser(backendUser);
      return backendUser;
    } catch (backendError) {
      await signOut(auth).catch(() => {});
      throw new Error(
        extractErrorMessage(
          backendError,
          'Unable to establish a TrustVault server session with Google Sign-In.'
        )
      );
    }
  }, []);

  const register = useCallback(async (payload) => {
    return authService.register(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session state even if network fails
    }

    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } finally {
      setCsrfToken('');
      setUser(null);
    }
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    loginWithGoogle,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
