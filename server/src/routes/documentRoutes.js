import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { Readable } from 'stream';
import Document from '../models/Document.js';
import Share from '../models/Share.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { getGridFsBucket } from '../config/db.js';
import { requireAuth, verifyCsrf } from '../middleware/auth.js';
import {
  authorizeDocument,
  requireDocumentOwner,
} from '../middleware/authorizeDocument.js';
import { recordAuditEvent } from '../services/auditService.js';
import { sanitizeFilename, buildContentDisposition } from '../utils/sanitize.js';

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'text/',
  'image/',
  'application/json',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
];

function isAllowedMimeType(mime = '') {
  return ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedMimeType(file.mimetype)) {
      const err = new Error(
        'Unsupported file type. Allowed: PDF, Office documents, text, CSV, JSON, and images.'
      );
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function setNoCacheHeaders(res) {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate, private'
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

// GET /api/documents/dashboard — Real backend overview stats for authenticated user
router.get('/dashboard', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user._id;

    const ownedDocs = await Document.find({ ownerId: userId, isDeleted: false })
      .sort({ createdAt: -1 })
      .lean();

    const ownedDocIds = ownedDocs.map((d) => d._id);

    const activeOutgoingShares = await Share.find({
      documentId: { $in: ownedDocIds },
      status: 'ACTIVE',
    })
      .select('documentId')
      .lean();

    const sharedDocIdSet = new Set(
      activeOutgoingShares.map((s) => s.documentId.toString())
    );

    const incomingShares = await Share.find({
      recipientId: userId,
      status: 'ACTIVE',
    })
      .populate({
        path: 'documentId',
        match: { isDeleted: false },
        select: 'originalName mimeType size createdAt ownerId',
      })
      .populate('ownerId', 'fullName email')
      .sort({ updatedAt: -1 })
      .lean();

    const validIncoming = incomingShares.filter((s) => s.documentId);

    const recentAuditEvents = await AuditLog.find({
      $or: [
        { actorId: userId },
        { targetUserId: userId },
        { documentId: { $in: ownedDocIds } },
      ],
    })
      .sort({ sequence: -1 })
      .limit(6)
      .lean();

    const recentDocuments = [
      ...ownedDocs.slice(0, 5).map((doc) => ({
        id: doc._id.toString(),
        name: doc.originalName,
        mimeType: doc.mimeType,
        size: doc.size,
        createdAt: doc.createdAt,
        relationship: 'OWNER',
        permission: 'OWNER',
        sharingStatus: sharedDocIdSet.has(doc._id.toString()) ? 'SHARED' : 'PRIVATE',
      })),
      ...validIncoming.slice(0, 5).map((share) => ({
        id: share.documentId._id.toString(),
        name: share.documentId.originalName,
        mimeType: share.documentId.mimeType,
        size: share.documentId.size,
        createdAt: share.updatedAt || share.createdAt,
        relationship: 'SHARED_WITH_ME',
        permission: share.permission,
        owner: share.ownerId
          ? { fullName: share.ownerId.fullName, email: share.ownerId.email }
          : null,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6);

    const ownedDocIdStrings = new Set(ownedDocIds.map((id) => id.toString()));

    return res.json({
      stats: {
        totalOwned: ownedDocs.length,
        sharedWithOthers: sharedDocIdSet.size,
        sharedWithMe: validIncoming.length,
      },
      recentDocuments,
      recentAuditEvents: recentAuditEvents.map((e) => {
        const docIdStr = e.documentId ? e.documentId.toString() : null;
        const hideRestricted =
          req.user.role !== 'ADMIN' &&
          e.action === 'ACCESS_DENIED' &&
          docIdStr &&
          !ownedDocIdStrings.has(docIdStr);

        return {
          id: e._id.toString(),
          sequence: e.sequence,
          actorEmail: e.actorEmail,
          actorName: e.actorName,
          action: e.action,
          documentName: hideRestricted ? '[Restricted Document]' : e.documentName,
          permission: e.permission,
          timestamp: e.timestamp,
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/documents/shared — Documents actively shared with the authenticated user
router.get('/shared', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const typeFilter = String(req.query.type || 'ALL').toUpperCase();

    const shares = await Share.find({
      recipientId: req.user._id,
      status: 'ACTIVE',
    })
      .populate({
        path: 'documentId',
        match: { isDeleted: false },
        select: 'originalName mimeType size createdAt',
      })
      .populate('ownerId', 'fullName email')
      .sort({ updatedAt: -1 })
      .lean();

    let items = shares
      .filter((s) => s.documentId)
      .map((s) => ({
        shareId: s._id.toString(),
        id: s.documentId._id.toString(),
        name: s.documentId.originalName,
        mimeType: s.documentId.mimeType,
        size: s.documentId.size,
        permission: s.permission,
        sharedAt: s.updatedAt || s.createdAt,
        owner: s.ownerId
          ? {
              id: s.ownerId._id.toString(),
              fullName: s.ownerId.fullName,
              email: s.ownerId.email,
            }
          : null,
      }));

    if (q) {
      items = items.filter(
        (doc) =>
          doc.name.toLowerCase().includes(q) ||
          doc.owner?.email?.toLowerCase().includes(q) ||
          doc.owner?.fullName?.toLowerCase().includes(q)
      );
    }

    if (typeFilter !== 'ALL') {
      items = items.filter((doc) => matchesTypeCategory(doc.mimeType, typeFilter));
    }

    return res.json({ documents: items });
  } catch (error) {
    return next(error);
  }
});

function matchesTypeCategory(mimeType = '', category = 'ALL') {
  if (category === 'PDF') return mimeType === 'application/pdf';
  if (category === 'IMAGE') return mimeType.startsWith('image/');
  if (category === 'TEXT') return mimeType.startsWith('text/') || mimeType === 'application/json';
  if (category === 'OFFICE') {
    return (
      mimeType.includes('word') ||
      mimeType.includes('excel') ||
      mimeType.includes('powerpoint') ||
      mimeType.includes('openxmlformats')
    );
  }
  return true;
}

// GET /api/documents — List documents owned by authenticated user
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const typeFilter = String(req.query.type || 'ALL').toUpperCase();
    const sort = String(req.query.sort || 'newest');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const docs = await Document.find({ ownerId: req.user._id, isDeleted: false }).lean();
    const docIds = docs.map((d) => d._id);

    const activeShares = await Share.find({
      documentId: { $in: docIds },
      status: 'ACTIVE',
    })
      .select('documentId')
      .lean();

    const shareCounts = new Map();
    for (const share of activeShares) {
      const key = share.documentId.toString();
      shareCounts.set(key, (shareCounts.get(key) || 0) + 1);
    }

    let items = docs.map((doc) => {
      const count = shareCounts.get(doc._id.toString()) || 0;
      return {
        id: doc._id.toString(),
        name: doc.originalName,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        size: doc.size,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        activeSharesCount: count,
        sharingStatus: count > 0 ? 'SHARED' : 'PRIVATE',
      };
    });

    if (q) {
      items = items.filter((d) => d.name.toLowerCase().includes(q));
    }

    if (typeFilter !== 'ALL') {
      items = items.filter((d) => matchesTypeCategory(d.mimeType, typeFilter));
    }

    items.sort((a, b) => {
      if (sort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'size') return b.size - a.size;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const paginated = items.slice(offset, offset + limit);

    return res.json({
      documents: paginated,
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

// POST /api/documents/upload — Upload a private document into MongoDB GridFS
router.post(
  '/upload',
  requireAuth,
  verifyCsrf,
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Please select a file to upload.' });
      }

      const safeName = sanitizeFilename(req.file.originalname);
      const bucket = getGridFsBucket();

      const gridFsFileId = await new Promise((resolve, reject) => {
        const uploadStream = bucket.openUploadStream(safeName, {
          contentType: req.file.mimetype,
          metadata: {
            ownerId: req.user._id.toString(),
          },
        });

        Readable.from(req.file.buffer)
          .pipe(uploadStream)
          .on('error', reject)
          .on('finish', () => resolve(uploadStream.id));
      });

      const doc = await Document.create({
        originalName: safeName,
        mimeType: req.file.mimetype || 'application/octet-stream',
        size: req.file.size,
        gridFsFileId,
        ownerId: req.user._id,
      });

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'UPLOAD',
        documentId: doc._id,
        documentName: doc.originalName,
        details: `Uploaded private document (${doc.size} bytes)`,
      });

      return res.status(201).json({
        message: 'Document uploaded privately.',
        document: doc.toSafeDTO({
          sharingStatus: 'PRIVATE',
          activeSharesCount: 0,
        }),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// GET /api/documents/:id — Document metadata (never exposes internal GridFS path/ID)
router.get('/:id', requireAuth, authorizeDocument('VIEW'), async (req, res, next) => {
  try {
    const doc = req.document;
    const owner = await User.findById(doc.ownerId).select('fullName email').lean();

    let activeSharesCount = 0;
    if (req.effectivePermission === 'OWNER') {
      activeSharesCount = await Share.countDocuments({
        documentId: doc._id,
        status: 'ACTIVE',
      });
    }

    return res.json({
      document: doc.toSafeDTO({
        owner: owner
          ? { id: owner._id.toString(), fullName: owner.fullName, email: owner.email }
          : null,
        permission: req.effectivePermission,
        isOwner: req.effectivePermission === 'OWNER',
        sharingStatus:
          req.effectivePermission === 'OWNER'
            ? activeSharesCount > 0
              ? 'SHARED'
              : 'PRIVATE'
            : undefined,
      }),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/documents/:id/view — Stream document inline (requires VIEW, DOWNLOAD, or OWNER)
router.get(
  '/:id/view',
  requireAuth,
  authorizeDocument('VIEW'),
  async (req, res, next) => {
    try {
      const doc = req.document;
      const bucket = getGridFsBucket();

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'VIEW',
        documentId: doc._id,
        documentName: doc.originalName,
        permission: req.effectivePermission,
        details: 'Viewed document via authorized stream',
      });

      setNoCacheHeaders(res);
      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', buildContentDisposition('inline', doc.originalName));

      const downloadStream = bucket.openDownloadStream(doc.gridFsFileId);
      downloadStream.on('error', (err) => {
        if (!res.headersSent) {
          next(err);
        }
      });
      return downloadStream.pipe(res);
    } catch (error) {
      return next(error);
    }
  }
);

// GET /api/documents/:id/download — Stream document as attachment (requires DOWNLOAD or OWNER)
router.get(
  '/:id/download',
  requireAuth,
  authorizeDocument('DOWNLOAD'),
  async (req, res, next) => {
    try {
      const doc = req.document;
      const bucket = getGridFsBucket();

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'DOWNLOAD',
        documentId: doc._id,
        documentName: doc.originalName,
        permission: req.effectivePermission,
        details: 'Downloaded document via authorized stream',
      });

      setNoCacheHeaders(res);
      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        buildContentDisposition('attachment', doc.originalName)
      );

      const downloadStream = bucket.openDownloadStream(doc.gridFsFileId);
      downloadStream.on('error', (err) => {
        if (!res.headersSent) {
          next(err);
        }
      });
      return downloadStream.pipe(res);
    } catch (error) {
      return next(error);
    }
  }
);

// DELETE /api/documents/:id — Owner/Admin only: delete document, purge GridFS blob, revoke shares
router.delete(
  '/:id',
  requireAuth,
  verifyCsrf,
  requireDocumentOwner,
  async (req, res, next) => {
    try {
      const doc = req.document;
      const bucket = getGridFsBucket();

      doc.isDeleted = true;
      doc.deletedAt = new Date();
      await doc.save();

      await Share.updateMany(
        { documentId: doc._id, status: 'ACTIVE' },
        {
          $set: {
            status: 'REVOKED',
            revokedAt: new Date(),
            revokedBy: req.user._id,
          },
        }
      );

      try {
        await bucket.delete(doc.gridFsFileId);
      } catch {
        // Ignore if blob already removed
      }

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'DELETE',
        documentId: doc._id,
        documentName: doc.originalName,
        details: 'Document deleted and all active shares revoked',
      });

      return res.json({ message: 'Document deleted successfully.' });
    } catch (error) {
      return next(error);
    }
  }
);

// POST /api/documents/:id/share — Owner/Admin only: grant VIEW or DOWNLOAD access
router.post(
  '/:id/share',
  requireAuth,
  verifyCsrf,
  requireDocumentOwner,
  async (req, res, next) => {
    try {
      const doc = req.document;
      const permission = String(req.body?.permission || '').toUpperCase();
      const recipientId = req.body?.recipientId;
      const recipientEmail = String(req.body?.recipientEmail || '')
        .trim()
        .toLowerCase();

      if (permission !== 'VIEW' && permission !== 'DOWNLOAD') {
        return res
          .status(400)
          .json({ message: 'Permission must be VIEW or DOWNLOAD.' });
      }

      let recipient = null;
      if (recipientId && mongoose.Types.ObjectId.isValid(recipientId)) {
        recipient = await User.findById(recipientId);
      } else if (recipientEmail) {
        recipient = await User.findOne({ email: recipientEmail });
      }

      if (!recipient) {
        return res.status(404).json({ message: 'Recipient user not found.' });
      }

      if (recipient._id.equals(doc.ownerId)) {
        return res
          .status(400)
          .json({ message: 'Document owner already has full access.' });
      }

      const share = await Share.findOneAndUpdate(
        { documentId: doc._id, recipientId: recipient._id },
        {
          $set: {
            ownerId: doc.ownerId,
            permission,
            status: 'ACTIVE',
            grantedBy: req.user._id,
            revokedBy: null,
            revokedAt: null,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'SHARE',
        documentId: doc._id,
        documentName: doc.originalName,
        targetUserId: recipient._id,
        targetUserEmail: recipient.email,
        permission,
        details: `Granted ${permission} access to ${recipient.email}`,
      });

      return res.status(201).json({
        message: `Shared with ${recipient.email} (${permission}).`,
        share: {
          id: share._id.toString(),
          permission: share.permission,
          status: share.status,
          createdAt: share.createdAt,
          updatedAt: share.updatedAt,
          recipient: {
            id: recipient._id.toString(),
            fullName: recipient.fullName,
            email: recipient.email,
          },
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

// GET /api/documents/:id/shares — Owner/Admin only: list active and revoked shares
router.get(
  '/:id/shares',
  requireAuth,
  requireDocumentOwner,
  async (req, res, next) => {
    try {
      const shares = await Share.find({ documentId: req.document._id })
        .populate('recipientId', 'fullName email')
        .sort({ updatedAt: -1 })
        .lean();

      return res.json({
        shares: shares.map((s) => ({
          id: s._id.toString(),
          permission: s.permission,
          status: s.status,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          revokedAt: s.revokedAt,
          recipient: s.recipientId
            ? {
                id: s.recipientId._id.toString(),
                fullName: s.recipientId.fullName,
                email: s.recipientId.email,
              }
            : null,
        })),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// DELETE /api/documents/:id/shares/:shareId — Owner/Admin only: immediately revoke access (G2, G4)
router.delete(
  '/:id/shares/:shareId',
  requireAuth,
  verifyCsrf,
  requireDocumentOwner,
  async (req, res, next) => {
    try {
      const { shareId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(shareId)) {
        return res.status(404).json({ message: 'Share record not found.' });
      }

      const share = await Share.findOne({
        _id: shareId,
        documentId: req.document._id,
      }).populate('recipientId', 'email fullName');

      if (!share) {
        return res.status(404).json({ message: 'Share record not found.' });
      }

      if (share.status === 'REVOKED') {
        return res.json({ message: 'Share access is already revoked.' });
      }

      share.status = 'REVOKED';
      share.revokedAt = new Date();
      share.revokedBy = req.user._id;
      await share.save();

      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'REVOKE',
        documentId: req.document._id,
        documentName: req.document.originalName,
        targetUserId: share.recipientId?._id || null,
        targetUserEmail: share.recipientId?.email || null,
        permission: share.permission,
        details: `Revoked ${share.permission} access for ${share.recipientId?.email || 'recipient'}`,
      });

      return res.json({ message: 'Access revoked immediately.' });
    } catch (error) {
      return next(error);
    }
  }
);

// GET /api/documents/:id/audit — Owner/Admin only: audit events for one document
router.get(
  '/:id/audit',
  requireAuth,
  requireDocumentOwner,
  async (req, res, next) => {
    try {
      const events = await AuditLog.find({ documentId: req.document._id })
        .sort({ sequence: -1 })
        .lean();

      return res.json({
        events: events.map((e) => ({
          id: e._id.toString(),
          sequence: e.sequence,
          actorEmail: e.actorEmail,
          actorName: e.actorName,
          action: e.action,
          documentName: e.documentName,
          targetUserEmail: e.targetUserEmail,
          permission: e.permission,
          details: e.details,
          timestamp: e.timestamp,
          entryHash: e.entryHash,
        })),
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;
