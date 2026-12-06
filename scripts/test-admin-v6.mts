import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { registerAdminWorkspaceV6, resolveMaintenanceConfig } from '../backend/adminWorkspaceV6.ts'

function createMockContext() {
  const now = new Date()
  const isoRecent = new Date(now.getTime() - 2 * 3600_000).toISOString()
  const isoStale = new Date(now.getTime() - 48 * 3600_000).toISOString()

  const users: Record<string, any> = {
    'u-sa': {
      id: 'u-sa',
      name: 'مدیر کل تست',
      email: 'owner@bionovaac.ir',
      phone: '09120000001',
      role: 'superadmin',
      adminPermissions: [],
      createdAt: isoStale,
      lastLoginIp: '185.10.10.10',
    },
    'u-fin': {
      id: 'u-fin',
      name: 'ادمین مالی',
      email: 'finance@bionovaac.ir',
      phone: '09120000002',
      role: 'admin',
      adminPermissions: ['finance'],
      createdAt: isoStale,
    },
    'u-sup': {
      id: 'u-sup',
      name: 'ادمین پشتیبانی',
      email: 'support@bionovaac.ir',
      phone: '09120000003',
      role: 'admin',
      adminPermissions: ['support'],
      createdAt: isoStale,
    },
    'u-an': {
      id: 'u-an',
      name: 'تحلیلگر',
      email: 'analyst@bionovaac.ir',
      phone: '09120000004',
      role: 'admin',
      adminPermissions: ['analytics'],
      createdAt: isoStale,
    },
    'u-stu': {
      id: 'u-stu',
      name: 'دکتر مریم رضایی',
      email: 'maryam@example.com',
      phone: '09121112233',
      role: 'student',
      major: 'پزشکی',
      createdAt: isoRecent,
      lastLoginIp: '91.98.12.34',
    },
  }

  const db: any = {
    users: Object.values(users),
    sessions: [
      { id: 'sess-stu', userId: 'u-stu' },
      { id: 'sess-sa', userId: 'u-sa' },
    ],
    courses: [
      {
        id: 'course-1',
        title: 'کارگاه پیشرفته NGS و بیوانفورماتیک',
        capacity: 40,
        status: 'درحال ثبت‌نام',
      },
    ],
    orders: [
      {
        id: 'ord-paid-1',
        userId: 'u-stu',
        userName: 'دکتر مریم رضایی',
        userEmail: 'maryam@example.com',
        serviceId: 'course-1',
        serviceTitle: 'کارگاه پیشرفته NGS',
        serviceType: 'course',
        amount: 25_000_000, // 2,500,000 Toman
        status: 'تأیید و پرداخت شد',
        discountCode: 'BIO20',
        discountAmount: 5_000_000,
        createdAt: isoRecent,
        verifiedAt: isoRecent,
        receipt: { trackingCode: 'TRK1234', submittedAt: isoStale },
      },
      {
        id: 'ord-pending-1',
        userId: 'u-stu',
        userName: 'دکتر مریم رضایی',
        userEmail: 'maryam@example.com',
        serviceId: 'course-1',
        serviceTitle: 'کارگاه پیشرفته NGS (دوم)',
        serviceType: 'course',
        amount: 10_000_000, // 1,000,000 Toman
        status: 'در انتظار تأیید رسید',
        createdAt: isoStale,
        receipt: { trackingCode: 'TRK1234', submittedAt: isoStale },
      },
    ],
    paymentTransactions: [
      {
        id: 'tx-verified-unsettled',
        provider: 'zarinpal',
        status: 'verified',
        amountToman: 500000,
        payerName: 'کاربر آزمایشی',
        settledOrderIds: [],
        createdAt: isoRecent,
        verifiedAt: isoRecent,
      },
      {
        id: 'tx-stale-pending',
        provider: 'zarinpal',
        status: 'pending',
        amountToman: 300000,
        payerName: 'کاربر منتظر',
        settledOrderIds: [],
        createdAt: isoStale,
      },
    ],
    discountCodes: [{ code: 'BIO20', percent: 20, maxUses: 50 }],
    abandonedCheckouts: [{ id: 'ab-1', courseId: 'course-1', amount: 15_000_000, createdAt: isoRecent }],
    tickets: [
      {
        id: 'tkt-1',
        ticketNumber: 'T-1001',
        userId: 'u-stu',
        userEmail: 'maryam@example.com',
        userName: 'دکتر مریم رضایی',
        subject: 'سؤال درباره سرفصل بیوانفورماتیک',
        status: 'open',
        createdAt: isoStale,
        updatedAt: isoStale,
        messages: [{ id: 'm1', senderType: 'user', body: 'سلام' }],
      },
    ],
    reviews: [
      { id: 'rev-1', userId: 'u-stu', rating: 5, text: 'عالی بود', status: 'pending' },
      { id: 'rev-2', userId: 'u-stu', rating: 4, text: 'مفید بود', status: 'pending' },
    ],
    researchArticles: [{ id: 'art-1', title: 'پژوهش بیوانفورماتیک ژنومیکس' }],
    notes: [],
    clientErrors: [{ id: 'err-1', message: 'Test error', lastSeenAt: isoRecent }],
    servicesCenter: {
      requests: [
        {
          id: 'srv-1',
          trackingCode: 'SRV-901',
          userId: 'u-stu',
          userName: 'دکتر مریم رضایی',
          title: 'تحلیل داده بیوانفورماتیک',
          serviceTitleSnapshot: 'آنالیز NGS',
          status: 'in_progress',
          assignedSpecialistId: 'u-sa',
          assignedSpecialistName: 'مدیر کل تست',
          createdAt: isoStale,
          timeline: { dueAt: isoStale },
        },
      ],
    },
    auditLogs: [],
  }

  const questionStore = {
    db: {
      prepare(sql: string) {
        return {
          get() {
            if (sql.includes("name='exam_attempts'")) return { c: 1 }
            if (sql.includes('exam_attempts')) return { c: 12 }
            if (sql.includes('published=1')) return { c: 42 }
            return { c: 50 }
          },
        }
      },
    },
  }

  const app = express()
  app.use(express.json())
  registerAdminWorkspaceV6(app, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    getAuthUser: (req: any) => {
      const uid = req.headers['x-test-user'] as string
      return uid ? users[uid] || null : null
    },
    root: process.cwd(),
    addAuditLog: (action: string, actor: string, details: string) => {
      db.auditLogs.push({ id: `log-${db.auditLogs.length + 1}`, action, actor, details })
    },
    questionStore,
    systemLogger: { stats: () => ({ authFailures24h: 1, serverErrors24h: 0 }) },
  })

  return { app, db }
}

