import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'
import WebSocket from 'ws'
import {
  BoundedRateLimiter,
  SystemLogger,
  generateRequestId,
  redactSecrets,
  registerSystemLogsRoutes,
  sanitizeObjectKeys,
} from '../backend/systemLogger.ts'
import { hashPassword, verifyPasswordConstantTime } from '../backend/security.ts'
import { registerAuthV5 } from '../backend/authV5.ts'
import { QuestionStore } from '../backend/questionStore.ts'
import { isPublicHost } from '../backend/integrationsConfig.ts'
import { buildUnifiedTaxonomy, registerPlatformV3 } from '../backend/platformV3.ts'
import { registerAdminPresence } from '../backend/adminPresence.ts'

async function startHarness(register: (app: any) => void) {
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  app.use((req: any, _res: any, next: any) => {
    if (req.body && typeof req.body === 'object') sanitizeObjectKeys(req.body)
    if (req.query && typeof req.query === 'object') sanitizeObjectKeys(req.query)
    next()
  })
  register(app)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const port = (server.address() as any).port
  return { server, base: `http://127.0.0.1:${port}` }
}

test('Security breach: prototype pollution payloads are stripped and Object.prototype stays clean', () => {
  const hostile = JSON.parse(
    '{"name":"safe","__proto__":{"polluted":true},"constructor":{"prototype":{"admin":true}},"nested":{"prototype":{"x":1},"ok":42}}'
  )
  sanitizeObjectKeys(hostile)
  assert.equal(({} as any).polluted, undefined)
  assert.equal(({} as any).admin, undefined)
  assert.equal(Object.prototype.hasOwnProperty.call(hostile, '__proto__'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(hostile, 'constructor'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(hostile.nested, 'prototype'), false)
  assert.equal(hostile.name, 'safe')
  assert.equal(hostile.nested.ok, 42)
})

test('Security breach: SQL injection payloads fail harmlessly on SystemLogger and QuestionStore', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bn-sqli-'))
  const store = new QuestionStore(path.join(dir, 'q.sqlite'))
  const logger = new SystemLogger(store.db)

  try {
    logger.log({
      requestId: 'REQ-SQLI0001',
      level: 'warn',
      category: 'security',
      event: 'test_seed',
      message: 'Seeded safe row',
      userEmail: 'alice@bionova.ir',
    })

    const payloads = [
      "' OR '1'='1",
      "'; DROP TABLE system_logs_v6;--",
      "'; DROP TABLE questions;--",
      "' UNION SELECT password, email FROM users--",
      '" OR 1=1 --',
    ]

    for (const p of payloads) {
      const logRes = logger.query({ q: p, category: p, level: p, requestId: p, userId: p })
      assert.equal(logRes.items.length, 0)
      const qRes = store.list({ q: p, department: p, system: p, exam: p }, true)
      assert.equal(Array.isArray(qRes.items), true)
    }

    // Confirm tables still intact and seeded row untouched
    const verify = logger.query({ requestId: 'REQ-SQLI0001' })
    assert.equal(verify.total, 1)
    assert.equal(verify.items[0].message, 'Seeded safe row')
  } finally {
    store.db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Security breach: secret redaction strips Bearer tokens, JWTs, passwords, and API keys from logs', () => {
  const db = new DatabaseSync(':memory:')
  const logger = new SystemLogger(db)
  try {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456ghi789'
    const raw = `Authorization: Bearer super_secret_token_999 jwt=${jwt} ?token=mySecret123&password=MyPass!23`
    const cleaned = redactSecrets(raw)
    assert.ok(!cleaned.includes('super_secret_token_999'))
    assert.ok(!cleaned.includes(jwt))
    assert.ok(!cleaned.includes('mySecret123'))
    assert.ok(!cleaned.includes('MyPass!23'))

    logger.log({
      requestId: 'REQ-REDACT01',
      level: 'error',
      category: 'auth',
      event: 'login_error',
      message: raw,
      metadata: {
        password: 'SuperSecretPassword!1',
        apiKey: 'sk-live-9999',
        safeField: 'visible',
      },
    })

    const saved = logger.query({ requestId: 'REQ-REDACT01' }).items[0]
    assert.ok(!saved.message.includes('super_secret_token_999'))
    assert.equal(saved.metadata?.password, '[REDACTED]')
    assert.equal(saved.metadata?.apiKey, '[REDACTED]')
    assert.equal(saved.metadata?.safeField, 'visible')
  } finally {
    db.close()
  }
})

test('Security breach: brute-force lockout, email-code password linking, constant-time verify, and SSRF protection', async () => {
  // SSRF host blocking
  assert.equal(isPublicHost('127.0.0.1'), false)
  assert.equal(isPublicHost('localhost'), false)
  assert.equal(isPublicHost('169.254.169.254'), false)
  assert.equal(isPublicHost('10.0.0.5'), false)
  assert.equal(isPublicHost('192.168.1.1'), false)
  assert.equal(isPublicHost('172.16.0.10'), false)
  assert.equal(isPublicHost('::1'), false)
  assert.equal(isPublicHost('api.resend.com'), true)

  // Constant-time password verification against missing user still runs scrypt and returns false
  const realHash = hashPassword('ValidPass123!')
  assert.equal(verifyPasswordConstantTime('ValidPass123!', realHash), true)
  assert.equal(verifyPasswordConstantTime('WrongPass123!', realHash), false)
  assert.equal(verifyPasswordConstantTime('AnyPass123!', null), false)
  assert.equal(verifyPasswordConstantTime('AnyPass123!', undefined), false)

  // Brute-force via /api/auth/email-code password probe locks out attacker after repeated failures
  const db = new DatabaseSync(':memory:')
  const logger = new SystemLogger(db)
  let core: any = {
    users: [{ id: 'u1', email: 'victim@bionova.ir', passwordHash: realHash }],
    sessions: [],
    emailChallenges: [],
  }
  const { server, base } = await startHarness((app) => {
    registerAuthV5(app, {
      readDb: () => structuredClone(core),
      writeDb: (v: any) => {
        core = v
      },
      rateLimiter: () => (_r: any, _s: any, n: any) => n(),
      systemLogger: logger,
    })
  })
  try {
    let lockedStatus = 0
    for (let i = 0; i < 8; i++) {
      const r = await fetch(base + '/api/auth/email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'victim@bionova.ir', password: `WrongAttempt${i}!` }),
      })
      lockedStatus = r.status
      if (r.status === 429) break
    }
    assert.equal(lockedStatus, 429, 'Repeated wrong passwords on /api/auth/email-code must trigger 429 lockout')
    const secLogs = logger.query({ category: 'security' })
    assert.ok(secLogs.total >= 1, 'Brute-force lockout must be recorded in SystemLogger')
  } finally {
    server.close()
    db.close()
  }
})

test('Security breach: BoundedRateLimiter survives IP-flood DoS without wiping active attackers', () => {
  const limiter = new BoundedRateLimiter(500)
  try {
    // Attacker A gets rate-limited
    for (let i = 0; i < 5; i++) {
      assert.equal(limiter.check('login:attacker-ip', 5, 60_000).allowed, true)
    }
    assert.equal(limiter.check('login:attacker-ip', 5, 60_000).allowed, false)

    // Flood 2,000 distinct random IPs trying to cause OOM or `.clear()` wipe
    for (let i = 0; i < 2000; i++) {
      limiter.check(`flood:${i}`, 10, 60_000)
    }
    assert.ok(limiter.size <= 500, `Rate limiter memory must remain bounded (<=500), got ${limiter.size}`)
  } finally {
    limiter.close()
  }
})

test('Security breach: RBAC blocks unauthenticated and student access to /api/admin/system-logs and prune', async () => {
  const db = new DatabaseSync(':memory:')
  const logger = new SystemLogger(db)
  logger.log({
    requestId: 'REQ-RBAC0001',
    level: 'info',
    category: 'system',
    event: 'boot',
    message: 'System ready',
  })

  const { server, base } = await startHarness((app) => {
    const requireLevel1Admin = (req: any, res: any, next: any) => {
      const role = req.headers['x-test-role']
      if (!role) return res.status(401).json({ error: 'Unauthorized' })
      if (role !== 'admin' && role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' })
      req.user = { id: 'u', role, name: 'Test' }
      next()
    }
    const requireSuperAdmin = (req: any, res: any, next: any) => {
      const role = req.headers['x-test-role']
      if (!role) return res.status(401).json({ error: 'Unauthorized' })
      if (role !== 'superadmin') return res.status(403).json({ error: 'Superadmin only' })
      req.user = { id: 'su', role, name: 'Super' }
      next()
    }
    registerSystemLogsRoutes(app, { systemLogger: logger, requireLevel1Admin, requireSuperAdmin })
  })

  try {
    // Unauthenticated -> 401
    assert.equal((await fetch(base + '/api/admin/system-logs')).status, 401)
    // Regular student -> 403
    assert.equal(
      (await fetch(base + '/api/admin/system-logs', { headers: { 'x-test-role': 'student' } })).status,
      403
    )
    // Admin can read logs -> 200
    const adminRead = await fetch(base + '/api/admin/system-logs?requestId=REQ-RBAC0001', {
      headers: { 'x-test-role': 'admin' },
    })
    assert.equal(adminRead.status, 200)
    const body = await adminRead.json()
    assert.equal(body.total, 1)
    // Regular admin cannot prune logs -> 403
    assert.equal(
      (
        await fetch(base + '/api/admin/system-logs/prune', {
          method: 'DELETE',
          headers: { 'x-test-role': 'admin', 'Content-Type': 'application/json' },
          body: JSON.stringify({ olderThanDays: 0 }),
        })
      ).status,
      403
    )
    // Superadmin can prune -> 200
    const superPrune = await fetch(base + '/api/admin/system-logs/prune', {
      method: 'DELETE',
      headers: { 'x-test-role': 'superadmin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ olderThanDays: 0 }),
    })
    assert.equal(superPrune.status, 200)
  } finally {
    server.close()
    db.close()
  }
})

test('Scale benchmark: O(1) lookup indexes handle 50,000 users & sessions + high-throughput SQLite WAL logging', () => {
  // 1) Simulate 50,000 active sessions and 50,000 users in O(1) Map indexes
  const sessionIndex = new Map<string, { userId: string; expiresAt: number }>()
  const userById = new Map<string, { id: string; email: string }>()
  const userByEmail = new Map<string, { id: string; email: string }>()
  const sampleTokens: string[] = []

  const tSeed0 = performance.now()
  for (let i = 0; i < 50_000; i++) {
    const id = `u-${i}`
    const email = `user${i}@bionova.ir`
    const tokenHash = crypto.createHash('sha256').update(`tok-${i}`).digest('hex')
    const user = { id, email }
    userById.set(id, user)
    userByEmail.set(email, user)
    sessionIndex.set(tokenHash, { userId: id, expiresAt: Date.now() + 86_400_000 })
    if (i % 5 === 0) sampleTokens.push(tokenHash)
  }
  const seedMs = performance.now() - tSeed0

  // 10,000 session + user resolutions
  const tLookup0 = performance.now()
  let resolved = 0
  for (const h of sampleTokens) {
    const s = sessionIndex.get(h)
    if (s && userById.get(s.userId)) resolved++
  }
  const lookupMs = performance.now() - tLookup0
  assert.equal(resolved, 10_000)
  assert.ok(lookupMs < 150, `10,000 session lookups should finish well under 150ms (got ${lookupMs.toFixed(2)}ms)`)
  assert.ok(seedMs < 5000, `Indexing 50,000 sessions should be fast (got ${seedMs.toFixed(1)}ms)`)

  // 2) SQLite WAL high-throughput SystemLogger write + search benchmark
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bn-scale-wal-'))
  const store = new QuestionStore(path.join(dir, 'scale.sqlite'))
  const logger = new SystemLogger(store.db)
  try {
    const tLog0 = performance.now()
    let targetReqId = ''
    for (let i = 0; i < 1000; i++) {
      const rid = generateRequestId('REQ')
      if (i === 777) targetReqId = rid
      logger.log({
        requestId: rid,
        level: i % 20 === 0 ? 'error' : 'info',
        category: i % 20 === 0 ? 'api_error' : 'auth',
        event: i % 20 === 0 ? 'http_500' : 'login_ok',
        message: `Event #${i}`,
        userId: `u-${i}`,
        userEmail: `student${i}@bionova.ir`,
        ip: `198.51.100.${i % 250}`,
        route: '/api/questions',
        status: i % 20 === 0 ? 500 : 200,
        durationMs: 12 + (i % 40),
      })
    }
    const writeMs = performance.now() - tLog0
    const tQuery0 = performance.now()
    const found = logger.query({ requestId: targetReqId })
    const searchByEmail = logger.query({ q: 'student777@bionova.ir' })
    const st = logger.stats()
    const queryMs = performance.now() - tQuery0

    assert.equal(found.total, 1)
    assert.equal(searchByEmail.total, 1)
    assert.equal(st.totalStored, 1000)
    assert.equal(st.serverErrors24h, 50)
    assert.ok(writeMs < 8000, `1,000 WAL log inserts should complete quickly (got ${writeMs.toFixed(1)}ms)`)
    assert.ok(queryMs < 150, `Indexed support lookup + stats should finish under 150ms (got ${queryMs.toFixed(2)}ms)`)
  } finally {
    store.db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Specialized majors: all 12 titles are preserved and admins can add new specialized majors seamlessly', async () => {
  const seed = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'seed/data/db.json'), 'utf8'))
  const tax = buildUnifiedTaxonomy(seed)
  const labels = tax.departments.map((d: any) => d.label)

  const requiredTitles = [
    'پرستاری',
    'پزشکی',
    'داروسازی',
    'دندان‌پزشکی',
    'علوم پایه',
    'پیراپزشکی',
    'پرستاری و مراقبت‌های بالینی',
    'پزشکی و تخصص‌های بالینی',
    'داروسازی و فارماکوتراپی',
    'دندان‌پزشکی و جراحی دهان',
    'پیراپزشکی و مامایی',
    'علوم پایه پزشکی و ژنتیک',
  ]

  for (const title of requiredTitles) {
    assert.ok(labels.includes(title), `Required major title missing from taxonomy: ${title}`)
  }

  // Test adding a new specialized major via POST /api/admin/departments without specifying a manual slug
  let dbState = structuredClone(seed)
  const auditCalls: Array<{ action: string; actor: string; target: string }> = []
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bn-deps-'))
  const qStore = new QuestionStore(path.join(dir, 'q.sqlite'))
  const { server, base } = await startHarness((app) => {
    registerPlatformV3(app, {
      readDb: () => structuredClone(dbState),
      writeDb: (next: any) => {
        dbState = structuredClone(next)
      },
      getAuthUser: () => ({ id: 'admin-1', role: 'superadmin', name: 'Super Admin', email: 'super@bionova.ir' }),
      requireLevel1Admin: (req: any, _res: any, next: any) => {
        req.user = { id: 'admin-1', role: 'superadmin', name: 'Super Admin' }
        next()
      },
      requireSuperAdmin: (req: any, _res: any, next: any) => {
        req.user = { id: 'admin-1', role: 'superadmin', name: 'Super Admin' }
        next()
      },
      questionStore: qStore,
      addAuditLog: (action: string, actor: string, target: string) => {
        auditCalls.push({ action, actor, target })
      },
      pushNotice: () => {},
    })
  })

  try {
    const createRes = await fetch(base + '/api/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'فیزیوتراپی و توانبخشی بالینی',
        description: 'دپارتمان تخصصی فیزیوتراپی',
        visible: true,
      }),
    })
    assert.equal(createRes.status, 201, 'Admin should be able to add a new specialized major with Persian title only')
    const created = await createRes.json()
    const createdId = created.department?.id
    assert.ok(createdId, 'Created specialized major must have a persistent ID')
    assert.equal(created.department?.updatedBy, 'Super Admin')
    assert.ok(created.department?.updatedAt, 'Created major must record updatedAt timestamp')
    assert.ok(
      Array.isArray(created.department?.history) && created.department.history[0]?.action === 'create',
      'Created major must contain a create entry in change history'
    )
    const nextLabels = created.taxonomy.departments.map((d: any) => d.label)
    assert.ok(nextLabels.includes('فیزیوتراپی و توانبخشی بالینی'))
    for (const title of requiredTitles) {
      assert.ok(nextLabels.includes(title), `Existing title must remain intact after adding new major: ${title}`)
    }

    // Edit specialized major title and verify persistence + history entry
    const editRes = await fetch(base + `/api/admin/departments/${encodeURIComponent(createdId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'فیزیوتراپی ورزشی و توانبخشی',
        order: 25,
      }),
    })
    assert.equal(editRes.status, 200)
    const edited = await editRes.json()
    assert.ok(edited.taxonomy.departments.some((d: any) => d.id === createdId && d.label === 'فیزیوتراپی ورزشی و توانبخشی'))
    assert.equal(edited.department?.updatedBy, 'Super Admin')

    // Verify GET /api/admin/departments/:id/history returns chronological change log with actor and timestamp
    const histRes = await fetch(base + `/api/admin/departments/${encodeURIComponent(createdId)}/history`)
    assert.equal(histRes.status, 200)
    const histBody = await histRes.json()
    assert.equal(histBody.updatedBy, 'Super Admin')
    assert.ok(Array.isArray(histBody.history) && histBody.history.length >= 2)
    assert.equal(histBody.history[0].action, 'update')
    assert.equal(histBody.history[0].actorName, 'Super Admin')
    assert.ok(histBody.history.some((h: any) => h.action === 'create'))

    // Verify GET /api/admin/departments includes change log metadata while public /api/departments omits admin actor fields
    const adminListRes = await fetch(base + '/api/admin/departments')
    assert.equal(adminListRes.status, 200)
    const adminListBody = await adminListRes.json()
    const adminItem = adminListBody.items.find((d: any) => d.id === createdId)
    assert.equal(adminItem?.updatedBy, 'Super Admin')
    assert.ok(Array.isArray(adminItem?.history) && adminItem.history.length >= 2)

    const publicListRes = await fetch(base + '/api/departments')
    assert.equal(publicListRes.status, 200)
    const publicListBody = await publicListRes.json()
    const publicItem = publicListBody.items.find((d: any) => d.id === createdId)
    assert.ok(publicItem, 'Visible specialized major must appear on public GET /api/departments')
    assert.equal(publicItem.updatedBy, undefined, 'Public endpoint must not expose admin updatedBy field')
    assert.equal(publicItem.history, undefined, 'Public endpoint must not expose admin change history')

    // Verify PUT /api/admin/departments/reorder validates invalid payloads
    const emptyReorderRes = await fetch(base + '/api/admin/departments/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: [] }),
    })
    assert.equal(emptyReorderRes.status, 400)

    const dupReorderRes = await fetch(base + '/api/admin/departments/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: [createdId, createdId] }),
    })
    assert.equal(dupReorderRes.status, 400)

    const unknownReorderRes = await fetch(base + '/api/admin/departments/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: ['non-existent-major-id'] }),
    })
    assert.equal(unknownReorderRes.status, 400)

    // Verify valid reorder persists new order and records a reorder changelog entry
    const currentIds = adminListBody.items.map((d: any) => d.id)
    const reorderedIds = [createdId, ...currentIds.filter((id: string) => id !== createdId)]
    const reorderRes = await fetch(base + '/api/admin/departments/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reorderedIds }),
    })
    assert.equal(reorderRes.status, 200)
    const reorderedBody = await reorderRes.json()
    assert.equal(reorderedBody.taxonomy.departments[0].id, createdId, 'Reordered item should move to index 0')
    assert.equal(reorderedBody.items[0].order, 1)

    const histAfterReorderRes = await fetch(base + `/api/admin/departments/${encodeURIComponent(createdId)}/history`)
    const histAfterReorder = await histAfterReorderRes.json()
    assert.equal(histAfterReorder.history[0].action, 'reorder')

    // Delete unused specialized major and verify removal without touching the 12 core/specialized titles
    const delRes = await fetch(base + `/api/admin/departments/${encodeURIComponent(createdId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    assert.equal(delRes.status, 200)
    const deleted = await delRes.json()
    assert.ok(!deleted.taxonomy.departments.some((d: any) => d.id === createdId))
    for (const title of requiredTitles) {
      assert.ok(deleted.taxonomy.departments.some((d: any) => d.label === title))
    }

    assert.ok(auditCalls.some((c) => c.action === 'DEPARTMENT_CREATE'))
    assert.ok(auditCalls.some((c) => c.action === 'DEPARTMENT_UPDATE'))
    assert.ok(auditCalls.some((c) => c.action === 'DEPARTMENT_REORDER'))
    assert.ok(auditCalls.some((c) => c.action === 'DEPARTMENT_DELETE'))

    // Bulk status & bulk delete + 409 reassignment checks
    const createBulkA = await fetch(base + '/api/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'تغذیه بالینی', visible: true }),
    })
    const bulkA = (await createBulkA.json()).department
    const createBulkB = await fetch(base + '/api/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'گفتاردرمانی', visible: true }),
    })
    const bulkB = (await createBulkB.json()).department

    // Invalid empty bulk-status payload -> 400
    assert.equal(
      (
        await fetch(base + '/api/admin/departments/bulk-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: [], visible: false }),
        })
      ).status,
      400
    )

    // Batch hide & archive
    const bulkStatusRes = await fetch(base + '/api/admin/departments/bulk-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [bulkA.id, bulkB.id], visible: false, archived: true }),
    })
    assert.equal(bulkStatusRes.status, 200)
    const bulkStatusBody = await bulkStatusRes.json()
    assert.equal(bulkStatusBody.updatedCount, 2)
    assert.equal(bulkStatusBody.items.find((d: any) => d.id === bulkA.id)?.archived, true)
    assert.equal(bulkStatusBody.items.find((d: any) => d.id === bulkB.id)?.visible, false)
    assert.ok(auditCalls.some((c) => c.action === 'DEPARTMENT_BULK_STATUS'))

    // Seed a question under bulkA to verify 409 inUse safeguard on bulk-delete
    qStore.save(
      {
        q: 'سؤال تستی تغذیه بالینی برای بررسی انتقال دسته‌ای سوابق',
        departments: [bulkA.id],
        options: ['الف', 'ب', 'ج', 'د'],
        answer: 0,
        published: false,
      },
      'admin-1'
    )

    const conflictBulkDel = await fetch(base + '/api/admin/departments/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [bulkA.id, bulkB.id] }),
    })
    assert.equal(conflictBulkDel.status, 409)
    const conflictBody = await conflictBulkDel.json()
    assert.equal(conflictBody.inUse, true)
    assert.equal(conflictBody.references.questions, 1)

    // Reassign to nursing & delete both cleanly
    const safeBulkDel = await fetch(base + '/api/admin/departments/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [bulkA.id, bulkB.id], replacementId: 'nursing' }),
    })
    assert.equal(safeBulkDel.status, 200)
    const safeBulkDelBody = await safeBulkDel.json()
    assert.equal(safeBulkDelBody.deletedCount, 2)
    assert.equal(safeBulkDelBody.reassigned, true)
    assert.ok(!safeBulkDelBody.items.some((d: any) => d.id === bulkA.id || d.id === bulkB.id))
    assert.ok(auditCalls.some((c) => c.action === 'DEPARTMENT_BULK_DELETE'))
  } finally {
    server.close()
    qStore.db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Admin Presence Tracker: enforces staff RBAC, tracks multiple admins via WebSocket & HTTP, and decrements on close', async () => {
  const usersByToken: Record<string, any> = {
    'tok-super': { id: 'admin-super', name: 'دکتر رضایی', role: 'superadmin' },
    'tok-staff': { id: 'admin-staff', name: 'خانم محمدی', role: 'admin', adminPermissions: ['content'] },
    'tok-student': { id: 'stu-1', name: 'دانشجو', role: 'student' },
  }

  const app = express()
  app.use(express.json())
  const httpServer = http.createServer(app)

  const resolveUserFromToken = (token: string) => usersByToken[token] || null
  const getAuthUser = (req: any) => {
    const auth = String(req.headers.authorization || '')
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    return resolveUserFromToken(token)
  }
  const requireStaff = (req: any, res: any, next: any) => {
    const user = getAuthUser(req)
    if (!user) return res.status(401).json({ error: 'Unauthorized' })
    if (user.role !== 'admin' && user.role !== 'superadmin') return res.status(403).json({ error: 'Forbidden' })
    req.user = user
    next()
  }

  const hub = registerAdminPresence({
    app,
    httpServer,
    getAuthUser,
    resolveUserFromToken,
    requireStaff,
  })

  httpServer.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => httpServer.once('listening', resolve))
  const port = (httpServer.address() as any).port
  const baseHttp = `http://127.0.0.1:${port}`
  const baseWs = `ws://127.0.0.1:${port}/ws/admin-presence`

  try {
    // HTTP RBAC: unauthenticated -> 401, student -> 403
    assert.equal((await fetch(baseHttp + '/api/admin/presence')).status, 401)
    assert.equal(
      (await fetch(baseHttp + '/api/admin/presence', { headers: { Authorization: 'Bearer tok-student' } })).status,
      403
    )

    // WebSocket RBAC: student auth frame must be rejected with 4003
    const studentClosedCode = await new Promise<number>((resolve, reject) => {
      const ws = new WebSocket(baseWs)
      ws.once('open', () => {
        ws.send(JSON.stringify({ type: 'auth', token: 'tok-student' }))
      })
      ws.once('close', (code) => resolve(code))
      ws.once('error', reject)
    })
    assert.equal(studentClosedCode, 4003)

    // Connect superadmin over WebSocket and verify real-time snapshot updates
    const ws1 = new WebSocket(baseWs)
    await new Promise<void>((resolve, reject) => {
      ws1.once('open', () => {
        ws1.send(
          JSON.stringify({
            type: 'auth',
            token: 'tok-super',
            tabId: 'tab-1',
            path: '/admin?tab=specialized_majors',
            pageLabel: 'مدیریت رشته‌های تخصصی',
            activeTab: 'specialized_majors',
          })
        )
        resolve()
      })
      ws1.once('error', reject)
    })

    // Wait until snapshot sees 1 online admin
    const waitSnapshot = async (predicate: (snap: any) => boolean) => {
      for (let i = 0; i < 20; i++) {
        const res = await fetch(baseHttp + '/api/admin/presence', {
          headers: { Authorization: 'Bearer tok-super' },
        })
        const snap = await res.json()
        if (predicate(snap)) return snap
        await new Promise((r) => setTimeout(r, 25))
      }
      throw new Error('Timed out waiting for expected presence snapshot')
    }

    const snap1 = await waitSnapshot((s) => s.onlineCount === 1)
    assert.equal(snap1.admins[0].id, 'admin-super')
    assert.equal(snap1.admins[0].pageLabel, 'مدیریت رشته‌های تخصصی')

    // Second admin joins via HTTP heartbeat on the Question Bank route
    const hbRes = await fetch(baseHttp + '/api/admin/presence/heartbeat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-staff',
      },
      body: JSON.stringify({
        tabId: 'tab-2',
        path: '/question-bank',
        pageLabel: 'بانک سؤال و آزمون',
      }),
    })
    assert.equal(hbRes.status, 200)
    const snap2 = await hbRes.json()
    assert.equal(snap2.onlineCount, 2)
    assert.ok(snap2.admins.some((a: any) => a.id === 'admin-staff' && a.pageLabel === 'بانک سؤال و آزمون'))

    // Close superadmin WS and verify count drops cleanly to 1
    ws1.close()
    const snapAfterClose = await waitSnapshot((s) => s.onlineCount === 1)
    assert.equal(snapAfterClose.admins[0].id, 'admin-staff')
  } finally {
    hub.close()
    httpServer.close()
  }
})

