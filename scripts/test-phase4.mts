import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import express from 'express'
import { smsConfig } from '../backend/smsTransport.ts'
import { registerSms } from '../backend/sms.ts'
import {
  buildRecoveryEmail,
  emailTransportConfig,
  registerAuthV5,
} from '../backend/authV5.ts'
import { registerEventsCenterV5 } from '../backend/eventsCenterV5.ts'
import { FullBackups } from '../backend/backups.ts'
import { QuestionStore } from '../backend/questionStore.ts'
import { openCore } from '../backend/v3Vault.ts'
import { hashPassword } from '../backend/security.ts'

const exec = promisify(execFile)

async function withServer(app: express.Express, fn: (base: string) => Promise<void>) {
  const srv = await new Promise<any>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const addr = srv.address() as { port: number }
  try {
    await fn(`http://127.0.0.1:${addr.port}`)
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()))
  }
}

async function solveCaptcha(base: string) {
  const res = await fetch(`${base}/api/auth/captcha`)
  assert.equal(res.status, 200)
  const data = await res.json()
  const svg = Buffer.from(String(data.image).replace(/^data:image\/svg\+xml;base64,/, ''), 'base64').toString('utf8')
  const digits = Array.from(svg.matchAll(/<text[^>]*>(\d)<\/text>/g)).map((m) => m[1]).join('')
  assert.equal(digits.length, 5)
  return { captchaId: data.id, captcha: digits }
}

const noopRateLimiter = () => (_req: any, _res: any, next: any) => next()

// ============================================================================
// 1. MeliPayamak SMS Diagnostics, Opt-Out Enforcement & Authorized Test SMS
// ============================================================================

test('Phase 4 SMS: smsConfig diagnostics identify missing env vars without leaking secrets', () => {
  const disabled = smsConfig({
    SMS_ENABLED: 'false',
    MELIPAYAMAK_MODE: 'advanced',
  })
  assert.equal(disabled.enabled, false)
  assert.equal(disabled.smsEnabledFlag, false)
  assert.ok(disabled.missingVars.includes('SMS_ENABLED'))
  assert.ok(disabled.missingVars.includes('MELIPAYAMAK_API_KEY'))
  assert.ok(disabled.missingVars.includes('MELIPAYAMAK_FROM'))
  assert.equal(disabled.diagnostics.hasApiKey, false)
  assert.equal(disabled.diagnostics.hasFromLine, false)

  const sharedPartial = smsConfig({
    SMS_ENABLED: 'true',
    MELIPAYAMAK_MODE: 'shared',
    MELIPAYAMAK_API_KEY: 'super-secret-key-999',
    MELIPAYAMAK_BODY_ID: '12345',
    MELIPAYAMAK_PATTERN_ARGS: '["{message}","{siteUrl}"]',
  })
  assert.equal(sharedPartial.enabled, false)
  assert.deepEqual(sharedPartial.missingVars, ['SMS_SITE_URL'])
  assert.equal(sharedPartial.diagnostics.hasApiKey, true)
  assert.equal(sharedPartial.diagnostics.hasBodyId, true)
  assert.equal(sharedPartial.diagnostics.hasTemplateArgs, true)
  assert.equal(sharedPartial.diagnostics.hasSiteUrl, false)
})

