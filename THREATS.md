# TrustVault Threat Model (`THREATS.md`)

This document enumerates the concrete attack paths against **TrustVault**, the server-side controls that stop each threat, and the automated integration tests that prove every control holds.

---

## Hard-Gate Security Guarantees

| Guarantee | Summary |
| :--- | :--- |
| **G1** | No unauthorised access, ever — every document endpoint enforces server-side authorisation. |
| **G2** | Revoke means revoked, immediately — revoking a share denies all subsequent view/download/metadata requests. |
| **G3** | Permission levels are enforced — `VIEW` recipients cannot download; only owners (or admins where permitted) manage shares. |
| **G4** | Owners only — naming another user's document ID for share, revoke, or delete is refused on the server. |
| **G5** | Complete, tamper-evident audit trail — every security-relevant event writes an append-only hash-chained record. |

---

## Threat Matrix & Mitigations

### T1. Direct Object Reference / ID Guessing (IDOR) on Documents (G1)
- **Attack Vector:** User B logs in as an ordinary user and calls `GET /api/documents/:id`, `GET /api/documents/:id/view`, or `GET /api/documents/:id/download` using User A's document ID (guessed, leaked, or enumerated).
- **Mitigation in Code:**
  - `server/src/middleware/authorizeDocument.js` resolves the authenticated user solely from the server-side `Session` record (`req.user._id`), never from request body/query/headers.
  - Queries `Document` by `_id` (validating `ObjectId` format first) and verifies either `document.ownerId.equals(req.user._id)` or an `ACTIVE` `Share` record matching `{ documentId, recipientId: req.user._id, status: 'ACTIVE' }`.
  - Unauthorised requests return `403 Forbidden` (or `404` if soft-deleted/non-existent) and record an `ACCESS_DENIED` audit event.
- **Proving Tests:** `server/tests/security.test.js` — *"G1: rejects ordinary user viewing, fetching metadata, or downloading unshared documents"*.

### T2. Stale Access After Immediate Revocation (G2)
- **Attack Vector:** User A shares a document with User B, User B saves the `/view` or `/download` URL (or keeps an open tab), User A revokes access, and User B immediately replays the exact same endpoint or URL.
- **Mitigation in Code:**
  - `DELETE /api/documents/:id/shares/:shareId` atomically updates the `Share` document to `{ status: 'REVOKED', revokedAt: new Date(), revokedBy: req.user._id }`.
  - Files are stored privately in MongoDB **GridFS** and never exposed via public URLs, static `/uploads` routes, or long-lived signed storage URLs.
  - Every `/view`, `/download`, and metadata request queries live `Share` state in MongoDB (`status: 'ACTIVE'`).
  - Document streaming responses include `Cache-Control: no-store, no-cache, must-revalidate, private` and `Pragma: no-cache` so intermediaries and browsers do not serve cached copies.
- **Proving Tests:** `server/tests/security.test.js` — *"G2: revoking a share immediately blocks metadata, view, and download on the exact previously working endpoints"*.

### T3. Permission Escalation: `VIEW` Recipient Attempting Download (G3)
- **Attack Vector:** User B has `VIEW` permission only, hides nothing in DevTools, and directly requests `GET /api/documents/:id/download` via `curl` or Axios.
- **Mitigation in Code:**
  - `authorizeDocument('DOWNLOAD')` checks `share.permission === 'DOWNLOAD'` on the server for non-owners. A `VIEW` share returns `403 Forbidden` on `/download`.
  - `GET /api/documents/:id/view` sets `Content-Disposition: inline` while `/download` sets `Content-Disposition: attachment`.
- **Proving Tests:** `server/tests/security.test.js` — *"G3: blocks a VIEW-only recipient from calling /download while allowing /view"*.

### T4. Non-Owner Attempting to Share, Revoke, or Delete (G4)
- **Attack Vector:** User B (even if granted `VIEW` or `DOWNLOAD` access) calls `POST /api/documents/:id/share`, `DELETE /api/documents/:id/shares/:shareId`, or `DELETE /api/documents/:id` on User A's document.
- **Mitigation in Code:**
  - `requireDocumentOwner` middleware enforces `document.ownerId.equals(req.user._id)` (or `req.user.role === 'ADMIN'` where explicitly permitted). Recipients—even with `DOWNLOAD` permission—receive `403 Forbidden`.
- **Proving Tests:** `server/tests/security.test.js` — *"G4: refuses non-owner attempts to share, revoke shares, view share lists, or delete another user's document"*.

### T5. Forged Identity / Spoofed User ID or Role / Session Replay After Logout
- **Attack Vector:** Attacker sends `{ userId: victimId, role: 'ADMIN' }` in JSON body, or replays a session cookie after calling `POST /api/auth/logout`, or triggers cross-site requests (CSRF).
- **Mitigation in Code:**
  - Registration always forces `role: 'USER'` regardless of request body.
  - Authentication middleware looks up `trustvault_sid` in the MongoDB `Session` collection (`revokedAt: null`, `expiresAt > now`). Logout sets `revokedAt = new Date()` on the server session immediately.
  - State-changing endpoints validate a session-bound CSRF token (`X-XSRF-TOKEN` / `X-CSRF-Token`).
  - Passwords are hashed with `bcryptjs` (salt rounds 12) and `passwordHash` is excluded (`select: false`) from queries and DTOs.
- **Proving Tests:** `server/tests/security.test.js` — *"Auth & Session: ignores client-supplied role/userId and invalidates session cookie immediately on logout"*.

### T6. Audit Trail Tampering, Deletion, or Silent Gaps (G5)
- **Attack Vector:** A user or compromised client calls `PUT`/`PATCH`/`DELETE /api/audit/:id`, tries to delete audit logs for a document, or an administrator inspects logs for post-write tampering in the database.
- **Mitigation in Code:**
  - Zero `PUT`, `PATCH`, or `DELETE` HTTP routes exist for `/api/audit` or `/api/admin/audit`.
  - `AuditLog` Mongoose schema registers `pre` hooks blocking `updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, `deleteMany`, and `findOneAndDelete` at the ORM layer.
  - Each entry computes `entryHash = SHA-256(sequence | actorId | action | documentId | timestamp | prevHash | metadata)` chained to the previous entry's hash (`prevHash`).
  - `GET /api/audit` and `GET /api/admin/audit` recompute the hash chain and return cryptographic `integrityVerified: true/false`.
- **Proving Tests:** `server/tests/security.test.js` — *"G5: writes exactly one immutable hash-chained audit entry per event, rejects HTTP/ORM tampering, and detects direct DB modification"*.

### T7. Stored XSS via Malicious Filenames or Path Traversal
- **Attack Vector:** Attacker uploads a file named `../../etc/passwd` or `<script>alert(1)</script>.pdf`.
- **Mitigation in Code:**
  - Filenames are sanitized (path separators and control characters stripped) before storage; GridFS stores files by generated `ObjectId`, never by filesystem path.
  - React JSX renders filenames as escaped text nodes (never `dangerouslySetInnerHTML`), and `Content-Disposition` headers sanitize quotes/newlines.
- **Proving Tests:** `server/tests/security.test.js` — *"Sanitization: strips path traversal characters from uploaded filenames and never exposes internal GridFS IDs"*.
