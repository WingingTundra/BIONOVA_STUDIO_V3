import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import express from 'express'
import {
  AVERAGE_READING_WPM,
  calculateDepartmentResourceReadTime,
  calculateReadTimeFromWordCount,
  calculateResearchArticleReadTime,
  countWordsForReadTime,
} from '../src/lib/readTime.ts'
import {
  DEFAULT_TAX_RATE_PERCENT,
  calculateTaxBreakdown,
  extractOrderTaxBreakdown,
} from '../src/lib/tax.ts'
import { hashPassword, safeUser, verifyPassword } from '../backend/security.ts'
import { isBootstrapClaimAvailable, migrateV2 } from '../backend/productionV2.ts'
import { computeCheckoutQuote, registerPaymentGateway } from '../backend/paymentGateway.ts'
import { registerCommerceV3 } from '../backend/commerceV3.ts'

test('Read time calculator computes WPM from plain word count ignoring HTML tags and URLs', () => {
  assert.equal(AVERAGE_READING_WPM, 180)
  assert.equal(calculateReadTimeFromWordCount(0), 1)
  assert.equal(calculateReadTimeFromWordCount(180), 1)
  assert.equal(calculateReadTimeFromWordCount(181), 2)
  assert.equal(calculateReadTimeFromWordCount(540), 3)

  const htmlWithLinks =
    '<p>بیماریهای قلبی و عروقی https://example.com/very/long/path?foo=bar نیازمند پایش مستمر است.</p>'
  assert.equal(countWordsForReadTime(htmlWithLinks), 8)

  const words400 = Array.from({ length: 400 }, (_, i) => `واژه${i}`).join(' ')
  assert.equal(
    calculateResearchArticleReadTime({
      title: 'مقاله پژوهشی',
      summary: 'خلاصه کوتاه',
      content: `<article><p>${words400}</p><a href="https://bionovaac.ir/research/1">لینک</a></article>`,
    }),
    3
  )

  assert.equal(
    calculateDepartmentResourceReadTime({
      title: 'راهنمای برونر',
      summary: 'خلاصه',
      sections: [
        {
          title: 'بخش اول',
          content: words400,
          keyPoints: ['نکته اول', 'نکته دوم'],
          blocks: [
            { type: 'list', items: ['مورد الف', 'مورد ب'] },
            { type: 'table', headers: ['ستون ۱'], rows: [['داده ۱']] },
          ],
        },
      ],
    }),
    3
  )
})

test('Legacy database passwords (bcrypt, scrypt, sha256, pbkdf2, short passwords) verify seamlessly without forced resets', () => {
  const bcryptHash = bcrypt.hashSync('1234', 4) // short legacy password
  assert.equal(verifyPassword('1234', bcryptHash), true)
  assert.equal(verifyPassword('wrong', bcryptHash), false)

  const scryptModern = hashPassword('Sina#Legacy1')
  assert.equal(verifyPassword('Sina#Legacy1', scryptModern), true)

  const salt = 'aabbccddeeff'
  const scryptDerived = crypto.scryptSync('Pass55', salt, 64).toString('hex')
  const legacyScrypt6 = `scrypt$16384$8$1$${salt}$${scryptDerived}`
  assert.equal(verifyPassword('Pass55', legacyScrypt6), true)

  const sha256Raw = crypto.createHash('sha256').update('legacy256').digest('hex')
  assert.equal(verifyPassword('legacy256', sha256Raw), true)
  assert.equal(verifyPassword('legacy256', `sha256:${sha256Raw}`), true)

  const pbkdfSalt = 'salt123'
  const pbkdfHash = crypto.pbkdf2Sync('pbPass', pbkdfSalt, 1000, 32, 'sha256').toString('hex')
  assert.equal(verifyPassword('pbPass', `pbkdf2_sha256$1000$${pbkdfSalt}$${pbkdfHash}`), true)

  const cleaned = safeUser({
    id: 'u-1',
    name: 'Test',
    passwordHash: 'secret',
    password_hash: 'secret2',
    password: 'secret3',
  })
  assert.equal('passwordHash' in cleaned, false)
  assert.equal('password_hash' in cleaned, false)
  assert.equal('password' in cleaned, false)
})

