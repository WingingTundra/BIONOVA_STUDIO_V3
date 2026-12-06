import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import {
  INITIAL_SERVICES_CATALOG,
  calculateServiceEstimate,
  tomanToRial
} from '../src/lib/servicesCenter.ts'
import {
  ensureServicesCenter,
  getServicesCenterCommandGroups,
  registerServicesCenterV5,
  syncServiceRequestFromOrder
} from '../backend/servicesCenterV5.ts'
import { adminRequestDenied } from '../src/lib/adminPermissions.ts'

const owner = { id: 'u-owner', name: 'مدیر کل', email: 'owner@bionovaac.ir', role: 'superadmin' }
const manager = {
  id: 'u-manager',
  name: 'مدیر خدمات',
  email: 'mgr@bionovaac.ir',
  role: 'admin',
  adminPermissions: ['support', 'content', 'finance']
}
const specialistA = {
  id: 'u-spec-a',
  name: 'کارشناس الف',
  email: 'speca@bionovaac.ir',
  role: 'admin',
  adminPermissions: ['events']
}
const specialistB = {
  id: 'u-spec-b',
  name: 'کارشناس ب',
  email: 'specb@bionovaac.ir',
  role: 'admin',
  adminPermissions: ['events']
}
const clientA = { id: 'u-client-a', name: 'پژوهشگر الف', email: 'clienta@example.com', phone: '09121112233', role: 'student' }
const clientB = { id: 'u-client-b', name: 'پژوهشگر ب', email: 'clientb@example.com', phone: '09124445566', role: 'student' }

async function withHarness(fn: (ctx: any) => Promise<void>) {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-sc-test-'))
  let db: any = {
    users: structuredClone([owner, manager, specialistA, specialistB, clientA, clientB]),
    orders: [],
    notifications: [],
    auditLogs: []
  }
  ensureServicesCenter(db)

  const app = express()
  app.use(express.json({ limit: '25mb' }))
  const getAuthUser = (req: any) => db.users.find((u: any) => u.id === req.headers['x-user']) || null
  app.use((req: any, res: any, next: any) => {
    const user = getAuthUser(req)
    if (req.path.startsWith('/api/admin/') && (!user || !['superadmin', 'admin'].includes(user.role))) {
      return res.sendStatus(403)
    }
    if (adminRequestDenied(user, req.path, req.method)) return res.sendStatus(403)
    next()
  })

  const io = {
    readDb: () => structuredClone(db),
    writeDb: (nextDb: any) => {
      db = structuredClone(nextDb)
    },
    getAuthUser,
    addAuditLog: (action: string, actor: string, detail: string) => {
      db.auditLogs.push({ action, actor, detail })
    },
    root: tempRoot
  }
  registerServicesCenterV5(app, io)

  // Minimal finance verification route mirroring server.ts PATCH /api/orders/:id/verify-receipt
  app.patch('/api/orders/:id/verify-receipt', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || (user.role !== 'superadmin' && !(user.adminPermissions || []).includes('finance'))) {
      return res.sendStatus(403)
    }
    const current = io.readDb()
    const order = current.orders.find((o: any) => o.id === req.params.id)
    if (!order) return res.sendStatus(404)
    order.status = req.body.decision === 'approved' ? 'تأیید و پرداخت شد' : 'نیازمند اصلاح یا رد شده'
    syncServiceRequestFromOrder(current, order, user.name)
    io.writeDb(current)
    return res.json({ success: true, order })
  })

  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const base = `http://127.0.0.1:${(server.address() as any).port}`

  const call = async (route: string, method = 'GET', body?: any, actor?: string) => {
    const headers: Record<string, string> = {}
    if (actor) headers['x-user'] = actor
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const res = await fetch(base + route, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
    const text = await res.text()
    let data: any = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = text
    }
    return { status: res.status, data, headers: res.headers }
  }

  try {
    await fn({ call, base, tempRoot, getDb: () => db })
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
}

