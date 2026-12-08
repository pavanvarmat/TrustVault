# TrustVault AI Engineering Log (`PROMPTS.md`)

An honest, chronological record of prompts, AI outputs, flaws caught during review, and the fixes implemented while building TrustVault.

---

## Entry 1 — 2026-12-07 — Landing Page, Auth Forms & Storage Hygiene
- **Commit:** `01d682d` (`feat(frontend): add TrustVault landing page, auth pages, and Firebase Google Sign-In`)
- **What I asked for:** Scaffold the TrustVault React + Vite frontend with a SaaS landing page, registration/login flows, and Axios session integration.
- **What the AI produced:** Initial auth scaffolding concepts commonly default to storing JWTs in `localStorage`, plus generic "Forgot Password" and "Contact Us" forms that appear functional without a backend endpoint.
- **What was wrong with it:**
  1. Storing session tokens or JWTs in `localStorage` exposes credentials to any XSS vulnerability.
  2. Rendering a functional-looking Contact or Password Reset form with no backend endpoint creates misleading non-functional UI.
- **What I did instead:**
  - Configured Axios (`src/services/api.js`) with `withCredentials: true` and CSRF token header forwarding so sessions live only in server-issued `HttpOnly` cookies.
  - Restricted `localStorage` usage strictly to optional email pre-fill (`trustvault_remembered_email`), never storing passwords or session identifiers.
  - Built `ForgotPasswordPage.jsx` and the Landing `#contact` block to explicitly indicate pending backend integration rather than simulating success.

---

## Entry 2 — 2026-12-08 — Firebase Google Sign-In vs Server-Side Authorisation (Access Control)
- **Commit:** `01d682d` → tightened in `2a9972e` & `aa9f5a4`
- **What I asked for:** Add Sign-In with Google using the `trustvalut` Firebase Web SDK configuration while keeping server-side access control intact.
- **What the AI produced:** An initial `AuthContext.jsx` implementation that fell back to trusting the client-side Firebase `user` object when the Express `/api/auth/google` endpoint was unavailable.
- **What was wrong with it:** Client-only Firebase state cannot satisfy **G1–G4** on protected backend resources: the server cannot trust a client-supplied email or UID header, and without a server-issued session cookie, document and sharing endpoints cannot verify who is calling.
- **What I did instead:**
  - Implemented `POST /api/auth/google` (`server/src/routes/authRoutes.js`) to cryptographically verify the Firebase ID token signature, `aud` (`trustvalut`), and `iss` (`https://securetoken.google.com/trustvalut`) against Google's official x509 public keys (`server/src/services/firebaseVerify.js`) before issuing a real MongoDB-backed `HttpOnly` session cookie.
  - Updated `AuthContext.jsx` (`aa9f5a4`) so Google Sign-In fails closed if a server session cannot be established.

---

## Entry 3 — 2026-12-08 — Private File Storage, Streaming & Immediate Revocation (G1, G2, G3)
- **Commit:** `2a9972e` (`feat(server): implement Express + MongoDB GridFS backend and G1-G5 security tests`)
- **What I asked for:** Build document upload, viewing, downloading, and sharing with immediate revocation on Express + MongoDB.
- **What the AI produced:** Standard file-upload examples often write files to a local `uploads/` folder, serve them via `express.static('/uploads')`, or issue pre-signed storage URLs with expiration windows.
- **What was wrong with it:**
  1. Static `/uploads` routes or pre-signed storage URLs bypass per-request server authorisation (**G1**) and remain accessible after the owner revokes access (**G2**).
  2. Local disk storage on free cloud hosts (such as Render) is wiped on container restart or redeploy.
- **What I did instead:**
  - Stored uploaded binaries privately in **MongoDB GridFS** (`vaultFiles` bucket) and excluded `gridFsFileId` from all document DTOs (`Document.js`, `select: false`).
  - Enforced `authorizeDocument('VIEW')` and `authorizeDocument('DOWNLOAD')` (`server/src/middleware/authorizeDocument.js`) on every metadata, `/view`, and `/download` request, checking live `Share.status === 'ACTIVE'` in MongoDB and sending `Cache-Control: no-store, no-cache, must-revalidate, private`.
  - Proved immediate revocation and `VIEW`-vs-`DOWNLOAD` enforcement in `server/tests/security.test.js`.