test('migrateV2 preserves existing 20GB production SuperAdmin, Sina, admin, and customer passwords and custom questions', () => {
  const legacySuperHash = bcrypt.hashSync('OwnerLegacy!9', 4)
  const legacySinaHash = bcrypt.hashSync('SinaLegacy', 4)
  const legacyAdminHash = bcrypt.hashSync('12345', 4)
  const legacyStudentHash = crypto.createHash('sha256').update('stu123').digest('hex')

  const db: any = {
    users: [
      { id: 'u-super', name: 'سوپرادمین اصلی', email: 'owner@bionovaac.ir', role: 'superadmin', passwordHash: legacySuperHash },
      { id: 'u-sina', name: 'Sina', email: 'sinaziaei53@gmail.com', role: 'admin', password_hash: legacySinaHash },
      { id: 'u-adm', name: 'ادمین', email: 'staff@bionovaac.ir', role: 'admin', passwordHash: legacyAdminHash },
      { id: 'u-stu', name: 'کاربر', email: 'user@example.com', role: 'student', passwordHash: legacyStudentHash },
    ],
    questions: [
      { id: 'prod-q-1', q: 'سؤال تولیدی بیمارستانی واقعی', options: ['۱', '۲'], answer: 0 },
    ],
    orders: [],
  }

  assert.equal(isBootstrapClaimAvailable(db), false)

  migrateV2(db)

  const superU = db.users.find((u: any) => u.id === 'u-super')
  const sinaU = db.users.find((u: any) => u.id === 'u-sina')
  const admU = db.users.find((u: any) => u.id === 'u-adm')
  const stuU = db.users.find((u: any) => u.id === 'u-stu')

  assert.equal(superU.mustChangePassword, undefined)
  assert.equal(sinaU.mustChangePassword, undefined)
  assert.equal(admU.mustChangePassword, undefined)
  assert.equal(stuU.mustChangePassword, undefined)

  assert.equal(verifyPassword('OwnerLegacy!9', superU.passwordHash), true)
  assert.equal(verifyPassword('SinaLegacy', sinaU.passwordHash), true)
  assert.equal(verifyPassword('12345', admU.passwordHash), true)
  assert.equal(verifyPassword('stu123', stuU.passwordHash), true)
  assert.equal(db.questions.length, 1)
  assert.equal(db.questions[0].id, 'prod-q-1')
})

