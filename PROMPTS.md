# TrustVault AI Engineering Log (`PROMPTS.md`)

An honest, chronological record of prompts, AI outputs, real issues identified during review, corrections applied, and tests actually executed while building TrustVault.

---

## 1. Frontend Auth, Storage Hygiene & Honest Pending States (2026-12-07)
- **Commit:** [`01d682d`](https://github.com/pavanvarmat/TrustVault/commit/01d682d) (`feat(frontend): add TrustVault landing page, auth pages, and Firebase Google Sign-In`)
- **Task:** Scaffold the React + Vite frontend with a SaaS landing page, registration/login flows, and session-based Axios configuration.
- **AI output:** Generated initial auth page structures and public landing sections (`Navbar.jsx`, `LandingPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `api.js`). Standard AI auth templates frequently default to storing JWTs in `localStorage` and rendering functional-looking "Forgot Password" or "Contact" forms without a backend route.
- **Issue identified:**
  1. Storing session tokens or secrets in `localStorage` exposes accounts to XSS token theft.
  2. Including a Password Reset or Contact form that shows a fake success message without a backend endpoint violates functional honesty.
- **Correction:**
  - Configured `src/services/api.js` with `withCredentials: true` and CSRF header forwarding so sessions reside exclusively in server-issued `HttpOnly` cookies.
  - Restricted `localStorage` usage solely to optional email pre-fill (`trustvault_remembered_email`).
  - Built `src/pages/Auth/ForgotPasswordPage.jsx` and the `#contact` card to explicitly state that those endpoints are pending backend integration.
- **Testing:** `npm run build` compiled cleanly with zero errors; Vite dev server returned HTTP `200` on `/`, `/login`, `/register`, `/forgot-password`, `/privacy-policy`, and `/terms-of-service`.

---

## 2. Google Sign-In vs Server-Side Authorisation (2026-12-08)
- **Commits:** [`01d682d`](https://github.com/pavanvarmat/TrustVault/commit/01d682d) → tightened in [`2a9972e`](https://github.com/pavanvarmat/TrustVault/commit/2a9972e) & [`aa9f5a4`](https://github.com/pavanvarmat/TrustVault/commit/aa9f5a4)
- **Task:** Integrate Sign-In with Google (`firebase/auth` for project `trustvalut`) while enforcing G1–G4 access control on the backend.
- **AI output:** Initial `AuthContext.jsx` authenticated with `signInWithPopup` on the client and fell back to `mapFirebaseUser(firebaseUser)` whenever `/api/auth/google` was unreachable or unimplemented.
- **Issue identified:** Client-only Firebase authentication cannot establish an `HttpOnly` server session cookie on the Express API. Allowing a fallback client-only login lets a user reach `/dashboard` without a backend session, causing subsequent document/sharing calls to fail or encouraging insecure trust of client headers.
- **Correction:**
  - Implemented `POST /api/auth/google` in `server/src/routes/authRoutes.js` and `server/src/services/firebaseVerify.js` to cryptographically verify Firebase ID tokens against Google's public x509 certificates (`aud: "trustvalut"`, `iss: "https://securetoken.google.com/trustvalut"`) and issue a MongoDB-backed `Session` + `HttpOnly` cookie.
  - Updated `src/context/AuthContext.jsx` (`aa9f5a4`) so `loginWithGoogle()` fails closed if the backend session exchange fails.
- **Testing:** `server/tests/security.test.js` (*"Auth: verifies Firebase Google ID token via /api/auth/google and enforces invalid token rejection"*) verified forged tokens return `401` and valid verified tokens issue a working `/api/auth/me` session (`200`).

---

## 3. Document Security (2026-12-08)
- **Commits:** [`2a9972e`](https://github.com/pavanvarmat/TrustVault/commit/2a9972e), [`2344fd5`](https://github.com/pavanvarmat/TrustVault/commit/2344fd5)
- **Task:** Private uploads and server-side access control (**G1**, **G4**).
- **AI output:** Implemented `POST /api/documents/upload`, `GET /api/documents/:id`, `GET /api/documents/:id/view`, `GET /api/documents/:id/download`, and `DELETE /api/documents/:id` in `server/src/routes/documentRoutes.js` backed by MongoDB GridFS (`vaultFiles` bucket) and `server/src/middleware/authorizeDocument.js`. Also recorded `ACCESS_DENIED` audit events with `documentId` and `documentName`.
- **Issue identified:**
  1. During initial design, typical file-upload patterns write to a local `uploads/` folder or expose signed URLs—both of which risk ephemeral disk loss on Render and direct URL access bypassing backend checks.
  2. During our G1–G5 security review (`2344fd5`), we discovered an indirect information leak: when an unauthorized user probed an unshared document ID and received `403 Forbidden`, their own `GET /api/audit` and `GET /api/documents/dashboard` responses returned the `ACCESS_DENIED` entry containing the target document's real `documentName` and `documentId`.
  3. Cross-origin deployments (Vercel frontend + Render backend) isolate `document.cookie`, preventing Axios from reading `XSRF-TOKEN` to send `X-XSRF-TOKEN`.
- **Correction:**
  - Stored files privately in MongoDB **GridFS**, marked `gridFsFileId` as `select: false` in `server/src/models/Document.js`, sanitized filenames via `server/src/utils/sanitize.js`, and enforced `authorizeDocument()` and `requireDocumentOwner()` on every route.
  - Masked `documentName` (`'[Restricted Document]'`) and `documentId` (`null`) on `ACCESS_DENIED` entries in `server/src/routes/auditRoutes.js` and `server/src/routes/documentRoutes.js` whenever the caller is neither an `ADMIN` nor the document owner.
  - Returned the session-bound `csrfToken` in `/api/auth/login`, `/api/auth/google`, and `/api/auth/me` JSON payloads and cached it in JS memory (`setCsrfToken` in `src/services/api.js`) for Axios mutation headers.
- **Testing:**
  - `npm --prefix server test` (`server/tests/security.test.js`): Passed (`7/7` tests). Confirmed unauthenticated (`401`) and unauthorized (`403`) access is blocked across metadata, `/view`, `/download`, and `/audit`; confirmed path-traversal filenames (`../../etc/passwd.txt`) sanitize to `passwd.txt`; confirmed `bobAgent` receives `[Restricted Document]` and `documentId: null` in both `/api/audit` and `/api/documents/dashboard`.
  - Live MongoDB Atlas E2E check against `http://localhost:5000`: Confirmed real GridFS upload (`201`) and `403` refusal on unshared `/view`.

---

## 4. Sharing and Revocation (2026-12-08)
- **Commit:** [`2a9972e`](https://github.com/pavanvarmat/TrustVault/commit/2a9972e) (`feat(server): implement Express + MongoDB GridFS backend and G1-G5 security tests`)
- **Task:** Implement `VIEW` and `DOWNLOAD` permissions and immediate revocation (**G2**, **G3**, **G4**).
- **AI output:** Created `Share` model (`server/src/models/Share.js`) with `{ documentId, recipientId, permission: 'VIEW' | 'DOWNLOAD', status: 'ACTIVE' | 'REVOKED' }` and share/revoke endpoints in `server/src/routes/documentRoutes.js`.
- **Issue identified:**
  1. Hiding the Download button in `DocumentTable.jsx` or `DocumentDetailsPage.jsx` does not stop a `VIEW`-only user from calling `GET /api/documents/:id/download` directly.
  2. Browser or intermediary caching on `/view` or `/download` responses can keep a file accessible briefly after revocation.
  3. A recipient or attacker naming a valid `shareId` under a different `documentId` (`DELETE /api/documents/:otherDocId/shares/:shareId`) could cause cross-document share tampering if `shareId` were queried alone.
- **Correction:**
  - Enforced `authorizeDocument('DOWNLOAD')` on `/download` so `VIEW` recipients always receive `403 Forbidden` on the server regardless of UI state.
  - Added `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, private`, `Pragma: no-cache`, and `Expires: 0` headers on both `/view` and `/download` streams.
  - Scoped share revocation (`DELETE /api/documents/:id/shares/:shareId`) by `{ _id: shareId, documentId: req.document._id }` inside `requireDocumentOwner`, ensuring only the document's owner (or admin) can share, list shares, revoke, or delete.
- **Testing:**
  - `server/tests/security.test.js` (*G3* and *G2* and *G4*): Verified `VIEW` share gets `200` on `/view` (with `Cache-Control: no-store`) and `403` on `/download`; verified revoking an active `DOWNLOAD` share immediately makes `/api/documents/:id`, `/view`, and `/download` return `403` and removes the file from `/api/documents/shared`; verified non-owner `bobAgent` receives `403` on `POST /share`, `GET /shares`, `DELETE /shares/:shareId`, and `DELETE /documents/:id`.
  - Live MongoDB Atlas E2E check confirmed `VIEW=200`, `DOWNLOAD=403`, and post-revoke `/view=403`.

---

## 5. Audit Trail (2026-12-08)
- **Commits:** [`2a9972e`](https://github.com/pavanvarmat/TrustVault/commit/2a9972e), [`2344fd5`](https://github.com/pavanvarmat/TrustVault/commit/2344fd5)
- **Task:** Implement append-only, hash-chained audit records (**G5**).
- **AI output:** Built `AuditLog` (`server/src/models/AuditLog.js`), `recordAuditEvent` / `verifyAuditChain` (`server/src/services/auditService.js`), and read-only `GET /api/audit` (`server/src/routes/auditRoutes.js`).
- **Issue identified:**
  1. Concurrent requests computing `sequence = latest.sequence + 1` and `prevHash = latest.entryHash` at the same time collide on the unique `sequence` index and break the SHA-256 hash chain.
  2. Standard Mongoose models allow `.updateOne()` / `.deleteOne()` calls if invoked anywhere in code.
  3. Without verification on read, silent out-of-band DB edits would go unnoticed.
- **Correction:**
  - Serialized all audit writes through an async promise queue (`writeQueue` in `server/src/services/auditService.js`) so each entry atomically chains `prevHash` → `entryHash = SHA-256(...)` in strict `sequence` order.
  - Registered Mongoose `pre` hooks on `AuditLog` blocking `updateOne`, `updateMany`, `findOneAndUpdate`, `replaceOne`, `deleteOne`, `deleteMany`, `findOneAndDelete`, and `findOneAndRemove`; exposed zero `PUT`/`PATCH`/`DELETE` routes.
  - Implemented `verifyAuditChain()` to recompute every entry's SHA-256 hash on read and return `chainIntegrity: { valid, checkedCount, brokenAtSequence }` plus per-row `integrityVerified` flags.
- **Testing:**
  - `server/tests/security.test.js` (*G5*): Verified `REGISTER`, `LOGIN`, `UPLOAD`, `SHARE`, `VIEW`, `DOWNLOAD`, and `REVOKE` all write verified entries (`chainIntegrity.valid === true`); verified HTTP `DELETE`/`PATCH` return `404`; verified Mongoose `AuditLog.updateOne` and `AuditLog.deleteOne` reject with `/append-only/i`; verified raw MongoDB tampering (`collection('auditlogs').updateOne({ sequence: 2 }, ...)`) triggers `chainIntegrity.valid === false` and `brokenAtSequence === 2`.
  - Live MongoDB Atlas E2E check verified `chainIntegrity.valid === true` across 11 entries.

---

## 6. Same-Origin Cookie Proxy & Production Deployment Hardening (2026-12-09)
- **Commit:** [`eb4bc34`](https://github.com/pavanvarmat/TrustVault/commit/eb4bc34) (`fix(auth): proxy /api via Vercel for first-party cookies and set COOP allow-popups`)
- **Task:** Deploy the React frontend on Vercel (`https://trustvault-src.vercel.app`) talking to the Express backend on Render (`https://trustvault-api-jqq0.onrender.com`).
- **AI output:** Configured `VITE_API_BASE_URL=https://trustvault-api-jqq0.onrender.com` directly on Vercel with `SameSite=None; Secure` cookies on Render.
- **Issue identified:** Because `vercel.app` and `onrender.com` are different sites, Chrome blocked third-party cookies (`sec-fetch-storage-access: none`), so `GET /api/documents/dashboard` immediately after `POST /api/auth/login` was sent without the `trustvault_sid` cookie (`401`) and bounced users back to `/login`. Additionally, strict COOP blocked Firebase's popup `window.closed` check.
- **Correction:**
  - Added a `/api/:path*` → `https://trustvault-api-jqq0.onrender.com/api/:path*` rewrite and `Cross-Origin-Opener-Policy: same-origin-allow-popups` in `vercel.json`, and updated `src/services/api.js` to use same-origin `/api` in production so `HttpOnly` session cookies are stored as first-party cookies.
- **Testing:** Verified live on `https://trustvault-src.vercel.app`: browser registration (`201`), login (`200`), persistent dashboard (`200`), audit hash-chain rendering (`200`), logout (`200`), plus live `/api` proxy upload (`201`), G1 (`403`), `VIEW` (`200`), G3 `/download` refusal (`403`), immediate revoke (`200`), G2 post-revoke refusal (`403`), and owner delete (`200`).

---

## 7. Hardening `VIEW`-Only Image & PDF Previews Against Right-Click Saving (2026-12-09)
- **Commits:** [`3757c10`](https://github.com/pavanvarmat/TrustVault/commit/3757c10), [`3bb5c90`](https://github.com/pavanvarmat/TrustVault/commit/3bb5c90), [`5e53fb2`](https://github.com/pavanvarmat/TrustVault/commit/5e53fb2) → PDF canvas viewer commit
- **Task:** Prevent `VIEW`-only recipients (and Authorized Document Preview users) from right-clicking and saving shared images or PDFs via browser `"Save image as..."` / `"Save as..."`.
- **AI output:** `DocumentDetailsPage.jsx` originally rendered images via `<img />` and PDFs via `<iframe src={blobUrl#toolbar=0}>`.
- **Issue identified:**
  1. Rendering a raw `<img>` allowed right-click `"Save image as..."` and drag-to-desktop.
  2. Even after disabling `contextmenu` on `DocumentDetailsPage`, Chrome's built-in PDF viewer extension inside `<iframe src="blob:...">` runs in an isolated extension frame (`chrome-extension://...`) whose right-click events never bubble to the parent page—still showing `"Save as..."` and `"Print..."`.
- **Correction:**
  - Created `src/components/documents/ProtectedImageViewer.jsx` and `src/components/documents/ProtectedPdfViewer.jsx` (`pdfjs-dist`) to render both images and multi-page PDFs onto HTML5 `<canvas>` elements stamped with a diagonal viewer-email watermark (`TRUSTVAULT VIEW ONLY • <user.email>`) for `VIEW`-only recipients, covered by transparent anti-contextmenu/drag shields.
  - Updated `src/pages/Documents/DocumentDetailsPage.jsx` and `src/pages/WorkspacePages.css` to block `contextmenu` page-wide during document viewing, intercept `Ctrl+S`/`Ctrl+P`/`Ctrl+U`, and hide `.is-view-only` previews in `@media print`.
  - Documented honestly in `THREATS.md` (`T03`) that UI hardening stops casual right-click/save actions while OS screenshots and DevTools network inspection remain inherent to any browser-rendered view.
- **Testing:** `npm run build` compiled cleanly (`9.70s`, emitting `pdf.worker.min` bundle); `npm --prefix server test` passed `7/7`.

---

## 8. Developer Reflection

- **What I learned during development:**
  - UI permission hiding (`canDownload`, owner-only buttons) is purely UX—every guarantee (**G1–G5**) depends entirely on server middleware resolving identity from the server session and validating live database state on every request.
  - File storage security is broken if files ever sit at a static URL or long-lived signed link; streaming private GridFS blobs through an authenticated, `no-store` Express route makes immediate revocation deterministic.
  - Cross-origin deployment (Vercel + Render) introduces real cookie and CSRF subtleties (`SameSite=None; Secure`, `trust proxy`, and in-memory CSRF token delivery) that do not appear on `localhost`.

- **Which AI-generated suggestions I changed:**
  - Removed client-side Firebase fallback authentication in `AuthContext.jsx` so every session must be verified by the Express backend.
  - Replaced standard `document.cookie`-only CSRF reliance with server-returned in-memory CSRF tokens so mutations work across separate frontend/backend origins.
  - Replaced static placeholder Contact/Forgot Password forms with honest pending-integration notices.
  - Upgraded mobile tables (`DocumentTable.jsx`) to render stacked `DocumentCard` layouts below `768px` instead of relying only on horizontal scroll.

- **Which security decisions I made myself:**
  - Chose MongoDB GridFS private streaming over local disk or public/signed storage URLs so **G1** and **G2** hold without ephemeral disk loss.
  - Chose MongoDB-backed `Session` records with explicit `revokedAt` timestamps instead of stateless JWTs alone so `POST /api/auth/logout` and password changes revoke sessions immediately.
  - Chose SHA-256 hash chaining with serialized writes and Mongoose mutation hooks for **G5**.

- **Which vulnerabilities I discovered:**
  - `ACCESS_DENIED` audit entries initially exposed the target document's real `documentName` and `documentId` back to the denied probe caller via `GET /api/audit` and `GET /api/documents/dashboard`; fixed in commit `2344fd5` by masking restricted document metadata for non-owners/non-admins.
  - `VIEW`-only image previews rendered via a standard `<img>` tag allowed recipients to right-click → *"Save image as..."*; mitigated with `ProtectedImageViewer.jsx` (`<canvas>` + viewer watermark + overlay + `#toolbar=0`), while documenting inherent browser screenshot/DevTools limitations honestly.
  - `npm install` flagged `multer@1.4.5-lts.2` deprecation warnings (recorded as a known maintenance item to upgrade to `multer@2.x`).

- **How I verified the final implementation:**
  - Executed `npm run build` for the Vite production bundle (`0` errors).
  - Executed `npm --prefix server test` (`node --test tests/*.test.js` using `supertest` and `mongodb-memory-server`): **7/7** security tests passed (`0` failed, `0` skipped).
  - Executed a live end-to-end HTTP script against `http://localhost:5000` connected to MongoDB Atlas (`cluster0.h7bbya8.mongodb.net`), confirming health, registration, login/CSRF, GridFS upload, **G1**, **G2**, **G3**, **G5** hash-chain verification, document deletion, and logout.
  - Verified all 15 SPA routes return HTTP `200` on `http://localhost:5173`. *(Note: Automated Chrome DevTools browser validation could not connect because Chrome remote debugging was not active on the machine, so interactive UI testing is performed manually in the browser.)*
