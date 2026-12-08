# TRUSTVAULT

**Your Documents. Your Control. Your Security.**

TrustVault is a full-stack secure document-sharing application designed around strict server-side authorisation, private-by-default file storage in MongoDB GridFS, immediate access revocation, and a cryptographic SHA-256 hash-chained audit trail.

---

## Architecture

- **Frontend:** React.js, Vite, JavaScript, React Router DOM, Axios (`withCredentials: true`), Lucide React, Custom CSS, Firebase Google Sign-In.
- **Backend (`server/`):** Node.js, Express, Mongoose, MongoDB **GridFS** (private binary storage — no public URLs or exposed paths), `bcryptjs`, `helmet`, `express-rate-limit`, `multer`, server-side MongoDB `Session` + CSRF validation.
- **Security & Documentation:**
  - [THREATS.md](./THREATS.md) — Threat model covering **G1–G5** and mapped tests.
  - [PROMPTS.md](./PROMPTS.md) — Dated AI engineering log with flaws identified and fixes applied.

---

## Local Setup

### 1. Backend (`server/`)

```bash
cd server
cp .env.example .env
# Edit .env with your MONGODB_URI (local MongoDB or MongoDB Atlas)
npm install
npm run dev
```

### 2. Frontend (root)

```bash
cp .env.example .env
# Ensure VITE_API_BASE_URL=http://localhost:5000
npm install
npm run dev
```

---

## Automated Security Tests (G1–G5)

Runs end-to-end HTTP + MongoDB GridFS tests against `server/tests/security.test.js`:

```bash
npm --prefix server test
```

Verified guarantees:
- **G1:** Unauthorised / unauthenticated access to unshared documents is refused (`401`/`403`).
- **G2:** Revoking a share immediately refuses subsequent metadata, `/view`, and `/download` requests.
- **G3:** `VIEW`-only recipients can preview inline but are refused (`403`) on `/download`.
- **G4:** Non-owners cannot share, inspect shares, revoke, or delete another user's document (`403`).
- **G5:** Every security event writes an append-only SHA-256 hash-chained audit record; HTTP/ORM mutations are blocked and direct DB tampering is detected.

---

## Deployment Guide (Free Tier)

1. **Database:** Create a free **MongoDB Atlas** cluster (M0) and copy the `MONGODB_URI`.
2. **Backend (Render):** Create a Web Service pointing to `server/` (or use `render.yaml`), set `NODE_ENV=production`, `MONGODB_URI`, `FIREBASE_PROJECT_ID=trustvalut`, and `CORS_ORIGINS=https://your-frontend.vercel.app`.
3. **Frontend (Vercel / Netlify):** Deploy the repository root (`./`, framework `Vite`, `npm run build`, output `dist`, SPA rewrites configured in `vercel.json`), set `VITE_API_BASE_URL=https://your-backend.onrender.com`, and add your deployed frontend domain to **Firebase Console → Authentication → Settings → Authorized domains**.
