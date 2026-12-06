import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { adminRequestDenied, routeScope } from '../src/lib/adminPermissions.ts';
import { scopeSql } from '../backend/accessV5.ts';
import { requestIp } from '../backend/productionV2.ts';
import { sealCore } from '../backend/v3Vault.ts';
import { digestToken, hashPassword } from '../backend/security.ts';

test('adminRequestDenied and routeScope normalize case & trailing slashes and lock fulfillment to owner', () => {
  const financeAdmin = { role: 'admin', adminPermissions: ['finance'] };
  const messagingAdmin = { role: 'admin', adminPermissions: ['messaging'] };
  assert.equal(routeScope('/api/admin/products/prod-1/fulfillment'), 'owner');
  assert.equal(adminRequestDenied(financeAdmin, '/Api/Admin/Users/', 'GET'), true);
  assert.equal(adminRequestDenied(financeAdmin, '/api/admin/products/prod-1/fulfillment', 'PATCH'), true);
  assert.equal(adminRequestDenied(messagingAdmin, '/api/uploads/file', 'POST'), false);
});

test('scopeSql safely fails closed on non-array input and requestIp checks loopback peer before proxy trust', () => {
  assert.deepEqual(scopeSql('malicious' as any), { sql: '0', args: [] });

  const prevMode = process.env.TRUST_PROXY_MODE;
  try {
    process.env.TRUST_PROXY_MODE = 'loopback';
    // Loopback peer -> trusts X-Forwarded-For
    assert.equal(
      requestIp({
        headers: { 'x-forwarded-for': '203.0.113.55, 10.0.0.1' },
        socket: { remoteAddress: '::ffff:127.0.0.1' },
      }),
      '203.0.113.55'
    );
    // Untrusted non-loopback peer -> ignores forged header
    assert.equal(
      requestIp({
        headers: { 'x-forwarded-for': '203.0.113.55', 'cf-connecting-ip': '203.0.113.55', 'cf-ray': '1a2b-FRA' },
        socket: { remoteAddress: '198.51.100.9' },
      }),
      '198.51.100.9'
    );
  } finally {
    process.env.TRUST_PROXY_MODE = prevMode;
  }
});

