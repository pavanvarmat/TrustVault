import express from 'express';
import AuditLog from '../models/AuditLog.js';
import Document from '../models/Document.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyAuditChain } from '../services/auditService.js';

const router = express.Router();

// GET /api/audit — Read-only, tamper-evident audit trail (G5)
// Note: No PUT, PATCH, or DELETE routes exist for audit records.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const action = String(req.query.action || 'ALL').toUpperCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const chain = await verifyAuditChain();

    let query = {};
    let ownedDocIdSet = new Set();
    if (req.user.role !== 'ADMIN') {
      const ownedDocs = await Document.find({ ownerId: req.user._id })
        .select('_id')
        .lean();
      const ownedDocIds = ownedDocs.map((d) => d._id);
      ownedDocIdSet = new Set(ownedDocIds.map((id) => id.toString()));

      query = {
        $or: [
          { actorId: req.user._id },
          { targetUserId: req.user._id },
          { documentId: { $in: ownedDocIds } },
        ],
      };
    }

    if (action !== 'ALL') {
      query.action = action;
    }

    let entries = await AuditLog.find(query).sort({ sequence: -1 }).lean();

    if (q) {
      entries = entries.filter(
        (e) =>
          (e.actorEmail || '').toLowerCase().includes(q) ||
          (e.actorName || '').toLowerCase().includes(q) ||
          (e.documentName || '').toLowerCase().includes(q) ||
          (e.targetUserEmail || '').toLowerCase().includes(q) ||
          (e.action || '').toLowerCase().includes(q) ||
          e._id.toString().toLowerCase().includes(q)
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
      events: paginated.map((e) => {
        const docIdStr = e.documentId ? e.documentId.toString() : null;
        const hideRestrictedDocInfo =
          req.user.role !== 'ADMIN' &&
          e.action === 'ACCESS_DENIED' &&
          docIdStr &&
          !ownedDocIdSet.has(docIdStr);

        return {
          id: e._id.toString(),
          sequence: e.sequence,
          actorName: e.actorName,
          actorEmail: e.actorEmail,
          action: e.action,
          documentId: hideRestrictedDocInfo ? null : docIdStr,
          documentName: hideRestrictedDocInfo ? '[Restricted Document]' : e.documentName,
          targetUserEmail: e.targetUserEmail,
          permission: e.permission,
          details: hideRestrictedDocInfo ? 'Unauthorized access attempt refused' : e.details,
          timestamp: e.timestamp,
          integrityVerified: Boolean(chain.verifiedMap.get(e._id.toString())),
        };
      }),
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
