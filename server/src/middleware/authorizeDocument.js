import mongoose from 'mongoose';
import Document from '../models/Document.js';
import Share from '../models/Share.js';
import { recordAuditEvent } from '../services/auditService.js';

/**
 * Validate :id, load active Document, and enforce VIEW or DOWNLOAD permission (G1, G2, G3).
 * Owner always has VIEW & DOWNLOAD access; recipients require an ACTIVE Share with matching level.
 */
export function authorizeDocument(requiredPermission = 'VIEW') {
  return async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ message: 'Document not found.' });
      }

      const document = await Document.findOne({ _id: id, isDeleted: false }).select(
        '+gridFsFileId'
      );
      if (!document) {
        return res.status(404).json({ message: 'Document not found.' });
      }

      const isOwner = document.ownerId.equals(req.user._id);
      if (isOwner) {
        req.document = document;
        req.effectivePermission = 'OWNER';
        return next();
      }

      const activeShare = await Share.findOne({
        documentId: document._id,
        recipientId: req.user._id,
        status: 'ACTIVE',
      }).lean();

      if (!activeShare) {
        await recordAuditEvent({
          actorId: req.user._id,
          actorEmail: req.user.email,
          actorName: req.user.fullName,
          action: 'ACCESS_DENIED',
          documentId: document._id,
          documentName: document.originalName,
          details: `Unauthorized ${requiredPermission} attempt refused`,
        });
        return res.status(403).json({
          message: 'Access denied. You do not have permission to access this document.',
        });
      }

      if (
        requiredPermission === 'DOWNLOAD' &&
        activeShare.permission !== 'DOWNLOAD'
      ) {
        await recordAuditEvent({
          actorId: req.user._id,
          actorEmail: req.user.email,
          actorName: req.user.fullName,
          action: 'ACCESS_DENIED',
          documentId: document._id,
          documentName: document.originalName,
          permission: activeShare.permission,
          details: 'Download refused for VIEW-only share',
        });
        return res.status(403).json({
          message: 'Download forbidden. Your permission for this document is VIEW only.',
        });
      }

      req.document = document;
      req.activeShare = activeShare;
      req.effectivePermission = activeShare.permission;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/**
 * Enforce owner-only (or admin) authority for sharing, revoking, deleting, and document audit (G4).
 */
export async function requireDocumentOwner(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Document not found.' });
    }

    const document = await Document.findOne({ _id: id, isDeleted: false }).select(
      '+gridFsFileId'
    );
    if (!document) {
      return res.status(404).json({ message: 'Document not found.' });
    }

    const isOwner = document.ownerId.equals(req.user._id);
    const isAdmin = req.user.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      await recordAuditEvent({
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorName: req.user.fullName,
        action: 'ACCESS_DENIED',
        documentId: document._id,
        documentName: document.originalName,
        details: 'Owner-only document management action refused',
      });
      return res.status(403).json({
        message: 'Forbidden. Only the document owner can manage sharing or delete this document.',
      });
    }

    req.document = document;
    return next();
  } catch (error) {
    return next(error);
  }
}