test('Phase 4 SMS: manual send enforces smsOptOut and authorized test-sms validates confirmation & idempotency', async () => {
  const db: any = {
    users: [
      { id: 'u1', name: 'کاربر فعال', phone: '09121112233', smsOptOut: false },
      { id: 'u2', name: 'کاربر منصرف', phone: '09124445566', smsOptOut: true },
    ],
    courses: [{ id: 'c1', title: 'کارگاه ژنتیک' }],
    orders: [
      { userId: 'u1', serviceId: 'c1', status: 'تأیید و پرداخت شد' },
      { userId: 'u2', serviceId: 'c1', status: 'تأیید و پرداخت شد' },
    ],
    notifications: [],
    dispatchedMessages: [],
    messageRequests: [],
  }
  const sentPayloads: any[] = []
  const fakeFetch = async (url: string, init: any) => {
    sentPayloads.push({ url, body: JSON.parse(String(init?.body || '{}')) })
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ recIds: [777111], status: 'ارسال موفق بود' }),
    }
  }
  const env = {
    SMS_ENABLED: 'true',
    SMS_AUTO_NOTIFICATIONS: 'false',
    MELIPAYAMAK_MODE: 'advanced',
    MELIPAYAMAK_API_KEY: 'secret-token-never-expose',
    MELIPAYAMAK_FROM: '5000400112233',
  }

  const app = express()
  app.use(express.json())
  registerSms(app, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    getAuthUser: () => ({ id: 'admin1', name: 'مدیر ارشد', role: 'superadmin' }),
    env,
    fetcher: fakeFetch as any,
  })

  await withServer(app, async (base) => {
    // 1. Status endpoint must not leak API key or pattern details
    const statusRes = await fetch(`${base}/api/admin/messages/status`)
    assert.equal(statusRes.status, 200)
    assert.equal(statusRes.headers.get('cache-control'), 'no-store')
    const statusBody = await statusRes.json()
    assert.equal(statusBody.enabled, true)
    assert.deepEqual(statusBody.missingVars, [])
    assert.equal(JSON.stringify(statusBody).includes('secret-token-never-expose'), false)

    // 2. Manual send with channel='both' must skip opted-out user from SMS, but still send in-app notification
    const sendRes = await fetch(`${base}/api/admin/messages/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipientType: 'all',
        channel: 'both',
        content: 'جلسه فردا ساعت ۱۰ برگزار می‌شود.',
        confirmSms: true,
        requestId: 'req-optout-check-0001',
      }),
    })
    assert.equal(sendRes.status, 200)
    const sendBody = await sendRes.json()
    assert.equal(sendBody.record.deliveredCount, 2)
    assert.equal(sendBody.record.recipientCount, 1)
    assert.equal(sendBody.record.optOutSkippedCount, 1)
    assert.equal(sentPayloads.length, 1)
    assert.deepEqual(sentPayloads[0].body.to, ['09121112233'])

    // 3. Test SMS requires confirmSms=true
    const noConfirm = await fetch(`${base}/api/admin/messages/test-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '09129998877',
        content: 'پیام تست بایونوا',
        confirmSms: false,
        requestId: 'req-test-sms-00001',
      }),
    })
    assert.equal(noConfirm.status, 400)

    // 4. Test SMS rejects invalid phone
    const badPhone = await fetch(`${base}/api/admin/messages/test-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '12345',
        content: 'پیام تست بایونوا',
        confirmSms: true,
        requestId: 'req-test-sms-00002',
      }),
    })
    assert.equal(badPhone.status, 400)

    // 5. Test SMS rejects overly long message (> 2 segments)
    const tooLong = await fetch(`${base}/api/admin/messages/test-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '09129998877',
        content: 'تست '.repeat(50),
        confirmSms: true,
        requestId: 'req-test-sms-00003',
      }),
    })
    assert.equal(tooLong.status, 400)

    // 6. Valid test SMS succeeds and masks phone in log, and replay is idempotent
    const okTest = await fetch(`${base}/api/admin/messages/test-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '09129998877',
        content: 'تست اتصال پیامک بایونوا',
        confirmSms: true,
        requestId: 'req-test-sms-ok-0001',
      }),
    })
    assert.equal(okTest.status, 200)
    const okBody = await okTest.json()
    assert.equal(okBody.record.isTest, true)
    assert.equal(okBody.record.status, 'accepted')
    assert.ok(okBody.record.recipientName.includes('0912***877'))
    assert.equal(sentPayloads.length, 2)

    const replay = await fetch(`${base}/api/admin/messages/test-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '09129998877',
        content: 'تست اتصال پیامک بایونوا',
        confirmSms: true,
        requestId: 'req-test-sms-ok-0001',
      }),
    })
    assert.equal(replay.status, 200)
    assert.equal(sentPayloads.length, 2) // Idempotency prevented duplicate send
  })
})

// ============================================================================
// 2. Email Password Recovery Template, Anti-Enumeration, Lockout & Reset
// ============================================================================

