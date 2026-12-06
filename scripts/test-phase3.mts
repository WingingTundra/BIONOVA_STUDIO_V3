import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import { QuestionStore } from '../backend/questionStore.ts'
import { AttendanceStore, AttendanceError, registerAttendanceV5 } from '../backend/attendanceV5.ts'
import { registerEventsCenterV5, buildEventRegistrations } from '../backend/eventsCenterV5.ts'
import { registerPlatformV3, syncTaxonomyMemory } from '../backend/platformV3.ts'
import {
  classifyEventLifecycle,
  sortEventsForCategory,
  normalizeDeliveryFormat,
} from '../src/lib/eventsV5.ts'
import {
  questionDepartments,
  questionOrgans,
  departmentExams,
} from '../src/lib/questionBank.ts'

function tempSqlite(name: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `bionova-p3-${name}-`))
  return { dir, file: path.join(dir, 'questions.sqlite') }
}

function makeMockApp() {
  const app = express()
  app.use(express.json())
  let activeUser: any = null
  const setUser = (u: any) => {
    activeUser = u
  }
  const getAuthUser = () => activeUser
  const rateLimiter = () => (_req: any, _res: any, next: any) => next()
  return { app, setUser, getAuthUser, rateLimiter }
}

async function startHttp(app: any) {
  return await new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr: any = server.address()
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(() => r())),
      })
    })
  })
}

// ─────────────────────────────────────────────────────────────
// PART A — CENTRALIZED EVENT MANAGEMENT, SORTING, HYBRID & REGISTRATIONS
// ─────────────────────────────────────────────────────────────
test('Phase 3A: Event lifecycle classification & timestamp sorting (nearest upcoming first, undated never fabricated)', () => {
  const now = Date.parse('2026-06-15T12:00:00.000Z')
  const events = [
    { id: 'far-future', title: 'رویداد دورتر', startsAt: '2026-08-01T10:00:00.000Z', duration: '4 ساعت', status: 'ثبت‌نام باز' },
    { id: 'near-future', title: 'رویداد نزدیک‌تر', startsAt: '2026-06-20T10:00:00.000Z', duration: '4 ساعت', status: 'ثبت‌نام باز' },
    { id: 'mid-future', title: 'رویداد میانی', startsAt: '2026-07-05T10:00:00.000Z', duration: '4 ساعت', status: 'ثبت‌نام باز' },
    { id: 'ongoing-now', title: 'رویداد در حال برگزاری', startsAt: '2026-06-15T10:00:00.000Z', endsAt: '2026-06-15T15:00:00.000Z', status: 'در حال برگزاری' },
    { id: 'recent-done', title: 'تازه برگزار شده', startsAt: '2026-06-10T09:00:00.000Z', endsAt: '2026-06-10T13:00:00.000Z', status: 'ثبت‌نام باز' },
    { id: 'old-done', title: 'قدیمی‌تر برگزار شده', startsAt: '2026-04-01T09:00:00.000Z', endsAt: '2026-04-01T13:00:00.000Z', status: 'ثبت‌نام باز' },
    { id: 'cancelled-ev', title: 'رویداد لغوشده', startsAt: '2026-07-10T10:00:00.000Z', cancelled: true, status: 'لغو شده' },
    { id: 'undated-ev', title: 'رویداد بدون تاریخ', status: 'ثبت‌نام باز' },
  ]

  assert.equal(classifyEventLifecycle(events[3], now), 'ongoing')
  assert.equal(classifyEventLifecycle(events[1], now), 'upcoming')
  assert.equal(classifyEventLifecycle(events[4], now), 'completed')
  assert.equal(classifyEventLifecycle(events[6], now), 'cancelled')
  assert.equal(classifyEventLifecycle(events[7], now), 'undated')

  const upcomingSorted = sortEventsForCategory(
    events.filter((e) => classifyEventLifecycle(e, now) === 'upcoming'),
    'upcoming',
    now
  )
  assert.deepEqual(
    upcomingSorted.map((e) => e.id),
    ['near-future', 'mid-future', 'far-future']
  )

  const completedSorted = sortEventsForCategory(
    events.filter((e) => classifyEventLifecycle(e, now) === 'completed'),
    'completed',
    now
  )
  assert.deepEqual(
    completedSorted.map((e) => e.id),
    ['recent-done', 'old-done']
  )
})

