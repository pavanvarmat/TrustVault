# TrustVault — Threat Model and Security Analysis

## 1. Project Overview

TrustVault is a secure document-sharing application built on a **MERN** architecture (MongoDB, Express.js, React 19 + Vite, Node.js). Its core security objective is to guarantee that uploaded confidential documents remain private to their owners by default, can only be viewed or downloaded by explicitly authorized recipients at server-enforced permission levels, lose accessibility immediately upon revocation, and produce an append-only, tamper-evident audit log.

- **Architecture:**
  - **Frontend (`src/`):** React + Vite single-page application using `react-router-dom`, Axios (`withCredentials: true`) in `src/services/api.js`, `AuthContext.jsx`, and Firebase Web SDK (`firebase/auth`) for optional Google Sign-In.
  - **Backend (`server/src/`):** Express 4 API (`createApp` in `server/src/app.js`) backed by MongoDB via Mongoose (`server/src/config/db.js`).
- **Private Uploads & Storage:** Authenticated owners upload files via `POST /api/documents/upload` (`multer.memoryStorage()`, 15 MB limit). Binary payloads are streamed directly into a MongoDB **GridFS** bucket (`vaultFiles`), and metadata is stored in the `Document` collection (`ownerId`, `originalName`, `mimeType`, `size`, `gridFsFileId` with `select: false`). No local filesystem upload directory or public file URL exists.
- **`VIEW` vs `DOWNLOAD` Permissions:** Owners share documents with specific registered users via `POST /api/documents/:id/share` at either `VIEW` or `DOWNLOAD`. `GET /api/documents/:id/view` (`authorizeDocument('VIEW')`) streams bytes with `Content-Disposition: inline`, whereas `GET /api/documents/:id/download` (`authorizeDocument('DOWNLOAD')`) enforces `share.permission === 'DOWNLOAD'` on the server and streams bytes with `Content-Disposition: attachment`.
- **Immediate Revocation:** Calling `DELETE /api/documents/:id/shares/:shareId` updates the `Share` document in MongoDB to `{ status: 'REVOKED', revokedAt, revokedBy }`. Every subsequent `/api/documents/:id`, `/view`, and `/download` request queries live `Share` state (`status: 'ACTIVE'`) and sends `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, private`.
- **Audit Records:** Every security-relevant event (`REGISTER`, `LOGIN`, `LOGOUT`, `UPLOAD`, `SHARE`, `REVOKE`, `VIEW`, `DOWNLOAD`, `DELETE`, `ACCESS_DENIED`) is appended by `recordAuditEvent` (`server/src/services/auditService.js`) with a monotonic `sequence` and a SHA-256 `entryHash` chained to `prevHash`.

---

## 2. Assets to Protect

| Asset | Why It Requires Protection |
| :--- | :--- |
| **User accounts** | Compromised or spoofed account records allow impersonation of document owners or administrators. |
| **Password hashes** | Offline brute-force or credential-stuffing attacks become possible if bcrypt hashes leak from API responses or database dumps. |
| **Authenticated sessions** | Theft or replay of `trustvault_sid` cookies grants full API access as the victim user until expiry or revocation. |
| **Private documents** | Binary files stored in GridFS (`vaultFiles`) contain confidential user content that must never be exposed to unauthorized parties. |
| **Document metadata** | Even filenames (`originalName`), file sizes, MIME types, and owner identities reveal sensitive context if leaked to unauthorized users. |
| **Sharing permissions** | Unauthorized creation, escalation (`VIEW` → `DOWNLOAD`), or deletion of `Share` records breaks access boundaries. |
| **Access / CSRF / ID tokens** | Forged Firebase ID tokens would enable account takeover via `/api/auth/google`; leaked session CSRF tokens (`csrfToken`) weaken CSRF protection. |
| **Audit records** | Altered or deleted `AuditLog` entries destroy forensic accountability and violate non-repudiation. |
| **Database credentials** | Exposure of `MONGODB_URI` gives an attacker full read/write access to all GridFS files, user records, sessions, and audit logs. |
| **Session secrets / identifiers** | `sid` and `csrfToken` values stored in `Session` documents authenticate active requests. |
| **File storage** | GridFS (`vaultFiles.files` and `vaultFiles.chunks`) holds raw uploaded bytes and must only be accessed through authorized Express streams. |
| **Administrative functions** | `/api/admin/dashboard` and `/api/admin/audit` expose system-wide user lists, document metadata, and global security logs. |

---

## 3. Trust Boundaries

1. **Browser to Express API (`src/services/api.js` → `server/src/app.js`):**
   - *Untrusted:* All HTTP requests, URL `:id` parameters, query strings, JSON bodies, file uploads, `Origin` headers, and client-side React state/buttons.
   - *Trusted:* Express middleware (`cors`, `helmet`, `cookieParser`, `requireAuth`, `verifyCsrf`).
2. **Express API to MongoDB (`server/src/config/db.js`):**
   - *Trusted boundary:* Authenticated TLS connection via `MONGODB_URI` in `server/.env`. Mongoose schemas and hooks enforce structural validation and append-only `AuditLog` rules, though MongoDB Atlas itself must be protected by network/credential controls.
3. **Express API to Private File Storage (GridFS `vaultFiles`):**
   - *Untrusted:* Client-supplied filenames (`req.file.originalname`) and MIME headers (`req.file.mimetype`).
   - *Trusted:* Server-generated GridFS `ObjectId` (`gridFsFileId`) stored only on the `Document` record (`select: false`) and streamed exclusively through `authorizeDocument`.
4. **Authentication Middleware to Protected Routes (`requireAuth` → route handlers):**
   - *Untrusted:* Raw `trustvault_sid` cookie string until verified against an active, non-revoked, non-expired `Session` and existing `User` in MongoDB.
   - *Trusted:* `req.user` and `req.session` populated by `requireAuth`.
5. **Document-Sharing Service to Permission Checks (`documentRoutes.js` ↔ `authorizeDocument.js`):**
   - *Untrusted:* Requested `:id` or `:shareId` path params and `recipientId`/`permission` payloads.
   - *Trusted:* `authorizeDocument` and `requireDocumentOwner` verifying live `Document.ownerId` and `Share.status === 'ACTIVE'` in MongoDB.
