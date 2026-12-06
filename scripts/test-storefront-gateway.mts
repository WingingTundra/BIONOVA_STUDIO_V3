import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import { isSafeExternalHttpsUrl } from '../backend/storage.ts'
import { computeCheckoutQuote, registerPaymentGateway } from '../backend/paymentGateway.ts'
import { registerCommerceV3 } from '../backend/commerceV3.ts'
import { registerStudyV5 } from '../backend/studyV5.ts'
import { QuestionStore } from '../backend/questionStore.ts'
import { LearningStore } from '../backend/learning.ts'
import { ensureServicesCenter } from '../backend/servicesCenterV5.ts'
import { questionAccess } from '../backend/questionAccess.ts'

test('isSafeExternalHttpsUrl accepts public HTTPS media hosts and blocks SSRF/unsafe schemes', () => {
  assert.equal(isSafeExternalHttpsUrl('https://drive.google.com/file/d/abc123/view'), true)
  assert.equal(isSafeExternalHttpsUrl('https://www.aparat.com/v/xyz987'), true)
  assert.equal(isSafeExternalHttpsUrl('https://cdn.example.org/notes/cardio.pdf'), true)

  assert.equal(isSafeExternalHttpsUrl('http://cdn.example.org/notes/cardio.pdf'), false)
  assert.equal(isSafeExternalHttpsUrl('javascript:alert(1)'), false)
  assert.equal(isSafeExternalHttpsUrl('data:text/html,<script>alert(1)</script>'), false)
  assert.equal(isSafeExternalHttpsUrl('https://localhost:3000/secret'), false)
  assert.equal(isSafeExternalHttpsUrl('https://127.0.0.1/admin'), false)
  assert.equal(isSafeExternalHttpsUrl('https://192.168.1.10/private.pdf'), false)
  assert.equal(isSafeExternalHttpsUrl('https://10.0.0.5/internal'), false)
  assert.equal(isSafeExternalHttpsUrl('https://169.254.169.254/latest/meta-data'), false)
  assert.equal(isSafeExternalHttpsUrl('https://[::1]/loopback'), false)
  assert.equal(isSafeExternalHttpsUrl('https://user:pass@example.com/file.pdf'), false)
})

function makeSeededDb() {
  const db: any = {
    users: [
      { id: 'u-owner', name: 'مدیر کل', email: 'owner@bionovaac.ir', role: 'superadmin' },
      { id: 'u-admin', name: 'ادمین عادی', email: 'admin@bionovaac.ir', role: 'admin', adminPermissions: ['content'] },
      { id: 'u-stu-1', name: 'دانشجوی یک', email: 'stu1@example.com', phone: '09121112233', role: 'student' },
      { id: 'u-stu-2', name: 'دانشجوی دو', email: 'stu2@example.com', phone: '09124445566', role: 'student' },
    ],
    courses: [
      {
        id: 'course-cardio',
        title: 'کارگاه نوار قلب پیشرفته',
        priceAmount: 2_500_000, // 250,000 Toman
        status: 'upcoming',
        capacity: 50,
      },
    ],
    educationalProducts: [
      {
        id: 'prod-pdf-1',
        title: 'جزوه جامع قلب و عروق (نسخه وب)',
        kind: 'pamphlet',
        description: 'نسخه کامل PDF خارجی',
        price: 150_000, // Toman
        fileUrl: 'https://drive.google.com/file/d/samplePdf/view',
        coverUrl: '/uploads/cover.jpg',
        published: true,
        printEnabled: true,
        printPrice: 40_000,
        deliveryFee: 30_000,
      },
    ],
    questionCustomPlans: [
      {
        system: 'plan-cardio-1404',
        title: 'اشتراک یک‌ساله سرفصل قلب',
        description: 'دسترسی کامل به سؤالات قلب',
        scope: { system: 'cardiovascular' },
        priceToman: 200_000,
        durationDays: 365,
        enabled: true,
      },
    ],
    discountCodes: [
      { code: 'BIONOVA20', percent: 20, active: true, isActive: true, maxUses: 5, usedCount: 0 },
    ],
    orders: [],
    notifications: [],
    auditLogs: [],
    paymentTransactions: [],
    integrations: {
      payment: {
        enabled: true,
        provider: 'sandbox',
        sandbox: true,
        merchantId: 'SECRET_MERCHANT_1234567890',
        apiKey: 'SECRET_API_KEY_9876543210',
        bundleDiscountPercent: 10,
        updatedAt: '2026-12-01T10:00:00Z',
      },
    },
  }
  ensureServicesCenter(db)
  // Add an accepted service request milestone belonging to stu-1
  const reqId = 'sr-test-1'
  db.servicesCenter.requests.push({
    id: reqId,
    trackingCode: 'SRV-1001',
    userId: 'u-stu-1',
    userName: 'دانشجوی یک',
    serviceId: db.servicesCenter.services[0]?.id || 'srv-biostat',
    serviceTitleSnapshot: 'مشاوره آماری و تحلیل SPSS',
    status: 'awaiting_payment',
    acceptedQuoteVersion: 1,
    quotes: [
      {
        version: 1,
        status: 'accepted',
        totalToman: 500_000,
        paymentSchedule: [
          { index: 0, title: 'پیش‌پرداخت فاز اول', amountToman: 300_000, dueLabel: 'پیش‌پرداخت', paidAt: null },
        ],
      },
    ],
    timeline: [],
    createdAt: new Date().toISOString(),
  })
  return db
}

