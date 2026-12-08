import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Session from '../models/Session.js';
import {
  requireAuth,
  verifyCsrf,
  createServerSession,
  clearSessionCookies,
} from '../middleware/auth.js';
import { recordAuditEvent } from '../services/auditService.js';
import { verifyFirebaseIdToken } from '../services/firebaseVerify.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthRouter({ firebaseVerifier = verifyFirebaseIdToken } = {}) {
  const router = express.Router();

  // POST /api/auth/register
  router.post('/register', async (req, res, next) => {
    try {
      const rawName = req.body?.fullName || req.body?.name || '';
      const fullName = String(rawName).trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (fullName.length < 2) {
        return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
      }
      if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ message: 'Please provide a valid email address.' });
      }
      if (password.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
      }

      const existing = await User.findOne({ email }).lean();
      if (existing) {
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      // Force USER role regardless of any client-supplied role field
      const user = await User.create({
        fullName,
        email,
        passwordHash,
        role: 'USER',
        authProvider: 'local',
      });

      await recordAuditEvent({
        actorId: user._id,
        actorEmail: user.email,
        actorName: user.fullName,
        action: 'REGISTER',
        details: 'Account registered via email/password',
      });

      return res.status(201).json({
        message: 'Account created successfully.',
        user: user.toPublicDTO(),
      });
    } catch (error) {
      return next(error);
    }
  });

  // POST /api/auth/login
  router.post('/login', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!EMAIL_REGEX.test(email) || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
      }

      const user = await User.findOne({ email }).select('+passwordHash');
      if (!user || !user.passwordHash) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      const passwordValid = await bcrypt.compare(password, user.passwordHash);
      if (!passwordValid) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      const { csrfToken } = await createServerSession(
        res,
        user._id,
        req.get('user-agent')
      );

      await recordAuditEvent({
        actorId: user._id,
        actorEmail: user.email,
        actorName: user.fullName,
        action: 'LOGIN',
        details: 'Signed in via password',
      });

      return res.json({
        user: user.toPublicDTO(),
        csrfToken,
      });
    } catch (error) {
      return next(error);
    }
  });

  // POST /api/auth/google
  router.post('/google', async (req, res, next) => {
    try {
      const idToken = req.body?.idToken;
      if (!idToken) {
        return res.status(400).json({ message: 'Firebase ID token is required.' });
      }

      const projectId = process.env.FIREBASE_PROJECT_ID || 'trustvalut';
      let verifiedClaims;
      try {
        verifiedClaims = await firebaseVerifier(idToken, projectId);
      } catch {
        return res.status(401).json({ message: 'Invalid or expired Google authentication token.' });
      }

      if (verifiedClaims.email_verified === false) {
        return res.status(403).json({ message: 'Google email must be verified before signing in.' });
      }

      const email = String(verifiedClaims.email).trim().toLowerCase();
      const fullName =
        String(verifiedClaims.name || email.split('@')[0]).trim() || 'TrustVault User';

      let user = await User.findOne({ email });
      if (!user) {
        user = await User.create({
          fullName,
          email,
          role: 'USER',
          authProvider: 'google',
          firebaseUid: verifiedClaims.sub,
          photoURL: verifiedClaims.picture || null,
        });

        await recordAuditEvent({
          actorId: user._id,
          actorEmail: user.email,
          actorName: user.fullName,
          action: 'REGISTER',
          details: 'Account created via Google Sign-In',
        });
      } else {
        user.firebaseUid = verifiedClaims.sub;
        if (verifiedClaims.picture) {
          user.photoURL = verifiedClaims.picture;
        }
        await user.save();
      }

      const { csrfToken } = await createServerSession(
        res,
        user._id,
        req.get('user-agent')
      );

      await recordAuditEvent({
        actorId: user._id,
        actorEmail: user.email,
        actorName: user.fullName,
        action: 'LOGIN',
        details: 'Signed in via Google',
      });

      return res.json({
        user: user.toPublicDTO(),
        csrfToken,
      });
    } catch (error) {
      return next(error);
    }
  });

  // POST /api/auth/logout
  router.post('/logout', requireAuth, verifyCsrf, async (req, res, next) => {
    try {
      await Session.updateOne(
        { sid: req.session.sid },
        { $set: { revokedAt: new Date() } }
      );

      clearSessionCookies(res);

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'LOGOUT',
        details: 'Session terminated by user',
      });

      return res.json({ message: 'Logged out successfully.' });
    } catch (error) {
      return next(error);
    }
  });

  // GET /api/auth/me
  router.get('/me', requireAuth, (req, res) => {
    return res.json({
      user: req.user.toPublicDTO(),
      csrfToken: req.session.csrfToken,
    });
  });

  // PATCH /api/auth/profile
  router.patch('/profile', requireAuth, verifyCsrf, async (req, res, next) => {
    try {
      const fullName = String(req.body?.fullName || '').trim();
      if (fullName.length < 2 || fullName.length > 120) {
        return res.status(400).json({ message: 'Full name must be between 2 and 120 characters.' });
      }

      req.user.fullName = fullName;
      await req.user.save();

      return res.json({
        message: 'Profile updated successfully.',
        user: req.user.toPublicDTO(),
      });
    } catch (error) {
      return next(error);
    }
  });

  // POST /api/auth/change-password
  router.post('/change-password', requireAuth, verifyCsrf, async (req, res, next) => {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');

      if (newPassword.length < 8) {
        return res.status(400).json({ message: 'New password must be at least 8 characters long.' });
      }

      const userWithHash = await User.findById(req.user._id).select('+passwordHash');
      if (!userWithHash?.passwordHash) {
        return res.status(400).json({
          message: 'Password change is only available for email/password accounts.',
        });
      }

      const matches = await bcrypt.compare(currentPassword, userWithHash.passwordHash);
      if (!matches) {
        return res.status(401).json({ message: 'Current password is incorrect.' });
      }

      userWithHash.passwordHash = await bcrypt.hash(newPassword, 12);
      await userWithHash.save();

      // Revoke all other sessions for security hygiene
      await Session.updateMany(
        { userId: req.user._id, sid: { $ne: req.session.sid }, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );

      return res.json({ message: 'Password updated successfully.' });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