6. **Audit Service to Audit Database (`auditService.js` → `AuditLog` collection):**
   - *Trusted:* Serialized `recordAuditEvent` queue computing `sequence`, `prevHash`, and `entryHash` on the backend; ORM `pre` hooks blocking updates/deletes.
   - *Gap:* Direct out-of-band MongoDB Atlas admin connections bypass Mongoose middleware (detected—but not prevented—by `verifyAuditChain()`).
7. **Application to External Deployment Infrastructure (Vercel / Render / MongoDB Atlas / Firebase):**
   - *Trusted:* Google public x509 certificates (`securetoken@system.gserviceaccount.com`) verified by `verifyFirebaseIdToken`, HTTPS TLS termination, and environment variables (`MONGODB_URI`, `CORS_ORIGINS`, `FIREBASE_PROJECT_ID`).
   - *Untrusted:* Network traffic from public internet; misconfigured `CORS_ORIGINS` or `0.0.0.0/0` DB access without strong credentials.

---

## 4. Threat Actors

| Threat Actor | Capabilities & Likely Attacks |
| :--- | :--- |
| **Unauthenticated attacker** | Probes `/api/documents/*`, `/api/audit`, and `/api/admin/*` without cookies; attempts brute-force logins, CORS abuse, or forged Firebase ID tokens. |
| **Ordinary registered user** | Logs in legitimately and attempts IDOR by guessing document/share IDs, forging `role: 'ADMIN'` during registration, or querying admin endpoints. |
| **Malicious authorised user** | Holds `VIEW` permission and tries calling `/download`, tries re-sharing or deleting the owner's document, or uploads disguised/malicious files. |
| **Formerly authorised user** | Replays previously working `/api/documents/:id`, `/view`, or `/download` URLs immediately after the owner revokes their share. |
| **Malicious file uploader** | Uploads files with path-traversal names (`../../etc/passwd.txt`), oversized payloads, or executables disguised with an allowed MIME type. |
| **Compromised user account** | Attacker holds victim credentials or browser session (e.g., via stolen device or XSS/CSRF) and attempts unauthorized sharing, deletion, or data exfiltration. |
| **Privileged infrastructure / DB operator** | Has direct MongoDB Atlas or host access; can inspect GridFS chunks or alter/truncate raw `auditlogs` documents outside Express/Mongoose. |

---

## 5. Threat Analysis

### T01 — Unauthorised Document Access
- **Threat ID:** T01
- **Threat Name:** Unauthorised Document Access
- **Attacker Scenario:** An unauthenticated client or an authenticated ordinary user (`bob@example.com`) guesses or enumerates another user's (`alice@example.com`) document ID and calls `GET /api/documents/:id`, `/view`, `/download`, or `/audit`.
- **Potential Impact:** Confidentiality breach—exposure of private documents or document metadata to unauthorized users.
- **Security Mitigation:**
  - `requireAuth` authenticates every request against MongoDB `Session` and `User`.
  - `authorizeDocument('VIEW')` verifies `document.ownerId.equals(req.user._id)` or an `ACTIVE` `Share` for `req.user._id`.
  - Files are stored in private GridFS (`vaultFiles`) with `gridFsFileId` hidden (`select: false`) and no public file routes.
  - `ACCESS_DENIED` entries in `/api/audit` and `/api/documents/dashboard` mask `documentName` (`[Restricted Document]`) and `documentId` (`null`) for non-owners/non-admins.