test('computeCheckoutQuote computes server-authoritative totals, bundle discount, promo stack, and resists tampering', () => {
  const db = makeSeededDb()
  const stu1 = db.users[2]

  // Multi-item bundle: course (250k) + product (150k) + question sub (200k) = 600k subtotal
  // 10% bundle discount on 600k = 60k -> 540k
  // 20% promo code BIONOVA20 on 540k = 108k -> 432k base before tax
  // 10% global tax on 432k = 43.2k -> 475.2k final Toman
  const quote = computeCheckoutQuote(
    db,
    stu1,
    [
      { kind: 'course', id: 'course-cardio' },
      { kind: 'product', id: 'prod-pdf-1', deliveryMode: 'digital' },
      { kind: 'question_subscription', id: 'plan-cardio-1404' },
    ],
    'bionova20'
  )

  assert.equal(quote.subtotalToman, 600_000)
  assert.equal(quote.bundleDiscountPercent, 10)
  assert.equal(quote.bundleDiscountToman, 60_000)
  assert.equal(quote.promoDiscountPercent, 20)
  assert.equal(quote.promoDiscountToman, 108_000)
  assert.equal(quote.subtotalBeforeTaxToman, 432_000)
  assert.equal(quote.taxRatePercent, 10)
  assert.equal(quote.taxAmountToman, 43_200)
  assert.equal(quote.finalTotalToman, 475_200)
  assert.equal(quote.finalTotalRial, 4_752_000)

  const sumAllocatedToman = quote.items.reduce((s, i) => s + i.allocatedToman, 0)
  const sumAllocatedRial = quote.items.reduce((s, i) => s + i.allocatedRial, 0)
  assert.equal(sumAllocatedToman, quote.finalTotalToman)
  assert.equal(sumAllocatedRial, quote.finalTotalRial)

  // Tampering immunity: negative quantity or cross-user service request
  assert.throws(
    () =>
      computeCheckoutQuote(db, stu1, [
        { kind: 'product', id: 'prod-pdf-1', deliveryMode: 'print', quantity: -3 },
      ]),
    /تعداد|معتبر/
  )
  assert.throws(
    () =>
      computeCheckoutQuote(db, db.users[3], [
        { kind: 'service_center', id: 'sr-test-1', milestoneIndex: 0 },
      ]),
    /فقط صاحب پرونده/
  )
})

async function withGatewayHarness(db: any, fn: (ctx: { base: string; getDb: () => any }) => Promise<void>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-pgw-test-'))
  let state = structuredClone(db)
  const readDb = () => structuredClone(state)
  const writeDb = (next: any) => {
    state = structuredClone(next)
  }
  const getAuthUser = (req: any) =>
    state.users.find((u: any) => u.id === req.headers['x-user']) || null
  const addAuditLog = () => {}
  const rateLimiter = () => (_req: any, _res: any, next: any) => next()

  const app = express()
  app.use(express.json())
  registerPaymentGateway(app, { readDb, writeDb, getAuthUser, addAuditLog, rateLimiter })
  registerCommerceV3(app, { readDb, writeDb, getAuthUser, root })

  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((r) => server.once('listening', r))
  const base = `http://127.0.0.1:${(server.address() as any).port}`
  try {
    await fn({ base, getDb: () => state })
  } finally {
    server.close()
    fs.rmSync(root, { recursive: true, force: true })
  }
}