test('Phase 4 Email: emailTransportConfig & buildRecoveryEmail produce Persian BioNOVA HTML + text', () => {
  const unconfigured = emailTransportConfig({})
  assert.equal(unconfigured.configured, false)
  assert.equal(unconfigured.transport, 'none')
  assert.equal(unconfigured.emailLoginRequired, false)

  const smtp = emailTransportConfig({
    EMAIL_FROM: 'BioNOVA <no-reply@bionova.ir>',
    SMTP_HOST: 'smtp.bionova.ir',
    SMTP_PORT: '587',
    SMTP_USER: 'mailer',
    SMTP_PASSWORD: 'super-secret-smtp-password',
  })
  assert.equal(smtp.configured, true)
  assert.equal(smtp.transport, 'smtp')
  assert.equal(smtp.emailLoginRequired, false)

  const tpl = buildRecoveryEmail('482910', 'reset')
  assert.ok(tpl.subject.includes('بایونوا'))
  assert.ok(tpl.text.includes('482910'))
  assert.ok(tpl.text.includes('۱۰ دقیقه'))
  assert.ok(tpl.text.includes('شرکت آینده‌سازان زیست‌پژوه'))
  assert.ok(tpl.html.includes('dir="rtl"'))
  assert.ok(tpl.html.includes('482910'))
  assert.ok(tpl.html.includes('اگر شما درخواست بازیابی رمز عبور را ثبت نکرده‌اید'))
})