---

## Entry 4 — 2026-12-08 — Tamper-Evident Audit Trail & Concurrent Writes (G5)
- **Commit:** `2a9972e` (`feat(server): implement Express + MongoDB GridFS backend and G1-G5 security tests`)
- **What I asked for:** Implement an append-only, tamper-evident audit log covering `REGISTER`, `LOGIN`, `LOGOUT`, `UPLOAD`, `SHARE`, `REVOKE`, `VIEW`, `DOWNLOAD`, `DELETE`, and `ACCESS_DENIED`.
- **What the AI produced:** A naive `AuditLog.create(...)` helper reading the latest record concurrently without locking, alongside standard Mongoose CRUD patterns.
- **What was wrong with it:**
  1. Concurrent requests reading the latest `sequence` simultaneously trigger duplicate sequence collisions and break the `prevHash` → `entryHash` chain.
  2. Standard Mongoose schemas allow `updateOne` / `deleteMany` calls unless explicitly blocked.
- **What I did instead:**
  - Serialized audit writes through an in-process async mutex queue (`recordAuditEvent` in `server/src/services/auditService.js`) and added Mongoose `pre` hooks on `AuditLog` (`server/src/models/AuditLog.js`) blocking all update and delete operations.
  - Added `verifyAuditChain()` to recompute every SHA-256 hash on read and proved in `server/tests/security.test.js` that direct raw-collection tampering is detected immediately (`chainIntegrity.valid === false`).

---

## Entry 5 — 2026-12-08 — Cross-Origin CSRF Token Delivery & UI Permission Hygiene
- **Commit:** `aa9f5a4` (`feat(frontend): add Dashboard, Documents, Sharing, Audit History, Profile, and Admin modules`)
- **What I asked for:** Connect the React frontend (`Vercel`) to the Express backend (`Render`) with CSRF protection on mutations (`POST`, `DELETE`, `PATCH`).
- **What the AI produced:** Axios `xsrfCookieName: 'XSRF-TOKEN'` configuration relying solely on `document.cookie` to forward `X-XSRF-TOKEN`.
- **What was wrong with it:** When the frontend and backend are deployed on separate origins (e.g., `vercel.app` and `onrender.com`), the browser isolates `document.cookie` by origin, so Axios cannot read a backend cookie to copy it into `X-XSRF-TOKEN`—causing legitimate uploads, shares, and revocations to fail with `403`.
- **What I did instead:**
  - Returned the session-bound `csrfToken` in `/api/auth/login`, `/api/auth/google`, and `/api/auth/me` JSON payloads and cached it strictly in JS memory (`setCsrfToken` in `src/services/api.js`, never `localStorage`) so the Axios request interceptor always attaches `X-XSRF-TOKEN` across both local and cross-origin deployments.

---

## Entry 6 — 2026-12-08 — Preventing Document Name Metadata Leaks in Denied Audit Entries (G1 & G5)
- **Commit:** *(security audit hardening commit)*
- **What I asked for:** Audit all backend routes against G1–G5 to ensure an unauthorized user cannot learn anything about unshared documents by probing document IDs.
- **What the AI produced:** `authorizeDocument` recorded `ACCESS_DENIED` audit entries with `documentId` and `documentName`, and both `GET /api/audit` and `GET /api/documents/dashboard` returned all events where `actorId === req.user._id` verbatim.
- **What was wrong with it:** If an attacker guesses a valid document ID, receives `403 Forbidden`, and then queries their own `GET /api/audit` or `GET /api/documents/dashboard`, the returned `ACCESS_DENIED` entry leaked the secret document's `documentName` and `documentId`.
- **What I did instead:**
  - Masked `documentName` (`'[Restricted Document]'`) and `documentId` (`null`) on `ACCESS_DENIED` entries whenever the caller is neither an `ADMIN` nor the document's owner (`server/src/routes/auditRoutes.js` and `server/src/routes/documentRoutes.js`), while preserving full metadata for the document owner and admin.
  - Added regression assertions in `server/tests/security.test.js` proving an intruder's audit log and dashboard never disclose the target filename.
