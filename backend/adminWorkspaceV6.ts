import crypto from 'node:crypto'
import os from 'node:os'
import fs from 'node:fs'
import { canAdmin } from '../src/lib/adminPermissions.ts'
import { resolvePaymentGatewayConfig } from './paymentGateway.ts'
import {
  activateQuestionSubscription,
  canTransitionSubscriptionStatus,
} from './questionAccess.ts'
import {
  ensureServicesCenter,
  syncServiceRequestFromOrder,
  isServiceManager,
} from './servicesCenterV5.ts'
import { buildUnifiedTaxonomy } from './platformV3.ts'
import { OWNER_EMAIL } from './productionV2.ts'
import { emailTransportConfig, sendCustomEmail } from './authV5.ts'
import { resolveEffectiveEmailEnv } from './integrationsConfig.ts'

export interface CannedReplyItem {
  id: string
  category: 'ticket' | 'receipt_reject' | 'contact' | 'service_center'
  title: string
  body: string
  isDefault?: boolean
  createdBy?: string
  createdAt?: string
}

const DEFAULT_CANNED_REPLIES: CannedReplyItem[] = [
  {
    id: 'canned-ticket-welcome',
    category: 'ticket',
    title: 'تأیید دریافت و ارجاع به کارشناس',
    body: 'سلام وقت بخیر؛ درخواست شما در واحد پشتیبانی بایونوا ثبت شد و برای بررسی تخصصی به کارشناس مربوطه ارجاع گردید. نتیجه از همین تیکت به اطلاع شما خواهد رسید.',
    isDefault: true,
  },
  {
    id: 'canned-ticket-access',
    category: 'ticket',
    title: 'فعال‌سازی دسترسی دوره در پنل کاربری',
    body: 'با سلام؛ دسترسی شما به دوره و فایل‌های جلسه فعال شده است. لطفاً از منوی «پنل کاربری > دوره‌ها و رویدادهای من» وارد شوید و در صورت نیاز مرورگر را یک بار رفرش کنید.',
    isDefault: true,
  },
  {
    id: 'canned-ticket-cert',
    category: 'ticket',
    title: 'راهنمای استعلام گواهی‌نامه',
    body: 'سلام وقت بخیر؛ گواهی‌نامه شما صادر شده و از بخش «استعلام گواهی‌نامه» با کد رهگیری یکتا یا از داخل پنل کاربری قابل مشاهده و دانلود است.',
    isDefault: true,
  },
  {
    id: 'canned-receipt-mismatch',
    category: 'receipt_reject',
    title: 'مغایرت مبلغ واریزی',
    body: 'مبلغ واریز شده با مبلغ نهایی سفارش هم‌خوانی ندارد. لطفاً با پشتیبانی مالی هماهنگ کنید یا رسید اصلاح‌شده را مجدداً ارسال نمایید.',
    isDefault: true,
  },
  {
    id: 'canned-receipt-tracking',
    category: 'receipt_reject',
    title: 'عدم ثبت شماره پیگیری در صورتحساب',
    body: 'شماره پیگیری ارسالی در تراکنش‌های بانکی این بازه یافت نشد. لطفاً تصویر واضح فیش همراه با کد پیگیری و ۴ رقم آخر کارت مبدأ را ثبت نمایید.',
    isDefault: true,
  },
  {
    id: 'canned-receipt-blurry',
    category: 'receipt_reject',
    title: 'ناخوانا بودن تصویر فیش',
    body: 'تصویر رسید ارسالی خوانا یا کامل نیست. لطفاً تصویر کامل رسید بانکی شامل مبلغ، تاریخ و شماره پیگیری را دوباره بارگذاری کنید.',
    isDefault: true,
  },
  {
    id: 'canned-contact-followup',
    category: 'contact',
    title: 'تماس تلفنی و ارائه مشاوره انجام شد',
    body: 'با متقاضی تماس تلفنی گرفته شد، راهنمایی لازم درباره ثبت‌نام و خدمات ارائه گردید و لینک مربوطه ارسال شد.',
    isDefault: true,
  },
  {
    id: 'canned-service-quote',
    category: 'service_center',
    title: 'نیاز به تکمیل فایل یا داده‌های اولیه',
    body: 'سلام وقت بخیر؛ برای صدور برآورد دقیق زمان و هزینه در مرکز خدمات، لطفاً فایل خام یا شرح کامل‌تر داده‌ها را در بخش فایل‌های پرونده بارگذاری فرمایید.',
    isDefault: true,
  },
]

const DEFAULT_MAINTENANCE = {
  enabled: false,
  scope: 'all' as 'all' | 'checkout' | 'exams',
  message:
    'سامانه بایونوا موقتاً در حال به‌روزرسانی فنی است. خدمات و ثبت‌نام‌ها تا دقایقی دیگر از سر گرفته می‌شود.',
  updatedAt: null as string | null,
  updatedBy: null as string | null,
}

const DEFAULT_ALERTS_CONFIG = {
  diskPercentThreshold: 85,
  ramPercentThreshold: 88,
  clientErrors24hThreshold: 25,
  pendingReceiptsHoursThreshold: 24,
  openTicketsHoursThreshold: 48,
  digestEmail: '',
  updatedAt: null as string | null,
  updatedBy: null as string | null,
}

const PAID_STATUSES = ['تأیید و پرداخت شد', 'تکمیل شده']
const PENDING_RECEIPT_STATUSES = ['در انتظار تأیید رسید', 'در حال بررسی']

function isPaidStatus(status: unknown): boolean {
  return PAID_STATUSES.includes(String(status || ''))
}

function toDayKey(rawDate: unknown): string {
  if (!rawDate) return ''
  const t = Date.parse(String(rawDate))
  if (!Number.isFinite(t)) return ''
  return new Date(t).toISOString().slice(0, 10)
}

export function resolveMaintenanceConfig(db: any) {
  const saved = db?.siteMaintenance || {}
  const scope = ['all', 'checkout', 'exams'].includes(saved.scope) ? saved.scope : 'all'
  return {
    enabled: Boolean(saved.enabled),
    scope: scope as 'all' | 'checkout' | 'exams',
    message:
      typeof saved.message === 'string' && saved.message.trim()
        ? saved.message.trim()
        : DEFAULT_MAINTENANCE.message,
    updatedAt: saved.updatedAt || null,
    updatedBy: saved.updatedBy || null,
  }
}