test('Payment gateway sandbox settlement unlocks course, product, subscription, service milestone, enforces idempotency, rejects forged token & RBAC', async () => {
  await withGatewayHarness(makeSeededDb(), async ({ base, getDb }) => {
    // 1. Public status leaks zero secrets
    const statusRes = await fetch(`${base}/api/payments/gateway/status`)
    assert.equal(statusRes.status, 200)
    const statusJson: any = await statusRes.json()
    assert.equal(statusJson.enabled, true)
    assert.equal(statusJson.sandbox, true)
    assert.equal(JSON.stringify(statusJson).includes('SECRET_MERCHANT'), false)
    assert.equal(JSON.stringify(statusJson).includes('SECRET_API_KEY'), false)

    // 2. RBAC: normal admin & student cannot read payment secrets/config
    const adminCfgRes = await fetch(`${base}/api/admin/integrations/payment`, {
      headers: { 'x-user': 'u-admin' },
    })
    assert.equal(adminCfgRes.status, 403)
    const ownerCfgRes = await fetch(`${base}/api/admin/integrations/payment`, {
      headers: { 'x-user': 'u-owner' },
    })
    assert.equal(ownerCfgRes.status, 200)
    const ownerCfgJson: any = await ownerCfgRes.json()
    assert.equal(ownerCfgJson.config.hasMerchantId, true)
    assert.equal(JSON.stringify(ownerCfgJson).includes('SECRET_MERCHANT_1234567890'), false)

    // 3. Initiate bundled payment including course + product + question subscription + service milestone
    const initRes = await fetch(`${base}/api/payments/gateway/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user': 'u-stu-1' },
      body: JSON.stringify({
        items: [
          { kind: 'course', id: 'course-cardio' },
          { kind: 'product', id: 'prod-pdf-1', deliveryMode: 'digital' },
          { kind: 'question_subscription', id: 'plan-cardio-1404' },
          { kind: 'service_center', id: 'sr-test-1', milestoneIndex: 0 },
        ],
        discountCode: 'BIONOVA20',
      }),
    })
    assert.equal(initRes.status, 200)
    const initJson: any = await initRes.json()
    assert.equal(initJson.mode, 'sandbox')
    assert.ok(initJson.txId)

    // 4. Read pending tx metadata (other user rejected)
    const wrongUserTx = await fetch(`${base}/api/payments/gateway/tx/${initJson.txId}`, {
      headers: { 'x-user': 'u-stu-2' },
    })
    assert.equal(wrongUserTx.status, 403)

    const txRes = await fetch(`${base}/api/payments/gateway/tx/${initJson.txId}`, {
      headers: { 'x-user': 'u-stu-1' },
    })
    assert.equal(txRes.status, 200)
    const txJson: any = await txRes.json()
    assert.ok(txJson.sandboxToken)
    assert.ok(txJson.authority)

    // 5. Reject forged sandbox token
    const forgedVerify = await fetch(`${base}/api/payments/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user': 'u-stu-1' },
      body: JSON.stringify({
        txId: initJson.txId,
        status: 'OK',
        authority: txJson.authority,
        sandboxToken: 'forged-token-0000',
      }),
    })
    assert.equal(forgedVerify.status, 403)

    // 6. Legitimate verification settles all 4 items atomically
    const verifyRes = await fetch(`${base}/api/payments/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user': 'u-stu-1' },
      body: JSON.stringify({
        txId: initJson.txId,
        status: 'OK',
        authority: txJson.authority,
        sandboxToken: txJson.sandboxToken,
      }),
    })
    assert.equal(verifyRes.status, 200)
    const verifyJson: any = await verifyRes.json()
    assert.equal(verifyJson.verified, true)
    assert.equal(verifyJson.orders.length, 4)

    const after = getDb()
    assert.equal(after.users.find((u: any) => u.id === 'u-stu-1').progress['course-cardio'], 0)
    assert.equal(after.discountCodes[0].usedCount, 1)
    assert.ok(after.servicesCenter.requests[0].quotes[0].paymentSchedule[0].paidAt)
    assert.equal(after.notifications.length, 2)

    // Question access is immediately unlocked
    const qa = questionAccess(after, after.users[2])
    assert.equal(qa.scopes.length, 1)
    assert.equal(qa.scopes[0].system, 'cardiovascular')

    // External digital product download endpoint returns JSON externalUrl when requested
    const dlRes = await fetch(`${base}/api/user/products/prod-pdf-1/download?format=json`, {
      headers: { 'x-user': 'u-stu-1' },
    })
    assert.equal(dlRes.status, 200)
    const dlJson: any = await dlRes.json()
    assert.equal(dlJson.externalUrl, 'https://drive.google.com/file/d/samplePdf/view')

    // 7. Replay idempotency: verifying again does not duplicate orders or increment promo usage
    const replayRes = await fetch(`${base}/api/payments/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user': 'u-stu-1' },
      body: JSON.stringify({
        txId: initJson.txId,
        status: 'OK',
        authority: txJson.authority,
        sandboxToken: txJson.sandboxToken,
      }),
    })
    assert.equal(replayRes.status, 200)
    const replayJson: any = await replayRes.json()
    assert.equal(replayJson.alreadyVerified, true)
    assert.equal(getDb().orders.length, 4)
    assert.equal(getDb().discountCodes[0].usedCount, 1)
  })
})

