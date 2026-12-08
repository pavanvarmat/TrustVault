import express from 'express';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Share from '../models/Share.js';
import AuditLog from '../models/AuditLog.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { verifyAuditChain } from '../services/auditService.js';

const router = express.Router();

// All admin endpoints strictly require authenticated ADMIN role verified on the server
router.use(requireAuth, requireAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', async (_req, res, next) => {
  try {
    const [
      totalUsers,
      totalDocuments,
      activeShares,
      totalAuditEvents,
      users,
      documents,
      recentSecurityEvents,
      chain,
    ] = await Promise.all([
      User.countDocuments(),
      Document.countDocuments({ isDeleted: false }),
      Share.countDocuments({ status: 'ACTIVE' }),
      AuditLog.countDocuments(),
      User.find()
        .select('fullName email role authProvider createdAt')
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
      Document.find({ isDeleted: false })
        .populate('ownerId', 'fullName email')
        .select('originalName mimeType size createdAt ownerId')
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
      AuditLog.find()
        .sort({ sequence: -1 })
        .limit(15)
        .lean(),
      verifyAuditChain(),
    ]);

    return res.json({
      stats: {
        totalUsers,
        totalDocuments,
        activeShares,
        totalAuditEvents,
        auditChainValid: chain.valid,
      },
      users: users.map((u) => ({
        id: u._id.toString(),
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        authProvider: u.authProvider,
        createdAt: u.createdAt,
      })),
      documents: documents.map((d) => ({
        id: d._id.toString(),
        name: d.originalName,
        mimeType: d.mimeType,
        size: d.size,
        createdAt: d.createdAt,
        owner: d.ownerId
          ? { fullName: d.ownerId.fullName, email: d.ownerId.email }
          : null,
      })),
      recentSecurityEvents: recentSecurityEvents.map((e) => ({
        id: e._id.toString(),
        sequence: e.sequence,
        actorEmail: e.actorEmail,
        action: e.action,
        documentName: e.documentName,
        timestamp: e.timestamp,
        integrityVerified: Boolean(chain.verifiedMap.get(e._id.toString())),
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/admin/audit
router.get('/audit', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const action = String(req.query.action || 'ALL').toUpperCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const chain = await verifyAuditChain();
    const filter = action !== 'ALL' ? { action } : {};
    let entries = await AuditLog.find(filter).sort({ sequence: -1 }).lean();

    if (q) {
      entries = entries.filter(
        (e) =>
          (e.actorEmail || '').toLowerCase().includes(q) ||
          (e.documentName || '').toLowerCase().includes(q) ||
          (e.targetUserEmail || '').toLowerCase().includes(q) ||
          (e.action || '').toLowerCase().includes(q)
      );
    }

    const total = entries.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const paginated = entries.slice(offset, offset + limit);

    return res.json({
      chainIntegrity: {
        valid: chain.valid,
        checkedCount: chain.checkedCount,
        brokenAtSequence: chain.brokenAtSequence,
      },
      events: paginated.map((e) => ({
        id: e._id.toString(),
        sequence: e.sequence,
        actorName: e.actorName,
        actorEmail: e.actorEmail,
        action: e.action,
        documentName: e.documentName,
        targetUserEmail: e.targetUserEmail,
        permission: e.permission,
        details: e.details,
        timestamp: e.timestamp,
        integrityVerified: Boolean(chain.verifiedMap.get(e._id.toString())),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