test('Phase 3A: Hybrid event details preservation, registration separation, authorization & CSV export', async () => {
  const { app, setUser, getAuthUser } = makeMockApp()
  const db: any = {
    courses: [
      {
        id: 'ev-hybrid',
        title: 'کنفرانس هیبرید بالینی',
        startsAt: '2026-07-01T08:00:00.000Z',
        format: 'ترکیبی',
        deliveryFormat: 'hybrid',
        price: '۵۰۰ هزار تومان',
        priceAmount: 500000,
        status: 'ثبت‌نام باز',
      },
    ],
    users: [
      { id: 'u-confirmed', name: 'دکتر سارا احمدی', email: 'sara@example.com', phone: '09121111111' },
      { id: 'u-pending', name: '=CMD() مهدی رضایی', email: 'mahdi@example.com', phone: '09122222222' },
      { id: 'u-rejected', name: 'علی کریمی', email: 'ali@example.com', phone: '09123333333' },
    ],
    orders: [
      { id: 'o-1', userId: 'u-confirmed', serviceId: 'ev-hybrid', status: 'تأیید و پرداخت شد', amount: 5000000 },
      { id: 'o-2', userId: 'u-pending', serviceId: 'ev-hybrid', status: 'در انتظار تأیید رسید', amount: 5000000 },
      { id: 'o-3', userId: 'u-rejected', serviceId: 'ev-hybrid', status: 'رد شده', amount: 5000000 },
    ],
  }
  registerEventsCenterV5(app, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    getAuthUser,
    addAuditLog: () => {},
  })
  const srv = await startHttp(app)
  try {
    // Unauthorized student cannot read registrations
    setUser({ id: 'u-confirmed', role: 'student' })
    const denied = await fetch(`${srv.url}/api/admin/events/ev-hybrid/registrations`)
    assert.equal(denied.status, 403)

    // Events admin (without finance scope) can read registrations WITHOUT internal amount field
    setUser({ id: 'adm-ev', role: 'admin', adminPermissions: ['events'] })
    const regRes = await fetch(`${srv.url}/api/admin/events/ev-hybrid/registrations`)
    assert.equal(regRes.status, 200)
    const regJson = await regRes.json()
    assert.equal(regJson.counts.total, 3)
    assert.equal(regJson.counts.confirmed, 1)
    assert.equal(regJson.counts.pending, 1)
    assert.equal(regJson.counts.other, 1)
    assert.equal(regJson.items[0].amount, undefined)

    // CSV export neutralizes formula injection (=CMD())
    const csvRes = await fetch(`${srv.url}/api/admin/events/ev-hybrid/registrations-export`)
    assert.equal(csvRes.status, 200)
    const csvText = await csvRes.text()
    assert.ok(csvText.includes("'=CMD() مهدی رضایی"))

    // Hybrid update preserves BOTH online AND physical fields
    const patchRes = await fetch(`${srv.url}/api/admin/events/ev-hybrid/details`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deliveryFormat: 'hybrid',
        onlinePlatform: 'اسکای‌روم',
        onlineAccessUrl: 'https://skyroom.online/ch/bionova/hybrid',
        onlineLinkReleased: true,
        onlineCapacity: 200,
        onlinePrice: 300000,
        physicalAddress: 'تهران، دانشگاه علوم پزشکی، تالار ابن‌سینا',
        locationNotes: 'ورودی شرقی، طبقه دوم',
        physicalCapacity: 80,
        physicalPrice: 500000,
      }),
    })
    assert.equal(patchRes.status, 200)
    const patched = (await patchRes.json()).course
    assert.equal(normalizeDeliveryFormat(patched), 'hybrid')
    assert.equal(patched.onlinePlatform, 'اسکای‌روم')
    assert.equal(patched.onlineAccessUrl, 'https://skyroom.online/ch/bionova/hybrid')
    assert.equal(patched.physicalAddress, 'تهران، دانشگاه علوم پزشکی، تالار ابن‌سینا')
    assert.equal(patched.physicalCapacity, 80)
    assert.equal(patched.onlineCapacity, 200)
    assert.ok(buildEventRegistrations(db, 'ev-hybrid', { canViewFinance: true })!.items[0].amount === 5000000)
  } finally {
    await srv.close()
  }
})