- **Actual Source Code Location:** `server/src/middleware/auth.js` (`requireAuth`), `server/src/middleware/authorizeDocument.js` (`authorizeDocument`), `server/src/models/Document.js` (`gridFsFileId`, `toSafeDTO`), `server/src/routes/documentRoutes.js` (`/dashboard`, `/:id`, `/:id/view`, `/:id/download`), `server/src/routes/auditRoutes.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G1: blocks unauthenticated and unauthorized users from reaching private documents"`.
- **Actual Test Result:** **PASS** (verified `401` when unauthenticated; `403` on metadata, `/view`, `/download`, `/audit` for `bobAgent`; `404` on invalid ID; `gridFsFileId === undefined`; and masked `[Restricted Document]` in Bob's audit/dashboard).
- **Residual Risk:** If a MongoDB ObjectId is guessed (high entropy, 96-bit random/counter), the server returns `403` rather than `404` when an active document exists versus `404` when none exists, which reveals existence of a valid document ID (existence oracle), though content and filename remain inaccessible.

### T02 — Immediate Revocation Failure
- **Threat ID:** T02
- **Threat Name:** Immediate Revocation Failure
- **Attacker Scenario:** Alice grants Bob `DOWNLOAD` access to a document. Bob downloads it, bookmarks `/api/documents/:id/download` and `/view`, Alice revokes the share, and Bob immediately replays the previously working endpoints.
- **Potential Impact:** Continued unauthorized access to confidential files after access was intentionally withdrawn.
- **Security Mitigation:**
  - `DELETE /api/documents/:id/shares/:shareId` updates `Share.status` to `'REVOKED'` immediately in MongoDB.
  - Every `/api/documents/:id`, `/view`, and `/download` request checks `Share.findOne({ documentId, recipientId, status: 'ACTIVE' })` live against MongoDB—no cached permissions or signed storage URLs exist.
  - `setNoCacheHeaders` sets `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, private`, `Pragma: no-cache`, and `Expires: 0`.
  - *(No separate share-token system is implemented; all sharing uses authenticated `Share` records.)*
- **Actual Source Code Location:** `server/src/routes/documentRoutes.js` (`DELETE /:id/shares/:shareId`, `setNoCacheHeaders`), `server/src/middleware/authorizeDocument.js` (`authorizeDocument`).
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G2: revoking a share immediately blocks all paths (metadata, view, download, shared list)"`.
- **Actual Test Result:** **PASS** (verified `200` before revocation; `200` on revoke; immediate `403` on metadata, `/view`, and `/download`; and `0` items in `/api/documents/shared`).
- **Residual Risk:** Revocation cannot delete or recall local file copies that a recipient already downloaded to their device before revocation occurred.

### T03 — Permission Escalation (`VIEW` → `DOWNLOAD`)
- **Threat ID:** T03
- **Threat Name:** Permission Escalation
- **Attacker Scenario:** Bob is granted `VIEW` permission only. Ignoring the hidden Download button in the React UI, Bob directly requests `GET /api/documents/:id/download`.
- **Potential Impact:** Unauthorized export/local retention of a read-only document.
- **Security Mitigation:**
  - `GET /api/documents/:id/view` uses `authorizeDocument('VIEW')` (`Content-Disposition: inline`), while `GET /api/documents/:id/download` uses `authorizeDocument('DOWNLOAD')`, which checks `activeShare.permission !== 'DOWNLOAD'` and returns `403 Forbidden` (plus writes `ACCESS_DENIED`).
  - Frontend `VIEW`-only preview hardening (`DocumentDetailsPage.jsx`, `ProtectedImageViewer.jsx`, `ProtectedPdfViewer.jsx`): renders both images and PDFs (`pdfjs-dist`) onto HTML5 `<canvas>` surfaces stamped with a viewer-identifying email watermark instead of raw `<img>` or PDF `<iframe>` plugins, immediately revokes temporary image object URLs, blocks right-click/drag/save (`onContextMenu`, `user-select: none`, `Ctrl+S`/`Ctrl+P` interception, `@media print` hiding), and eliminates browser PDF download/print toolbars.
- **Actual Source Code Location:** `server/src/middleware/authorizeDocument.js` (`authorizeDocument` lines 53–70), `server/src/routes/documentRoutes.js` (`/:id/view`, `/:id/download`), `src/pages/Documents/DocumentDetailsPage.jsx`, `src/components/documents/ProtectedImageViewer.jsx`, `src/components/documents/ProtectedPdfViewer.jsx`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G3: enforces VIEW vs DOWNLOAD permission levels strictly on the server"` (and `"G2..."` verifying `DOWNLOAD` allows downloading before revoke). *(Frontend canvas/context-menu deterrence is verified via build & manual UI inspection; no automated browser test asserts right-click blocking.)*
- **Actual Test Result:** **PASS** (verified `VIEW` allows `/api/documents/:id` and `/view` with `200` and denies `/download` with `403`).
- **Residual Risk:** Frontend controls deter casual "Right-click → Save image as..." and toolbar downloads, but because `/view` must transmit image/document bytes to the browser for display, a technical user can still capture pixels via OS screenshots or inspect the `/view` HTTP response in browser DevTools. True copy prevention requires hardware DRM, which standard web browsers do not provide for arbitrary uploads.

### T04 — Unauthorised Sharing or Revocation
- **Threat ID:** T04
- **Threat Name:** Unauthorised Sharing or Revocation
- **Attacker Scenario:** Bob (a `DOWNLOAD` recipient or unrelated user) calls `POST /api/documents/:id/share`, `GET /api/documents/:id/shares`, `DELETE /api/documents/:id/shares/:shareId`, or `DELETE /api/documents/:id` using Alice's document ID.
- **Potential Impact:** Unauthorized redistribution of confidential documents to third parties, denial of service to legitimate recipients, or permanent data destruction.
- **Security Mitigation:**
  - `requireDocumentOwner` resolves `req.user` from the server session and verifies `document.ownerId.equals(req.user._id) || req.user.role === 'ADMIN'`, refusing recipients and outsiders with `403 Forbidden` and logging `ACCESS_DENIED`.
- **Actual Source Code Location:** `server/src/middleware/authorizeDocument.js` (`requireDocumentOwner`), `server/src/routes/documentRoutes.js` (`POST /:id/share`, `GET /:id/shares`, `DELETE /:id/shares/:shareId`, `DELETE /:id`).
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G4: only owners (or admin) can share, revoke, delete, or view shares; CSRF is enforced"`.
- **Actual Test Result:** **PASS** (verified recipient `bobAgent` receives `403` on re-sharing to Carol, listing shares, revoking a share, and deleting Alice's document).
- **Residual Risk:** Any compromise of an owner's or admin's account gives the attacker full sharing and deletion authority.

### T05 — Insecure Direct Object Reference (IDOR)
- **Threat ID:** T05
- **Threat Name:** Insecure Direct Object Reference (IDOR)
- **Attacker Scenario:** An attacker swaps `:id` (document ID) or `:shareId` (share ID) across endpoints (`/api/documents/:id`, `/shares`, `/shares/:shareId`, `/audit`) to read or mutate another user's records.
- **Potential Impact:** Cross-tenant data exposure, unauthorized revocation across documents, or unauthorized audit access.
- **Security Mitigation:**
  - Every `:id` and `:shareId` route validates `mongoose.Types.ObjectId.isValid(...)` and authorizes ownership or active recipient status against `req.user._id` from the session.
  - `DELETE /api/documents/:id/shares/:shareId` scopes lookup by both `{ _id: shareId, documentId: req.document._id }`.
  - `GET /api/audit` restricts non-admin queries to events where `actorId`, `targetUserId`, or `documentId` belongs to the user, and masks `ACCESS_DENIED` target names.
- **Actual Source Code Location:** `server/src/middleware/authorizeDocument.js`, `server/src/routes/documentRoutes.js` (lines 661–740), `server/src/routes/auditRoutes.js`.
- **Automated Test Proving the Protection:**
  - Document ID & audit IDOR: `server/tests/security.test.js` (`G1` and `G4` tests) — **PASS**.
  - Cross-document `:shareId` manipulation (Alice passing `otherDocId` + `shareId`): **NOT IMPLEMENTED** as an isolated test case in `security.test.js` (mitigated in code at `documentRoutes.js` line 674).
- **Actual Test Result:** **PASS** for document/audit IDOR; **NOT IMPLEMENTED** for explicit cross-document `shareId` swap test.
- **Residual Risk:** Adding an explicit cross-document `shareId` test will increase regression coverage.

### T06 — Session Hijacking and Session Fixation
- **Threat ID:** T06
- **Threat Name:** Session Hijacking and Session Fixation
- **Attacker Scenario:** An attacker replays a `trustvault_sid` cookie after logout, exploits missing `HttpOnly`/`Secure` cookie flags, or attempts session fixation.
- **Potential Impact:** Account takeover for the lifetime of the session.
- **Security Mitigation:**
  - `createServerSession` generates a 256-bit `sid` (`crypto.randomBytes(32)`) stored in MongoDB `Session` (`expiresAt` 7-day TTL index) and sets `trustvault_sid` with `httpOnly: true`, `secure: isProd`, `sameSite: isProd ? 'none' : 'lax'`.
  - `POST /api/auth/logout` sets `revokedAt = new Date()` on the `Session` and clears cookies; `POST /api/auth/change-password` revokes all other active sessions for that user.
- **Actual Source Code Location:** `server/src/middleware/auth.js` (`createServerSession`, `clearSessionCookies`, `requireAuth`), `server/src/models/Session.js`, `server/src/routes/authRoutes.js` (`/login`, `/google`, `/logout`, `/change-password`).
- **Automated Test Proving the Protection:** `server/tests/security.test.js`:
  - Logout session invalidation & unauthenticated denial: `"Auth & Session: ignores client-supplied role and invalidates session on logout"` & `"G1..."` — **PASS**.
  - Production cookie flags (`HttpOnly`, `Secure`, `SameSite=None`) & login session regeneration against a pre-existing `sid`: **NOT IMPLEMENTED** as automated assertions (login always issues a fresh `sid` cookie, though it does not explicitly revoke an old `sid` if one was present before login).
- **Actual Test Result:** **PASS** for logout invalidation and unauthenticated denial; **NOT IMPLEMENTED** for cookie flag / pre-login `sid` revocation assertions.
- **Residual Risk:** An attacker who steals an active `trustvault_sid` over a compromised endpoint or local malware can impersonate the user for up to 7 days until logout or expiry; also, `/api/auth/login` should ideally revoke any pre-existing `trustvault_sid` sent in `req.cookies`.

### T07 — Cross-Site Request Forgery (CSRF)
- **Threat ID:** T07
- **Threat Name:** Cross-Site Request Forgery (CSRF)
- **Attacker Scenario:** A malicious third-party site tricks an authenticated user's browser into submitting `POST /api/documents/:id/share`, `DELETE /api/documents/:id`, or `DELETE /api/documents/:id/shares/:shareId`.
- **Potential Impact:** Unauthorized sharing, revocation, deletion, or profile/password mutation.
- **Security Mitigation:**
  - `verifyCsrf` checks `X-XSRF-TOKEN` / `X-CSRF-Token` against `req.session.csrfToken` (`crypto.randomBytes(24)`) on all state-changing authenticated routes (`logout`, `profile`, `change-password`, `upload`, `delete`, `share`, `revoke`).
  - `cors` restricts credentialed cross-origin requests to `CORS_ORIGINS`.
  - Frontend caches `csrfToken` in JS memory (`setCsrfToken` in `src/services/api.js`) for cross-origin Vercel → Render calls.
- **Actual Source Code Location:** `server/src/middleware/auth.js` (`verifyCsrf`), `server/src/app.js` (`cors`), `src/services/api.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G4..."` (tests missing CSRF token rejected with `403`, valid CSRF token succeeds with `201`/`200`).
- **Actual Test Result:** **PASS** for missing vs valid CSRF token; **NOT IMPLEMENTED** for an explicitly mismatched non-empty CSRF token test case (enforced by `headerToken !== req.session.csrfToken` in `verifyCsrf`).
- **Residual Risk:** In production (`SameSite=None`), cross-site cookies are transmitted by the browser, making `verifyCsrf` and strict `CORS_ORIGINS` mandatory—any XSS vulnerability on the frontend origin would allow reading the in-memory CSRF token.

### T08 — Malicious File Upload
- **Threat ID:** T08
- **Threat Name:** Malicious File Upload
- **Attacker Scenario:** An attacker uploads an executable (`.exe`/`.sh`), oversized file (>15 MB), or binary disguised with a `text/plain` or `application/pdf` MIME header.
- **Potential Impact:** Malware distribution to recipients, memory exhaustion/DoS, or stored XSS if rendered unsafely.
- **Security Mitigation:**
  - `multer.memoryStorage()` enforces `limits: { fileSize: 15 * 1024 * 1024 }`.
  - `isAllowedMimeType` restricts uploads to `application/pdf`, `text/`, `image/`, `application/json`, and MS Office MIME prefixes.
  - Files are stored in GridFS (`vaultFiles`), never executed on the server, and served with `X-Content-Type-Options: nosniff` and `Content-Disposition`.
- **Actual Source Code Location:** `server/src/routes/documentRoutes.js` (`upload`, `isAllowedMimeType`, `setNoCacheHeaders`), `server/src/utils/sanitize.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` tests valid uploads and filename sanitization (`G1`, `G4`).
- **Actual Test Result:** **PASS** for valid upload and path-traversal filename sanitization; **NOT IMPLEMENTED** for invalid MIME type rejection, oversized (>15 MB) upload rejection, and disguised file extensions.
- **Residual Risk / Gap:**
  1. `isAllowedMimeType` trusts the client-supplied `Content-Type` header (`file.mimetype`) and does **not** perform magic-byte / file-signature inspection or malware/antivirus scanning.
  2. `text/html` and `image/svg+xml` match `text/` and `image/` prefixes; viewing them inline via `GET /api/documents/:id/view` directly in a browser tab (outside the React `Blob` text/image handler) could execute embedded scripts on the API origin if opened directly, though Helmet CSP (`default-src 'self'`) mitigates script execution.
  3. `server/package.json` uses `multer@^1.4.5-lts.1` (deprecated 1.x release; upgrading to `multer@^2.0.0` is recommended).

### T09 — Path Traversal
- **Threat ID:** T09
- **Threat Name:** Path Traversal
- **Attacker Scenario:** An attacker uploads a file named `../../etc/passwd.txt` or `%2e%2e%2fsecret` attempting to escape the upload directory or overwrite host files.
- **Potential Impact:** Arbitrary file write or unauthorized host file read.
- **Security Mitigation:**
  - TrustVault does **not** write files to the local filesystem at all; binaries are stored in MongoDB GridFS keyed by server-generated `ObjectId` (`gridFsFileId`).
  - `sanitizeFilename` (`path.basename` + regex stripping `[<>:"/\\|?*\r\n\0]`) strips directory traversal segments before saving `originalName`.
- **Actual Source Code Location:** `server/src/utils/sanitize.js` (`sanitizeFilename`, `buildContentDisposition`), `server/src/routes/documentRoutes.js` (lines 318–341).
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G4..."` uploads `../../etc/passwd.txt` and asserts `uploadRes.body.document.name === 'passwd.txt'`.
- **Actual Test Result:** **PASS** for `../../etc/passwd.txt` traversal sanitization; **NOT IMPLEMENTED** for URL-encoded `%2e%2e%2f` input in tests.
- **Residual Risk:** Low on the filesystem because no local disk storage is used, though encoded traversal strings in `originalName` would remain literal characters (safe inside GridFS/React text nodes).

### T10 — Audit Log Manipulation
- **Threat ID:** T10
- **Threat Name:** Audit Log Manipulation
- **Attacker Scenario:** A user calls `DELETE /api/audit/:id` or `PATCH /api/audit/:id`, application code attempts `.updateOne()`/`.deleteOne()`, or a database attacker edits an entry directly in MongoDB.
- **Potential Impact:** Erasing traces of unauthorized access or falsifying document access history.
- **Security Mitigation:**
  - `server/src/routes/auditRoutes.js` and `adminRoutes.js` expose only `GET` routes (zero `PUT`, `PATCH`, `DELETE` endpoints).
  - `server/src/models/AuditLog.js` registers Mongoose `pre` hooks blocking `updateOne`, `updateMany`, `findOneAndUpdate`, `replaceOne`, `deleteOne`, `deleteMany`, `findOneAndDelete`, and `findOneAndRemove`.
  - Each entry stores a SHA-256 `entryHash` chained to `prevHash`; `verifyAuditChain()` recomputes hashes from `sequence: 1` (`GENESIS`) and detects modifications, deletions (sequence gap), or reordering.
- **Actual Source Code Location:** `server/src/models/AuditLog.js`, `server/src/services/auditService.js` (`computeAuditHash`, `verifyAuditChain`), `server/src/routes/auditRoutes.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` — `"G5: records complete hash-chained audit trail, blocks mutation, and detects tampering"`.
- **Actual Test Result:** **PASS** (HTTP `DELETE`/`PATCH` return `404`; Mongoose `updateOne`/`deleteOne` reject with `/append-only/i`; raw DB edit on `sequence: 2` triggers `chainIntegrity.valid === false` and `brokenAtSequence: 2`). Missing/reordered record tests are **NOT IMPLEMENTED** as separate test cases (covered by `entry.sequence === expectedSequence && entry.prevHash === expectedPrevHash` in `verifyAuditChain`).
- **Residual Risk:** **A hash chain without an independently protected external checkpoint (e.g., WORM storage or external cryptographic anchor) cannot prevent a privileged attacker with direct MongoDB write access from rewriting the entire `auditlogs` collection and recomputing every `entryHash`.** Also, `verifyAuditChain()` loads the full `AuditLog` collection into memory on read, which will not scale indefinitely without archival/checkpointing.

### T11 — Audit Event Gaps and Duplicates
- **Threat ID:** T11
- **Threat Name:** Audit Event Gaps and Duplicates
- **Attacker Scenario:** Concurrent API requests race to read the same latest `sequence`, causing duplicate `sequence` key failures or broken `prevHash` links; or failed unauthorized attempts create false success logs.
- **Potential Impact:** Missing audit events or broken integrity verification on legitimate activity.
- **Security Mitigation:**
  - All audit creation goes through `recordAuditEvent` (`server/src/services/auditService.js`), which serializes writes via an in-process async `writeQueue` and enforces a `unique: true` index on `AuditLog.sequence`.
  - Denied requests in `authorizeDocument` and `requireDocumentOwner` log `ACCESS_DENIED` rather than `VIEW`/`DOWNLOAD`/`SHARE`.
- **Actual Source Code Location:** `server/src/services/auditService.js` (`writeQueue`, `recordAuditEvent`), `server/src/models/AuditLog.js` (`sequence`), `server/src/middleware/authorizeDocument.js`, `server/src/routes/documentRoutes.js`, `server/src/routes/authRoutes.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` (`G5` test confirms `REGISTER`, `LOGIN`, `UPLOAD`, `SHARE`, `VIEW`, `DOWNLOAD`, `REVOKE` are recorded with `chainIntegrity.valid === true` and required actor/action/document/timestamp fields).
- **Actual Test Result:** **PASS** for sequential lifecycle coverage; **NOT IMPLEMENTED** for high-concurrency burst stress tests or asserting exact entry count `=== 1` per failed operation.
- **Residual Risk:** The in-process `writeQueue` serializes writes within a **single** Node.js process; if multiple backend instances run behind a load balancer, concurrent writes across instances could collide on `sequence` unless replaced by a MongoDB atomic counter/transaction or dedicated queue worker.

### T12 — Password Attacks
- **Threat ID:** T12
- **Threat Name:** Password Attacks
- **Attacker Scenario:** An attacker brute-forces `POST /api/auth/login` or exploits weak/plaintext password storage.
- **Potential Impact:** Unauthorized account access.
- **Security Mitigation:**
  - Passwords are hashed using `bcryptjs` with salt rounds `12` and stored in `passwordHash` (`select: false`).
  - `express-rate-limit` limits `/api/auth/login` and `/api/auth/register` to `60` requests per 15 minutes in non-test environments.
  - Login returns a generic `"Invalid email or password."` error (`401`) on both missing email and wrong password.
  - Registration enforces minimum 8-character password and rejects duplicate emails with `409 Conflict`.
- **Actual Source Code Location:** `server/src/routes/authRoutes.js` (`/register`, `/login`), `server/src/models/User.js`, `server/src/app.js` (`authLimiter`).
- **Automated Test Proving the Protection:** **NOT IMPLEMENTED** in `server/tests/security.test.js` for wrong password `401`, duplicate email `409`, plaintext check, or rate-limit `429` (`authLimiter` is skipped when `NODE_ENV === 'test'`).
- **Actual Test Result:** **NOT IMPLEMENTED** in automated suite (controls verified by code inspection).
- **Residual Risk:** `60` requests per 15 minutes per IP is relatively permissive against credential stuffing from distributed IPs; no account-level lockout or server-side password complexity check beyond 8 characters exists.

### T13 — Broken Authentication and Privilege Escalation
- **Threat ID:** T13
- **Threat Name:** Broken Authentication and Privilege Escalation
- **Attacker Scenario:** An attacker sends `{ role: 'ADMIN' }` during registration, edits user role in browser state, or directly calls `GET /api/admin/dashboard` or `GET /api/admin/audit` as an ordinary user.
- **Potential Impact:** Full administrative visibility over users, document metadata, and global audit logs.
- **Security Mitigation:**
  - `POST /api/auth/register` and `POST /api/auth/google` hardcode `role: 'USER'`.
  - `server/src/routes/adminRoutes.js` applies `router.use(requireAuth, requireAdmin)`, checking `req.user.role === 'ADMIN'` loaded directly from MongoDB.
- **Actual Source Code Location:** `server/src/routes/authRoutes.js` (lines 44–50, 138–145), `server/src/middleware/auth.js` (`requireAdmin`), `server/src/routes/adminRoutes.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` (`"Auth & Session: ignores client-supplied role..."` and `"G4..."` testing `/api/admin/dashboard` and `/api/admin/audit` return `403` for ordinary user).
- **Actual Test Result:** **PASS**.
- **Residual Risk:** `server/src/server.js` promotes `process.env.ADMIN_EMAIL` to `ADMIN` on server startup if configured; that environment variable must remain protected in host secrets.

### T14 — CORS and Security Misconfiguration
- **Threat ID:** T14
- **Threat Name:** CORS and Security Misconfiguration
- **Attacker Scenario:** An attacker hosts a site on an unauthorized domain to make credentialed browser requests, or exploits missing security headers / accidental `.env` commits.
- **Potential Impact:** Cross-origin data leaks, clickjacking, or leaked database credentials.
- **Security Mitigation:**
  - `app.js` applies `helmet` and `cors` with an explicit `CORS_ORIGINS` allowlist (`credentials: true`).
  - `.gitignore` excludes `.env`, `server/.env`, and `server/.env.*`.
  - Production cookies enable `secure: true` and `sameSite: 'none'`.
- **Actual Source Code Location:** `server/src/app.js` (`helmet`, `cors`, `trust proxy`), `server/src/middleware/auth.js` (`getCookieOptions`), `.gitignore`.
- **Automated Test Proving the Protection:** **NOT IMPLEMENTED** in `server/tests/security.test.js` for unapproved `Origin` rejection, `Helmet` response headers, or `NODE_ENV=production` cookie flags.
- **Actual Test Result:** **NOT IMPLEMENTED** in automated suite.
- **Residual Risk:** In `server/src/app.js` line 35, `!origin` is allowed (required for server-to-server `curl`/Postman/health checks), so CORS does not replace CSRF protection. Also, `src/services/firebase.js` contains the public Firebase Web client configuration (`apiKey`, `projectId: "trustvalut"`)—which is public client routing metadata by Firebase design, not a secret—while `server/.env` holds the actual `MONGODB_URI` secret (gitignored).

### T15 — Sensitive Information Disclosure
- **Threat ID:** T15
- **Threat Name:** Sensitive Information Disclosure
- **Attacker Scenario:** An attacker inspects API responses, triggers a 500 error, or reads denied audit logs hoping to find password hashes, GridFS file IDs, stack traces, or restricted document titles.
- **Potential Impact:** Exposure of internal infrastructure details, password hashes, or confidential filenames.
- **Security Mitigation:**
  - `User.passwordHash` and `Document.gridFsFileId` are defined with `select: false` and omitted from `toPublicDTO()` / `toSafeDTO()`.
  - Global error handler in `server/src/app.js` returns `"Internal server error."` without stack traces for `500` errors.
  - `auditRoutes.js` and `documentRoutes.js` mask `documentName` and `documentId` on `ACCESS_DENIED` entries for non-owners/non-admins.
- **Actual Source Code Location:** `server/src/models/User.js`, `server/src/models/Document.js`, `server/src/app.js` (lines 77–91), `server/src/routes/auditRoutes.js`, `server/src/routes/documentRoutes.js`.
- **Automated Test Proving the Protection:** `server/tests/security.test.js` (`G1` test verifies `gridFsFileId === undefined` and masked `[Restricted Document]` / `null` on `ACCESS_DENIED`). Password hash omission and `500` stack-trace suppression are verified by code inspection (**NOT IMPLEMENTED** as explicit tests).
- **Actual Test Result:** **PASS** for `gridFsFileId` omission and `ACCESS_DENIED` masking; **NOT IMPLEMENTED** for explicit `passwordHash` / `500` stack-trace assertions.
- **Residual Risk:** Generic HTTP `400` Multer/validation messages return `err.message` when `status < 500`, which is safe by design as long as no internal stack or DB URI is placed in validation errors.

---

## 6. Security Requirements Mapping

| Gate | Requirement | Implementation Location | Test File | Test Case | Actual Result | Remaining Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **G1** | No unauthorised document access | `server/src/middleware/auth.js` (`requireAuth`), `server/src/middleware/authorizeDocument.js` (`authorizeDocument`), `server/src/routes/auditRoutes.js`, `server/src/routes/documentRoutes.js` | `server/tests/security.test.js` | `G1: blocks unauthenticated and unauthorized users from reaching private documents` | **PASS** | Returns `403` on existing unshared IDs vs `404` on non-existent IDs (existence oracle without content leak). |
| **G2** | Immediate revocation | `server/src/routes/documentRoutes.js` (`DELETE /:id/shares/:shareId`, `setNoCacheHeaders`), `server/src/middleware/authorizeDocument.js` | `server/tests/security.test.js` | `G2: revoking a share immediately blocks all paths (metadata, view, download, shared list)` | **PASS** | Cannot recall copies already downloaded to a recipient's local disk prior to revocation. |
| **G3** | Permission enforcement (`VIEW` vs `DOWNLOAD`) | `server/src/middleware/authorizeDocument.js` (`authorizeDocument('DOWNLOAD')`), `server/src/routes/documentRoutes.js` (`/:id/view`, `/:id/download`) | `server/tests/security.test.js` | `G3: enforces VIEW vs DOWNLOAD permission levels strictly on the server` | **PASS** | A `VIEW` user can still take screenshots or inspect browser-fetched view bytes locally. |
| **G4** | Owner-only management | `server/src/middleware/authorizeDocument.js` (`requireDocumentOwner`), `server/src/routes/documentRoutes.js` | `server/tests/security.test.js` | `G4: only owners (or admin) can share, revoke, delete, or view shares; CSRF is enforced` | **PASS** | Admins share management authority per G4; cross-document `shareId` swap lacks a dedicated test case. |
| **G5** | Complete, tamper-evident audit trail | `server/src/models/AuditLog.js`, `server/src/services/auditService.js`, `server/src/routes/auditRoutes.js` | `server/tests/security.test.js` | `G5: records complete hash-chained audit trail, blocks mutation, and detects tampering` | **PASS** | Single-process `writeQueue`; privileged DB admin can rewrite entire chain without an external anchor. |

---

## 7. Security Test Evidence

All automated tests executed via `npm --prefix server test` (`node --test tests/*.test.js` against `mongodb-memory-server` and `supertest`): **7 passed, 0 failed, 0 skipped (20.45s)**.

| Test ID | Threat | Test file | Test case | Result |
| :--- | :--- | :--- | :--- | :--- |
| **ST-01** | T06, T13 | `server/tests/security.test.js` | `Auth & Session: ignores client-supplied role and invalidates session on logout` | **PASS** |
| **ST-02** | T13 | `server/tests/security.test.js` | `Auth: verifies Firebase Google ID token via /api/auth/google and enforces invalid token rejection` | **PASS** |
| **ST-03** | T01, T05, T15 | `server/tests/security.test.js` | `G1: blocks unauthenticated and unauthorized users from reaching private documents` | **PASS** |
| **ST-04** | T03 | `server/tests/security.test.js` | `G3: enforces VIEW vs DOWNLOAD permission levels strictly on the server` | **PASS** |
| **ST-05** | T02 | `server/tests/security.test.js` | `G2: revoking a share immediately blocks all paths (metadata, view, download, shared list)` | **PASS** |
| **ST-06** | T04, T07, T09, T13 | `server/tests/security.test.js` | `G4: only owners (or admin) can share, revoke, delete, or view shares; CSRF is enforced` | **PASS** |
| **ST-07** | T10, T11 | `server/tests/security.test.js` | `G5: records complete hash-chained audit trail, blocks mutation, and detects tampering` | **PASS** |
| **ST-08** | T07 | *(none)* | Mismatched non-empty CSRF token rejection test | **NOT IMPLEMENTED** |
| **ST-09** | T08 | *(none)* | Invalid MIME type, oversized (>15 MB), and disguised file extension tests | **NOT IMPLEMENTED** |
| **ST-10** | T12 | *(none)* | Wrong password `401`, duplicate email `409`, and rate-limit `429` automated tests | **NOT IMPLEMENTED** |
| **ST-11** | T14 | *(none)* | Unapproved CORS origin, Helmet headers, and `NODE_ENV=production` cookie flag tests | **NOT IMPLEMENTED** |
| **ST-12** | T10, T11 | *(none)* | Direct DB audit deletion/reordering, concurrent write burst, and failed-login audit checks | **NOT IMPLEMENTED** |

*(Note: A live end-to-end API script was also executed against `http://localhost:5000` connected to MongoDB Atlas verifying health, registration, login/CSRF, GridFS upload, G1, G3, G2, G5 chain verification, and cleanup. Automated Chrome DevTools UI validation was **NOT VERIFIED** because Chrome remote debugging was unavailable on the host.)*

---

## 8. Residual Risks and Limitations

1. **Already downloaded document copies:** Once a user with `DOWNLOAD` permission retrieves a file, TrustVault cannot delete or expire the copy saved on that user's local device.
2. **Compromised user devices / screenshots:** A legitimate `VIEW` user can still photograph, screenshot, or capture rendered browser content locally.
3. **Database administrator privileges:** Anyone with MongoDB Atlas admin credentials can read `vaultFiles.chunks` directly, alter `User.role`, or rewrite the entire `auditlogs` collection outside Express/Mongoose.
4. **Storage provider compromise:** Because GridFS resides inside MongoDB Atlas without per-file envelope encryption in application code, confidentiality relies on MongoDB Atlas encryption at rest and credential isolation.
5. **Denial-of-service (DoS) attacks:** `express-rate-limit` protects only `/api/auth/login` and `/api/auth/register`; heavy `POST /api/documents/upload` (15 MB buffered in `multer.memoryStorage()`) or repeated `GET /api/audit` full-chain scans could exhaust memory or CPU under high load.
6. **Hash-chain limitations:** The SHA-256 chain detects partial edits, missing sequence numbers, or reordering, but without an external immutable checkpoint (e.g., S3 Object Lock / external timestamping), a full-DB rewrite with recomputed hashes would pass `verifyAuditChain()`.
7. **Backup security:** MongoDB Atlas snapshots contain GridFS files, password hashes, and audit logs; backup access must be restricted via Atlas IAM.
8. **Deployment configuration mistakes:** Setting overly broad `CORS_ORIGINS`, omitting `NODE_ENV=production` (which disables `Secure` cookies), or leaking `MONGODB_URI` breaks transport/session boundaries.
9. **Malware hidden inside valid documents:** TrustVault performs no antivirus/CDR scanning; malicious PDFs or Office macros can be uploaded and shared if allowed by MIME prefix.
10. **Limits of file type detection:** `isAllowedMimeType` validates the HTTP multipart `Content-Type` header (`file.mimetype`), not binary magic bytes, so a renamed executable sent with `text/plain` is accepted by upload filtering.

TrustVault enforces strong server-side controls for **G1–G5**, but **no web application is completely immune** to endpoint compromise, privileged DB access, or the remaining test/hardening gaps listed above.

---

## 9. Security Verification Procedure

Reviewers can reproduce all hard-gate checks using the automated suite or two separate accounts against a running server (`http://localhost:5000`):

### Automated Verification
```bash
npm --prefix server test
```

### Manual Two-Account Verification (`curl` / REST)
Assume **Alice** (`alice@example.com`) and **Bob** (`bob@example.com`) are registered via `POST /api/auth/register`.

1. **Authenticate both users (capturing cookies + CSRF token):**
   ```bash
   curl -i -c alice.cookies -X POST http://localhost:5000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"alice@example.com","password":"Password123!"}'
   # Extract csrfToken from JSON response as ALICE_CSRF

   curl -i -c bob.cookies -X POST http://localhost:5000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"bob@example.com","password":"Password123!"}'
   # Note Bob's user.id (BOB_ID) and csrfToken (BOB_CSRF)
   ```

2. **Private upload & G1 unauthorized access check:**
   ```bash
   curl -s -b alice.cookies -H "X-XSRF-TOKEN: $ALICE_CSRF" \
     -F "file=@./sample.txt" http://localhost:5000/api/documents/upload
   # Note returned document.id (DOC_ID)

   # Bob tries viewing Alice's private document -> expect 403 Forbidden
   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID
   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID/view
   ```

3. **Share with `VIEW` & G3 permission check:**
   ```bash
   curl -s -b alice.cookies -H "Content-Type: application/json" \
     -H "X-XSRF-TOKEN: $ALICE_CSRF" \
     -d "{\"recipientId\":\"$BOB_ID\",\"permission\":\"VIEW\"}" \
     http://localhost:5000/api/documents/$DOC_ID/share
   # Note share.id (SHARE_ID)

   # Bob can view (200), but /download is refused (403)
   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID/view
   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID/download
   ```

4. **Upgrade to `DOWNLOAD` & test download:**
   ```bash
   curl -s -b alice.cookies -H "Content-Type: application/json" \
     -H "X-XSRF-TOKEN: $ALICE_CSRF" \
     -d "{\"recipientId\":\"$BOB_ID\",\"permission\":\"DOWNLOAD\"}" \
     http://localhost:5000/api/documents/$DOC_ID/share

   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID/download
   ```

5. **G4 owner-only check (Bob attempts to share or delete Alice's doc → expect `403`):**
   ```bash
   curl -i -b bob.cookies -H "X-XSRF-TOKEN: $BOB_CSRF" \
     -X DELETE http://localhost:5000/api/documents/$DOC_ID
   ```

6. **G2 immediate revocation test:**
   ```bash
   curl -i -b alice.cookies -H "X-XSRF-TOKEN: $ALICE_CSRF" \
     -X DELETE http://localhost:5000/api/documents/$DOC_ID/shares/$SHARE_ID

   # Immediately retry Bob's previously working view & download URLs -> expect 403
   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID/view
   curl -i -b bob.cookies http://localhost:5000/api/documents/$DOC_ID/download
   ```

7. **G5 audit trail integrity check:**
   ```bash
   curl -s -b alice.cookies http://localhost:5000/api/audit
   # Confirm chainIntegrity.valid === true and entries cannot be deleted:
   curl -i -b alice.cookies -X DELETE http://localhost:5000/api/audit/<EVENT_ID>
   ```

---

## 10. Final Security Assessment

- **Implemented & Verified Controls:**
  - Server-side `Session` authentication (`HttpOnly` cookies, logout revocation, Firebase ID token verification for Google Sign-In) and role enforcement (`USER` default, `requireAdmin`).
  - **G1–G5** core guarantees are implemented in Express middleware/services and **verified passing (7/7)** by `npm --prefix server test` (`server/tests/security.test.js`): private GridFS storage, unauthorized access refusal (`401`/`403`) with masked `ACCESS_DENIED` document metadata, immediate share revocation with `no-store` cache headers, strict `VIEW` vs `DOWNLOAD` enforcement, owner-only share/revoke/delete control with CSRF verification, and SHA-256 hash-chained append-only audit logs with tamper detection.
- **Incomplete Controls / Known Gaps:**
  - Missing magic-byte (`file-type`) inspection and malware scanning on uploads (`multer@^1.4.5-lts.1` deprecation notice also remains).
  - Automated tests do not yet cover mismatched non-empty CSRF tokens, disallowed MIME/oversized uploads, wrong-password/rate-limit enforcement, CORS/Helmet/production cookie flags, or multi-instance audit concurrency.
  - `writeQueue` is single-instance in memory; `verifyAuditChain()` does not use an external immutable anchor.
  - Interactive Chrome UI end-to-end tests could not be run automatically due to missing Chrome remote debugging port.

Because **G1–G5** pass in automated integration tests while the hardening and test-coverage gaps above remain, TrustVault achieves its core hard-gate server-authorisation objectives for a single-node deployment, with recommended follow-up hardening around file signature validation, `multer@2.x` upgrade, and expanded security test coverage.

---

## 11. Source Code Traceability

| Security Control / Mechanism | Repository File | Symbol / Function / Middleware |
| :--- | :--- | :--- |
| Express app, Helmet, CORS, rate limit, error handler | `server/src/app.js` | `createApp`, `authLimiter`, error middleware |
| MongoDB & private GridFS bucket initialization | `server/src/config/db.js` | `connectDatabase`, `getGridFsBucket` |
| User schema & safe DTO | `server/src/models/User.js` | `userSchema`, `toPublicDTO` |
| Server-side sessions & TTL expiry | `server/src/models/Session.js` | `sessionSchema` |
| Document metadata & hidden storage ID | `server/src/models/Document.js` | `documentSchema` (`gridFsFileId`), `toSafeDTO` |
| Share permission & revocation state | `server/src/models/Share.js` | `shareSchema` |
| Append-only audit schema & ORM mutation blocks | `server/src/models/AuditLog.js` | `auditLogSchema`, `blockAuditMutation` |
| Session cookies, CSRF verification, admin guard | `server/src/middleware/auth.js` | `createServerSession`, `clearSessionCookies`, `requireAuth`, `verifyCsrf`, `requireAdmin` |
| Document view/download & owner enforcement | `server/src/middleware/authorizeDocument.js` | `authorizeDocument`, `requireDocumentOwner` |
| Serialized audit writer & SHA-256 chain verifier | `server/src/services/auditService.js` | `computeAuditHash`, `recordAuditEvent`, `verifyAuditChain` |
| Google Firebase ID token signature verification | `server/src/services/firebaseVerify.js` | `verifyFirebaseIdToken` |
| Filename & header sanitization | `server/src/utils/sanitize.js` | `sanitizeFilename`, `buildContentDisposition` |
| Auth routes (register, login, google, logout, profile, password) | `server/src/routes/authRoutes.js` | `createAuthRouter` |
| Document upload, stream, share, revoke, delete | `server/src/routes/documentRoutes.js` | `upload`, `isAllowedMimeType`, `setNoCacheHeaders`, `router` |
| User search for sharing | `server/src/routes/userRoutes.js` | `router.get('/search')` |
| Read-only audit API & denied-entry masking | `server/src/routes/auditRoutes.js` | `router.get('/')` |
| Admin dashboard & global audit API | `server/src/routes/adminRoutes.js` | `router.use(requireAuth, requireAdmin)` |
| Automated G1–G5 integration & security tests | `server/tests/security.test.js` | `TrustVault Security Guarantees (G1 - G5)` suite |
| Frontend credentialed API & in-memory CSRF client | `src/services/api.js` | `api`, `setCsrfToken`, `setUnauthorizedHandler` |
| Frontend auth context & route protection | `src/context/AuthContext.jsx`, `src/components/common/ProtectedRoute.jsx` | `AuthProvider`, `ProtectedRoute` |