test('1. All 24 initial tariff rows from جدول قیمت.docx are imported accurately in Toman with draft ethics guard and private hourly rates', async () => {
  const sheetRows = INITIAL_SERVICES_CATALOG.filter((s) => s.fromInitialTariffSheet)
  assert.equal(sheetRows.length, 24, 'Expected all 24 rows from initial tariff sheet')

  const byId = Object.fromEntries(INITIAL_SERVICES_CATALOG.map((s) => [s.id, s]))
  assert.equal(byId['srv-ethical-rewrite'].basePriceToman, 625_000)
  assert.equal(byId['srv-literary-editing'].basePriceToman, 700_000)
  assert.equal(byId['srv-spss-stata'].basePriceToman, 2_800_000)
  assert.equal(byId['srv-proposal-guidance'].basePriceToman, 6_300_000)
  assert.equal(byId['srv-review-article-collab'].basePriceToman, 9_000_000)
  assert.equal(byId['srv-thesis-to-article'].basePriceToman, 6_000_000)
  assert.equal(byId['srv-reference-formatting'].basePriceToman, 1_500_000)
  assert.equal(byId['srv-biorender-figure'].basePriceToman, 700_000)
  assert.equal(byId['srv-signaling-pathway'].basePriceToman, 2_000_000)
  assert.equal(byId['srv-prism-table'].basePriceToman, 250_000)
  assert.equal(byId['srv-prism-chart-analysis'].basePriceToman, 450_000)
  assert.equal(byId['srv-prism-bundle'].basePriceToman, 3_500_000)
  assert.equal(byId['srv-illustrator-polish'].basePriceToman, 300_000)
  assert.equal(byId['srv-thesis-ch1'].basePriceToman, 3_500_000)
  assert.equal(byId['srv-thesis-ch2'].basePriceToman, 7_000_000)
  assert.equal(byId['srv-thesis-ch3'].basePriceToman, 4_200_000)
  assert.equal(byId['srv-thesis-ch4'].basePriceToman, 4_900_000)
  assert.equal(byId['srv-thesis-ch5'].basePriceToman, 3_500_000)
  assert.equal(byId['srv-thesis-custom-chapter'].basePriceToman, 4_900_000)
  assert.equal(byId['srv-ppt-msc'].basePriceToman, 2_800_000)
  assert.equal(byId['srv-ppt-phd'].basePriceToman, 4_800_000)
  assert.equal(byId['srv-ppt-conference'].basePriceToman, 2_100_000)
  assert.equal(byId['srv-scientific-poster'].basePriceToman, 2_100_000)
  assert.equal(byId['srv-journal-formatting'].basePriceToman, 1_200_000)

  // Research writing/proposal/thesis rows default to draft until manager approval
  assert.equal(byId['srv-proposal-guidance'].status, 'draft')
  assert.equal(byId['srv-review-article-collab'].status, 'draft')
  assert.equal(byId['srv-thesis-to-article'].status, 'draft')
  assert.equal(byId['srv-thesis-ch1'].status, 'draft')
  assert.equal(byId['srv-ethical-rewrite'].status, 'draft')

  // Public catalog hides drafts and never leaks internalHourlyRateToman
  await withHarness(async ({ call }) => {
    const res = await call('/api/services-center/catalog')
    assert.equal(res.status, 200)
    const ids = new Set(res.data.services.map((s: any) => s.id))
    assert.ok(ids.has('srv-spss-stata'))
    assert.ok(!ids.has('srv-proposal-guidance'), 'Draft service must not appear in public catalog')
    for (const s of res.data.services) {
      assert.equal(s.internalHourlyRateToman, undefined, 'Internal hourly rate must not leak publicly')
    }
  })
})

