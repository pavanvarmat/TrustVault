import crypto from 'crypto';
import AuditLog from '../models/AuditLog.js';

let writeQueue = Promise.resolve();

/**
 * Compute deterministic SHA-256 hash over an audit entry's canonical fields.
 */
export function computeAuditHash({
  sequence,
  actorId,
  actorEmail,
  action,
  documentId,
  targetUserId,
  permission,
  timestampIso,
  prevHash,
}) {
  const payload = [
    String(sequence),
    actorId ? String(actorId) : '',
    actorEmail || '',
    action,
    documentId ? String(documentId) : '',
    targetUserId ? String(targetUserId) : '',
    permission || '',
    timestampIso,
    prevHash,
  ].join('|');

  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Append a single tamper-evident audit entry using a serialized write queue
 * so sequence numbers and hash links remain strictly ordered.
 */
export function recordAuditEvent({
  actorId = null,
  actorEmail = '',
  actorName = '',
  action,
  documentId = null,
  documentName = null,
  targetUserId = null,
  targetUserEmail = null,
  permission = null,
  details = '',
}) {
  const task = writeQueue.then(async () => {
    const latest = await AuditLog.findOne()
      .sort({ sequence: -1 })
      .select('sequence entryHash')
      .lean();

    const sequence = latest ? latest.sequence + 1 : 1;
    const prevHash = latest ? latest.entryHash : 'GENESIS';
    const timestamp = new Date();

    const entryHash = computeAuditHash({
      sequence,
      actorId,
      actorEmail,
      action,
      documentId,
      targetUserId,
      permission,
      timestampIso: timestamp.toISOString(),
      prevHash,
    });

    const created = await AuditLog.create({
      sequence,
      actorId,
      actorEmail,
      actorName,
      action,
      documentId,
      documentName,
      targetUserId,
      targetUserEmail,
      permission,
      details,
      timestamp,
      prevHash,
      entryHash,
    });

    return created;
  });

  // Keep queue healthy even if a write fails
  writeQueue = task.catch(() => {});
  return task;
}

/**
 * Recompute and verify the entire audit log hash chain from sequence 1 onward.
 * Returns per-entry verification flags and overall chain status.
 */
export async function verifyAuditChain() {
  const entries = await AuditLog.find().sort({ sequence: 1 }).lean();
  const verifiedMap = new Map();
  let expectedPrevHash = 'GENESIS';
  let expectedSequence = 1;
  let valid = true;
  let brokenAtSequence = null;

  for (const entry of entries) {
    const recomputed = computeAuditHash({
      sequence: entry.sequence,
      actorId: entry.actorId,
      actorEmail: entry.actorEmail,
      action: entry.action,
      documentId: entry.documentId,
      targetUserId: entry.targetUserId,
      permission: entry.permission,
      timestampIso: new Date(entry.timestamp).toISOString(),
      prevHash: entry.prevHash,
    });

    const entryValid =
      entry.sequence === expectedSequence &&
      entry.prevHash === expectedPrevHash &&
      entry.entryHash === recomputed;

    if (!entryValid && valid) {
      valid = false;
      brokenAtSequence = entry.sequence;
    }

    verifiedMap.set(entry._id.toString(), entryValid);
    expectedPrevHash = entry.entryHash;
    expectedSequence += 1;
  }

  return {
    valid,
    checkedCount: entries.length,
    brokenAtSequence,
    verifiedMap,
  };
}
