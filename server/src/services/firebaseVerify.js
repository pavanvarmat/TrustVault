import https from 'https';
import jwt from 'jsonwebtoken';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let certsExpiresAt = 0;

function fetchGoogleCerts() {
  if (cachedCerts && Date.now() < certsExpiresAt) {
    return Promise.resolve(cachedCerts);
  }

  return new Promise((resolve, reject) => {
    https
      .get(GOOGLE_CERTS_URL, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode !== 200) {
            return reject(new Error(`Failed to fetch Google certificates (${res.statusCode})`));
          }
          try {
            const parsed = JSON.parse(body);
            const cacheControl = res.headers['cache-control'] || '';
            const match = cacheControl.match(/max-age=(\d+)/i);
            const maxAgeSec = match ? Number(match[1]) : 3600;
            cachedCerts = parsed;
            certsExpiresAt = Date.now() + maxAgeSec * 1000;
            return resolve(parsed);
          } catch (err) {
            return reject(err);
          }
        });
      })
      .on('error', reject);
  });
}

/**
 * Cryptographically verify a Firebase Auth ID token using Google's public x509 keys.
 */
export async function verifyFirebaseIdToken(idToken, projectId) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Firebase ID token is required.');
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  const kid = decodedComplete?.header?.kid;
  if (!kid) {
    throw new Error('Invalid Firebase ID token header.');
  }

  const certs = await fetchGoogleCerts();
  const publicKey = certs[kid];
  if (!publicKey) {
    throw new Error('Unable to match Firebase ID token signing key.');
  }

  const verified = jwt.verify(idToken, publicKey, {
    algorithms: ['RS256'],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (!verified.sub || !verified.email) {
    throw new Error('Firebase ID token is missing required user identity claims.');
  }

  return verified;
}