test('Phase 4 Email: forgot-password prevents account enumeration, enforces 5-attempt lockout, revokes sessions, and exposes safe admin status', async () => {
  const db: any = {
    users: [
      {
        id: 'user-1',
        name: 'سارا آزمون',
        email: 'sara@example.ir',
        role: 'student',
        passwordHash: hashPassword('OldPassword1!'),
      },
    ],
    sessions: [
      { token: 'old-session-tok-1', userId: 'user-1', createdAt: new Date().toISOString() },
    ],
  }

  // Sub-test A: Unconfigured transport returns uniform 503 for BOTH existing and non-existing email
  const appUnconfigured = express()
  appUnconfigured.use(express.json())
  appUnconfigured.use((req: any, _res, next) => {
    if (req.headers['x-role']) req.user = { id: 'adm', role: String(req.headers['x-role']) }
    next()
  })
  registerAuthV5(appUnconfigured, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    rateLimiter: noopRateLimiter,
    env: {},
  })

  await withServer(appUnconfigured, async (base) => {
    const cap1 = await solveCaptcha(base)
    const rExist = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sara@example.ir', ...cap1 }),
    })
    const cap2 = await solveCaptcha(base)
    const rMissing = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.ir', ...cap2 }),
    })
    assert.equal(rExist.status, 503)
    assert.equal(rMissing.status, 503)
    assert.deepEqual(await rExist.json(), await rMissing.json())

    // Non-superadmin blocked from email-status
    const forbidden = await fetch(`${base}/api/admin/security/email-status`, {
      headers: { 'x-role': 'admin' },
    })
    assert.equal(forbidden.status, 403)

    // Superadmin receives safe diagnostics
    const okStatus = await fetch(`${base}/api/admin/security/email-status`, {
      headers: { 'x-role': 'superadmin' },
    })
    assert.equal(okStatus.status, 200)
    assert.equal(okStatus.headers.get('cache-control'), 'no-store')
    const statusJson = await okStatus.json()
    assert.equal(statusJson.configured, false)
    assert.equal(statusJson.emailLoginRequired, false)
  })

  // Sub-test B: Configured transport returns uniform 200, locks after 5 wrong codes, resets password & revokes sessions
  const delivered: Array<{ to: string; code: string; purpose: string }> = []
  const appConfigured = express()
  appConfigured.use(express.json())
  registerAuthV5(appConfigured, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    rateLimiter: noopRateLimiter,
    env: {
      EMAIL_FROM: 'BioNOVA <no-reply@bionova.ir>',
      SMTP_HOST: 'smtp.example.ir',
      SMTP_PORT: '587',
      SMTP_USER: 'mailer',
      SMTP_PASSWORD: 'hidden-secret-password',
    },
    deliver: async (to: string, code: string, purpose: string) => {
      delivered.push({ to, code, purpose })
    },
  })

  await withServer(appConfigured, async (base) => {
    const cap1 = await solveCaptcha(base)
    const rMissing = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.ir', ...cap1 }),
    })
    const cap2 = await solveCaptcha(base)
    const rExist = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sara@example.ir', ...cap2 }),
    })
    assert.equal(rMissing.status, 200)
    assert.equal(rExist.status, 200)
    assert.deepEqual(await rMissing.json(), await rExist.json())
    assert.equal(delivered.length, 1)
    assert.equal(delivered[0].to, 'sara@example.ir')
    assert.equal(delivered[0].purpose, 'reset')
    const validCode = delivered[0].code
    assert.match(validCode, /^\d{6}$/)

    // 5 wrong attempts invalidate the challenge immediately
    for (let i = 0; i < 5; i++) {
      const bad = await fetch(`${base}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'sara@example.ir',
          code: '000000',
          password: 'NewStrongPassword9!',
        }),
      })
      assert.equal(bad.status, 400)
    }

    // Even the previously valid code must now fail because the challenge was deleted on 5th failed attempt
    const locked = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara@example.ir',
        code: validCode,
        password: 'NewStrongPassword9!',
      }),
    })
    assert.equal(locked.status, 400)

    // Request a fresh code and succeed
    const cap3 = await solveCaptcha(base)
    const fresh = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sara@example.ir', ...cap3 }),
    })
    assert.equal(fresh.status, 200)
    assert.equal(delivered.length, 2)
    const freshCode = delivered[1].code

    const resetOk = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara@example.ir',
        code: freshCode,
        password: 'NewStrongPassword9!',
      }),
    })
    assert.equal(resetOk.status, 200)
    assert.equal(db.sessions.length, 0) // Active sessions revoked

    // Replay of the same code must fail
    const replay = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara@example.ir',
        code: freshCode,
        password: 'AnotherPassword9!',
      }),
    })
    assert.equal(replay.status, 400)
  })
})

// ============================================================================
// 3. Security Control: Unsafe URL Scheme Rejection in Event Details
// ============================================================================

test('Phase 4 Security: PATCH /api/admin/events/:id/details rejects javascript: and data: URLs', async () => {
  const db: any = {
    courses: [
      {
        id: 'ev-1',
        title: 'وبینار زیست‌فناوری',
        deliveryMode: 'online',
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        onlineAccessUrl: '',
      },
    ],
    registrations: [],
    attendanceRecords: [],
    attendanceSessions: [],
    certificates: [],
    resources: [],
    users: [],
  }

  const app = express()
  app.use(express.json())
  registerEventsCenterV5(app, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    getAuthUser: () => ({ id: 'adm1', name: 'مدیر ارشد', role: 'superadmin' }),
    addAuditLog: () => {},
  })

  await withServer(app, async (base) => {
    const jsRes = await fetch(`${base}/api/admin/events/ev-1/details`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ onlineAccessUrl: 'javascript:alert(1)' }),
    })
    assert.equal(jsRes.status, 400)

    const dataRes = await fetch(`${base}/api/admin/events/ev-1/details`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ onlineAccessUrl: 'data:text/html,<script>alert(1)</script>' }),
    })
    assert.equal(dataRes.status, 400)

    const okRes = await fetch(`${base}/api/admin/events/ev-1/details`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ onlineAccessUrl: 'https://meet.bionova.ir/room-1' }),
    })
    assert.equal(okRes.status, 200)
    assert.equal(db.courses[0].onlineAccessUrl, 'https://meet.bionova.ir/room-1')
  })
})

// ============================================================================
// 4. Disposable Full Backup & Restore Integrity Verification
// ============================================================================

test('Phase 4 Reliability: FullBackups creates valid encrypted archive that restores cleanly without active sessions', async () => {
  const prevKey = process.env.DATA_ENCRYPTION_KEY
  const testKey = crypto.randomBytes(32).toString('hex')
  process.env.DATA_ENCRYPTION_KEY = testKey

  const srcRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-p4-src-'))
  const restoreRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-p4-restore-'))
  let store: QuestionStore | null = null
  let restoredStore: QuestionStore | null = null

  try {
    fs.mkdirSync(path.join(srcRoot, 'data'), { recursive: true })
    fs.mkdirSync(path.join(srcRoot, 'public/uploads'), { recursive: true })
    fs.writeFileSync(
      path.join(srcRoot, 'public/uploads/sample-proof.txt'),
      'bionova-upload-integrity-check',
      'utf8',
    )

    store = new QuestionStore(path.join(srcRoot, 'data/questions.sqlite'))
    store.save(
      {
        q: 'سؤال تست پشتیبان‌گیری کامل بایونوا برای بررسی یکپارچگی پایگاه‌داده چیست؟',
        options: ['گزینه اول', 'گزینه دوم', 'گزینه سوم', 'گزینه چهارم'],
        answer: 1,
        explanation: 'این سؤال برای تست بازیابی پشتیبان ایجاد شده و درستی ذخیره‌سازی SQLite را تأیید می‌کند.',
        optionExplanations: [
          'تحلیل گزینه اول برای تست بازیابی.',
          'تحلیل گزینه دوم به‌عنوان پاسخ صحیح.',
          'تحلیل گزینه سوم برای تست بازیابی.',
          'تحلیل گزینه چهارم برای تست بازیابی.',
        ],
        departments: ['nursing'],
        bodySystems: ['fundamentals'],
        difficulty: 'easy',
        reference: 'منبع آزمون یکپارچگی پشتیبان بایونوا',
        published: true,
      },
      'phase4-test',
    )

    const sampleCore = {
      users: [{ id: 'u-restore-1', name: 'دکتر مریم رضایی', role: 'student' }],
      courses: [{ id: 'c-restore-1', title: 'کارگاه زیست‌فناوری' }],
      sessions: [{ token: 'sensitive-active-session-token', userId: 'u-restore-1' }],
      auditLogs: [{ id: 'aud-1', action: 'test.backup', at: new Date().toISOString() }],
    }

    const backups = new FullBackups(srcRoot, () => structuredClone(sampleCore), store.db)
    const created = await backups.create()
    assert.ok(fs.existsSync(created.path))
    assert.ok(backups.list().some((b) => b.name === created.name))

    // Extract into clean disposable restore directory
    await exec('tar', ['-xzf', created.path, '-C', restoreRoot])

    // Verify manifest
    const manifest = JSON.parse(
      fs.readFileSync(path.join(restoreRoot, 'BACKUP-MANIFEST.json'), 'utf8'),
    )
    assert.equal(manifest.format, 'bionova-full-backup')

    // Decrypt restored db.json and verify data integrity + session stripping
    const sealed = JSON.parse(
      fs.readFileSync(path.join(restoreRoot, 'runtime/data/db.json'), 'utf8'),
    )
    assert.equal(sealed.encryptedV3, true)
    const restoredCore = openCore(sealed)
    assert.deepEqual(restoredCore.sessions, [])
    assert.equal(restoredCore.users.length, 1)
    assert.equal(restoredCore.users[0].id, 'u-restore-1')
    assert.equal(restoredCore.courses[0].id, 'c-restore-1')
    assert.equal(restoredCore.auditLogs.length, 1)

    // Open restored SQLite question bank and verify question survived
    restoredStore = new QuestionStore(path.join(restoreRoot, 'runtime/data/questions.sqlite'))
    const restoredList = restoredStore.all()
    assert.equal(restoredList.length, 1)
    assert.ok(restoredList[0].q.includes('پشتیبان‌گیری کامل بایونوا'))

    // Verify uploaded file survived
    const uploadText = fs.readFileSync(
      path.join(restoreRoot, 'runtime/uploads/sample-proof.txt'),
      'utf8',
    )
    assert.equal(uploadText, 'bionova-upload-integrity-check')
  } finally {
    try {
      store?.db.close()
    } catch {}
    try {
      restoredStore?.db.close()
    } catch {}
    if (prevKey === undefined) delete process.env.DATA_ENCRYPTION_KEY
    else process.env.DATA_ENCRYPTION_KEY = prevKey
    fs.rmSync(srcRoot, { recursive: true, force: true })
    fs.rmSync(restoreRoot, { recursive: true, force: true })
  }
})