test('2 & 3. Admin dynamically creates/edits services, price & timeline; draft/paused services cannot be ordered publicly', async () => {
  await withHarness(async ({ call }) => {
    // Attempt ordering draft service directly -> 403
    const draftAttempt = await call(
      '/api/services-center/requests',
      'POST',
      {
        serviceId: 'srv-proposal-guidance',
        title: 'سفارش سرویس پیش‌نویس',
        description: 'تلاش برای ثبت سفارش روی سرویس پیش‌نویس بدون انتشار عمومی.',
        ethicalConfirmations: {
          ownsSourceOrAuthorized: true,
          noGhostwritingOrFraud: true,
          noPatientPiiUploaded: true,
          understandsNoAcceptanceGuarantee: true
        }
      },
      clientA.id
    )
    assert.equal(draftAttempt.status, 403)

    // Admin creates a new custom service without code changes
    const created = await call(
      '/api/admin/services-center/services',
      'POST',
      {
        id: 'srv-custom-bioinfo',
        categoryId: 'data_statistics',
        title: 'تحلیل مسیرهای ژنی و بیوانفورماتیک کاربردی',
        shortScope: 'تحلیل داده‌های RNA-seq و ارائه گزارش کامل',
        formProfile: 'statistics',
        status: 'published',
        capacityStatus: 'open',
        pricingModel: 'from_price',
        basePriceToman: 5_500_000,
        unitLabel: 'پروژه',
        estimatedDaysMin: 4,
        estimatedDaysMax: 8
      },
      manager.id
    )
    assert.equal(created.status, 200)
    assert.equal(created.data.service.basePriceToman, 5_500_000)

    // Pause capacity and verify 409 block
    const paused = await call(
      '/api/admin/services-center/services',
      'POST',
      {
        ...created.data.service,
        capacityStatus: 'paused'
      },
      manager.id
    )
    assert.equal(paused.status, 200)

    const pausedOrder = await call(
      '/api/services-center/requests',
      'POST',
      {
        serviceId: 'srv-custom-bioinfo',
        title: 'سفارش روی سرویس متوقف',
        description: 'بررسی جلوگیری از ثبت سفارش وقتی ظرفیت سرویس متوقف شده است.',
        ethicalConfirmations: {
          ownsSourceOrAuthorized: true,
          noGhostwritingOrFraud: true,
          noPatientPiiUploaded: true,
          understandsNoAcceptanceGuarantee: true
        }
      },
      clientA.id
    )
    assert.equal(pausedOrder.status, 409)
  })
})

