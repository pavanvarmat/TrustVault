import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import authService, { mapFirebaseUser } from '../services/authService';
import { setUnauthorizedHandler, extractErrorMessage } from '../services/api';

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
      return 'This domain is not authorized in your Firebase Authentication settings. Add localhost in Firebase Console > Authentication > Settings > Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Console. Enable Google under Authentication > Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google authentication. Check your connection and try again.';
    default:
      return extractErrorMessage(error, 'Google sign-in failed. Please try again.');
  }
}

/**
 * Provides session-verified authentication state across the application.
 * Supports Express HttpOnly cookie sessions and Firebase Google Authentication.
 * Never persists session tokens or passwords in browser localStorage.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const resolveActiveUser = useCallback(async (firebaseUser) => {
    try {
      const data = await authService.getCurrentUser();
      const backendUser = data?.user || data || null;
      if (backendUser && (backendUser.email || backendUser.id || backendUser._id)) {
        setUser(backendUser);
        return;
      }
    } catch {
      // Backend session unavailable or unauthenticated; check Firebase Auth state below
    }

    if (firebaseUser) {
      setUser(mapFirebaseUser(firebaseUser));
    } else {
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    try {
      await resolveActiveUser(auth.currentUser);
    } finally {
      setIsLoading(false);
    }
  }, [resolveActiveUser]);

  useEffect(() => {
    let isMounted = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!isMounted) return;
      try {
        await resolveActiveUser(firebaseUser);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [resolveActiveUser]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!auth.currentUser) {
        setUser(null);
      }
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      const resolvedUser = data?.user || data;
      if (resolvedUser && (resolvedUser.email || resolvedUser.id || resolvedUser._id)) {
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

    const firebaseUser = credential.user;
    const idToken = await firebaseUser.getIdToken();

    // Sync with Express backend session if /api/auth/google is available
    try {
      const backendData = await authService.googleLogin(idToken);
      const backendUser = backendData?.user || backendData;
      if (backendUser && (backendUser.email || backendUser.id || backendUser._id)) {
        setUser(backendUser);
        return backendUser;
      }
    } catch (backendError) {
      const status = backendError.response?.status;
      if (status === 401 || status === 403) {
        await signOut(auth);
        throw new Error(
          extractErrorMessage(
            backendError,
            'Your Google account is not authorized to access TrustVault.'
          )
        );
      }
      // If backend is offline or /api/auth/google is not yet implemented (404/501),
      // keep the verified Firebase Authentication user active.
    }

    const mappedUser = mapFirebaseUser(firebaseUser);
    setUser(mappedUser);
    return mappedUser;
  }, []);

  const register = useCallback(async (payload) => {
    return authService.register(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore backend offline error during sign-out
    }

    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } finally {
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