// ─────────────────────────────────────────────────────────────
// PART B — 10-SESSION ATTENDANCE & 10-HOUR QR WINDOW
// ─────────────────────────────────────────────────────────────
test('Phase 3B: 10-session setup, 10-hour QR window, rotation, expiry, duplicate protection, safe resize & audit', () => {
  const { dir, file } = tempSqlite('attendance')
  const qStore = new QuestionStore(file)
  try {
    const db: any = {
      courses: [{ id: 'ev-10', title: 'دوره ۱۰ جلسه‌ای بالینی' }],
      users: [
        { id: 'u1', name: 'نرگس محمدی', email: 'narges@example.com' },
        { id: 'u2', name: 'پویا حسینی', email: 'pouya@example.com' },
        { id: 'u-unpaid', name: 'کاربر ثبت‌نام‌نشده', email: 'unpaid@example.com' },
      ],
      orders: [
        { id: 'o1', userId: 'u1', serviceId: 'ev-10', status: 'تأیید و پرداخت شد' },
        { id: 'o2', userId: 'u2', serviceId: 'ev-10', status: 'تکمیل شده' },
        { id: 'o3', userId: 'u-unpaid', serviceId: 'ev-10', status: 'در انتظار پرداخت' },
      ],
    }

    const att = new AttendanceStore(qStore.db, () => db)
    assert.equal(att.maxWindowMinutes, 600)
    assert.equal(att.defaultWindowMinutes, 600)

    // 1. Configure 10 sessions
    const sessions = att.configure('ev-10', 10, 'admin-1')
    assert.equal(sessions.length, 10)

    // 2. Rename session 1
    const renamed = att.renameSession(sessions[0].id, 'جلسه ۱: مبانی بالینی و ارزیابی اولیه', 'admin-1')
    assert.equal(renamed.title, 'جلسه ۱: مبانی بالینی و ارزیابی اولیه')

    // 3. Reject > 10 hours (e.g. 601 minutes)
    assert.throws(() => att.open(sessions[0].id, 'admin-1', 'DYNAMIC', 601), AttendanceError)

    // 4. Open Session 1 with default 10-hour window
    const beforeOpen = Date.now()
    const win1 = att.open(sessions[0].id, 'admin-1', 'DYNAMIC')
    const tok1 = att.rotate(win1, 'admin-1')
    const windowDurationMs = tok1.windowEndsAt - beforeOpen
    assert.ok(windowDurationMs >= 599 * 60000 && windowDurationMs <= 601 * 60000, 'Default window must be ~10 hours')
    assert.equal(tok1.refreshMs, 30000, 'Dynamic QR rotation must remain 30s inside the 10-hour window')

    // 5. Open Session 2 separately with custom 4-hour (240 min) window
    const win2 = att.open(sessions[1].id, 'admin-1', 'DYNAMIC', 240)
    const tok2 = att.rotate(win2, 'admin-1')
    assert.notEqual(tok1.sessionId, tok2.sessionId)
    assert.notEqual(tok1.token, tok2.token)

    // 6. Valid check-in for u1 on session 1, duplicate check-in is idempotent
    const firstCheck = att.check(tok1.token, 'u1')
    assert.equal(firstCheck.status, 'checked_in')
    const dupCheck = att.check(tok1.token, 'u1')
    assert.equal(dupCheck.status, 'already_checked_in')

    // 7. Unregistered / unpaid user cannot check in
    assert.throws(() => att.check(tok1.token, 'u-unpaid'), AttendanceError)

    // 8. Forged token rejected
    assert.throws(() => att.check('invalid-forged-token', 'u2'), AttendanceError)

    // 9. Manual close invalidates token immediately
    att.close(win1, 'admin-1', 'CLOSED')
    assert.throws(() => att.check(tok1.token, 'u2'), AttendanceError)

    // 10. Automatic expiration after 10 hours rejects check-in & marks window EXPIRED
    qStore.db.prepare('UPDATE attendance_windows_v5 SET ends_at=? WHERE id=?').run(Date.now() - 1000, win2)
    assert.throws(() => att.check(tok2.token, 'u2'), AttendanceError)
    const expiredWin: any = qStore.db.prepare('SELECT status FROM attendance_windows_v5 WHERE id=?').get(win2)
    assert.equal(expiredWin?.status, 'EXPIRED')

    // 11. Reducing session count NEVER deletes historical attendance records!
    att.mark(sessions[9].id, 'u1', 'admin-1', 'PRESENT', 'MANUAL')
    const afterShrink = att.configure('ev-10', 5, 'admin-1')
    // Sessions 1..5 active, sessions 6..9 empty PLANNED archived, session 10 preserved because it has a record!
    assert.ok(afterShrink.some((s: any) => s.id === sessions[9].id), 'Session 10 with record must be preserved')
    const savedRec: any = qStore.db
      .prepare('SELECT * FROM attendance_records_v5 WHERE session_id=? AND user_id=?')
      .get(sessions[9].id, 'u1')
    assert.equal(savedRec?.status, 'PRESENT')

    // 12. Superadmin correction requires mandatory reason & writes audit log
    assert.throws(() => att.mark(sessions[0].id, 'u2', 'super-1', 'EXCUSED', 'CORRECTION', ''), AttendanceError)
    const corr = att.mark(sessions[0].id, 'u2', 'super-1', 'EXCUSED', 'CORRECTION', 'گواهی پزشکی تأیید شد')
    assert.equal(corr.status, 'checked_in')

    // 13. Audit history includes rename, open, check-in, close, configure, correction
    const audit = att.auditHistory('ev-10', 50)
    assert.ok(audit.some((a: any) => a.action === 'RENAME_SESSION'))
    assert.ok(audit.some((a: any) => a.action === 'CORRECTION' && a.reason === 'گواهی پزشکی تأیید شد'))

    // 14. Unfinished & cancelled sessions do NOT count as absences in certificate eligibility
    qStore.db.prepare("UPDATE event_sessions_v5 SET status='CANCELLED' WHERE id=?").run(sessions[1].id)
    const rep = att.report('ev-10')
    const u1Row = rep.rows.find((r: any) => r.id === 'u1')
    assert.equal(u1Row.absent, 0)
    assert.equal(u1Row.certificate, 'PENDING')
  } finally {
    qStore.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

// ─────────────────────────────────────────────────────────────
// PART C & D — QUESTION EDITING, TAG PERSISTENCE, TAXONOMY & DYNAMIC DEPARTMENTS
// ─────────────────────────────────────────────────────────────
test('Phase 3C: Question editing preserves ID, increments version, keeps removed tags permanently removed', () => {
  const { dir, file } = tempSqlite('questions')
  const store = new QuestionStore(file)
  try {
    // Create published question with tags that match auto-classify keywords ('قلب', 'ارشد')
    const created = store.save(
      {
        q: 'کدام یافته در نارسایی قلبی چپ شایع‌تر است؟',
        options: ['ادم ریوی', 'ادم محیطی ایزوله', 'هیپوتانسیون خفیف', 'برادیکاردی'],
        answer: 0,
        explanation: 'نارسایی قلب چپ منجر به احتقان ریوی و ادم ریه می‌شود.',
        optionExplanations: ['پاسخ صحیح است.', 'بیشتر در نارسایی راست دیده می‌شود.', 'اختصاصی نیست.', 'معمولاً تاکی‌کاردی رخ می‌دهد.'],
        departments: ['nursing'],
        bodySystems: ['cardiovascular'],
        tags: ['قلب', 'نارسایی قلبی', 'ارشد'],
        reference: 'Brunner & Suddarth 15th ed',
        published: true,
        sourceKind: 'practice',
      },
      'admin-1'
    )
    assert.equal(created.version, 1)
    assert.deepEqual(created.tags, ['قلب', 'نارسایی قلبی', 'ارشد'])

    // Edit: update prompt, REMOVE 'قلب' and 'ارشد', add 'بالینی'
    const edited = store.save(
      {
        ...created,
        q: 'مهم‌ترین نشانه بالینی نارسایی بطن چپ کدام است؟',
        tags: ['نارسایی قلبی', 'بالینی'],
      },
      'admin-1',
      created.id
    )

    assert.equal(edited.id, created.id, 'Edit must NOT create a duplicate question')
    assert.equal(edited.version, 2, 'Edit must increment version')
    assert.deepEqual(edited.tags, ['نارسایی قلبی', 'بالینی'], 'Removed tags must stay removed after save')

    // Reload from SQLite directly to prove persistence
    const reloaded = store.get(created.id)!
    assert.equal(reloaded.q, 'مهم‌ترین نشانه بالینی نارسایی بطن چپ کدام است؟')
    assert.deepEqual(reloaded.tags, ['نارسایی قلبی', 'بالینی'])
    assert.equal(store.all().length, 1, 'Total question count must remain 1 (no duplicates)')

    // Revision history recorded both create and update
    const hist: any[] = store.history(created.id)
    assert.equal(hist.length, 2)
    assert.equal(hist[0].action, 'update')
    assert.equal(hist[1].action, 'create')

    // Stale version conflict rejected with 409
    assert.throws(
      () => store.save({ ...created, version: 1, q: 'تداخل نسخه' }, 'admin-2', created.id),
      (err: any) => err.status === 409
    )
  } finally {
    store.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Phase 3C & 3D: Unified Taxonomy CRUD, Dynamic Departments, Safe Delete w/ Reassignment & Restart Persistence', async () => {
  const { dir, file } = tempSqlite('taxonomy')
  const qStore = new QuestionStore(file)
  const { app, setUser, getAuthUser } = makeMockApp()

  // Simulated persistent JSON store
  let persistedJson = JSON.stringify({
    departments: [],
    departmentResources: [],
    questionTaxonomy: { departments: [], topics: [], exams: [] },
    orders: [],
    users: [],
    courses: [],
  })
  const readDb = () => JSON.parse(persistedJson)
  const writeDb = (next: any) => {
    persistedJson = JSON.stringify(next)
  }

  syncTaxonomyMemory(readDb())
  registerPlatformV3(app, { readDb, writeDb, getAuthUser, questionStore: qStore })
  const srv = await startHttp(app)

  try {
    setUser({ id: 'content-admin', role: 'admin', adminPermissions: ['content'] })

    // 1. Create a brand new specialized department dynamically (e.g. Physiotherapy)
    const createDeptRes = await fetch(`${srv.url}/api/admin/departments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'فیزیوتراپی و توانبخشی',
        titleEn: 'Physiotherapy',
        slug: 'physiotherapy',
        description: 'آموزش تخصصی توانبخشی عصبی-عضلانی و ارتوپدی',
        visible: true,
        order: 7,
      }),
    })
    assert.equal(createDeptRes.status, 201)

    // 2. Appears immediately in public /api/departments & /api/question-taxonomy
    const pubDeps = await (await fetch(`${srv.url}/api/departments`)).json()
    assert.ok(pubDeps.items.some((d: any) => d.slug === 'physiotherapy' && d.title === 'فیزیوتراپی و توانبخشی'))
    assert.ok(questionDepartments.some((d) => d.id === 'physiotherapy'))

    // 3. Create a custom topic & custom exam under the new department
    const createTopicRes = await fetch(`${srv.url}/api/admin/question-taxonomy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'topics', label: 'بیومکانیک حرکتی' }),
    })
    assert.equal(createTopicRes.status, 201)
    const topicId = (await createTopicRes.json()).createdId

    const createExamRes = await fetch(`${srv.url}/api/admin/question-taxonomy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'exams', label: 'آزمون جامع فیزیوتراپی', department: 'physiotherapy' }),
    })
    assert.equal(createExamRes.status, 201)
    const examId = (await createExamRes.json()).createdId

    // 4. Create a published question inside the new dynamic department, topic, and exam
    const physQuestion = qStore.save(
      {
        q: 'کدام عضله نقش اصلی در ابداکشن شانه در ۳۰ درجه اول دارد؟',
        options: ['سوپرااسپیناتوس', 'اینفرااسپیناتوس', 'ترس مینور', 'ساب‌اسکاپولاریس'],
        answer: 0,
        explanation: 'عضله سوپرااسپیناتوس آغازگر ابداکشن مفصل گلنوهومرال است.',
        optionExplanations: ['درست است.', 'روتاتور خارجی است.', 'روتاتور خارجی است.', 'روتاتور داخلی است.'],
        departments: ['physiotherapy'],
        bodySystems: [topicId],
        examSources: [{ examId, year: 1404 }],
        tags: ['شانه', 'ارتوپدی'],
        reference: 'Magee Orthopedic Physical Assessment',
        published: true,
        sourceKind: 'official',
      },
      'content-admin'
    )
    assert.deepEqual(physQuestion.departments, ['physiotherapy'])

    // 5. Rename topic & verify persistence across simulated restart!
    const renameRes = await fetch(`${srv.url}/api/admin/question-taxonomy/topics/${topicId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'بیومکانیک و کینزیولوژی' }),
    })
    assert.equal(renameRes.status, 200)

    // Simulate restart by resetting in-memory arrays and re-hydrating from persisted JSON
    questionDepartments.length = 0
    questionOrgans.length = 0
    departmentExams.length = 0
    syncTaxonomyMemory(readDb())

    assert.ok(questionDepartments.some((d) => d.id === 'physiotherapy'))
    assert.equal(questionOrgans.find((o) => o.id === topicId)?.label, 'بیومکانیک و کینزیولوژی')
    assert.equal(departmentExams.find((e) => e.id === examId)?.department, 'physiotherapy')

    // 6. Attempt destructive delete of referenced department -> MUST block with 409!
    const blockedDel = await fetch(`${srv.url}/api/admin/departments/physiotherapy`, { method: 'DELETE' })
    assert.equal(blockedDel.status, 409)
    const blockedBody = await blockedDel.json()
    assert.equal(blockedBody.inUse, true)
    assert.equal(blockedBody.references.questions, 1)
    assert.equal(blockedBody.references.exams, 1)

    // 7. Archive department -> hidden from public /api/departments, existing question still intact
    const archiveRes = await fetch(`${srv.url}/api/admin/departments/physiotherapy/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived: true }),
    })
    assert.equal(archiveRes.status, 200)
    const pubAfterArchive = await (await fetch(`${srv.url}/api/departments`)).json()
    assert.ok(!pubAfterArchive.items.some((d: any) => d.slug === 'physiotherapy'))

    // 8. Safe delete with replacementId reassigns question & exam cleanly to 'allied-health'
    const safeDel = await fetch(`${srv.url}/api/admin/departments/physiotherapy`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replacementId: 'allied-health' }),
    })
    assert.equal(safeDel.status, 200)
    const migratedQ = qStore.get(physQuestion.id)!
    assert.deepEqual(migratedQ.departments, ['allied-health'])
    assert.equal(departmentExams.find((e) => e.id === examId)?.department, 'allied-health')
  } finally {
    await srv.close()
    qStore.close()
    fs.rmSync(dir, { recursive: true, force: true })
    // Restore default in-memory taxonomy cleanly for any subsequent test files
    syncTaxonomyMemory({ departments: [], questionTaxonomy: { departments: [], topics: [], exams: [] } })
  }
})