test('Study overview computes per-topic accuracy, correct, wrong, and attempts from real study activity', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-study-topic-'))
  const store = new QuestionStore(path.join(dir, 'q.sqlite'))
  const learning = new LearningStore(store.db)

  const seedQuestion = (id: string, system: string) => {
    const q = {
      id,
      q: `Question ${id}`,
      options: ['A', 'B', 'C', 'D'],
      answer: 0,
      bodySystems: [system],
      departments: ['medicine'],
      published: true,
    }
    store.db
      .prepare('INSERT INTO questions(id,payload,version,published,updated) VALUES(?,?,1,1,?)')
      .run(id, JSON.stringify(q), '2026-12-01T10:00:00Z')
    store.db
      .prepare('INSERT INTO classification VALUES(?,?,?,?)')
      .run(id, 'system', system, '')
  }

  seedQuestion('q-c1', 'cardiovascular')
  seedQuestion('q-r1', 'respiratory')

  const nowMs = Date.now()
  // Cardio: 3 correct + 1 wrong = 75% accuracy across 4 attempts
  ;[true, true, true, false].forEach((ok, idx) => {
    learning.answer('u-stu', 'q-c1', ok ? 0 : 1, ok, `ev-c-${idx}`, nowMs + idx * 1000)
  })

  // Respiratory: 1 correct + 3 wrong = 25% accuracy across 4 attempts
  ;[true, false, false, false].forEach((ok, idx) => {
    learning.answer('u-stu', 'q-r1', ok ? 0 : 1, ok, `ev-r-${idx}`, nowMs + idx * 1000)
  })

  const coreDb = {
    users: [{ id: 'u-stu', role: 'superadmin' }],
    orders: [],
  }
  const app = express()
  app.use(express.json())
  registerStudyV5(app, {
    store,
    readDb: () => coreDb,
    getAuthUser: () => coreDb.users[0],
  })

  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((r) => server.once('listening', r))
  const base = `http://127.0.0.1:${(server.address() as any).port}`
  try {
    const res = await fetch(`${base}/api/user/study/overview`)
    assert.equal(res.status, 200)
    const overview: any = await res.json()

    assert.equal(overview.topics.cardiovascular.attempts, 4)
    assert.equal(overview.topics.cardiovascular.correct, 3)
    assert.equal(overview.topics.cardiovascular.wrong, 1)
    assert.equal(overview.topics.cardiovascular.accuracy, 75)

    assert.equal(overview.topics.respiratory.attempts, 4)
    assert.equal(overview.topics.respiratory.correct, 1)
    assert.equal(overview.topics.respiratory.wrong, 3)
    assert.equal(overview.topics.respiratory.accuracy, 25)
  } finally {
    server.close()
    store.db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