async function withServer(run: (baseUrl: string, db: any) => Promise<void>) {
  const { app, db } = createMockContext()
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const addr = server.address() as any
  const baseUrl = `http://127.0.0.1:${addr.port}`
  try {
    await run(baseUrl, db)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

test('analytics & funnel endpoint calculates Toman metrics and enforces scope boundaries', async () => {
  await withServer(async (baseUrl) => {
    const denied = await fetch(`${baseUrl}/api/admin/analytics?days=30`, {
      headers: { 'x-test-user': 'u-sup' },
    })
    assert.equal(denied.status, 403)

    const res = await fetch(`${baseUrl}/api/admin/analytics?days=30`, {
      headers: { 'x-test-user': 'u-an' },
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.days, 30)
    assert.equal(data.dailySeries.length, 30)
    assert.equal(data.summary.windowRevenueToman, 2_500_000)
    assert.equal(data.summary.windowPaidOrders, 1)
    assert.equal(data.funnel.abandonedCount, 1)
    assert.equal(data.questionBankStats.totalQuestions, 50)
    assert.equal(data.questionBankStats.examAttemptsCount, 12)
    assert.equal(data.servicesCenterStats.overdueRequests, 1)
    assert.ok(data.discountRoi.some((d: any) => d.code === 'BIO20' && d.netRevenueToman === 2_500_000))
  })
})

test('finance reconciliation detects duplicate tracking codes and gateway anomalies', async () => {
  await withServer(async (baseUrl) => {
    const denied = await fetch(`${baseUrl}/api/admin/finance/reconciliation`, {
      headers: { 'x-test-user': 'u-sup' },
    })
    assert.equal(denied.status, 403)

    const res = await fetch(`${baseUrl}/api/admin/finance/reconciliation`, {
      headers: { 'x-test-user': 'u-fin' },
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    const kinds = new Set(data.issues.map((i: any) => i.kind))
    assert.ok(kinds.has('duplicate_tracking'))
    assert.ok(kinds.has('verified_without_order'))
    assert.ok(kinds.has('stale_pending_tx'))
    assert.equal(data.summary.gatewayVerifiedCount, 1)
    assert.equal(data.summary.gatewayPendingCount, 1)
  })
})

test('global admin search and Customer 360 strictly redact cross-scope PII & financials', async () => {
  await withServer(async (baseUrl) => {
    // Search: finance admin gets orders, no tickets
    const finSearch = await (
      await fetch(`${baseUrl}/api/admin/search?q=bio`, {
        headers: { 'x-test-user': 'u-fin' },
      })
    ).json()
    assert.equal(finSearch.tickets.length, 0)
    assert.equal(finSearch.content.length, 0)

    const supSearch = await (
      await fetch(`${baseUrl}/api/admin/search?q=بیوانفورماتیک`, {
        headers: { 'x-test-user': 'u-sup' },
      })
    ).json()
    assert.equal(supSearch.tickets.length, 1)
    assert.equal(supSearch.orders.length, 0)

    // Customer 360 for support-only admin hides financial totals and lastLoginIp
    const sup360 = await (
      await fetch(`${baseUrl}/api/admin/customers/u-stu/summary`, {
        headers: { 'x-test-user': 'u-sup' },
      })
    ).json()
    assert.equal(sup360.permissions.canViewFinance, false)
    assert.equal(sup360.totalSpentToman, null)
    assert.equal(sup360.orders.length, 0)
    assert.equal(sup360.tickets.length, 1)
    assert.equal(sup360.profile.lastLoginIp, undefined)

    // Superadmin sees full financials & IP
    const sa360 = await (
      await fetch(`${baseUrl}/api/admin/customers/u-stu/summary`, {
        headers: { 'x-test-user': 'u-sa' },
      })
    ).json()
    assert.equal(sa360.permissions.canViewFinance, true)
    assert.equal(sa360.totalSpentToman, 2_500_000)
    assert.equal(sa360.orders.length, 2)
    assert.equal(sa360.profile.lastLoginIp, '91.98.12.34')
  })
})

test('bulk actions validate scopes, approve orders, update tickets/reviews, and protect superadmin', async () => {
  await withServer(async (baseUrl, db) => {
    // Bulk orders approval
    const ordRes = await fetch(`${baseUrl}/api/admin/bulk/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-fin' },
      body: JSON.stringify({ ids: ['ord-pending-1'], action: 'approve_receipts' }),
    })
    assert.equal(ordRes.status, 200)
    assert.equal((await ordRes.json()).updatedCount, 1)
    assert.equal(db.orders.find((o: any) => o.id === 'ord-pending-1').status, 'تأیید و پرداخت شد')

    // Bulk tickets transition to in_progress
    const tktRes = await fetch(`${baseUrl}/api/admin/bulk/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sup' },
      body: JSON.stringify({ ids: ['tkt-1'], status: 'in_progress' }),
    })
    assert.equal(tktRes.status, 200)
    assert.equal(db.tickets[0].status, 'in_progress')

    // Bulk reviews approve then delete
    const revDel = await fetch(`${baseUrl}/api/admin/bulk/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sa' },
      body: JSON.stringify({ ids: ['rev-1'], action: 'delete' }),
    })
    assert.equal(revDel.status, 200)
    assert.equal(db.reviews.length, 1)

    // Bulk users: non-owner denied; owner cannot disable superadmin/self, only student disabled + session cleared
    const deniedUsers = await fetch(`${baseUrl}/api/admin/bulk/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sup' },
      body: JSON.stringify({ ids: ['u-stu'], action: 'disable' }),
    })
    assert.equal(deniedUsers.status, 403)

    const okUsers = await fetch(`${baseUrl}/api/admin/bulk/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sa' },
      body: JSON.stringify({ ids: ['u-sa', 'u-stu'], action: 'disable' }),
    })
    assert.equal(okUsers.status, 200)
    assert.equal((await okUsers.json()).updatedCount, 1)
    assert.equal(db.users.find((u: any) => u.id === 'u-stu').disabled, true)
    assert.equal(db.users.find((u: any) => u.id === 'u-sa').disabled, undefined)
    assert.ok(!db.sessions.some((s: any) => s.userId === 'u-stu'))
  })
})

test('canned replies CRUD protects default templates and manages custom replies', async () => {
  await withServer(async (baseUrl) => {
    const listRes = await fetch(`${baseUrl}/api/admin/canned-replies?category=ticket`, {
      headers: { 'x-test-user': 'u-sup' },
    })
    assert.equal(listRes.status, 200)
    const listData = await listRes.json()
    assert.ok(listData.items.length >= 3)

    // Default templates cannot be deleted
    const delDefault = await fetch(`${baseUrl}/api/admin/canned-replies/canned-ticket-welcome`, {
      method: 'DELETE',
      headers: { 'x-test-user': 'u-sup' },
    })
    assert.equal(delDefault.status, 404)

    const createdRes = await fetch(`${baseUrl}/api/admin/canned-replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sup' },
      body: JSON.stringify({ category: 'ticket', title: 'پاسخ تست', body: 'متن آزمایشی استاندارد برای پاسخ' }),
    })
    assert.equal(createdRes.status, 201)
    const created = await createdRes.json()

    const delCustom = await fetch(`${baseUrl}/api/admin/canned-replies/${created.item.id}`, {
      method: 'DELETE',
      headers: { 'x-test-user': 'u-sup' },
    })
    assert.equal(delCustom.status, 200)
  })
})

test('maintenance mode and security digest alerts config persist and evaluate thresholds', async () => {
  await withServer(async (baseUrl, db) => {
    const putMaint = await fetch(`${baseUrl}/api/admin/security/maintenance`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sa' },
      body: JSON.stringify({
        enabled: true,
        scope: 'checkout',
        message: 'درگاه پرداخت موقتاً در حال به‌روزرسانی بانکی است.',
      }),
    })
    assert.equal(putMaint.status, 200)

    const resolved = resolveMaintenanceConfig(db)
    assert.equal(resolved.enabled, true)
    assert.equal(resolved.scope, 'checkout')

    const pubRead = await (await fetch(`${baseUrl}/api/site/maintenance`)).json()
    assert.equal(pubRead.enabled, true)
    assert.equal(pubRead.scope, 'checkout')

    await fetch(`${baseUrl}/api/admin/security/alerts-config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sa' },
      body: JSON.stringify({
        diskPercentThreshold: 80,
        ramPercentThreshold: 90,
        clientErrors24hThreshold: 1,
        pendingReceiptsHoursThreshold: 12,
        openTicketsHoursThreshold: 12,
        digestEmail: 'alerts@bionovaac.ir',
      }),
    })

    const preview = await (
      await fetch(`${baseUrl}/api/admin/security/digest/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-sa' },
        body: JSON.stringify({ sendEmail: false }),
      })
    ).json()
    assert.equal(preview.metrics.overdueTickets, 1)
    assert.equal(preview.metrics.overdueReceipts, 1)
    assert.ok(preview.alerts.length >= 2)
  })
})