export function registerAdminWorkspaceV6(
  app: any,
  { readDb, writeDb, getAuthUser, root, addAuditLog, questionStore, systemLogger }: any
) {
  const requireStaff = (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled || !['admin', 'superadmin'].includes(user.role)) {
      res.status(user ? 403 : 401).json({ error: 'دسترسی محدود به مدیران و پرسنل سامانه است.' })
      return null
    }
    return user
  }

  const requireOwner = (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled || user.role !== 'superadmin') {
      res.status(user ? 403 : 401).json({ error: 'تنها مدیر کل مجاز به انجام این عملیات است.' })
      return null
    }
    return user
  }

  // ── 1. MAINTENANCE MODE (PUBLIC SAFE READ + OWNER TOGGLE) ────────────────
  app.get('/api/site/maintenance', (_req: any, res: any) => {
    res.setHeader('Cache-Control', 'no-store')
    return res.json(resolveMaintenanceConfig(readDb()))
  })

  app.put('/api/admin/security/maintenance', (req: any, res: any) => {
    const actor = requireOwner(req, res)
    if (!actor) return
    const body = req.body || {}
    const enabled = Boolean(body.enabled)
    const scope = ['all', 'checkout', 'exams'].includes(body.scope) ? body.scope : 'all'
    const message = String(body.message || DEFAULT_MAINTENANCE.message).trim().slice(0, 400)
    if (enabled && message.length < 10) {
      return res.status(400).json({ error: 'متن پیام حالت نگهداری باید حداقل ۱۰ کاراکتر باشد.' })
    }
    const db = readDb()
    db.siteMaintenance = {
      enabled,
      scope,
      message: message || DEFAULT_MAINTENANCE.message,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name || actor.email,
    }
    writeDb(db)
    addAuditLog(
      'UPDATE_MAINTENANCE_MODE',
      actor.name || actor.email,
      `${enabled ? 'فعال‌سازی' : 'غیرفعال‌سازی'} حالت نگهداری (${scope})`,
      req
    )
    return res.json({ success: true, maintenance: db.siteMaintenance })
  })

  // ── 2. ALERTS THRESHOLDS & DAILY DIGEST (OWNER ONLY) ─────────────────────
  app.get('/api/admin/security/alerts-config', (req: any, res: any) => {
    const actor = requireOwner(req, res)
    if (!actor) return
    const db = readDb()
    const cfg = { ...DEFAULT_ALERTS_CONFIG, ...(db.securityAlertsConfig || {}) }
    return res.json(cfg)
  })

  app.put('/api/admin/security/alerts-config', (req: any, res: any) => {
    const actor = requireOwner(req, res)
    if (!actor) return
    const body = req.body || {}
    const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
      const n = Number(v)
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback
    }
    const digestEmail = String(body.digestEmail || '').trim().slice(0, 140)
    if (digestEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(digestEmail)) {
      return res.status(400).json({ error: 'نشانی ایمیل دریافت گزارش معتبر نیست.' })
    }
    const db = readDb()
    db.securityAlertsConfig = {
      diskPercentThreshold: clampNum(body.diskPercentThreshold, 50, 99, 85),
      ramPercentThreshold: clampNum(body.ramPercentThreshold, 50, 99, 88),
      clientErrors24hThreshold: clampNum(body.clientErrors24hThreshold, 1, 500, 25),
      pendingReceiptsHoursThreshold: clampNum(body.pendingReceiptsHoursThreshold, 1, 240, 24),
      openTicketsHoursThreshold: clampNum(body.openTicketsHoursThreshold, 1, 240, 48),
      digestEmail,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name || actor.email,
    }
    writeDb(db)
    addAuditLog('UPDATE_ALERTS_CONFIG', actor.name || actor.email, 'تنظیم آستانه‌های هشدار و گزارش روزانه', req)
    return res.json({ success: true, config: db.securityAlertsConfig })
  })

  app.post('/api/admin/security/digest/preview', async (req: any, res: any) => {
    const actor = requireOwner(req, res)
    if (!actor) return
    const db = readDb()
    const cfg = { ...DEFAULT_ALERTS_CONFIG, ...(db.securityAlertsConfig || {}) }
    const now = Date.now()
    const h24 = now - 24 * 3600_000

    let diskUsedPct = 0
    try {
      const disk = fs.statfsSync(root)
      const total = disk.blocks * disk.bsize
      const free = disk.bavail * disk.bsize
      if (total > 0) diskUsedPct = Math.round(((total - free) / total) * 100)
    } catch {
      diskUsedPct = 0
    }
    const totalMem = os.totalmem()
    const freeMem = os.freemem()
    const ramUsedPct = totalMem > 0 ? Math.round(((totalMem - freeMem) / totalMem) * 100) : 0

    const clientErrors24h = (db.clientErrors || []).filter(
      (e: any) => Date.parse(e.lastSeenAt || e.createdAt || '') >= h24
    ).length

    const overdueReceipts = (db.orders || []).filter((o: any) => {
      if (!PENDING_RECEIPT_STATUSES.includes(o.status)) return false
      const submitted = Date.parse(o.receipt?.submittedAt || o.createdAt || '')
      return Number.isFinite(submitted) && now - submitted > cfg.pendingReceiptsHoursThreshold * 3600_000
    }).length

    const overdueTickets = (db.tickets || []).filter((t: any) => {
      if (['closed', 'بسته شده'].includes(t.status)) return false
      const lastMsg = Array.isArray(t.messages) && t.messages.length ? t.messages[t.messages.length - 1] : null
      if (lastMsg?.senderType === 'admin' || lastMsg?.sender === 'admin') return false
      const created = Date.parse(t.updatedAt || t.createdAt || '')
      return Number.isFinite(created) && now - created > cfg.openTicketsHoursThreshold * 3600_000
    }).length

    const revenue24hToman = (db.orders || [])
      .filter((o: any) => isPaidStatus(o.status) && Date.parse(o.verifiedAt || o.createdAt || '') >= h24)
      .reduce((sum: number, o: any) => sum + Math.round((Number(o.amount) || 0) / 10), 0)

    const newUsers24h = (db.users || []).filter(
      (u: any) => Date.parse(u.createdAt || '') >= h24
    ).length

    const logsStats = systemLogger ? systemLogger.stats() : null

    const alerts: Array<{ level: 'critical' | 'warning'; title: string; detail: string }> = []
    if (diskUsedPct >= cfg.diskPercentThreshold) {
      alerts.push({
        level: 'critical',
        title: 'مصرف بالای فضای دیسک',
        detail: `${diskUsedPct}٪ از فضای دیسک اشغال شده است (آستانه: ${cfg.diskPercentThreshold}٪).`,
      })
    }
    if (ramUsedPct >= cfg.ramPercentThreshold) {
      alerts.push({
        level: 'warning',
        title: 'مصرف بالای حافظه رم سرور',
        detail: `${ramUsedPct}٪ از رم سرور در حال استفاده است (آستانه: ${cfg.ramPercentThreshold}٪).`,
      })
    }
    if (clientErrors24h >= cfg.clientErrors24hThreshold) {
      alerts.push({
        level: 'warning',
        title: 'افزایش خطاهای سمت کاربر',
        detail: `${clientErrors24h.toLocaleString('fa-IR')} خطای مرورگر در ۲۴ ساعت گذشته ثبت شده است.`,
      })
    }
    if (overdueReceipts > 0) {
      alerts.push({
        level: 'warning',
        title: 'فیش‌های بانکی معوق',
        detail: `${overdueReceipts.toLocaleString('fa-IR')} فیش بیش از ${cfg.pendingReceiptsHoursThreshold} ساعت در انتظار تأیید مانده است.`,
      })
    }
    if (overdueTickets > 0) {
      alerts.push({
        level: 'warning',
        title: 'تیکت‌های پشتیبانی دارای تأخیر SLA',
        detail: `${overdueTickets.toLocaleString('fa-IR')} تیکت بیش از ${cfg.openTicketsHoursThreshold} ساعت بدون پاسخ مانده است.`,
      })
    }

    const digest = {
      generatedAt: new Date().toISOString(),
      metrics: {
        diskUsedPct,
        ramUsedPct,
        clientErrors24h,
        overdueReceipts,
        overdueTickets,
        revenue24hToman,
        newUsers24h,
        authFailures24h: logsStats?.authFailures24h || 0,
        serverErrors24h: logsStats?.serverErrors24h || 0,
      },
      alerts,
      emailSent: false,
      emailNote: '',
    }

    if (req.body?.sendEmail) {
      const targetEmail = String(req.body.email || cfg.digestEmail || actor.email || '').trim()
      const effEmail = resolveEffectiveEmailEnv(db, process.env)
      const emailCfg = emailTransportConfig(effEmail)
      if (!targetEmail) {
        digest.emailNote = 'نشانی ایمیلی برای ارسال گزارش مشخص نشده است.'
      } else if (!emailCfg.configured) {
        digest.emailNote = 'سرویس ایمیل (SMTP / Email API) هنوز پیکربندی نشده است.'
      } else {
        const subject = `گزارش وضعیت روزانه بایونوا (${new Date().toLocaleDateString('fa-IR')})`
        const text = [
          `گزارش روزانه سلامت و عملیات بایونوا`,
          `درآمد ۲۴ ساعت گذشته: ${revenue24hToman.toLocaleString('fa-IR')} تومان`,
          `کاربران جدید ۲۴ ساعت: ${newUsers24h.toLocaleString('fa-IR')}`,
          `مصرف دیسک: ${diskUsedPct}% | مصرف رم: ${ramUsedPct}%`,
          `فیش‌های معوق: ${overdueReceipts} | تیکت‌های معوق: ${overdueTickets}`,
          alerts.length
            ? `\nهشدارهای فعال (${alerts.length}):\n` + alerts.map((a) => `- ${a.title}: ${a.detail}`).join('\n')
            : '\nهیچ هشدار بحرانی فعالی وجود ندارد.',
        ].join('\n')
        const html = `<div dir="rtl" style="font-family:tahoma,sans-serif;line-height:1.9"><h2>گزارش وضعیت روزانه بایونوا</h2><p>درآمد ۲۴ ساعت گذشته: <strong>${revenue24hToman.toLocaleString('fa-IR')} تومان</strong></p><p>کاربران جدید: <strong>${newUsers24h.toLocaleString('fa-IR')}</strong></p><p>دیسک: ${diskUsedPct}% · رم: ${ramUsedPct}% · فیش معوق: ${overdueReceipts} · تیکت معوق: ${overdueTickets}</p>${alerts.length ? `<ul>${alerts.map((a) => `<li><strong>${a.title}:</strong> ${a.detail}</li>`).join('')}</ul>` : '<p>وضعیت پایدار است و هشدار فعالی ثبت نشده.</p>'}</div>`
        try {
          const sent = await sendCustomEmail({ to: targetEmail, subject, text, html }, effEmail)
          digest.emailSent = true
          digest.emailNote = `گزارش با موفقیت از طریق ${sent.transport === 'api' ? 'وب‌سرویس ایمیل' : 'SMTP'} به ${targetEmail} ارسال شد.`
        } catch (err: any) {
          digest.emailSent = false
          digest.emailNote = err?.message || 'ارسال ایمیل انجام نشد.'
        }
      }
    }

    return res.json(digest)
  })

  // ── 3. ANALYTICS & FUNNEL INTELLIGENCE ───────────────────────────────────
  app.get('/api/admin/analytics', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'analytics') && !canAdmin(actor, 'finance')) {
      return res.status(403).json({ error: 'مجوز مشاهده تحلیل‌ها و گزارش‌ها را ندارید.' })
    }

    const rawDays = Number(req.query.days)
    const days = Number.isFinite(rawDays) ? Math.max(7, Math.min(90, Math.round(rawDays))) : 30
    const db = readDb()
    const now = Date.now()
    const startMs = now - (days - 1) * 86400_000

    // Daily buckets
    const dayBuckets = new Map<
      string,
      { date: string; label: string; revenueToman: number; ordersCount: number; paidOrdersCount: number; signupsCount: number }
    >()
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * 86400_000)
      const key = d.toISOString().slice(0, 10)
      dayBuckets.set(key, {
        date: key,
        label: d.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' }),
        revenueToman: 0,
        ordersCount: 0,
        paidOrdersCount: 0,
        signupsCount: 0,
      })
    }

    const orders: any[] = Array.isArray(db.orders) ? db.orders : []
    for (const o of orders) {
      const k = toDayKey(o.createdAt)
      const bucket = dayBuckets.get(k)
      if (bucket) {
        bucket.ordersCount += 1
      }
      if (isPaidStatus(o.status)) {
        const paidKey = toDayKey(o.verifiedAt || o.createdAt)
        const pBucket = dayBuckets.get(paidKey)
        if (pBucket) {
          pBucket.paidOrdersCount += 1
          pBucket.revenueToman += Math.round((Number(o.amount) || 0) / 10)
        }
      }
    }

    for (const u of db.users || []) {
      const k = toDayKey(u.createdAt)
      const bucket = dayBuckets.get(k)
      if (bucket) bucket.signupsCount += 1
    }

    const dailySeries = Array.from(dayBuckets.values())

    // Checkout Conversion Funnel (in window)
    const windowOrders = orders.filter((o) => {
      const t = Date.parse(o.createdAt || '')
      return Number.isFinite(t) && t >= startMs
    })
    const windowAbandoned = ((db as any).abandonedCheckouts || []).filter((c: any) => {
      const t = Date.parse(c.createdAt || '')
      return Number.isFinite(t) && t >= startMs
    })
    const paidOrders = windowOrders.filter((o) => isPaidStatus(o.status))
    const pendingOrders = windowOrders.filter((o) => PENDING_RECEIPT_STATUSES.includes(o.status))
    const failedOrCancelled = windowOrders.filter((o) =>
      ['نیازمند اصلاح یا رد شده', 'لغو شده'].includes(o.status)
    )
    const abandonedCount = windowAbandoned.length
    const totalCheckoutsStarted = windowOrders.length + abandonedCount
    const conversionRate =
      totalCheckoutsStarted > 0 ? Math.round((paidOrders.length / totalCheckoutsStarted) * 100) : 0

    // Discount Code ROI
    const discountMap = new Map<
      string,
      { code: string; percent: number; isActive: boolean; usesCount: number; netRevenueToman: number }
    >()
    for (const d of db.discountCodes || []) {
      const code = String(d.code || '').trim().toUpperCase()
      if (!code) continue
      discountMap.set(code, {
        code,
        percent: Number(d.percent || 0),
        isActive: Boolean(d.isActive),
        usesCount: 0,
        netRevenueToman: 0,
      })
    }
    for (const o of orders) {
      if (!isPaidStatus(o.status) || !o.discountCode) continue
      const code = String(o.discountCode).trim().toUpperCase()
      const existing = discountMap.get(code) || {
        code,
        percent: 0,
        isActive: false,
        usesCount: 0,
        netRevenueToman: 0,
      }
      existing.usesCount += 1
      existing.netRevenueToman += Math.round((Number(o.amount) || 0) / 10)
      discountMap.set(code, existing)
    }
    const discountRoi = Array.from(discountMap.values())
      .sort((a, b) => b.netRevenueToman - a.netRevenueToman || b.usesCount - a.usesCount)
      .slice(0, 12)

    // Top Events / Courses by revenue & occupancy
    const topEvents = (db.courses || [])
      .filter((c: any) => !c.deletedAt)
      .map((c: any) => {
        const courseOrders = orders.filter((o) => o.serviceId === c.id)
        const confirmed = courseOrders.filter((o) => isPaidStatus(o.status))
        const pending = courseOrders.filter((o) => PENDING_RECEIPT_STATUSES.includes(o.status))
        const cap =
          Number(c.capacity) ||
          (c.physicalCapacity
            ? Number(c.physicalCapacity) + Number(c.onlineCapacity || 0)
            : Number(c.onlineCapacity || 50))
        const revenueToman = confirmed.reduce(
          (sum, o) => sum + Math.round((Number(o.amount) || 0) / 10),
          0
        )
        const occupancyPercent = cap > 0 ? Math.min(100, Math.round((confirmed.length / cap) * 100)) : 0
        return {
          id: c.id,
          title: c.title,
          confirmedCount: confirmed.length,
          pendingCount: pending.length,
          capacity: cap,
          occupancyPercent,
          revenueToman,
        }
      })
      .sort((a: any, b: any) => b.revenueToman - a.revenueToman || b.confirmedCount - a.confirmedCount)
      .slice(0, 10)

    // Question Bank Stats (SQLite + Subscriptions)
    let totalQuestions = 0
    let publishedQuestions = 0
    let examAttemptsCount = 0
    try {
      totalQuestions = Number(
        (questionStore.db.prepare('SELECT COUNT(*) AS c FROM questions WHERE deleted=0').get() as any)?.c || 0
      )
      publishedQuestions = Number(
        (questionStore.db.prepare('SELECT COUNT(*) AS c FROM questions WHERE deleted=0 AND published=1').get() as any)?.c || 0
      )
      examAttemptsCount = Number(
        (questionStore.db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name='exam_attempts'").get() as any)?.c || 0
      )
        ? Number((questionStore.db.prepare('SELECT COUNT(*) AS c FROM exam_attempts').get() as any)?.c || 0)
        : Array.isArray(db.examAttempts)
          ? db.examAttempts.length
          : 0
    } catch {
      examAttemptsCount = Array.isArray(db.examAttempts) ? db.examAttempts.length : 0
    }
    const qSubOrdersPaid = orders.filter(
      (o) => o.serviceType === 'question_subscription' && isPaidStatus(o.status)
    )
    const questionBankStats = {
      totalQuestions,
      publishedQuestions,
      examAttemptsCount,
      subscriptionOrdersPaid: qSubOrdersPaid.length,
      subscriptionRevenueToman: qSubOrdersPaid.reduce(
        (sum, o) => sum + Math.round((Number(o.amount) || 0) / 10),
        0
      ),
    }

    // Services Center SLA & Specialist Breakdown
    const sc = ensureServicesCenter(db)
    const specialistMap = new Map<
      string,
      { id: string; name: string; activeCount: number; completedCount: number; overdueCount: number; totalHours: number; respondedCount: number }
    >()
    let overdueRequests = 0
    for (const r of sc.requests) {
      const isOverdue =
        ['in_progress', 'internal_qa', 'revision_requested'].includes(r.status) &&
        Boolean(r.timeline?.dueAt) &&
        Date.parse(r.timeline!.dueAt!) < now
      if (isOverdue) overdueRequests += 1

      const specId = r.assignedSpecialistId || 'unassigned'
      const specName = r.assignedSpecialistName || 'تخصیص‌نشده'
      const entry = specialistMap.get(specId) || {
        id: specId,
        name: specName,
        activeCount: 0,
        completedCount: 0,
        overdueCount: 0,
        totalHours: 0,
        respondedCount: 0,
      }
      if (r.status === 'completed') entry.completedCount += 1
      else if (!['draft', 'cancelled', 'rejected'].includes(r.status)) entry.activeCount += 1
      if (isOverdue) entry.overdueCount += 1
      if (r.firstStaffResponseAt && r.createdAt) {
        const hrs = Math.max(
          0,
          (Date.parse(r.firstStaffResponseAt) - Date.parse(r.createdAt)) / 3600_000
        )
        if (Number.isFinite(hrs)) {
          entry.totalHours += hrs
          entry.respondedCount += 1
        }
      }
      specialistMap.set(specId, entry)
    }

    const totalRevenueToman = paidOrders.reduce(
      (sum, o) => sum + Math.round((Number(o.amount) || 0) / 10),
      0
    )
    const avgOrderValueToman =
      paidOrders.length > 0 ? Math.round(totalRevenueToman / paidOrders.length) : 0

    return res.json({
      days,
      generatedAt: new Date().toISOString(),
      summary: {
        windowRevenueToman: totalRevenueToman,
        windowPaidOrders: paidOrders.length,
        avgOrderValueToman,
        windowSignups: dailySeries.reduce((s, d) => s + d.signupsCount, 0),
        conversionRate,
      },
      dailySeries,
      funnel: {
        totalCheckoutsStarted,
        abandonedCount,
        pendingReceiptCount: pendingOrders.length,
        paidCount: paidOrders.length,
        failedOrCancelledCount: failedOrCancelled.length,
        conversionRate,
      },
      discountRoi,
      topEvents,
      questionBankStats,
      servicesCenterStats: {
        totalRequests: sc.requests.length,
        activeRequests: sc.requests.filter(
          (r) => !['draft', 'completed', 'cancelled', 'rejected'].includes(r.status)
        ).length,
        completedRequests: sc.requests.filter((r) => r.status === 'completed').length,
        overdueRequests,
        specialistBreakdown: Array.from(specialistMap.values()).map((s) => ({
          id: s.id,
          name: s.name,
          activeCount: s.activeCount,
          completedCount: s.completedCount,
          overdueCount: s.overdueCount,
          avgResponseHours:
            s.respondedCount > 0 ? Number((s.totalHours / s.respondedCount).toFixed(1)) : null,
        })),
      },
    })
  })

  // ── 4. FINANCE GATEWAY & UNIFIED RECONCILIATION ──────────────────────────
  app.get('/api/admin/finance/reconciliation', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'finance')) {
      return res.status(403).json({ error: 'مجوز مشاهده مغایرت‌گیری مالی را ندارید.' })
    }

    const db = readDb()
    const cfg = resolvePaymentGatewayConfig(db)
    const orders: any[] = Array.isArray(db.orders) ? db.orders : []
    const txs: any[] = Array.isArray(db.paymentTransactions) ? db.paymentTransactions : []
    const orderById = new Map<string, any>(orders.map((o) => [o.id, o]))
    const now = Date.now()

    // Duplicate card-to-card tracking codes
    const trackingGroups = new Map<string, any[]>()
    for (const o of orders) {
      const code = String(o.receipt?.trackingCode || o.trackingCode || '').trim().toLowerCase()
      if (!code || code === '—') continue
      const arr = trackingGroups.get(code) || []
      arr.push(o)
      trackingGroups.set(code, arr)
    }

    const issues: Array<{
      id: string
      severity: 'high' | 'medium'
      kind: string
      title: string
      detail: string
      refId: string
    }> = []

    for (const [code, group] of trackingGroups.entries()) {
      if (group.length > 1) {
        issues.push({
          id: `dup-${code}`,
          severity: 'high',
          kind: 'duplicate_tracking',
          title: 'شماره پیگیری تکراری در رسیدهای کارت‌به‌کارت',
          detail: `کد پیگیری ${code} در ${group.length.toLocaleString('fa-IR')} سفارش مختلف ثبت شده است (${group.map((g) => g.id).join('، ')}).`,
          refId: group[0].id,
        })
      }
    }

    const serializedTxs = [...txs]
      .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''))
      .map((t) => {
        const settledIds: string[] = Array.isArray(t.settledOrderIds) ? t.settledOrderIds : []
        const missingOrders = settledIds.filter((id) => !orderById.has(id))
        const stalePending =
          t.status === 'pending' &&
          Number.isFinite(Date.parse(t.createdAt || '')) &&
          now - Date.parse(t.createdAt) > 30 * 60_000

        if (t.status === 'verified' && (settledIds.length === 0 || missingOrders.length > 0)) {
          issues.push({
            id: `unsettled-${t.id}`,
            severity: 'high',
            kind: 'verified_without_order',
            title: 'تراکنش تأییدشده بدون سفارش تسویه‌شده',
            detail: `تراکنش ${t.id} با مبلغ ${Number(t.amountToman || 0).toLocaleString('fa-IR')} تومان تأیید شده ولی سفارش متناظر یافت نشد.`,
            refId: t.id,
          })
        } else if (stalePending) {
          issues.push({
            id: `stale-${t.id}`,
            severity: 'medium',
            kind: 'stale_pending_tx',
            title: 'تراکنش معلق درگاه آنلاین (بیش از ۳۰ دقیقه)',
            detail: `تراکنش ${t.id} متعلق به ${t.payerName || t.payerEmail || 'کاربر'} هنوز به تأیید نهایی نرسیده است.`,
            refId: t.id,
          })
        }

        return {
          id: t.id,
          provider: t.provider,
          sandbox: Boolean(t.sandbox || t.useLocalSandboxSimulator),
          status: t.status,
          amountToman: Number(t.amountToman || 0),
          authority: t.authority || '',
          refId: t.refId || '',
          payerName: t.payerName || '',
          payerEmail: t.payerEmail || '',
          payerPhone: t.payerPhone || '',
          userId: t.userId || '',
          settledOrderIds: settledIds,
          itemCount: Array.isArray(t.quoteSnapshot?.items) ? t.quoteSnapshot.items.length : 0,
          createdAt: t.createdAt,
          verifiedAt: t.verifiedAt || null,
          stalePending,
        }
      })

    // Services center milestones summary
    const sc = ensureServicesCenter(db)
    const serviceMilestones: any[] = []
    for (const r of sc.requests) {
      const accepted = (r.quotes || []).find(
        (q) => q.version === r.acceptedQuoteVersion && q.status === 'accepted'
      )
      if (!accepted) continue
      for (const m of accepted.paymentSchedule || []) {
        serviceMilestones.push({
          requestId: r.id,
          trackingCode: r.trackingCode,
          userName: r.userName,
          serviceTitle: r.serviceTitleSnapshot,
          stageTitle: m.title,
          amountToman: Number(m.amountToman || 0),
          paidAt: m.paidAt || null,
          orderId: m.orderId || null,
        })
      }
    }

    const gatewayVerifiedToman = serializedTxs
      .filter((t) => t.status === 'verified')
      .reduce((s, t) => s + t.amountToman, 0)
    const cardVerifiedToman = orders
      .filter((o) => isPaidStatus(o.status) && !o.gatewayTxId)
      .reduce((s, o) => s + Math.round((Number(o.amount) || 0) / 10), 0)

    return res.json({
      gatewayStatus: {
        enabled: cfg.enabled,
        provider: cfg.provider,
        providerLabel: cfg.providerLabel,
        sandbox: cfg.sandbox,
        hasLiveCreds: cfg.hasLiveCreds,
        useLocalSandboxSimulator: cfg.useLocalSandboxSimulator,
        bundleDiscountPercent: cfg.bundleDiscountPercent,
        updatedAt: cfg.updatedAt,
      },
      summary: {
        gatewayVerifiedToman,
        gatewayVerifiedCount: serializedTxs.filter((t) => t.status === 'verified').length,
        gatewayPendingCount: serializedTxs.filter((t) => t.status === 'pending').length,
        cardVerifiedToman,
        issuesCount: issues.length,
        serviceMilestonesPaidToman: serviceMilestones
          .filter((m) => Boolean(m.paidAt))
          .reduce((s, m) => s + m.amountToman, 0),
      },
      transactions: serializedTxs.slice(0, 120),
      serviceMilestones: serviceMilestones.slice(0, 80),
      issues,
    })
  })

  // ── 5. GLOBAL SCOPE-GATED SEARCH ─────────────────────────────────────────
  app.get('/api/admin/search', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    const q = String(req.query.q || '').trim().slice(0, 80).toLowerCase()
    if (q.length < 2) {
      return res.json({ users: [], orders: [], tickets: [], courses: [], services: [], content: [] })
    }

    const db = readDb()
    const isSuper = actor.role === 'superadmin'
    const canSeeUsers =
      isSuper || canAdmin(actor, 'support') || canAdmin(actor, 'finance') || canAdmin(actor, 'events')

    const users = canSeeUsers
      ? (db.users || [])
          .filter((u: any) =>
            [u.name, u.email, u.phone, u.id].some((v) => String(v || '').toLowerCase().includes(q))
          )
          .slice(0, 6)
          .map((u: any) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            phone: u.phone || '',
            role: u.role,
          }))
      : []

    const orders =
      isSuper || canAdmin(actor, 'finance')
        ? (db.orders || [])
            .filter((o: any) =>
              [o.id, o.serviceTitle, o.userName, o.userEmail, o.receipt?.trackingCode, o.trackingCode].some((v) =>
                String(v || '').toLowerCase().includes(q)
              )
            )
            .slice(0, 6)
            .map((o: any) => ({
              id: o.id,
              title: o.serviceTitle,
              userName: o.userName || o.userEmail || '',
              amountToman: Math.round((Number(o.amount) || 0) / 10),
              status: o.status,
            }))
        : []

    const tickets =
      isSuper || canAdmin(actor, 'support')
        ? (db.tickets || [])
            .filter((t: any) =>
              [t.id, t.ticketNumber, t.subject, t.userName, t.userEmail].some((v) =>
                String(v || '').toLowerCase().includes(q)
              )
            )
            .slice(0, 6)
            .map((t: any) => ({
              id: t.id,
              ticketNumber: t.ticketNumber || t.id,
              subject: t.subject,
              userName: t.userName || '',
              status: t.status,
            }))
        : []

    const courses =
      isSuper || canAdmin(actor, 'events')
        ? (db.courses || [])
            .filter((c: any) =>
              !c.deletedAt &&
              [c.title, c.instructor, c.category].some((v) => String(v || '').toLowerCase().includes(q))
            )
            .slice(0, 6)
            .map((c: any) => ({
              id: c.id,
              title: c.title,
              status: c.status,
            }))
        : []

    const sc = ensureServicesCenter(db)
    const manager = isServiceManager(actor)
    const services = sc.requests
      .filter((r) => {
        if (!manager && r.assignedSpecialistId !== actor.id) return false
        return [r.trackingCode, r.title, r.userName, r.serviceTitleSnapshot].some((v) =>
          String(v || '').toLowerCase().includes(q)
        )
      })
      .slice(0, 6)
      .map((r) => ({
        id: r.id,
        trackingCode: r.trackingCode,
        title: r.title,
        status: r.status,
      }))

    const content =
      isSuper || canAdmin(actor, 'content')
        ? [
            ...(db.researchArticles || []).map((a: any) => ({
              id: a.id,
              title: a.title,
              kind: 'مقاله پژوهشی',
              tab: 'media',
            })),
            ...(db.notes || []).map((n: any) => ({
              id: n.id,
              title: n.title,
              kind: 'نوانوت / جزوه',
              tab: 'notes',
            })),
            ...(buildUnifiedTaxonomy(db).departments || []).map((d: any) => ({
              id: d.id,
              title: d.label,
              kind: 'دپارتمان / رشته',
              tab: 'specialized_majors',
            })),
          ]
            .filter((c) => String(c.title || '').toLowerCase().includes(q))
            .slice(0, 6)
        : []

    return res.json({ users, orders, tickets, courses, services, content })
  })

  // ── 6. CUSTOMER 360° DOSSIER (STRICTLY SCOPE-REDACTED) ───────────────────
  app.get('/api/admin/customers/:id/summary', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    const isSuper = actor.role === 'superadmin'
    if (
      !isSuper &&
      !canAdmin(actor, 'support') &&
      !canAdmin(actor, 'finance') &&
      !canAdmin(actor, 'events')
    ) {
      return res.status(403).json({ error: 'مجوز مشاهده پرونده جامع کاربر را ندارید.' })
    }

    const db = readDb()
    const targetId = String(req.params.id || '').trim()
    const targetUser = (db.users || []).find(
      (u: any) => u.id === targetId || (u.email && u.email.toLowerCase() === targetId.toLowerCase())
    )
    if (!targetUser) return res.status(404).json({ error: 'کاربر یافت نشد.' })

    const canViewFinance = isSuper || canAdmin(actor, 'finance')
    const canViewSupport = isSuper || canAdmin(actor, 'support')
    const canViewEvents = isSuper || canAdmin(actor, 'events') || canViewFinance

    const userOrders = (db.orders || []).filter(
      (o: any) =>
        o.userId === targetUser.id ||
        (targetUser.email && o.userEmail?.toLowerCase() === targetUser.email.toLowerCase())
    )

    const orders = canViewFinance
      ? userOrders.map((o: any) => ({
          id: o.id,
          serviceTitle: o.serviceTitle,
          serviceType: o.serviceType || 'course',
          amountToman: Math.round((Number(o.amount) || 0) / 10),
          status: o.status,
          trackingCode: o.receipt?.trackingCode || o.trackingCode || '',
          createdAt: o.createdAt,
        }))
      : []

    const totalSpentToman = canViewFinance
      ? userOrders
          .filter((o: any) => isPaidStatus(o.status))
          .reduce((sum: number, o: any) => sum + Math.round((Number(o.amount) || 0) / 10), 0)
      : null

    const courseIds = new Set<string>(
      userOrders
        .filter((o: any) => isPaidStatus(o.status) && o.serviceId && o.serviceType !== 'question_subscription')
        .map((o: any) => String(o.serviceId))
    )
    const enrollments = canViewEvents
      ? (db.courses || [])
          .filter((c: any) => courseIds.has(c.id))
          .map((c: any) => ({
            id: c.id,
            title: c.title,
            startsAt: c.startsAt || '',
            status: c.status || '',
          }))
      : []

    const subscriptions =
      canViewFinance || canAdmin(actor, 'content') || isSuper
        ? userOrders
            .filter((o: any) => o.serviceType === 'question_subscription')
            .map((o: any) => ({
              id: o.id,
              title: o.serviceTitle,
              status: o.status,
              expiresAt: o.subscriptionExpiresAt || null,
            }))
        : []

    const tickets = canViewSupport
      ? (db.tickets || [])
          .filter((t: any) => t.userId === targetUser.id)
          .slice(0, 20)
          .map((t: any) => ({
            id: t.id,
            ticketNumber: t.ticketNumber || t.id,
            subject: t.subject,
            status: t.status,
            createdAt: t.createdAt,
          }))
      : []

    const sc = ensureServicesCenter(db)
    const manager = isServiceManager(actor)
    const serviceRequests = sc.requests
      .filter((r) => r.userId === targetUser.id && (manager || r.assignedSpecialistId === actor.id))
      .map((r) => ({
        id: r.id,
        trackingCode: r.trackingCode,
        title: r.title,
        status: r.status,
        agreedAmountToman: canViewFinance ? r.agreedAmountToman || null : null,
        createdAt: r.createdAt,
      }))

    return res.json({
      profile: {
        id: targetUser.id,
        name: targetUser.name,
        email: targetUser.email,
        phone: targetUser.phone || '',
        role: targetUser.role,
        major: targetUser.major || '',
        educationLevel: targetUser.educationLevel || '',
        university: targetUser.university || '',
        title: targetUser.title || '',
        disabled: Boolean(targetUser.disabled),
        accessLimit: targetUser.accessLimit || 'none',
        limitReason: targetUser.limitReason || '',
        createdAt: targetUser.createdAt || null,
        lastLoginAt: targetUser.lastLoginAt || null,
        lastLoginIp: isSuper ? targetUser.lastLoginIp || '' : undefined,
      },
      permissions: {
        canViewFinance,
        canViewSupport,
        canViewEvents,
      },
      totalSpentToman,
      orders,
      enrollments,
      subscriptions,
      tickets,
      serviceRequests,
    })
  })

  // ── 7. CANNED REPLIES ────────────────────────────────────────────────────
  app.get('/api/admin/canned-replies', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    const db = readDb()
    const custom: CannedReplyItem[] = Array.isArray(db.cannedReplies) ? db.cannedReplies : []
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : ''
    const all = [...custom, ...DEFAULT_CANNED_REPLIES]
    const items = category ? all.filter((item) => item.category === category) : all
    return res.json({ items })
  })

  app.post('/api/admin/canned-replies', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    const body = req.body || {}
    const category = ['ticket', 'receipt_reject', 'contact', 'service_center'].includes(body.category)
      ? body.category
      : null
    const title = String(body.title || '').trim().slice(0, 80)
    const text = String(body.body || '').trim().slice(0, 1200)
    if (!category || title.length < 2 || text.length < 5) {
      return res.status(400).json({ error: 'دسته‌بندی، عنوان و متن پاسخ آماده الزامی است.' })
    }
    const db = readDb()
    if (!Array.isArray(db.cannedReplies)) db.cannedReplies = []
    if (db.cannedReplies.length >= 100) {
      return res.status(400).json({ error: 'حداکثر ۱۰۰ الگوی سفارشی قابل ذخیره است.' })
    }
    const entry: CannedReplyItem = {
      id: `cr-${crypto.randomUUID()}`,
      category,
      title,
      body: text,
      createdBy: actor.name || actor.email,
      createdAt: new Date().toISOString(),
    }
    db.cannedReplies.unshift(entry)
    writeDb(db)
    addAuditLog('CREATE_CANNED_REPLY', actor.name || actor.email, `${category}: ${title}`, req)
    return res.status(201).json({ item: entry })
  })

  app.delete('/api/admin/canned-replies/:id', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    const db = readDb()
    const list: CannedReplyItem[] = Array.isArray(db.cannedReplies) ? db.cannedReplies : []
    const target = list.find((c) => c.id === req.params.id)
    if (!target) {
      return res.status(404).json({ error: 'قالب سفارشی یافت نشد یا جزو الگوهای پیش‌فرض سیستم است.' })
    }
    db.cannedReplies = list.filter((c) => c.id !== req.params.id)
    writeDb(db)
    addAuditLog('DELETE_CANNED_REPLY', actor.name || actor.email, target.title, req)
    return res.json({ success: true })
  })

  // ── 8. BULK ACTION ENDPOINTS ─────────────────────────────────────────────
  const parseBatchIds = (raw: unknown): string[] | null => {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 100) return null
    const cleaned = Array.from(
      new Set(raw.map((id) => String(id || '').trim()).filter((id) => id.length > 0 && id.length <= 120))
    )
    return cleaned.length > 0 ? cleaned : null
  }

  app.post('/api/admin/bulk/orders', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'finance')) {
      return res.status(403).json({ error: 'مجوز عملیات مالی گروهی را ندارید.' })
    }
    const ids = parseBatchIds(req.body?.ids)
    const action = String(req.body?.action || '')
    const targetStatus = String(req.body?.status || '')
    const allowedStatuses = [
      'در انتظار تأیید رسید',
      'در حال بررسی',
      'تأیید و پرداخت شد',
      'تکمیل شده',
      'نیازمند اصلاح یا رد شده',
      'لغو شده',
    ]
    if (!ids || !['approve_receipts', 'set_status'].includes(action)) {
      return res.status(400).json({ error: 'فهرست سفارش‌ها یا نوع عملیات گروهی معتبر نیست.' })
    }
    if (action === 'set_status' && !allowedStatuses.includes(targetStatus)) {
      return res.status(400).json({ error: 'وضعیت مقصد معتبر نیست.' })
    }

    const db = readDb()
    const idSet = new Set(ids)
    let updatedCount = 0
    const skipped: string[] = []
    const actorLabel = actor.name || 'مدیریت مالی'

    for (const order of db.orders || []) {
      if (!idSet.has(order.id)) continue
      const nextStatus = action === 'approve_receipts' ? 'تأیید و پرداخت شد' : targetStatus
      if (
        order.serviceType === 'question_subscription' &&
        order.status !== nextStatus &&
        !canTransitionSubscriptionStatus(order.status, nextStatus)
      ) {
        skipped.push(order.id)
        continue
      }
      order.status = nextStatus
      if (action === 'approve_receipts' || nextStatus === 'تأیید و پرداخت شد') {
        order.verifiedAt = new Date().toISOString()
        order.verifiedBy = actorLabel
        activateQuestionSubscription(db, order)
        if (order.userId && order.serviceId && order.serviceType !== 'question_subscription' && order.serviceType !== 'service_center') {
          const u = (db.users || []).find((x: any) => x.id === order.userId)
          if (u) {
            u.progress = u.progress || {}
            if (u.progress[order.serviceId] === undefined) u.progress[order.serviceId] = 0
          }
        }
        if (order.serviceType === 'service_center') {
          syncServiceRequestFromOrder(db, order, actorLabel)
        }
      } else {
        activateQuestionSubscription(db, order)
        if (order.serviceType === 'service_center') {
          syncServiceRequestFromOrder(db, order, actorLabel)
        }
      }
      updatedCount += 1
    }

    writeDb(db)
    addAuditLog(
      'BULK_ORDERS_UPDATE',
      actorLabel,
      `${action === 'approve_receipts' ? 'تأیید گروهی رسید' : `تغییر وضعیت به ${targetStatus}`}: ${updatedCount} سفارش`,
      req
    )
    return res.json({ success: true, updatedCount, skipped })
  })

  app.post('/api/admin/bulk/tickets', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'support')) {
      return res.status(403).json({ error: 'مجوز تغییر گروهی تیکت‌ها را ندارید.' })
    }
    const ids = parseBatchIds(req.body?.ids)
    const status = String(req.body?.status || '')
    if (!ids || !['open', 'in_progress', 'pending', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'فهرست تیکت‌ها یا وضعیت مقصد معتبر نیست.' })
    }
    const db = readDb()
    const idSet = new Set(ids)
    let updatedCount = 0
    for (const t of db.tickets || []) {
      if (!idSet.has(t.id)) continue
      t.status = status
      t.updatedAt = new Date().toISOString()
      updatedCount += 1
    }
    writeDb(db)
    addAuditLog(
      'BULK_TICKETS_STATUS',
      actor.name || actor.email,
      `تغییر وضعیت گروهی ${updatedCount} تیکت به ${status}`,
      req
    )
    return res.json({ success: true, updatedCount })
  })

  app.post('/api/admin/bulk/reviews', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'content')) {
      return res.status(403).json({ error: 'مجوز مدیریت گروهی نظرات را ندارید.' })
    }
    const ids = parseBatchIds(req.body?.ids)
    const action = String(req.body?.action || '')
    if (!ids || !['approve', 'hide', 'delete'].includes(action)) {
      return res.status(400).json({ error: 'فهرست نظرات یا عملیات معتبر نیست.' })
    }
    const db = readDb()
    const idSet = new Set(ids)
    let updatedCount = 0
    if (action === 'delete') {
      const before = (db.reviews || []).length
      db.reviews = (db.reviews || []).filter((r: any) => !idSet.has(r.id))
      updatedCount = Math.max(0, before - db.reviews.length)
    } else {
      const nextStatus = action === 'approve' ? 'approved' : 'hidden'
      for (const r of db.reviews || []) {
        if (!idSet.has(r.id)) continue
        r.status = nextStatus
        updatedCount += 1
      }
    }
    writeDb(db)
    addAuditLog(
      'BULK_REVIEWS_UPDATE',
      actor.name || actor.email,
      `${action}: ${updatedCount} نظر`,
      req
    )
    return res.json({ success: true, updatedCount })
  })

  app.post('/api/admin/bulk/users', (req: any, res: any) => {
    const actor = requireOwner(req, res)
    if (!actor) return
    const ids = parseBatchIds(req.body?.ids)
    const action = String(req.body?.action || '')
    if (!ids || !['enable', 'disable'].includes(action)) {
      return res.status(400).json({ error: 'فهرست کاربران یا نوع عملیات معتبر نیست.' })
    }
    const db = readDb()
    const idSet = new Set(ids)
    let updatedCount = 0
    const nextDisabled = action === 'disable'
    for (const u of db.users || []) {
      if (!idSet.has(u.id)) continue
      if (u.id === actor.id || u.role === 'superadmin' || String(u.email || '').toLowerCase() === OWNER_EMAIL) {
        continue
      }
      u.disabled = nextDisabled
      if (nextDisabled) {
        db.sessions = (db.sessions || []).filter((s: any) => s.userId !== u.id)
      }
      updatedCount += 1
    }
    writeDb(db)
    addAuditLog(
      'BULK_USERS_STATUS',
      actor.name || actor.email,
      `${nextDisabled ? 'غیرفعال‌سازی' : 'فعال‌سازی'} گروهی ${updatedCount} حساب`,
      req
    )
    return res.json({ success: true, updatedCount })
  })

  // ── 9. SCOPED EXCEL EXPORTS FOR CONTENT & MESSAGING ──────────────────────
  app.get('/api/admin/exports/content', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'content')) {
      return res.status(403).json({ error: 'مجوز دریافت خروجی محتوا را ندارید.' })
    }
    const db = readDb()
    res.setHeader('Cache-Control', 'no-store')
    return res.json({
      articles: (db.researchArticles || []).map((a: any) => ({
        id: a.id,
        title: a.title,
        status: a.status || '',
        author: a.authorName || a.author || '',
        category: a.category || '',
        createdAt: a.createdAt || '',
      })),
      products: (db.educationalProducts || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        priceToman: Number(p.price || 0),
        deliveryType: p.deliveryType || '',
        published: p.published !== false ? 'منتشرشده' : 'پیش‌نویس',
      })),
      notes: (db.notes || []).map((n: any) => ({
        id: n.id,
        title: n.title,
        department: n.department || '',
        author: n.author || '',
        createdAt: n.createdAt || '',
      })),
      podcasts: (db.podcasts || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        duration: p.duration || '',
        published: p.published !== false ? 'منتشرشده' : 'پیش‌نویس',
      })),
      departments: (buildUnifiedTaxonomy(db).departments || []).map((d: any) => ({
        id: d.id,
        title: d.label,
        titleEn: d.titleEn || '',
        visible: d.visible !== false ? 'فعال' : 'مخفی',
      })),
    })
  })

  app.get('/api/admin/exports/messaging', (req: any, res: any) => {
    const actor = requireStaff(req, res)
    if (!actor) return
    if (actor.role !== 'superadmin' && !canAdmin(actor, 'messaging')) {
      return res.status(403).json({ error: 'مجوز دریافت خروجی پیام‌رسانی را ندارید.' })
    }
    const db = readDb()
    res.setHeader('Cache-Control', 'no-store')
    return res.json({
      notifications: (db.notifications || []).slice(0, 500).map((n: any) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        userId: n.userId,
        type: n.type || 'general',
        createdAt: n.createdAt || '',
      })),
      dispatchedMessages: (db.dispatchedMessages || []).slice(0, 500).map((m: any) => ({
        id: m.id,
        channel: m.channel || 'sms',
        recipient: m.recipient || m.phone || '',
        status: m.status || '',
        body: m.message || m.body || '',
        createdAt: m.createdAt || '',
      })),
    })
  })
}
