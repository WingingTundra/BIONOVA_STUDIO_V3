import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { registerEventsCenterV5 } from '../backend/eventsCenterV5.ts'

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

test('Master Completion: Event lifecycle routes (duplicate, archive, cancel-with-reason, reopen, revoke-link, feedback) & RBAC', async () => {
  let currentUser: any = { id: 'admin-events', name: 'مدیر رویداد', role: 'admin', adminPermissions: ['events'] }
  const db: any = {
    courses: [
      {
        id: 'evt-bio-1',
        title: 'کارگاه بیوانفورماتیک کاربردی',
        description: 'آموزش عملی تحلیل توالی‌ها',
        level: 'تخصصی',
        format: 'آنلاین',
        deliveryFormat: 'hybrid',
        onlinePlatform: 'اسکای‌روم',
        onlineAccessUrl: 'https://skyroom.online/ch/bionova/secret-room-1',
        onlineLinkReleased: true,
        physicalAddress: 'تهران، دانشگاه علوم پزشکی',
        price: '۲,۰۰۰,۰۰۰ تومان',
        priceAmount: 20000000,
        capacity: 40,
        startsAt: new Date(Date.now() + 86400_000 * 5).toISOString(),
        status: 'ثبت‌نام باز',
        waitlist: [{ id: 'w1', userName: 'منتظر' }],
      },
    ],
    orders: [
      {
        id: 'ord-1',
        serviceId: 'evt-bio-1',
        userId: 'u-1',
        userName: 'سارا رضایی',
        status: 'تأیید و پرداخت شد',
        amount: 20000000,
        createdAt: new Date().toISOString(),
      },
    ],
    reviews: [
      {
        id: 'rev-1',
        eventId: 'evt-bio-1',
        eventTitle: 'کارگاه بیوانفورماتیک کاربردی',
        userName: 'سارا رضایی',
        rating: 5,
        professorRating: 5,
        venueRating: 4,
        organizationRating: 5,
        comment: 'بسیار کاربردی و منظم بود.',
      },
      {
        id: 'rev-other',
        eventId: 'evt-other',
        eventTitle: 'دوره دیگر',
        rating: 3,
        comment: 'نباید در این رویداد برگردد.',
      },
    ],
    eventQuestions: [
      {
        id: 'q-1',
        eventId: 'evt-bio-1',
        userName: 'علی کریمی',
        question: 'آیا گواهی دوزبانه صادر می‌شود؟',
        answer: 'بله، پس از حضور کامل صادر می‌گردد.',
      },
    ],
    auditLogs: [],
  }

  const app = express()
  app.use(express.json())
  registerEventsCenterV5(app, {
    readDb: () => db,
    writeDb: (next: any) => Object.assign(db, next),
    getAuthUser: () => currentUser,
  })

  await withServer(app, async (base) => {
    // 1. Duplicate event
    const dupRes = await fetch(`${base}/api/admin/events/evt-bio-1/duplicate`, { method: 'POST' })
    assert.equal(dupRes.status, 201)
    const dupData = await dupRes.json()
    assert.ok(dupData.course.id && dupData.course.id !== 'evt-bio-1')
    assert.ok(String(dupData.course.title).includes('کپی'))
    assert.equal(dupData.course.onlineLinkReleased, false)
    assert.equal(dupData.course.cancelled, false)
    assert.deepEqual(dupData.course.waitlist, [])
    assert.equal(db.courses.length, 2)

    const getMainCourse = () => db.courses.find((c: any) => c.id === 'evt-bio-1')

    // 2. Revoke online link
    const revokeRes = await fetch(`${base}/api/admin/events/evt-bio-1/revoke-link`, { method: 'POST' })
    assert.equal(revokeRes.status, 200)
    assert.equal(getMainCourse().onlineLinkReleased, false)

    // 3. Cancel requires a reason
    const cancelNoReason = await fetch(`${base}/api/admin/events/evt-bio-1/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', reason: '' }),
    })
    assert.equal(cancelNoReason.status, 400)

    const cancelOk = await fetch(`${base}/api/admin/events/evt-bio-1/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', reason: 'تغییر برنامه مدرس' }),
    })
    assert.equal(cancelOk.status, 200)
    assert.equal(getMainCourse().cancelled, true)
    assert.equal(getMainCourse().cancelReason, 'تغییر برنامه مدرس')
    // Historical orders remain untouched
    assert.equal(db.orders.length, 1)

    // 4. Reopen event
    const reopenOk = await fetch(`${base}/api/admin/events/evt-bio-1/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reopen' }),
    })
    assert.equal(reopenOk.status, 200)
    assert.equal(getMainCourse().cancelled, false)
    assert.equal(getMainCourse().status, 'ثبت‌نام باز')

    // 5. Archive event
    const archiveOk = await fetch(`${base}/api/admin/events/evt-bio-1/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'archive' }),
    })
    assert.equal(archiveOk.status, 200)
    assert.equal(getMainCourse().status, 'archived')

    // 6. Event feedback returns only this event's real reviews & Q&A with no-store
    const fbRes = await fetch(`${base}/api/admin/events/evt-bio-1/feedback`)
    assert.equal(fbRes.status, 200)
    assert.match(String(fbRes.headers.get('cache-control') || ''), /no-store/i)
    const fbData = await fbRes.json()
    assert.equal(fbData.reviews.length, 1)
    assert.equal(fbData.reviews[0].id, 'rev-1')
    assert.equal(fbData.questions.length, 1)
    assert.equal(fbData.questions[0].id, 'q-1')

    // 7. RBAC: admin without events permission is denied
    currentUser = { id: 'admin-finance', name: 'مدیر مالی', role: 'admin', adminPermissions: ['finance'] }
    const forbiddenDup = await fetch(`${base}/api/admin/events/evt-bio-1/duplicate`, { method: 'POST' })
    assert.equal(forbiddenDup.status, 403)
    const forbiddenFb = await fetch(`${base}/api/admin/events/evt-bio-1/feedback`)
    assert.equal(forbiddenFb.status, 403)
  })
})

