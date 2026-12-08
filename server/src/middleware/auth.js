import crypto from 'crypto';
import Session from '../models/Session.js';
import User from '../models/User.js';

export const SESSION_COOKIE_NAME = 'trustvault_sid';
export const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getCookieOptions(httpOnly = true) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

/**
 * Create a persistent MongoDB Session record and set HttpOnly session + CSRF cookies.
 */
export async function createServerSession(res, userId, userAgent = '') {
  const sid = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await Session.create({
    sid,
    userId,
    csrfToken,
    expiresAt,
    userAgent: String(userAgent).slice(0, 250),
  });

  res.cookie(SESSION_COOKIE_NAME, sid, getCookieOptions(true));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(false));

  return { sid, csrfToken };
}

/**
 * Clear session and CSRF cookies on logout.
 */
export function clearSessionCookies(res) {
  const isProd = process.env.NODE_ENV === 'production';
  const baseOpts = {
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
  res.clearCookie(SESSION_COOKIE_NAME, { ...baseOpts, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseOpts, httpOnly: false });
}

/**
 * Require a valid, non-revoked, non-expired server session cookie.
 * Resolves req.user directly from MongoDB on every request.
 */
export async function requireAuth(req, res, next) {
  try {
    const sid = req.cookies?.[SESSION_COOKIE_NAME];
    if (!sid || typeof sid !== 'string') {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const session = await Session.findOne({
      sid,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).lean();

    if (!session) {
      clearSessionCookies(res);
      return res.status(401).json({ message: 'Session expired or revoked. Please sign in again.' });
    }

    const user = await User.findById(session.userId);
    if (!user) {
      return res.status(401).json({ message: 'Authenticated user no longer exists.' });
    }

    req.session = session;
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Verify CSRF token header against the server-side Session csrfToken
 * for authenticated state-changing requests.
 */
export function verifyCsrf(req, res, next) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  const headerToken =
    req.get('X-XSRF-TOKEN') || req.get('X-CSRF-Token') || req.get('x-xsrf-token');

  if (!req.session || !headerToken || headerToken !== req.session.csrfToken) {
    return res.status(403).json({ message: 'Invalid or missing CSRF token.' });
  }

  return next();
}

/**
 * Require ADMIN role verified from the server-loaded User record.
 */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Administrator privileges required.' });
  }
  return next();
}