test('4, 5, 6, 7 & 8. End-to-end lifecycle, real financial sync, price version lock, IDOR/file security, internal notes, and duplicate protection', async () => {
  await withHarness(async ({ call, base, getDb }) => {
    const idempotencyKey = 'idem-e2e-001'

    // Step A: Ethical guardrail blocks missing checkboxes & forbidden requests
    const badEthics = await call(
      '/api/services-center/requests',
      'POST',
      {
        serviceId: 'srv-spss-stata',
        title: 'تحلیل بدون تعهد اخلاقی',
        description: 'شرح پروژه تحلیل آماری که تعهد اخلاقی آن تیک نخورده است.',
        ethicalConfirmations: { ownsSourceOrAuthorized: false, noGhostwritingOrFraud: false, noPatientPiiUploaded: false }
      },
      clientA.id
    )
    assert.equal(badEthics.status, 400)

    const forbiddenText = await call(
      '/api/services-center/requests',
      'POST',
      {
        serviceId: 'srv-spss-stata',
        title: 'درخواست جعل داده',
        description: 'لطفاً برای مقاله من جعل داده و فروش نام نویسنده انجام دهید.',
        ethicalConfirmations: {
          ownsSourceOrAuthorized: true,
          noGhostwritingOrFraud: true,
          noPatientPiiUploaded: true,
          understandsNoAcceptanceGuarantee: true
        }
      },
      clientA.id
    )
    assert.equal(forbiddenText.status, 400)

    // Step B: Create request + verify tampering of status/amount is ignored + idempotency prevents duplicate
    const createRes = await call(
      '/api/services-center/requests',
      'POST',
      {
        serviceId: 'srv-spss-stata',
        idempotencyKey,
        title: 'تحلیل آماری SPSS پایان‌نامه پرستاری',
        description: 'داده‌های ۱۲۰ بیمار به‌صورت بی‌نام‌شده آماده است؛ نیازمند آزمون‌های پارامتریک و ناپارامتریک.',
        status: 'completed',
        agreedAmountToman: 1,
        formData: { quantity: 1, complexity: 'standard', urgency: 'normal', sampleSize: 120 },
        ethicalConfirmations: {
          ownsSourceOrAuthorized: true,
          noGhostwritingOrFraud: true,
          noPatientPiiUploaded: true,
          understandsNoAcceptanceGuarantee: true
        }
      },
      clientA.id
    )
    assert.equal(createRes.status, 201)
    const reqId = createRes.data.request.id
    assert.equal(createRes.data.request.status, 'submitted', 'Client cannot tamper with status')
    assert.equal(createRes.data.request.agreedAmountToman, null, 'Client cannot tamper with agreedAmountToman')

    // Duplicate submission with same idempotencyKey returns existing request
    const dupRes = await call(
      '/api/services-center/requests',
      'POST',
      {
        serviceId: 'srv-spss-stata',
        idempotencyKey,
        title: 'تحلیل آماری SPSS پایان‌نامه پرستاری',
        description: 'تلاش تکراری دبل‌کلیک برای ثبت همان درخواست.',
        ethicalConfirmations: {
          ownsSourceOrAuthorized: true,
          noGhostwritingOrFraud: true,
          noPatientPiiUploaded: true,
          understandsNoAcceptanceGuarantee: true
        }
      },
      clientA.id
    )
    assert.equal(dupRes.status, 200)
    assert.equal(dupRes.data.duplicate, true)
    assert.equal(dupRes.data.request.id, reqId)

    // Step C: Cross-user IDOR & unassigned specialist isolation
    assert.equal((await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, clientB.id)).status, 403)
    assert.equal((await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, specialistB.id)).status, 403)

    // Step D: Manager assigns specialistA & sends internal + public notes
    const assignRes = await call(
      `/api/admin/services-center/requests/${reqId}/assign`,
      'PATCH',
      { specialistId: specialistA.id },
      manager.id
    )
    assert.equal(assignRes.status, 200)
    assert.equal(assignRes.data.request.status, 'initial_review')

    await call(
      `/api/services-center/requests/${reqId}/messages`,
      'POST',
      { body: 'یادداشت محرمانه داخلی بین مدیر و کارشناس', visibility: 'internal' },
      manager.id
    )
    await call(
      `/api/services-center/requests/${reqId}/messages`,
      'POST',
      { body: 'فایل شما بررسی شد و پیشنهاد قیمت در حال ارسال است.', visibility: 'public' },
      manager.id
    )

    // Client MUST NOT see internal note
    const clientView = await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, clientA.id)
    assert.equal(clientView.status, 200)
    assert.ok(clientView.data.request.messages.every((m: any) => m.visibility === 'public'))
    assert.equal(clientView.data.request.messages.length, 1)

    // Assigned specialistA CAN view; specialistB still 403
    assert.equal((await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, specialistA.id)).status, 200)
    assert.equal((await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, specialistB.id)).status, 403)

    // Step E: Manager sends formal 2-stage quote -> Client accepts -> Agreed amount locks!
    const quoteRes = await call(
      `/api/admin/services-center/requests/${reqId}/quotes`,
      'POST',
      {
        scope: 'تحلیل کامل SPSS برای ۳ فرضیه اصلی، جداول APA و گزارش تفسیری فارسی',
        baseAmountToman: 2_800_000,
        discountToman: 200_000,
        timelineDays: 4,
        revisionCount: 2,
        validDays: 7,
        splitPayment: true,
        firstStagePercent: 50
      },
      manager.id
    )
    assert.equal(quoteRes.status, 201)
    assert.equal(quoteRes.data.quote.netAmountToman, 2_600_000)

    const acceptRes = await call(
      `/api/services-center/requests/${reqId}/quote-decision`,
      'POST',
      { quoteVersion: 1, decision: 'accept' },
      clientA.id
    )
    assert.equal(acceptRes.status, 200)
    assert.equal(acceptRes.data.request.agreedAmountToman, 2_600_000)
    assert.equal(acceptRes.data.request.status, 'quote_accepted')

    // Step F: Manager changes public base price -> priceVersion bumps, accepted order amount stays 2,600,000!
    const spssSrv = getDb().servicesCenter.services.find((s: any) => s.id === 'srv-spss-stata')
    const priceBump = await call(
      '/api/admin/services-center/services',
      'POST',
      { ...spssSrv, basePriceToman: 4_500_000 },
      manager.id
    )
    assert.equal(priceBump.status, 200)
    assert.equal(priceBump.data.service.priceVersion, 2)
    const afterPriceBump = await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, clientA.id)
    assert.equal(afterPriceBump.data.request.agreedAmountToman, 2_600_000, 'Accepted quote amount must remain locked')

    // Step G: Client submits milestone 0 receipt -> creates real db.orders entry in Rial (1,300,000 Toman base + 10% tax = 1,430,000 Toman = 14,300,000 Rial)
    const receiptRes = await call(
      `/api/services-center/requests/${reqId}/payment-receipt`,
      'POST',
      { milestoneIndex: 0, trackingCode: 'BN-PAY-998877', payerCardEnd: '4321', amount: 1 },
      clientA.id
    )
    assert.equal(receiptRes.status, 201)
    const linkedOrderId = receiptRes.data.order.id
    assert.equal(receiptRes.data.order.subtotalBeforeTaxToman, 1_300_000)
    assert.equal(receiptRes.data.order.taxRatePercent, 10)
    assert.equal(receiptRes.data.order.taxAmountToman, 130_000)
    assert.equal(receiptRes.data.order.amount, tomanToRial(1_430_000), 'Order amount must be authoritative taxed Rial (Toman*10)')

    // Duplicate receipt for same milestone -> 409
    const dupPay = await call(
      `/api/services-center/requests/${reqId}/payment-receipt`,
      'POST',
      { milestoneIndex: 0, trackingCode: 'BN-PAY-NEW', payerCardEnd: '4321' },
      clientA.id
    )
    assert.equal(dupPay.status, 409)

    // Finance approves receipt -> auto-syncs milestone & moves request to in_progress
    const verifyRes = await call(
      `/api/orders/${linkedOrderId}/verify-receipt`,
      'PATCH',
      { decision: 'approved' },
      manager.id
    )
    assert.equal(verifyRes.status, 200)
    const inProgView = await call(`/api/services-center/requests/${reqId}`, 'GET', undefined, clientA.id)
    assert.equal(inProgView.data.request.status, 'in_progress')
    assert.equal(inProgView.data.request.financialStatus, 'partially_paid')

    // Step H: Private file validation (reject fake/invalid executable) + upload real PDF deliverable + QA gate
    const badUpload = await fetch(`${base}/api/services-center/requests/${reqId}/files`, {
      method: 'POST',
      headers: {
        'x-user': specialistA.id,
        'Content-Type': 'application/octet-stream',
        'x-file-name': encodeURIComponent('malware.exe'),
        'x-file-purpose': 'deliverable'
      },
      body: Buffer.from('MZfakeexe')
    })
    assert.equal(badUpload.status, 400)

    const pdfBytes = Buffer.from('%PDF-1.7\n%BioNOVA Report\n1 0 obj\n<<>>\nendobj\n%%EOF')
    const goodUpload = await fetch(`${base}/api/services-center/requests/${reqId}/files`, {
      method: 'POST',
      headers: {
        'x-user': specialistA.id,
        'Content-Type': 'application/octet-stream',
        'x-file-name': encodeURIComponent('spss-report-v1.pdf'),
        'x-file-purpose': 'deliverable'
      },
      body: pdfBytes
    })
    assert.equal(goodUpload.status, 201)
    const uploadedFile = (await goodUpload.json()).file

    // Specialist submits delivery v1 -> enters internal_qa (NOT yet released to client)
    const delV1 = await call(
      `/api/admin/services-center/requests/${reqId}/deliveries`,
      'POST',
      { summary: 'نسخه اول گزارش تحلیل آماری SPSS و جداول APA آماده بازبینی داخلی است.', fileIds: [uploadedFile.id] },
      specialistA.id
    )
    assert.equal(delV1.status, 201)
    assert.equal(delV1.data.request.status, 'internal_qa')

    // Unauthenticated download -> 401; clientB -> 403; clientA BEFORE QA release -> 403!
    assert.equal((await fetch(`${base}/api/services-center/requests/${reqId}/files/${uploadedFile.id}/download`)).status, 401)
    assert.equal(
      (await fetch(`${base}/api/services-center/requests/${reqId}/files/${uploadedFile.id}/download`, { headers: { 'x-user': clientB.id } })).status,
      403
    )
    assert.equal(
      (await fetch(`${base}/api/services-center/requests/${reqId}/files/${uploadedFile.id}/download`, { headers: { 'x-user': clientA.id } })).status,
      403
    )

    // Manager approves internal QA -> released to client (delivered) -> clientA can download (200)
    const qaApprove = await call(
      `/api/admin/services-center/requests/${reqId}/deliveries/1/qa`,
      'PATCH',
      { decision: 'approved', qaNotes: 'جداول و آزمون‌ها بررسی و تأیید شد.' },
      manager.id
    )
    assert.equal(qaApprove.status, 200)
    assert.equal(qaApprove.data.request.status, 'delivered')

    const clientDownload = await fetch(
      `${base}/api/services-center/requests/${reqId}/files/${uploadedFile.id}/download`,
      { headers: { 'x-user': clientA.id } }
    )
    assert.equal(clientDownload.status, 200)

    // Step I: Client requests revision -> v2 released -> Client confirms completion
    const revRes = await call(
      `/api/services-center/requests/${reqId}/revisions`,
      'POST',
      { details: 'لطفاً جدول مقایسه زیرگروه‌های سنی را نیز در پیوست گزارش اضافه فرمایید.' },
      clientA.id
    )
    assert.equal(revRes.status, 201)
    assert.equal(revRes.data.request.status, 'revision_requested')

    const delV2 = await call(
      `/api/admin/services-center/requests/${reqId}/deliveries`,
      'POST',
      {
        summary: 'نسخه دوم شامل تحلیل زیرگروه‌های سنی پس از بازبینی منتشر شد.',
        fileIds: [uploadedFile.id],
        releaseToClient: true
      },
      manager.id
    )
    assert.equal(delV2.status, 201)
    assert.equal(delV2.data.request.status, 'delivered')

    const completeRes = await call(`/api/services-center/requests/${reqId}/complete`, 'POST', {}, clientA.id)
    assert.equal(completeRes.status, 200)
    assert.equal(completeRes.data.request.status, 'completed')

    // Verify Command Center & honest integration reporting
    const adminOverview = await call('/api/admin/services-center/overview', 'GET', undefined, manager.id)
    assert.equal(adminOverview.status, 200)
    assert.equal(adminOverview.data.integrationsStatus.inAppNotifications, true)
    assert.equal(adminOverview.data.integrationsStatus.cardTransferActive, true)
    const ccGroups = getServicesCenterCommandGroups(getDb(), manager)
    assert.ok(Array.isArray(ccGroups))
  })
})

test('9. Overlap prevention stops double-counting between Prism chart bundle and individual Prism charts/addons', () => {
  const bundle = INITIAL_SERVICES_CATALOG.find((s) => s.id === 'srv-prism-bundle')!
  const result = calculateServiceEstimate(
    bundle,
    {
      serviceId: bundle.id,
      quantity: 1,
      selectedAddonIds: ['addon-single-prism-chart'],
      selectedCompanionServiceIds: ['srv-prism-chart-analysis']
    },
    INITIAL_SERVICES_CATALOG,
    '1405/06/31'
  )

  assert.equal(result.estimatedMinToman, 3_500_000, 'Overlapping single Prism chart must NOT be added to bundle')
  assert.ok(result.overlapNotices.length >= 1, 'Expected explicit overlap explanation notice')
})