test('Master Completion: Honest UI & security source-level regression assertions', () => {
  const root = process.cwd()
  const coursesSrc = fs.readFileSync(path.join(root, 'src/pages/Courses.tsx'), 'utf8')
  const checkoutSrc = fs.readFileSync(path.join(root, 'src/pages/Checkout.tsx'), 'utf8')
  const footerSrc = fs.readFileSync(path.join(root, 'src/components/layout/Footer.tsx'), 'utf8')
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8')
  const routeSeoSrc = fs.readFileSync(path.join(root, 'src/components/RouteSeo.tsx'), 'utf8')
  const eventDetailSrc = fs.readFileSync(path.join(root, 'src/pages/EventDetail.tsx'), 'utf8')

  // No hardcoded seat fallback 15 in Courses.tsx
  assert.doesNotMatch(coursesSrc, /remainingSeats\s*:\s*15/)
  // No fabricated 4.9 ratings in Courses.tsx
  assert.doesNotMatch(coursesSrc, /۴\.۹\s*\/\s*۵/)
  assert.doesNotMatch(coursesSrc, /overall:\s*4\.9/)
  // No window.confirm / confirm( in Courses.tsx
  assert.doesNotMatch(coursesSrc, /\bconfirm\s*\(/)

  // No hardcoded BIONOVA / BIO20 discount fallback in Checkout.tsx
  assert.doesNotMatch(checkoutSrc, /'BIONOVA'/)
  assert.doesNotMatch(checkoutSrc, /'BIO20'/)
  assert.match(checkoutSrc, /\/api\/discounts\/validate/)

  // Official Enamad seal snippet preserved verbatim in Footer.tsx
  assert.match(footerSrc, /https:\/\/trustseal\.enamad\.ir\/\?id=8899957&Code=9oM0IMgr3c86Viij1NuFIpxPamoRl2wm/)
  assert.match(footerSrc, /https:\/\/trustseal\.enamad\.ir\/logo\.aspx\?id=8899957&Code=9oM0IMgr3c86Viij1NuFIpxPamoRl2wm/)

  // Release-link endpoint no longer broadcasts private URL to userId: 'all'
  const releaseBlockIdx = serverSrc.indexOf("app.post('/api/admin/events/:id/release-link'")
  assert.ok(releaseBlockIdx > -1)
  const releaseBlock = serverSrc.slice(releaseBlockIdx, releaseBlockIdx + 2400)
  assert.doesNotMatch(releaseBlock, /userId:\s*'all'/)

  // RouteSeo never emits private onlineAccessUrl in public JSON-LD
  assert.doesNotMatch(routeSeoSrc, /course\.onlineAccessUrl/)

  // Public EventDetail exists and links to checkout
  assert.match(eventDetailSrc, /\/checkout\/\$\{course\.id\}/)

  // SEO files and payment gateway architecture doc exist
  assert.ok(fs.existsSync(path.join(root, 'public/robots.txt')))
  assert.ok(fs.existsSync(path.join(root, 'public/sitemap.xml')))
  assert.ok(fs.existsSync(path.join(root, 'PAYMENT-GATEWAY-ARCHITECTURE-FA.md')))
})
