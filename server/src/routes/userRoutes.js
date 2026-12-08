import express from 'express';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/users/search?q=...
// Allows authenticated owners to locate registered recipients without exposing sensitive user fields
router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({ users: [] });
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const matches = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ email: regex }, { fullName: regex }],
    })
      .select('fullName email')
      .limit(10)
      .lean();

    const users = matches.map((u) => ({
      id: u._id.toString(),
      fullName: u.fullName,
      email: u.email,
    }));

    return res.json({ users });
  } catch (error) {
    return next(error);
  }
});

export default router;
