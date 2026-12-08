import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

/**
 * Firebase Web SDK configuration for TrustVault.
 * Supports optional Vite environment overrides while preserving the configured project defaults.
 */
const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyBq3u46i1Ie5jzLo3QKGyAxUI_MLXWo2Bs',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'trustvalut.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'trustvalut',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'trustvalut.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '442109339833',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:442109339833:web:4f34463549e2a2b8fb5368',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-7819BLTTJT',
};

const app = initializeApp(firebaseConfig);

// Initialize Analytics only when supported by the browser environment
let analytics = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      analytics = null;
    });
}

const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export { app, analytics, auth, googleProvider };