test('Live HTTP regression: case bypass, API key secretHash redaction, presence routes, public FAQ redaction & printable cert isolation', async () => {
  const root = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-sec-audit-'));
  const key = crypto.randomBytes(32).toString('hex');
  process.env.DATA_ENCRYPTION_KEY = key;

  for (const f of ['server.ts', 'package.json', 'tsconfig.json']) {
    fs.copyFileSync(path.join(root, f), path.join(temp, f));
  }
  for (const d of ['backend', 'src', 'public', 'scripts', 'dist', 'seed']) {
    if (d === 'public') {
      fs.cpSync(path.join(root, 'public'), path.join(temp, 'public'), { recursive: true });
    } else {
      fs.symlinkSync(path.join(root, d), path.join(temp, d), 'dir');
    }
  }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(temp, 'node_modules'), 'dir');
  fs.mkdirSync(path.join(temp, 'data'), { recursive: true });
  fs.mkdirSync(path.join(temp, 'public', 'uploads'), { recursive: true });
  fs.writeFileSync(path.join(temp, 'public', 'uploads', 'online-sec.pdf'), '%PDF-1.4\n%online\n');
  fs.writeFileSync(path.join(temp, 'public', 'uploads', 'print-sec.pdf'), '%PDF-1.4\n%print\n');

  const ownerTok = crypto.randomBytes(32).toString('hex');
  const finTok = crypto.randomBytes(32).toString('hex');
  const stuTok = crypto.randomBytes(32).toString('hex');
  const msgTok = crypto.randomBytes(32).toString('hex');

  const core = JSON.parse(fs.readFileSync(path.join(root, 'seed/data/db.json'), 'utf-8'));
  core.users = [
    { id: 'u-owner', role: 'superadmin', isStaff: true, name: 'Owner', email: 'o@sec.test', passwordHash: hashPassword('OwnerPass123!') },
    { id: 'u-fin', role: 'admin', isStaff: true, adminPermissions: ['finance'], name: 'Finance', email: 'f@sec.test', passwordHash: hashPassword('FinPass123!') },
    { id: 'u-msg', role: 'admin', isStaff: true, adminPermissions: ['messaging'], name: 'Messaging', email: 'm@sec.test', passwordHash: hashPassword('MsgPass123!') },
    { id: 'u-stu', role: 'student', isStaff: false, name: 'Student', email: 's@sec.test', phone: '09121112233', passwordHash: hashPassword('StuPass123!') },
  ];
  core.sessions = [
    { userId: 'u-owner', tokenHash: digestToken(ownerTok), expiresAt: Date.now() + 600_000, mfaVerifiedAt: Date.now() },
    { userId: 'u-fin', tokenHash: digestToken(finTok), expiresAt: Date.now() + 600_000 },
    { userId: 'u-msg', tokenHash: digestToken(msgTok), expiresAt: Date.now() + 600_000 },
    { userId: 'u-stu', tokenHash: digestToken(stuTok), expiresAt: Date.now() + 600_000 },
  ];
  core.courses = [{ id: 'crs-sec-1', title: 'Security Test Course', priceAmount: 500000 }];
  core.certificates = [
    {
      id: 'cert-sec-1',
      userId: 'u-stu',
      userName: 'Student',
      englishName: 'Student Sec',
      courseId: 'crs-sec-1',
      courseTitle: 'Security Test Course',
      certificateNo: 'BN-SEC-1001',
      verificationCode: 'BN-SEC-1001',
      downloadToken: 'tok-onl-sec-1',
      printDownloadToken: 'tok-prt-sec-1',
      fileUrl: '/uploads/online-sec.pdf',
      printFileUrl: '/uploads/print-sec.pdf',
      issuedAt: new Date().toISOString(),
    },
  ];
  core.eventQuestions = [
    {
      id: 'eq-sec-1',
      eventId: 'crs-sec-1',
      userId: 'u-stu',
      userName: 'Student',
      userEmail: 'private-student@sec.test',
      question: 'سوال علمی عمومی؟',
      answer: 'پاسخ عمومی.',
      isPublicFaq: true,
      status: 'answered',
    },
  ];
  core.tickets = [
    {
      id: 'tkt-sec-1',
      ticketNumber: 'TKT-11111',
      userId: 'u-stu',
      userName: 'Student',
      subject: 'Test',
      status: 'open',
      messages: [],
    },
  ];

  fs.writeFileSync(path.join(temp, 'data/db.json'), JSON.stringify(sealCore(core)));
  fs.copyFileSync(path.join(root, 'seed/data/questions.sqlite'), path.join(temp, 'data/questions.sqlite'));

  const port = 3489;
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: temp,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATA_ENCRYPTION_KEY: key,
      COOKIE_SECURE: 'false',
      SMS_ENABLED: 'false',
      SMS_AUTO_NOTIFICATIONS: 'false',
      EMAIL_LOGIN_REQUIRED: 'false',
      STAFF_ACCOUNTS: '[]',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let logs = '';
  child.stdout.on('data', (d) => (logs += d));
  child.stderr.on('data', (d) => (logs += d));

  try {
    let ok = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base + '/api/health')).ok) {
          ok = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(ok, logs);

    // 1. /api/auth/session returns 200 without 401 when unauthenticated, and hydrates with token
    const anonSession = await fetch(base + '/api/auth/session');
    assert.equal(anonSession.status, 200);
    assert.equal((await anonSession.json()).authenticated, false);

    // 2. Mixed-case & trailing-slash guard + secretHash stripping on /api/bot/api-keys
    const finMixed = await fetch(base + '/Api/Bot/Api-Keys/', {
      headers: { Authorization: `Bearer ${finTok}` },
    });
    assert.equal(finMixed.status, 403);

    const createdKey = await (
      await fetch(base + '/api/bot/api-keys', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'AuditKey' }),
      })
    ).json();
    assert.equal('secretHash' in createdKey.keyRecord, false);
    const keyList = await (
      await fetch(base + '/api/bot/api-keys', { headers: { Authorization: `Bearer ${ownerTok}` } })
    ).json();
    assert.equal('secretHash' in keyList[0], false);

    // 3. Presence routes respond 200 (never 404 before catch-all)
    const hb = await fetch(base + '/api/admin/presence/heartbeat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${finTok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '/admin', activeTab: 'overview' }),
    });
    assert.equal(hb.status, 200);

    // 4. Messaging-only admin upload allowed only for purpose=admin-chat
    const deniedUpload = await fetch(base + '/api/uploads/file?name=x.png&purpose=square-cover', {
      method: 'POST',
      headers: { Authorization: `Bearer ${msgTok}`, 'Content-Type': 'application/octet-stream' },
      body: Buffer.from([1, 2, 3]),
    });
    assert.equal(deniedUpload.status, 403);

    // 5. Public event FAQ redacts userEmail & userId from anonymous callers
    const publicFaq = await (await fetch(base + '/api/events/crs-sec-1/questions')).json();
    assert.equal(publicFaq.length, 1);
    assert.equal('userEmail' in publicFaq[0], false);
    assert.equal('userId' in publicFaq[0], false);

    // 6. Ticket status validates allowed enum
    const badStatus = await fetch(base + '/api/admin/tickets/tkt-sec-1/status', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerTok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'hacked_status' }),
    });
    assert.equal(badStatus.status, 400);

    // 7. Student /api/user/certificates strips printFileUrl & printDownloadToken, and /uploads + download isolate printable PDF
    const stuCerts = await (
      await fetch(base + '/api/user/certificates', { headers: { Authorization: `Bearer ${stuTok}` } })
    ).json();
    assert.equal(stuCerts.length, 1);
    assert.equal('printFileUrl' in stuCerts[0], false);
    assert.equal('printDownloadToken' in stuCerts[0], false);

    const stuPrintDownloadDenied = await fetch(base + '/api/certificates/download/BN-SEC-1001?variant=print&token=tok-onl-sec-1', {
      headers: { Authorization: `Bearer ${stuTok}` },
    });
    assert.equal(stuPrintDownloadDenied.status, 403);

    const printDownloadOk = await fetch(base + '/api/certificates/download/BN-SEC-1001?variant=print&token=tok-prt-sec-1');
    assert.equal(printDownloadOk.status, 200);
    assert.equal((await printDownloadOk.text()).startsWith('%PDF-'), true);

    const rawUploadBlocked = await fetch(base + '/uploads/print-sec.pdf');
    assert.equal(rawUploadBlocked.status, 403);

    // 8. Non-finite/malformed collectionScopes safely rejected or bounded
    const qs = await fetch(base + '/api/questions?collectionScopes=invalid_string');
    assert.equal(qs.status, 200);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 250));
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
