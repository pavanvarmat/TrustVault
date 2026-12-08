import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import AuditLog from '../src/models/AuditLog.js';

let mongod;
let app;

function extractCookieValue(setCookieHeaders = [], name) {
  for (const header of setCookieHeaders) {
    if (header.startsWith(`${name}=`)) {
      return header.split(';')[0].split('=')[1];
    }
  }
  return '';
}

async function registerAndLogin(agent, { fullName, email, password, extra = {} }) {
  const regRes = await request(app)
    .post('/api/auth/register')
    .send({ fullName, email, password, ...extra });
  assert.equal(regRes.status, 201);

  const loginRes = await agent.post('/api/auth/login').send({ email, password });
  assert.equal(loginRes.status, 200);

  const csrfToken =
    loginRes.body.csrfToken ||
    extractCookieValue(loginRes.headers['set-cookie'], 'XSRF-TOKEN');

  return {
    user: loginRes.body.user,
    csrfToken,
    cookies: loginRes.headers['set-cookie'],
  };
}

describe('TrustVault Security Guarantees (G1 - G5)', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());

    app = createApp({
      firebaseVerifier: async (idToken) => {
        if (idToken === 'valid-google-token') {
          return {
            sub: 'firebase-uid-123',
            email: 'google.user@example.com',
            name: 'Google Tester',
            email_verified: true,
            picture: 'https://example.com/avatar.png',
          };
        }
        throw new Error('Invalid token');
      },
    });
  });

  after(async () => {
    await disconnectDatabase();
    if (mongod) {
      await mongod.stop();
    }
  });

  beforeEach(async () => {
    const collections = mongoose.connection.collections;
    for (const name of Object.keys(collections)) {
      await collections[name].deleteMany({});
    }
  });

  it('Auth & Session: ignores client-supplied role and invalidates session on logout', async () => {
    const agent = request.agent(app);
    const { user, csrfToken } = await registerAndLogin(agent, {
      fullName: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
      extra: { role: 'ADMIN' },
    });

    assert.equal(user.role, 'USER', 'Client-supplied ADMIN role must be ignored');

    const meBefore = await agent.get('/api/auth/me');
    assert.equal(meBefore.status, 200);

    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('X-XSRF-TOKEN', csrfToken);
    assert.equal(logoutRes.status, 200);

    const meAfter = await agent.get('/api/auth/me');
    assert.equal(meAfter.status, 401, 'Session must be rejected immediately after logout');
  });

  it('Auth: verifies Firebase Google ID token via /api/auth/google and enforces invalid token rejection', async () => {
    const badRes = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'forged-token' });
    assert.equal(badRes.status, 401);

    const agent = request.agent(app);
    const goodRes = await agent
      .post('/api/auth/google')
      .send({ idToken: 'valid-google-token' });
    assert.equal(goodRes.status, 200);
    assert.equal(goodRes.body.user.email, 'google.user@example.com');

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.authProvider, 'google');
  });

  it('G1: blocks unauthenticated and unauthorized users from reaching private documents', async () => {
    const aliceAgent = request.agent(app);
    const bobAgent = request.agent(app);

    const alice = await registerAndLogin(aliceAgent, {
      fullName: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    await registerAndLogin(bobAgent, {
      fullName: 'Bob Intruder',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const uploadRes = await aliceAgent
      .post('/api/documents/upload')
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .attach('file', Buffer.from('Top secret contract'), {
        filename: 'secret.txt',
        contentType: 'text/plain',
      });

    assert.equal(uploadRes.status, 201);
    const docId = uploadRes.body.document.id;
    assert.equal(uploadRes.body.document.gridFsFileId, undefined);

    // Unauthenticated access refused
    const unauthRes = await request(app).get(`/api/documents/${docId}`);
    assert.equal(unauthRes.status, 401);

    // Ordinary user Bob cannot view metadata, stream view, download, or read doc audit
    assert.equal((await bobAgent.get(`/api/documents/${docId}`)).status, 403);
    assert.equal((await bobAgent.get(`/api/documents/${docId}/view`)).status, 403);
    assert.equal((await bobAgent.get(`/api/documents/${docId}/download`)).status, 403);
    assert.equal((await bobAgent.get(`/api/documents/${docId}/audit`)).status, 403);

    // Non-existent / malformed ID returns 404
    assert.equal((await bobAgent.get('/api/documents/not-a-valid-id')).status, 404);

    // Bob's own audit log & dashboard must NOT leak Alice's private document name on ACCESS_DENIED
    const bobAudit = await bobAgent.get('/api/audit');
    assert.equal(bobAudit.status, 200);
    const deniedEntries = bobAudit.body.events.filter((e) => e.action === 'ACCESS_DENIED');
    assert.ok(deniedEntries.length >= 1);
    for (const entry of deniedEntries) {
      assert.equal(entry.documentName, '[Restricted Document]');
      assert.equal(entry.documentId, null);
    }

    const bobDash = await bobAgent.get('/api/documents/dashboard');
    assert.equal(bobDash.status, 200);
    for (const entry of bobDash.body.recentAuditEvents.filter((e) => e.action === 'ACCESS_DENIED')) {
      assert.equal(entry.documentName, '[Restricted Document]');
    }
  });

  it('G3: enforces VIEW vs DOWNLOAD permission levels strictly on the server', async () => {
    const aliceAgent = request.agent(app);
    const bobAgent = request.agent(app);

    const alice = await registerAndLogin(aliceAgent, {
      fullName: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    const bob = await registerAndLogin(bobAgent, {
      fullName: 'Bob Viewer',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const uploadRes = await aliceAgent
      .post('/api/documents/upload')
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .attach('file', Buffer.from('Read-only board memo'), {
        filename: 'memo.txt',
        contentType: 'text/plain',
      });
    const docId = uploadRes.body.document.id;

    // Share as VIEW only
    const shareRes = await aliceAgent
      .post(`/api/documents/${docId}/share`)
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .send({ recipientId: bob.user.id, permission: 'VIEW' });
    assert.equal(shareRes.status, 201);

    // Bob can view metadata and inline content
    const metaRes = await bobAgent.get(`/api/documents/${docId}`);
    assert.equal(metaRes.status, 200);
    assert.equal(metaRes.body.document.permission, 'VIEW');

    const viewRes = await bobAgent.get(`/api/documents/${docId}/view`);
    assert.equal(viewRes.status, 200);
    assert.match(viewRes.headers['cache-control'], /no-store/);
    assert.equal(viewRes.text, 'Read-only board memo');

    // Bob is refused when calling /download directly
    const dlRes = await bobAgent.get(`/api/documents/${docId}/download`);
    assert.equal(dlRes.status, 403);
  });

  it('G2: revoking a share immediately blocks all paths (metadata, view, download, shared list)', async () => {
    const aliceAgent = request.agent(app);
    const bobAgent = request.agent(app);

    const alice = await registerAndLogin(aliceAgent, {
      fullName: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    const bob = await registerAndLogin(bobAgent, {
      fullName: 'Bob Collaborator',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const uploadRes = await aliceAgent
      .post('/api/documents/upload')
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .attach('file', Buffer.from('Financial Q4 report'), {
        filename: 'q4.txt',
        contentType: 'text/plain',
      });
    const docId = uploadRes.body.document.id;

    const shareRes = await aliceAgent
      .post(`/api/documents/${docId}/share`)
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .send({ recipientId: bob.user.id, permission: 'DOWNLOAD' });
    assert.equal(shareRes.status, 201);
    const shareId = shareRes.body.share.id;

    // Bob can download before revocation
    const dlBefore = await bobAgent.get(`/api/documents/${docId}/download`);
    assert.equal(dlBefore.status, 200);

    // Alice revokes access
    const revokeRes = await aliceAgent
      .delete(`/api/documents/${docId}/shares/${shareId}`)
      .set('X-XSRF-TOKEN', alice.csrfToken);
    assert.equal(revokeRes.status, 200);

    // Every path fails immediately for Bob
    assert.equal((await bobAgent.get(`/api/documents/${docId}`)).status, 403);
    assert.equal((await bobAgent.get(`/api/documents/${docId}/view`)).status, 403);
    assert.equal((await bobAgent.get(`/api/documents/${docId}/download`)).status, 403);

    const sharedList = await bobAgent.get('/api/documents/shared');
    assert.equal(sharedList.status, 200);
    assert.equal(sharedList.body.documents.length, 0);
  });

  it('G4: only owners (or admin) can share, revoke, delete, or view shares; CSRF is enforced', async () => {
    const aliceAgent = request.agent(app);
    const bobAgent = request.agent(app);
    const carolAgent = request.agent(app);

    const alice = await registerAndLogin(aliceAgent, {
      fullName: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    const bob = await registerAndLogin(bobAgent, {
      fullName: 'Bob Recipient',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    const carol = await registerAndLogin(carolAgent, {
      fullName: 'Carol Outsider',
      email: 'carol@example.com',
      password: 'Password123!',
    });

    const uploadRes = await aliceAgent
      .post('/api/documents/upload')
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .attach('file', Buffer.from('Owner asset'), {
        filename: '../../etc/passwd.txt',
        contentType: 'text/plain',
      });
    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.document.name, 'passwd.txt', 'Path traversal filename must be sanitized');
    const docId = uploadRes.body.document.id;

    // Missing CSRF token is rejected
    const noCsrfShare = await aliceAgent
      .post(`/api/documents/${docId}/share`)
      .send({ recipientId: bob.user.id, permission: 'DOWNLOAD' });
    assert.equal(noCsrfShare.status, 403);

    // Alice shares with Bob as DOWNLOAD
    const shareRes = await aliceAgent
      .post(`/api/documents/${docId}/share`)
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .send({ recipientId: bob.user.id, permission: 'DOWNLOAD' });
    assert.equal(shareRes.status, 201);
    const shareId = shareRes.body.share.id;

    // Bob (recipient) cannot re-share, inspect share list, revoke, or delete Alice's document
    assert.equal(
      (
        await bobAgent
          .post(`/api/documents/${docId}/share`)
          .set('X-XSRF-TOKEN', bob.csrfToken)
          .send({ recipientId: carol.user.id, permission: 'VIEW' })
      ).status,
      403
    );
    assert.equal((await bobAgent.get(`/api/documents/${docId}/shares`)).status, 403);
    assert.equal(
      (
        await bobAgent
          .delete(`/api/documents/${docId}/shares/${shareId}`)
          .set('X-XSRF-TOKEN', bob.csrfToken)
      ).status,
      403
    );
    assert.equal(
      (
        await bobAgent
          .delete(`/api/documents/${docId}`)
          .set('X-XSRF-TOKEN', bob.csrfToken)
      ).status,
      403
    );

    // Non-admin cannot access /api/admin/*
    assert.equal((await bobAgent.get('/api/admin/dashboard')).status, 403);
    assert.equal((await bobAgent.get('/api/admin/audit')).status, 403);
  });

  it('G5: records complete hash-chained audit trail, blocks mutation, and detects tampering', async () => {
    const aliceAgent = request.agent(app);
    const bobAgent = request.agent(app);

    const alice = await registerAndLogin(aliceAgent, {
      fullName: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    const bob = await registerAndLogin(bobAgent, {
      fullName: 'Bob Recipient',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const uploadRes = await aliceAgent
      .post('/api/documents/upload')
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .attach('file', Buffer.from('Audit verified file'), {
        filename: 'audit.txt',
        contentType: 'text/plain',
      });
    const docId = uploadRes.body.document.id;

    const shareRes = await aliceAgent
      .post(`/api/documents/${docId}/share`)
      .set('X-XSRF-TOKEN', alice.csrfToken)
      .send({ recipientId: bob.user.id, permission: 'DOWNLOAD' });
    const shareId = shareRes.body.share.id;

    await bobAgent.get(`/api/documents/${docId}/view`);
    await bobAgent.get(`/api/documents/${docId}/download`);
    await aliceAgent
      .delete(`/api/documents/${docId}/shares/${shareId}`)
      .set('X-XSRF-TOKEN', alice.csrfToken);

    const auditRes = await aliceAgent.get('/api/audit');
    assert.equal(auditRes.status, 200);
    assert.equal(auditRes.body.chainIntegrity.valid, true);

    const actions = auditRes.body.events.map((e) => e.action);
    for (const expected of ['REGISTER', 'LOGIN', 'UPLOAD', 'SHARE', 'VIEW', 'DOWNLOAD', 'REVOKE']) {
      assert.ok(actions.includes(expected), `Audit trail missing ${expected}`);
    }
    assert.ok(auditRes.body.events.every((e) => e.integrityVerified === true));

    // HTTP mutation routes do not exist
    const firstId = auditRes.body.events[0].id;
    assert.equal((await aliceAgent.delete(`/api/audit/${firstId}`)).status, 404);
    assert.equal((await aliceAgent.patch(`/api/audit/${firstId}`)).status, 404);

    // Mongoose ORM mutation is blocked
    await assert.rejects(
      () => AuditLog.updateOne({ _id: firstId }, { $set: { action: 'LOGIN' } }),
      /append-only/i
    );
    await assert.rejects(
      () => AuditLog.deleteOne({ _id: firstId }),
      /append-only/i
    );

    // Direct raw MongoDB tampering breaks the hash chain and is detected
    await mongoose.connection.db
      .collection('auditlogs')
      .updateOne({ sequence: 2 }, { $set: { action: 'DELETE' } });

    const tamperedRes = await aliceAgent.get('/api/audit');
    assert.equal(tamperedRes.status, 200);
    assert.equal(tamperedRes.body.chainIntegrity.valid, false);
    assert.equal(tamperedRes.body.chainIntegrity.brokenAtSequence, 2);
  });
});