test('Tax system applies default 10%, updates future orders when modified, preserves historical order tax, and stays isolated from refund policy', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-tax-test-'))
  const state: any = {
    users: [
      { id: 'u-owner', name: 'مدیرکل', email: 'owner@bionovaac.ir', role: 'superadmin' },
      { id: 'u-stu', name: 'مشتری', email: 'stu@example.com', phone: '09120000000', role: 'student' },
    ],
    courses: [
      { id: 'c-1', title: 'دوره آنلاین بالینی', priceAmount: 1_000_000, status: 'upcoming', capacity: 30 }, // 100,000 Toman
      { id: 'c-free', title: 'وبینار رایگان', priceAmount: 0, status: 'upcoming', capacity: 30 },
    ],
    educationalProducts: [
      { id: 'p-1', title: 'پمفلت دیجیتال قلب', kind: 'pamphlet', price: 200_000, published: true, fileUrl: 'https://example.com/p.pdf' },
    ],
    questionCustomPlans: [],
    discountCodes: [],
    orders: [
      {
        id: 'ord-legacy-pretax',
        userId: 'u-stu',
        serviceId: 'c-old',
        serviceTitle: 'دوره قدیمی بدون مالیات',
        amount: 500_000,
        amountToman: 50_000,
        status: 'تأیید و پرداخت شد',
      },
    ],
    notifications: [],
    auditLogs: [],
    paymentTransactions: [],
    refundPolicySettings: { deductionPercent: 10 },
    taxSettings: { ratePercent: DEFAULT_TAX_RATE_PERCENT },
    integrations: { payment: { enabled: true, provider: 'sandbox', sandbox: true, bundleDiscountPercent: 0 } },
  }

  const app = express()
  app.use(express.json())
  const readDb = () => structuredClone(state)
  const writeDb = (next: any) => {
    Object.assign(state, structuredClone(next))
  }
  const getAuthUser = (req: any) => state.users.find((u: any) => u.id === req.headers['x-user']) || null
  registerPaymentGateway(app, { readDb, writeDb, getAuthUser, addAuditLog: () => {}, rateLimiter: () => (_q: any, _s: any, n: any) => n() })
  registerCommerceV3(app, { readDb, writeDb, getAuthUser, root })

  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((r) => server.once('listening', r))
  const base = `http://127.0.0.1:${(server.address() as any).port}`

  try {
    // 1. Default 10% tax order via shop endpoint
    const ord1Res = await fetch(`${base}/api/user/products/p-1/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user': 'u-stu' },
      body: JSON.stringify({ trackingCode: '11223344', deliveryMode: 'digital' }),
    })
    assert.equal(ord1Res.status, 201)
    const ord1Body: any = await ord1Res.json()
    const ord1: any = ord1Body.order
    assert.equal(ord1.subtotalBeforeTaxToman, 200_000)
    assert.equal(ord1.taxRatePercent, 10)
    assert.equal(ord1.taxAmountToman, 20_000)
    assert.equal(ord1.amountToman, 220_000)
    assert.equal(ord1.amount, 2_200_000)

    // 2. Changing refund deduction percentage NEVER changes tax quote or calculations
    state.refundPolicySettings.deductionPercent = 25
    const quoteWhileRefundChanged = computeCheckoutQuote(state, state.users[1], [{ kind: 'course', id: 'c-1' }])
    assert.equal(quoteWhileRefundChanged.taxRatePercent, 10)
    assert.equal(quoteWhileRefundChanged.taxAmountToman, 10_000)
    assert.equal(quoteWhileRefundChanged.finalTotalToman, 110_000)

    // 3. Super Admin updates global tax rate to 15%
    state.taxSettings = { ratePercent: 15, updatedAt: new Date().toISOString() }
    assert.equal(state.refundPolicySettings.deductionPercent, 25, 'Changing tax must not alter refund deduction %')

    // 4. Future checkout & gateway order automatically use 15% tax
    const initRes = await fetch(`${base}/api/payments/gateway/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user': 'u-stu' },
      body: JSON.stringify({ items: [{ kind: 'course', id: 'c-1' }] }),
    })
    assert.equal(initRes.status, 200)
    const initJson: any = await initRes.json()
    assert.equal(initJson.subtotalBeforeTaxToman, 100_000)
    assert.equal(initJson.taxRatePercent, 15)
    assert.equal(initJson.taxAmountToman, 15_000)
    assert.equal(initJson.amountToman, 115_000)

    // 5. Historical order (ord1) strictly retains original 10% rate & 20,000 Toman tax
    const storedOrd1 = state.orders.find((o: any) => o.id === ord1.id)
    const extractedOrd1 = extractOrderTaxBreakdown(storedOrd1)
    assert.equal(extractedOrd1.hasStoredTax, true)
    assert.equal(extractedOrd1.baseToman, 200_000)
    assert.equal(extractedOrd1.taxRatePercent, 10)
    assert.equal(extractedOrd1.taxAmountToman, 20_000)
    assert.equal(extractedOrd1.totalToman, 220_000)

    // 6. Legacy pre-tax order retains 0 tax breakdown without retroactive tax inflation
    const legacyOrd = state.orders.find((o: any) => o.id === 'ord-legacy-pretax')
    const extractedLegacy = extractOrderTaxBreakdown(legacyOrd)
    assert.equal(extractedLegacy.hasStoredTax, false)
    assert.equal(extractedLegacy.taxRatePercent, 0)
    assert.equal(extractedLegacy.taxAmountToman, 0)
    assert.equal(extractedLegacy.totalToman, 50_000)

    // 7. Zero-Toman order incurs zero tax
    const freeBreakdown = calculateTaxBreakdown(0, 15)
    assert.equal(freeBreakdown.taxAmountToman, 0)
    assert.equal(freeBreakdown.finalTotalToman, 0)
  } finally {
    server.close()
    fs.rmSync(root, { recursive: true, force: true })
  }
})
