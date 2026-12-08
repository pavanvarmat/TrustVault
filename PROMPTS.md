# TrustVault AI Engineering Log (`PROMPTS.md`)

An honest, chronological record of prompts, AI outputs, flaws caught during review, and the fixes implemented while building TrustVault.

---

## Entry 1 — 2026-12-07 — Landing Page, Auth Forms & Storage Hygiene
- **Commit:** `01d682d` (`feat(frontend): add TrustVault landing page, auth pages, and Firebase Google Sign-In`)
- **What I asked for:** Scaffold the TrustVault React + Vite frontend with a SaaS landing page, registration/login flows, and Axios session integration.
- **What the AI produced:** Initial auth scaffolding concepts commonly default to storing JWTs in `localStorage`, plus a generic "Forgot Password" / "Contact Us" UI that looks interactive without a backend endpoint.
- **What was wrong with it:**
  1. Storing session tokens or JWTs in `localStorage` exposes credentials to any XSS vulnerability, violating our security requirements.
  2. Rendering a functional-looking Contact form or Password Reset form with no backend endpoint creates misleading non-functional UI.
- **What I did instead:**
  - Configured Axios (`src/services/api.js`) with `withCredentials: true` and CSRF token header forwarding so sessions live only in server-issued `HttpOnly` cookies.
  - Restricted `localStorage` usage strictly to optional email pre-fill (`trustvault_remembered_email`), never storing passwords or session identifiers.
  - Built `ForgotPasswordPage.jsx` and the Landing `#contact` block to explicitly state when an endpoint is pending backend integration instead of faking success.

---

## Entry 2 — 2026-12-08 — Firebase Google Sign-In vs Server-Side Authorisation (Access Control)
- **Commit:** `01d682d` (client integration) → updated in Express backend auth commit
- **What I asked for:** Add Sign-In with Google using the `trustvalut` Firebase Web SDK configuration while keeping server-side access control intact.
- **What the AI produced:** A client-side `signInWithPopup` integration in `AuthContext.jsx` that allowed falling back to the client Firebase user object when the backend `/api/auth/google` endpoint did not exist yet.
- **What was wrong with it:** Client-only Firebase state cannot satisfy **G1–G4** when accessing protected documents on the Express API: the backend cannot trust a client-supplied email or UID header, and without a server-issued session cookie, document/share endpoints cannot verify who is calling.
- **What I did instead:**
  - Designed `POST /api/auth/google` on the Express backend to cryptographically verify the Firebase ID token's signature, issuer (`https://securetoken.google.com/trustvalut`), and audience (`trustvalut`) against Google's official x509 certificates before finding/creating the user in MongoDB and issuing the exact same server-side `HttpOnly` session cookie + CSRF token as password login.
  - Made the frontend fail closed for document APIs unless a valid server session exists.

---

*(Additional entries will be appended as we implement and test the Express authorization middleware, GridFS private streaming, immediate revocation, and tamper-evident audit hash chain.)*
