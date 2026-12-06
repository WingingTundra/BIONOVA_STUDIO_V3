import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { canAdmin } from '../src/lib/adminPermissions.ts'
import {
  ALLOWED_STATUS_TRANSITIONS,
  ETHICAL_CHARTER_POINTS,
  REQUEST_STATUS_LABELS,
  RESEARCH_DEGREES,
  RESEARCH_DISCIPLINES,
  calculateServiceEstimate,
  createInitialServicesCenterState,
  formatToman,
  tomanToRial,
  type ModerationStatus,
  type ServiceCatalogItem,
  type ServiceCategory,
  type ServiceQuote,
  type ServiceRequest,
  type ServiceRequestStatus,
  type ServicesCenterState
} from '../src/lib/servicesCenter.ts'
import {
  calculateTaxBreakdown,
  DEFAULT_TAX_RATE_PERCENT,
  normalizeTaxRatePercent,
} from '../src/lib/tax.ts'

const MAX_PRIVATE_FILE_BYTES = 25 * 1024 * 1024 // 25 MB per file
const MAX_FILES_PER_REQUEST = 20

const hasForbiddenServiceTerms = (text: string) =>
  /(خرید فالوور|خرید دنبال.?کننده|ارسال انبوه بدون رضایت|دور زدن محدودیت|جعل داده|فروش نام نویسنده)/i.test(
    text
  )

const PRIVATE_ALLOWED_EXTS = new Set([
  '.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.zip',
  '.png', '.jpg', '.jpeg', '.webp',
  '.csv', '.txt', '.json', '.ris', '.bib', '.tex', '.srt', '.vtt',
  '.r', '.py', '.do', '.sps', '.sav', '.dta', '.pzfx', '.eps', '.ai'
])

const TEXT_LIKE_EXTS = new Set([
  '.csv', '.txt', '.json', '.ris', '.bib', '.tex', '.srt', '.vtt', '.r', '.py', '.do', '.sps', '.eps'
])

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.zip': 'application/zip',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ris': 'text/plain; charset=utf-8',
  '.bib': 'text/plain; charset=utf-8',
  '.tex': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.r': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.do': 'text/plain; charset=utf-8',
  '.sps': 'text/plain; charset=utf-8',
  '.sav': 'application/octet-stream',
  '.dta': 'application/octet-stream',
  '.pzfx': 'application/octet-stream',
  '.eps': 'application/postscript',
  '.ai': 'application/pdf'
}

function validatePrivateBytes(ext: string, bytes: Buffer): boolean {
  if (!PRIVATE_ALLOWED_EXTS.has(ext) || bytes.length === 0 || bytes.length > MAX_PRIVATE_FILE_BYTES) {
    return false
  }
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b
  const ole = bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
  if (ext === '.pdf' || ext === '.ai') return bytes.subarray(0, 5).toString() === '%PDF-'
  if (['.docx', '.xlsx', '.pptx', '.zip'].includes(ext)) return zip
  if (['.doc', '.xls', '.ppt'].includes(ext)) return ole || zip
  if (ext === '.png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (ext === '.jpg' || ext === '.jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8
  if (ext === '.webp') return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
  if (ext === '.sav' || ext === '.dta' || ext === '.pzfx') return bytes.length >= 4
  if (TEXT_LIKE_EXTS.has(ext)) {
    if (bytes.includes(0)) return false
    const text = bytes.toString('utf8')
    if (ext === '.json') {
      try {
        JSON.parse(text.replace(/^\uFEFF/, ''))
      } catch {
        return false
      }
    }
    return true
  }
  return false
}

function safeFileName(raw: string): string {
  const base = path.basename(String(raw || 'file.bin')).replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_').trim()
  return (base || 'file.bin').slice(0, 140)
}

function sanitizePublicService(s: ServiceCatalogItem): ServiceCatalogItem {
  const copy = structuredClone(s)
  if (!copy.publishHourlyRate) {
    delete copy.internalHourlyRateToman
  }
  return copy
}

export function ensureServicesCenter(db: any): ServicesCenterState {
  if (!db.servicesCenter || typeof db.servicesCenter !== 'object') {
    db.servicesCenter = createInitialServicesCenterState()
    return db.servicesCenter
  }
  const sc = db.servicesCenter as ServicesCenterState
  if (!Array.isArray(sc.categories) || sc.categories.length === 0) {
    sc.categories = createInitialServicesCenterState().categories
  }
  if (!Array.isArray(sc.services) || sc.services.length === 0) {
    sc.services = createInitialServicesCenterState().services
  }
  if (!Array.isArray(sc.requests)) {
    sc.requests = []
  }
  if (!sc.tariffValidUntil) {
    sc.tariffValidUntil = createInitialServicesCenterState().tariffValidUntil
  }
  if (!sc.tariffPolicyNote) {
    sc.tariffPolicyNote = createInitialServicesCenterState().tariffPolicyNote
  }
  if (!sc.schemaVersion) sc.schemaVersion = 1
  return sc
}

export function isServiceManager(user: any): boolean {
  if (!user || user.disabled) return false
  if (user.role === 'superadmin') return true
  if (user.role !== 'admin') return false
  return canAdmin(user, 'content') || canAdmin(user, 'support') || canAdmin(user, 'finance')
}

function canManageCatalog(user: any): boolean {
  if (!user || user.disabled) return false
  if (user.role === 'superadmin') return true
  return user.role === 'admin' && canAdmin(user, 'content')
}

function canViewRequest(user: any, reqObj: ServiceRequest): 'owner' | 'manager' | 'specialist' | null {
  if (!user || user.disabled) return null
  if (isServiceManager(user)) return 'manager'
  if (reqObj.assignedSpecialistId && reqObj.assignedSpecialistId === user.id && ['admin', 'superadmin'].includes(user.role)) {
    return 'specialist'
  }
  if (reqObj.userId === user.id) return 'owner'
  return null
}

function serializeRequestForRole(reqObj: ServiceRequest, role: 'owner' | 'manager' | 'specialist', user: any) {
  const copy = structuredClone(reqObj)
  if (role === 'owner') {
    // Clients never see internal staff-only notes
    copy.messages = (copy.messages || []).filter((m) => m.visibility !== 'internal')
    // Clients only see released deliveries
    copy.deliveries = (copy.deliveries || []).filter((d) => Boolean(d.releasedToClientAt))
  } else if (role === 'specialist' && !canAdmin(user, 'finance') && user?.role !== 'superadmin') {
    // Specialists without finance scope do not see internal discount/financial breakdown
    copy.quotes = (copy.quotes || []).map((q) => ({
      ...q,
      baseAmountToman: 0,
      discountToman: 0,
      netAmountToman: 0,
      paymentSchedule: []
    }))
    copy.agreedAmountToman = null
    copy.linkedOrderIds = []
  }
  return copy
}

function generateTrackingCode(existing: ServiceRequest[]): string {
  const used = new Set(existing.map((r) => r.trackingCode))
  for (let i = 0; i < 20; i++) {
    const code = `BN-SRV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
    if (!used.has(code)) return code
  }
  return `BN-SRV-${Date.now().toString(36).toUpperCase()}`
}

function pushNotification(
  db: any,
  userId: string,
  title: string,
  message: string,
  link: string,
  requestStatus?: ServiceRequestStatus
) {
  db.notifications = db.notifications || []
  db.notifications.unshift({
    id: `notif-${crypto.randomUUID()}`,
    userId,
    title,
    message,
    type: 'service_request',
    ...(requestStatus && { requestStatus }),
    link,
    read: false,
    createdAt: new Date().toISOString()
  })
}

function pushEvent(
  reqObj: ServiceRequest,
  fromStatus: ServiceRequestStatus | null,
  toStatus: ServiceRequestStatus,
  actor: any,
  note: string
) {
  reqObj.events = reqObj.events || []
  reqObj.events.push({
    id: `evt-${crypto.randomUUID()}`,
    fromStatus,
    toStatus,
    actorId: actor?.id || 'system',
    actorName: actor?.name || 'سامانه بایونوا',
    actorRole: actor?.role || 'system',
    note,
    createdAt: new Date().toISOString()
  })
}

function notifyServiceManagers(db: any, title: string, message: string, link: string) {
  const managers = (db.users || []).filter(
    (u: any) => !u.disabled && (u.role === 'superadmin' || (u.role === 'admin' && isServiceManager(u)))
  )
  for (const m of managers) {
    pushNotification(db, m.id, title, message, link)
  }
}

/**
 * Called by server.ts whenever a financial order in db.orders is approved/rejected/updated.
 * Keeps financialStatus, milestone payment stamps, and project start cleanly synchronized.
 */
export function syncServiceRequestFromOrder(db: any, order: any, actorName = 'تیم مالی بایونوا') {
  if (!order || order.serviceType !== 'service_center' || !order.serviceRequestId) return false
  const sc = ensureServicesCenter(db)
  const reqObj = sc.requests.find((r) => r.id === order.serviceRequestId)
  if (!reqObj) return false

  const now = new Date().toISOString()
  const quote = reqObj.quotes.find((q) => q.version === order.quoteVersion)
  const milestoneIdx = Number(order.milestoneIndex) || 0
  const milestone = quote?.paymentSchedule?.find((m) => m.index === milestoneIdx)

  if (['تأیید و پرداخت شد', 'تکمیل شده'].includes(order.status)) {
    if (milestone) {
      milestone.paidAt = now
      milestone.orderId = order.id
    }
    const allMilestones = quote?.paymentSchedule || []
    const allPaid = allMilestones.length > 0 && allMilestones.every((m) => Boolean(m.paidAt))
    reqObj.financialStatus = allPaid ? 'paid' : 'partially_paid'

    // Automatically move quote_accepted -> in_progress when first payment is approved
    if (reqObj.status === 'quote_accepted') {
      const prev = reqObj.status
      reqObj.status = 'in_progress'
      reqObj.timeline = reqObj.timeline || { clientDelayDays: 0, totalPausedDays: 0 }
      if (!reqObj.timeline.prerequisitesCompletedAt) {
        reqObj.timeline.prerequisitesCompletedAt = now
      }
      if (!reqObj.timeline.dueAt && quote?.timelineDays) {
        const due = new Date(Date.now() + quote.timelineDays * 24 * 60 * 60 * 1000)
        reqObj.timeline.dueAt = due.toISOString()
      }
      pushEvent(
        reqObj,
        prev,
        'in_progress',
        { id: 'finance', name: actorName, role: 'admin' },
        `تأیید پرداخت مرحله ${(milestoneIdx + 1).toLocaleString('fa-IR')} و آغاز شمارش زمان اجرا`
      )
    }
    reqObj.updatedAt = now
    pushNotification(
      db,
      reqObj.userId,
      'پرداخت درخواست خدمات تأیید شد',
      `پرداخت پرونده «${reqObj.trackingCode}» تأیید شد و وضعیت مالی به «${allPaid ? 'تسویه‌شده' : 'پرداخت مرحله‌ای انجام‌شده'}» تغییر یافت.`,
      `/services/track/${reqObj.id}`
    )
    return true
  }

  if (order.status === 'نیازمند اصلاح یا رد شده') {
    const allMilestones = quote?.paymentSchedule || []
    const somePaid = allMilestones.some((m) => Boolean(m.paidAt))
    reqObj.financialStatus = somePaid ? 'partially_paid' : 'awaiting_payment'
    reqObj.updatedAt = now
    pushEvent(
      reqObj,
      reqObj.status,
      reqObj.status,
      { id: 'finance', name: actorName, role: 'admin' },
      `رسید پرداخت مرحله ${(milestoneIdx + 1).toLocaleString('fa-IR')} تأیید نشد: ${order.rejectionReason || 'نیازمند بررسی مجدد'}`
    )
    return true
  }

  if (order.status === 'لغو شده') {
    const allMilestones = quote?.paymentSchedule || []
    const somePaid = allMilestones.some((m) => Boolean(m.paidAt))
    reqObj.financialStatus = somePaid ? 'refund_requested' : 'awaiting_payment'
    reqObj.updatedAt = now
    return true
  }

  return false
}

/**
 * Provides live operational queues for BioNOVA's existing Command Center (/api/admin/command-center).
 */
export function getServicesCenterCommandGroups(db: any, user: any) {
  if (!user || !['superadmin', 'admin'].includes(user.role)) return []
  const sc = ensureServicesCenter(db)
  const manager = isServiceManager(user)
  const visible = manager
    ? sc.requests
    : sc.requests.filter((r) => r.assignedSpecialistId === user.id)

  const groups: { title: string; tab: string; items: { id: string; title: string; at?: string }[] }[] = []

  const newRequests = visible.filter((r) => ['submitted', 'initial_review', 'expert_review'].includes(r.status))
  if (manager || newRequests.length > 0) {
    groups.push({
      title: 'درخواست‌های خدمات نیازمند بررسی',
      tab: 'services_center',
      items: newRequests.map((r) => ({
        id: r.id,
        title: `${r.trackingCode} — ${r.serviceTitleSnapshot} (${r.userName})`,
        at: r.updatedAt || r.createdAt
      }))
    })
  }

  const unansweredMsgs = visible.filter((r) => {
    if (['completed', 'cancelled', 'rejected'].includes(r.status)) return false
    const pubMsgs = (r.messages || []).filter((m) => m.visibility === 'public')
    return pubMsgs.length > 0 && pubMsgs[pubMsgs.length - 1].senderId === r.userId
  })
  if (unansweredMsgs.length > 0) {
    groups.push({
      title: 'پیام‌های بی‌پاسخ مرکز خدمات',
      tab: 'services_center',
      items: unansweredMsgs.map((r) => ({
        id: r.id,
        title: `${r.trackingCode} — ${r.userName}`,
        at: r.messages[r.messages.length - 1]?.createdAt || r.updatedAt
      }))
    })
  }

  const pendingQuoteAction = visible.filter((r) => r.status === 'quote_sent' || r.status === 'quote_accepted')
  if (pendingQuoteAction.length > 0) {
    groups.push({
      title: 'پیشنهادهای منتظر اقدام یا پرداخت',
      tab: 'services_center',
      items: pendingQuoteAction.map((r) => ({
        id: r.id,
        title: `${r.trackingCode} — ${REQUEST_STATUS_LABELS[r.status]}`,
        at: r.updatedAt
      }))
    })
  }

  const threeDaysAhead = Date.now() + 3 * 24 * 60 * 60 * 1000
  const dueSoonOrLate = visible.filter((r) => {
    if (!['in_progress', 'internal_qa', 'revision_requested'].includes(r.status)) return false
    if (!r.timeline?.dueAt) return false
    const dueMs = Date.parse(r.timeline.dueAt)
    return Number.isFinite(dueMs) && dueMs <= threeDaysAhead
  })
  if (dueSoonOrLate.length > 0) {
    groups.push({
      title: 'پروژه‌های خدمات با موعد نزدیک یا عقب‌افتاده',
      tab: 'services_center',
      items: dueSoonOrLate.map((r) => ({
        id: r.id,
        title: `${r.trackingCode} — ${r.serviceTitleSnapshot}`,
        at: r.timeline.dueAt || r.updatedAt
      }))
    })
  }

  const newRevisions = visible.filter((r) => r.status === 'revision_requested')
  if (newRevisions.length > 0) {
    groups.push({
      title: 'درخواست‌های اصلاحیه جدید خدمات',
      tab: 'services_center',
      items: newRevisions.map((r) => ({
        id: r.id,
        title: `${r.trackingCode} — ${r.serviceTitleSnapshot}`,
        at: r.revisions[r.revisions.length - 1]?.requestedAt || r.updatedAt
      }))
    })
  }

  if (isServiceManager(user)) {
    const pendingUserArtifacts: { id: string; title: string; at: string }[] = []
    for (const r of visible) {
      for (const f of r.files || []) {
        if (f.uploadedByRole === 'owner' && (!f.moderationStatus || f.moderationStatus === 'pending')) {
          pendingUserArtifacts.push({
            id: `file-${f.id}`,
            title: `فایل «${f.originalName}» (${r.trackingCode})`,
            at: f.createdAt
          })
        }
      }
      for (const m of r.messages || []) {
        if (m.senderRole === 'client' && m.visibility === 'public' && (!m.moderationStatus || m.moderationStatus === 'pending')) {
          pendingUserArtifacts.push({
            id: `msg-${m.id}`,
            title: `دیدگاه ${m.senderName} (${r.trackingCode}): ${m.body.slice(0, 48)}`,
            at: m.createdAt
          })
        }
      }
    }
    if (pendingUserArtifacts.length > 0) {
      groups.push({
        title: 'فایل‌ها و دیدگاه‌های منتظر نظارت خدمات',
        tab: 'services_center',
        items: pendingUserArtifacts.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      })
    }
  }

  return groups
}

export function registerServicesCenterV5(
  app: any,
  { readDb, writeDb, getAuthUser, addAuditLog, root }: any
) {
  const privateFilesDir = path.resolve(root, 'data', 'service-files')
  fs.mkdirSync(privateFilesDir, { recursive: true })

  // -------------------------------------------------------------------------
  // 1. PUBLIC CATALOG, DETAIL & SERVER-SIDE ESTIMATE
  // -------------------------------------------------------------------------
  app.get('/api/services-center/catalog', (_req: any, res: any) => {
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const publishedCategoryIds = new Set(sc.categories.filter((c) => c.published).map((c) => c.id))
    const categories = [...sc.categories]
      .filter((c) => c.published)
      .sort((a, b) => a.order - b.order)
    const services = [...sc.services]
      .filter((s) => s.status === 'published' && publishedCategoryIds.has(s.categoryId))
      .sort((a, b) => a.order - b.order)
      .map(sanitizePublicService)

    return res.json({
      tariffValidUntil: sc.tariffValidUntil,
      tariffPolicyNote: sc.tariffPolicyNote,
      categories,
      services,
      ethicalCharter: ETHICAL_CHARTER_POINTS,
      disciplines: RESEARCH_DISCIPLINES,
      degrees: RESEARCH_DEGREES
    })
  })

  app.get('/api/services-center/services/:id', (req: any, res: any) => {
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const user = getAuthUser(req)
    const service = sc.services.find((s) => s.id === req.params.id || s.slug === req.params.id)
    if (!service) return res.status(404).json({ error: 'خدمت مورد نظر یافت نشد.' })
    if (service.status !== 'published' && !isServiceManager(user)) {
      return res.status(404).json({ error: 'این خدمت در حال حاضر منتشر نشده است.' })
    }
    const category = sc.categories.find((c) => c.id === service.categoryId) || null
    const related = (service.relatedServiceIds || [])
      .map((rid) => sc.services.find((s) => s.id === rid && s.status === 'published'))
      .filter(Boolean)
      .map((s) => sanitizePublicService(s!))

    return res.json({
      service: isServiceManager(user) ? service : sanitizePublicService(service),
      category,
      relatedServices: related,
      tariffValidUntil: sc.tariffValidUntil,
      tariffPolicyNote: sc.tariffPolicyNote,
      ethicalCharter: ETHICAL_CHARTER_POINTS,
      disciplines: RESEARCH_DISCIPLINES,
      degrees: RESEARCH_DEGREES
    })
  })

  app.post('/api/services-center/estimate', (req: any, res: any) => {
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const user = getAuthUser(req)
    const body = req.body || {}
    const service = sc.services.find((s) => s.id === body.serviceId || s.slug === body.serviceId)
    if (!service) return res.status(404).json({ error: 'خدمت انتخاب‌شده معتبر نیست.' })
    if (service.status !== 'published' && !isServiceManager(user)) {
      return res.status(403).json({ error: 'این خدمت در حال حاضر قابل برآورد یا سفارش عمومی نیست.' })
    }
    const estimate = calculateServiceEstimate(service, body, sc.services, sc.tariffValidUntil)
    return res.json({ estimate })
  })

  // -------------------------------------------------------------------------
  // 2. AUTHENTICATED CLIENT & SPECIALIST REQUEST WORKFLOWS
  // -------------------------------------------------------------------------
  app.get('/api/services-center/requests', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'برای مشاهده درخواست‌ها ابتدا وارد حساب کاربری شوید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)

    const scopeParam = String(req.query.scope || 'mine')
    const manager = isServiceManager(user)

    let filtered: ServiceRequest[] = []
    if (scopeParam === 'all' && manager) {
      filtered = sc.requests
    } else if (scopeParam === 'assigned' && ['admin', 'superadmin'].includes(user.role)) {
      filtered = sc.requests.filter((r) => r.assignedSpecialistId === user.id)
    } else {
      filtered = sc.requests.filter((r) => r.userId === user.id)
    }

    const result = [...filtered]
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .map((r) => {
        const accessRole = canViewRequest(user, r) || 'owner'
        return serializeRequestForRole(r, accessRole, user)
      })
    return res.json(result)
  })

  app.post('/api/services-center/requests', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'برای ثبت درخواست خدمت ابتدا وارد حساب کاربری شوید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const body = req.body || {}

    // Idempotency protection: duplicate click or retry returns existing record
    const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim().slice(0, 80) : ''
    if (idempotencyKey) {
      const existing = sc.requests.find((r) => r.userId === user.id && r.idempotencyKey === idempotencyKey)
      if (existing) {
        return res.json({
          success: true,
          duplicate: true,
          request: serializeRequestForRole(existing, 'owner', user)
        })
      }
    }

    const service = sc.services.find((s) => s.id === body.serviceId || s.slug === body.serviceId)
    if (!service) return res.status(404).json({ error: 'خدمت انتخاب‌شده یافت نشد.' })
    if (service.status !== 'published') {
      return res.status(403).json({ error: 'این خدمت در حالت پیش‌نویس یا متوقف است و امکان ثبت سفارش عمومی ندارد.' })
    }
    if (service.capacityStatus === 'paused') {
      return res.status(409).json({ error: 'پذیرش سفارش جدید برای این خدمت موقتاً متوقف شده است.' })
    }

    // Active capacity guard
    if (service.maxActiveOrders && service.maxActiveOrders > 0) {
      const activeCount = sc.requests.filter(
        (r) =>
          r.serviceId === service.id &&
          !['draft', 'completed', 'cancelled', 'rejected'].includes(r.status)
      ).length
      if (activeCount >= service.maxActiveOrders) {
        return res.status(409).json({
          error: 'ظرفیت پذیرش فعال این خدمت در حال حاضر تکمیل شده است. لطفاً با پشتیبانی هماهنگ کنید.'
        })
      }
    }

    const isDraft = body.saveAsDraft === true
    const title = String(body.title || '').trim().slice(0, 180)
    const description = String(body.description || '').trim().slice(0, 5000)

    if (!isDraft) {
      if (title.length < 4) {
        return res.status(400).json({ error: 'لطفاً عنوان روشن و حداقل ۴ کاراکتری برای درخواست وارد کنید.' })
      }
      if (description.length < 15) {
        return res.status(400).json({ error: 'لطفاً شرح دامنه و نیاز پروژه را با جزئیات کافی (حداقل ۱۵ کاراکتر) بنویسید.' })
      }
    }

    // Ethical & Security Guardrails
    const ethicalConfirmations = {
      ownsSourceOrAuthorized: Boolean(body.ethicalConfirmations?.ownsSourceOrAuthorized),
      noGhostwritingOrFraud: Boolean(body.ethicalConfirmations?.noGhostwritingOrFraud),
      noPatientPiiUploaded: Boolean(body.ethicalConfirmations?.noPatientPiiUploaded),
      understandsNoAcceptanceGuarantee: Boolean(body.ethicalConfirmations?.understandsNoAcceptanceGuarantee)
    }
    if (!isDraft) {
      if (
        !ethicalConfirmations.ownsSourceOrAuthorized ||
        !ethicalConfirmations.noGhostwritingOrFraud ||
        !ethicalConfirmations.noPatientPiiUploaded
      ) {
        return res.status(400).json({
          error: 'تأیید تعهدات اخلاقی، مالکیت یا مجوز داده‌ها و بی‌نام‌سازی اطلاعات بیماران برای ثبت درخواست الزامی است.'
        })
      }
      if (service.requiresResearchEthics && !ethicalConfirmations.understandsNoAcceptanceGuarantee) {
        return res.status(400).json({
          error: 'تأیید آگاهی از نبود تضمین پذیرش مقاله یا نمره در خدمات پژوهشی الزامی است.'
        })
      }
    }

    const formData = body.formData && typeof body.formData === 'object' ? structuredClone(body.formData) : {}
    // Block forbidden requests (e.g. asking to store Instagram password or spam)
    const combinedText = `${title} ${description} ${JSON.stringify(formData)}`.toLowerCase()
    if (hasForbiddenServiceTerms(combinedText)) {
      return res.status(400).json({
        error:
          'درخواست مطرح‌شده با چارچوب اخلاقی و فنی بایونوا (ممنوعیت جعل داده، فروش نام نویسنده، اسپم یا دور زدن محدودیت پلتفرم‌ها) مغایرت دارد.'
      })
    }

    // Server-authoritative estimate (never trust client-sent amounts)
    const initialEstimate = calculateServiceEstimate(
      service,
      {
        serviceId: service.id,
        quantity: Number(formData.quantity) || 1,
        complexity: formData.complexity,
        urgency: formData.urgency,
        selectedAddonIds: Array.isArray(formData.selectedAddonIds) ? formData.selectedAddonIds : [],
        selectedCompanionServiceIds: Array.isArray(formData.selectedCompanionServiceIds)
          ? formData.selectedCompanionServiceIds
          : [],
        wordCount: Number(formData.wordCount) || undefined,
        pageCount: Number(formData.pageCount) || undefined,
        figureCount: Number(formData.figureCount) || undefined,
        slideCount: Number(formData.slideCount) || undefined,
        hypothesisCount: Number(formData.hypothesisCount) || undefined,
        discipline: formData.discipline,
        degreeLevel: formData.degreeLevel
      },
      sc.services,
      sc.tariffValidUntil
    )

    const now = new Date().toISOString()
    const contactMethod = ['portal', 'phone', 'email', 'sms'].includes(body.contactMethod)
      ? body.contactMethod
      : 'portal'

    const newReq: ServiceRequest = {
      id: `sreq-${crypto.randomUUID()}`,
      trackingCode: generateTrackingCode(sc.requests),
      idempotencyKey: idempotencyKey || undefined,
      userId: user.id,
      userName: user.name || 'کاربر بایونوا',
      userEmail: user.email || '',
      userPhone: String(body.contactPhone || user.phone || '').trim().slice(0, 32),
      contactMethod,
      serviceId: service.id,
      serviceTitleSnapshot: service.title,
      categoryId: service.categoryId,
      servicePriceVersionSnapshot: service.priceVersion || 1,
      status: isDraft ? 'draft' : 'submitted',
      financialStatus: 'unbilled',
      title: title || service.title,
      description,
      desiredDeadline: typeof body.desiredDeadline === 'string' ? body.desiredDeadline.slice(0, 40) : undefined,
      formData,
      ethicalConfirmations,
      initialEstimate,
      quotes: [],
      acceptedQuoteVersion: null,
      agreedAmountToman: null,
      linkedOrderIds: [],
      assignedSpecialistId: null,
      assignedSpecialistName: null,
      assignedAt: null,
      timeline: {
        prerequisitesCompletedAt: null,
        dueAt: null,
        clientDelayDays: 0,
        pausedAt: null,
        totalPausedDays: 0,
        deliveredAt: null,
        completedAt: null
      },
      files: [],
      deliveries: [],
      revisions: [],
      messages: [],
      events: [],
      createdAt: now,
      updatedAt: now
    }

    pushEvent(
      newReq,
      null,
      newReq.status,
      user,
      isDraft ? 'ذخیره پیش‌نویس درخواست توسط مشتری' : 'ثبت رسمی درخواست خدمت توسط مشتری'
    )

    sc.requests.unshift(newReq)

    if (!isDraft) {
      pushNotification(
        db,
        user.id,
        'درخواست خدمت شما ثبت شد',
        `درخواست «${newReq.serviceTitleSnapshot}» با کد رهگیری ${newReq.trackingCode} ثبت شد و در صف بررسی اولیه قرار گرفت.`,
        `/services/track/${newReq.id}`,
        newReq.status
      )
      notifyServiceManagers(
        db,
        'درخواست خدمت جدید ثبت شد',
        `${newReq.userName} درخواست «${newReq.serviceTitleSnapshot}» (${newReq.trackingCode}) را ثبت کرد.`,
        '/admin?tab=services_center'
      )
    }

    writeDb(db)
    addAuditLog(
      isDraft ? 'SERVICE_REQUEST_DRAFT' : 'SERVICE_REQUEST_SUBMITTED',
      user.name || user.email,
      `${newReq.trackingCode} — ${newReq.serviceTitleSnapshot}`,
      req
    )

    return res.status(201).json({
      success: true,
      request: serializeRequestForRole(newReq, 'owner', user)
    })
  })

  app.get('/api/services-center/requests/:id', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id || r.trackingCode === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست مورد نظر یافت نشد.' })
    const accessRole = canViewRequest(user, reqObj)
    if (!accessRole) return res.status(403).json({ error: 'دسترسی به این پرونده مجاز نیست.' })

    const linkedOrders = (db.orders || [])
      .filter((o: any) => (reqObj.linkedOrderIds || []).includes(o.id))
      .map((o: any) => ({
        id: o.id,
        status: o.status,
        amountRial: o.amount,
        amountToman: Math.round((Number(o.amount) || 0) / 10),
        quoteVersion: o.quoteVersion,
        milestoneIndex: o.milestoneIndex,
        trackingCode: o.receipt?.trackingCode || '',
        createdAt: o.createdAt,
        verifiedAt: o.verifiedAt || null,
        rejectionReason: o.rejectionReason || null
      }))

    return res.json({
      request: serializeRequestForRole(reqObj, accessRole, user),
      accessRole,
      linkedOrders: accessRole === 'specialist' && !canAdmin(user, 'finance') ? [] : linkedOrders
    })
  })

  app.patch('/api/services-center/requests/:id', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    if (reqObj.userId !== user.id) return res.status(403).json({ error: 'فقط صاحب درخواست مجاز به ویرایش آن است.' })

    const body = req.body || {}
    const now = new Date().toISOString()

    // Explicit client cancellation (only before execution starts)
    if (body.action === 'cancel') {
      if (!['draft', 'submitted', 'initial_review', 'needs_info', 'expert_review', 'quote_sent', 'quote_accepted'].includes(reqObj.status)) {
        return res.status(400).json({ error: 'پس از شروع اجرای پروژه، لغو باید از طریق هماهنگی با پشتیبانی و بررسی شرایط قرارداد انجام شود.' })
      }
      const prev = reqObj.status
      reqObj.status = 'cancelled'
      reqObj.updatedAt = now
      pushEvent(reqObj, prev, 'cancelled', user, String(body.reason || 'انصراف توسط مشتری').slice(0, 500))
      writeDb(db)
      return res.json({ success: true, request: serializeRequestForRole(reqObj, 'owner', user) })
    }

    if (!['draft', 'needs_info'].includes(reqObj.status)) {
      return res.status(400).json({ error: 'ویرایش اطلاعات درخواست فقط در وضعیت پیش‌نویس یا نیاز به اطلاعات تکمیلی مجاز است.' })
    }

    if (typeof body.title === 'string' && body.title.trim().length >= 4) {
      reqObj.title = body.title.trim().slice(0, 180)
    }
    if (typeof body.description === 'string') {
      reqObj.description = body.description.trim().slice(0, 5000)
    }
    if (typeof body.desiredDeadline === 'string') {
      reqObj.desiredDeadline = body.desiredDeadline.slice(0, 40)
    }
    if (body.formData && typeof body.formData === 'object') {
      reqObj.formData = { ...reqObj.formData, ...body.formData }
    }
    const updatedText = `${reqObj.title} ${reqObj.description} ${JSON.stringify(reqObj.formData || {})}`.toLowerCase()
    if (hasForbiddenServiceTerms(updatedText)) {
      return res.status(400).json({
        error:
          'درخواست مطرح‌شده با چارچوب اخلاقی و فنی بایونوا (ممنوعیت جعل داده، فروش نام نویسنده، اسپم یا دور زدن محدودیت پلتفرم‌ها) مغایرت دارد.'
      })
    }
    if (body.ethicalConfirmations && typeof body.ethicalConfirmations === 'object') {
      reqObj.ethicalConfirmations = {
        ...reqObj.ethicalConfirmations,
        ...body.ethicalConfirmations
      }
    }

    if (body.submitDraft === true && reqObj.status === 'draft') {
      const service = sc.services.find((s) => s.id === reqObj.serviceId)
      if (!service || service.status !== 'published' || service.capacityStatus === 'paused') {
        return res.status(403).json({ error: 'این خدمت در حال حاضر قابل ارسال عمومی نیست.' })
      }
      if (
        !reqObj.ethicalConfirmations.ownsSourceOrAuthorized ||
        !reqObj.ethicalConfirmations.noGhostwritingOrFraud ||
        !reqObj.ethicalConfirmations.noPatientPiiUploaded ||
        (service.requiresResearchEthics && !reqObj.ethicalConfirmations.understandsNoAcceptanceGuarantee)
      ) {
        return res.status(400).json({ error: 'تأیید تعهدات اخلاقی پیش از ارسال نهایی الزامی است.' })
      }
      reqObj.initialEstimate = calculateServiceEstimate(
        service,
        { serviceId: service.id, ...reqObj.formData },
        sc.services,
        sc.tariffValidUntil
      )
      reqObj.status = 'submitted'
      pushEvent(reqObj, 'draft', 'submitted', user, 'ارسال نهایی پیش‌نویس توسط مشتری')
      notifyServiceManagers(
        db,
        'درخواست خدمت جدید ثبت شد',
        `${reqObj.userName} درخواست «${reqObj.serviceTitleSnapshot}» (${reqObj.trackingCode}) را ثبت کرد.`,
        '/admin?tab=services_center'
      )
    } else if (reqObj.status === 'needs_info' && body.resubmitInfo === true) {
      reqObj.status = 'expert_review'
      pushEvent(reqObj, 'needs_info', 'expert_review', user, 'تکمیل اطلاعات درخواستی توسط مشتری')
      notifyServiceManagers(
        db,
        'اطلاعات تکمیلی پرونده ارسال شد',
        `مشتری اطلاعات تکمیلی پرونده ${reqObj.trackingCode} را ثبت کرد.`,
        '/admin?tab=services_center'
      )
    }

    reqObj.updatedAt = now
    writeDb(db)
    return res.json({ success: true, request: serializeRequestForRole(reqObj, 'owner', user) })
  })

  // Client accepts or rejects the latest sent quote
  app.post('/api/services-center/requests/:id/quote-decision', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    if (reqObj.userId !== user.id) return res.status(403).json({ error: 'فقط صاحب درخواست مجاز به تصمیم‌گیری درباره پیشنهاد است.' })

    const { decision, quoteVersion, note } = req.body || {}
    if (!['accept', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'نوع تصمیم نامعتبر است.' })
    }
    const quote = reqObj.quotes.find(
      (q) => q.version === Number(quoteVersion) && q.status === 'sent'
    )
    if (!quote) {
      return res.status(404).json({ error: 'پیشنهاد فعال با این نسخه یافت نشد.' })
    }
    if (quote.validUntil && Date.parse(quote.validUntil) < Date.now()) {
      return res.status(400).json({ error: 'مهلت اعتبار این پیشنهاد به پایان رسیده است؛ لطفاً درخواست به‌روزرسانی پیشنهاد بدهید.' })
    }

    const now = new Date().toISOString()
    if (decision === 'accept') {
      quote.status = 'accepted'
      quote.acceptedAt = now
      quote.acceptedByUserId = user.id
      reqObj.acceptedQuoteVersion = quote.version
      // Lock agreed amount on the request (supplemental scope adds to locked amount)
      reqObj.agreedAmountToman = quote.isSupplementalScope
        ? (reqObj.agreedAmountToman || 0) + quote.netAmountToman
        : quote.netAmountToman

      const prevStatus = reqObj.status
      if (!quote.isSupplementalScope) {
        reqObj.status = quote.netAmountToman > 0 ? 'quote_accepted' : 'in_progress'
      }
      reqObj.financialStatus = quote.netAmountToman > 0 ? 'awaiting_payment' : 'paid'
      reqObj.updatedAt = now

      pushEvent(
        reqObj,
        prevStatus,
        reqObj.status,
        user,
        `پذیرش رسمی پیشنهاد نسخه ${quote.version} با مبلغ توافق‌شده ${formatToman(quote.netAmountToman)}`
      )
      notifyServiceManagers(
        db,
        'پیشنهاد قیمت توسط مشتری پذیرفته شد',
        `مشتری پیشنهاد نسخه ${quote.version} پرونده ${reqObj.trackingCode} (${formatToman(quote.netAmountToman)}) را تأیید کرد.`,
        '/admin?tab=services_center'
      )
      addAuditLog(
        'SERVICE_QUOTE_ACCEPTED',
        user.name || user.email,
        `${reqObj.trackingCode} v${quote.version} — ${quote.netAmountToman} تومان`,
        req
      )
    } else {
      quote.status = 'rejected'
      quote.rejectedAt = now
      quote.rejectionNote = String(note || '').trim().slice(0, 1000)
      const prevStatus = reqObj.status
      reqObj.status = 'expert_review'
      reqObj.updatedAt = now
      pushEvent(
        reqObj,
        prevStatus,
        'expert_review',
        user,
        `عدم پذیرش پیشنهاد نسخه ${quote.version}${quote.rejectionNote ? `: ${quote.rejectionNote}` : ''}`
      )
      notifyServiceManagers(
        db,
        'بازخورد مشتری روی پیشنهاد قیمت',
        `پیشنهاد نسخه ${quote.version} پرونده ${reqObj.trackingCode} توسط مشتری رد یا نیازمند اصلاح اعلام شد.`,
        '/admin?tab=services_center'
      )
    }

    writeDb(db)
    return res.json({ success: true, request: serializeRequestForRole(reqObj, 'owner', user) })
  })

  // Client submits real card-to-card payment receipt linked directly to BioNOVA's db.orders
  app.post('/api/services-center/requests/:id/payment-receipt', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    if (reqObj.userId !== user.id) return res.status(403).json({ error: 'فقط صاحب پرونده مجاز به ثبت رسید پرداخت است.' })

    const acceptedQuote = reqObj.quotes.find((q) => q.version === reqObj.acceptedQuoteVersion && q.status === 'accepted')
    if (!acceptedQuote) {
      return res.status(400).json({ error: 'ابتدا باید پیشنهاد قیمت رسمی را بپذیرید.' })
    }

    const milestoneIdx = Number(req.body?.milestoneIndex ?? 0)
    const milestone = acceptedQuote.paymentSchedule.find((m) => m.index === milestoneIdx)
    if (!milestone) return res.status(404).json({ error: 'مرحله پرداخت انتخاب‌شده معتبر نیست.' })
    if (milestone.paidAt) return res.status(409).json({ error: 'این مرحله پرداخت قبلاً تأیید و تسویه شده است.' })

    // Prevent duplicate pending payment for the exact same milestone
    const existingPendingOrder = (db.orders || []).find(
      (o: any) =>
        o.serviceType === 'service_center' &&
        o.serviceRequestId === reqObj.id &&
        o.quoteVersion === acceptedQuote.version &&
        Number(o.milestoneIndex) === milestoneIdx &&
        ['در انتظار تأیید رسید', 'در حال بررسی', 'تأیید و پرداخت شد'].includes(o.status)
    )
    if (existingPendingOrder) {
      return res.status(409).json({
        error: 'برای این مرحله پرداخت قبلاً رسید ثبت شده و در حال بررسی یا تأیید است.',
        orderId: existingPendingOrder.id
      })
    }

    const trackingCode = String(req.body?.trackingCode || '').trim().slice(0, 64)
    const payerCardEnd = String(req.body?.payerCardEnd || '').replace(/\D/g, '').slice(0, 4)
    const payerName = String(req.body?.payerName || user.name || '').trim().slice(0, 120)
    const receiptFileId = typeof req.body?.receiptFileId === 'string' ? req.body.receiptFileId : ''

    if (!trackingCode && !receiptFileId) {
      return res.status(400).json({ error: 'شماره پیگیری تراکنش یا بارگذاری فایل رسید الزامی است.' })
    }
    if (receiptFileId && !(reqObj.files || []).some((f: any) => f.id === receiptFileId)) {
      return res.status(400).json({ error: 'فایل رسید متعلق به این پرونده نیست.' })
    }
    if (
      trackingCode &&
      (db.orders || []).some(
        (o: any) => String(o.receipt?.trackingCode || '').trim().toUpperCase() === trackingCode.toUpperCase()
      )
    ) {
      return res.status(409).json({ error: 'این شماره پیگیری بانکی قبلاً در سامانه ثبت شده است.' })
    }

    // Authoritative server-side amount (Toman -> Rial in ONE single place) + configured global tax
    const baseMilestoneToman = Math.max(0, Math.round(Number(milestone.amountToman) || 0))
    const taxRatePercent = normalizeTaxRatePercent(db?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT)
    const taxBreakdown = calculateTaxBreakdown(baseMilestoneToman, taxRatePercent)
    const authoritativeToman = taxBreakdown.finalTotalToman
    const authoritativeRial = taxBreakdown.finalTotalRial
    const now = new Date().toISOString()

    const newOrder = {
      id: `ord-${crypto.randomUUID()}`,
      userId: user.id,
      userName: user.name || payerName || 'مشتری بایونوا',
      userEmail: user.email || '',
      userPhone: reqObj.userPhone || user.phone || '',
      serviceType: 'service_center',
      serviceId: reqObj.serviceId,
      serviceRequestId: reqObj.id,
      serviceTrackingCode: reqObj.trackingCode,
      quoteVersion: acceptedQuote.version,
      milestoneIndex: milestoneIdx,
      serviceTitle: `${reqObj.serviceTitleSnapshot} (${reqObj.trackingCode} — ${milestone.title})`,
      subtotalBeforeTaxToman: taxBreakdown.baseToman,
      taxRatePercent: taxBreakdown.taxRatePercent,
      taxAmountToman: taxBreakdown.taxAmountToman,
      taxAmountRial: taxBreakdown.taxAmountRial,
      amountToman: authoritativeToman,
      amount: authoritativeRial,
      status: 'در انتظار تأیید رسید',
      note: String(req.body?.notes || '').trim().slice(0, 500),
      receipt: {
        trackingCode: trackingCode || 'فایل رسید پیوست‌شده',
        payerCardEnd: payerCardEnd || '----',
        payerName,
        receiptFileId: receiptFileId || null,
        receiptImageUrl: '',
        submittedAt: now
      },
      createdAt: now
    }

    db.orders = db.orders || []
    db.orders.unshift(newOrder)
    reqObj.linkedOrderIds = [...new Set([...(reqObj.linkedOrderIds || []), newOrder.id])]
    milestone.orderId = newOrder.id
    reqObj.financialStatus = 'receipt_pending'
    reqObj.updatedAt = now

    pushEvent(
      reqObj,
      reqObj.status,
      reqObj.status,
      user,
      `ثبت رسید پرداخت برای «${milestone.title}» (${formatToman(authoritativeToman)}) با کد پیگیری ${newOrder.receipt.trackingCode}`
    )
    pushNotification(
      db,
      user.id,
      'رسید پرداخت خدمات دریافت شد',
      `رسید پرداخت مرحله «${milestone.title}» برای پرونده ${reqObj.trackingCode} ثبت شد و در صف بررسی مالی قرار گرفت.`,
      `/services/track/${reqObj.id}`
    )
    notifyServiceManagers(
      db,
      'رسید پرداخت جدید مرکز خدمات',
      `${reqObj.userName} رسید پرداخت پرونده ${reqObj.trackingCode} به مبلغ ${formatToman(authoritativeToman)} را ثبت کرد.`,
      '/admin?tab=payments'
    )

    writeDb(db)
    addAuditLog(
      'SERVICE_RECEIPT_SUBMITTED',
      user.name || user.email,
      `${reqObj.trackingCode} — ${authoritativeToman} تومان (سفارش ${newOrder.id})`,
      req
    )

    return res.status(201).json({
      success: true,
      order: newOrder,
      request: serializeRequestForRole(reqObj, 'owner', user)
    })
  })

  // Threaded messages (public + internal staff notes)
  app.post('/api/services-center/requests/:id/messages', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    const accessRole = canViewRequest(user, reqObj)
    if (!accessRole) return res.status(403).json({ error: 'دسترسی به گفت‌وگوی این پرونده مجاز نیست.' })

    const bodyText = String(req.body?.body || '').trim().slice(0, 4000)
    if (!bodyText) return res.status(400).json({ error: 'متن پیام نمی‌تواند خالی باشد.' })

    const visibility =
      accessRole !== 'owner' && req.body?.visibility === 'internal' ? 'internal' : 'public'

    const now = new Date().toISOString()
    const msg = {
      id: `smsg-${crypto.randomUUID()}`,
      senderId: user.id,
      senderName: user.name || 'کاربر',
      senderRole: accessRole === 'owner' ? 'client' : accessRole,
      visibility: visibility as 'public' | 'internal',
      body: bodyText,
      fileIds: Array.isArray(req.body?.fileIds)
        ? req.body.fileIds.filter((x: any) => typeof x === 'string' && (reqObj.files || []).some((f: any) => f.id === x))
        : [],
      moderationStatus: (accessRole === 'owner' ? 'pending' : 'approved') as ModerationStatus,
      createdAt: now
    }
    reqObj.messages = reqObj.messages || []
    reqObj.messages.push(msg)
    if (accessRole !== 'owner' && visibility === 'public' && !reqObj.firstStaffResponseAt) {
      reqObj.firstStaffResponseAt = now
    }
    reqObj.updatedAt = now

    if (visibility === 'public') {
      if (accessRole === 'owner') {
        notifyServiceManagers(
          db,
          'پیام جدید مشتری در مرکز خدمات',
          `مشتری در پرونده ${reqObj.trackingCode} پیام جدیدی ارسال کرد.`,
          '/admin?tab=services_center'
        )
        if (reqObj.assignedSpecialistId) {
          pushNotification(
            db,
            reqObj.assignedSpecialistId,
            'پیام جدید مشتری در پروژه تخصیص‌یافته',
            `پیام جدید در پرونده ${reqObj.trackingCode}: ${bodyText.slice(0, 80)}`,
            '/admin?tab=services_center'
          )
        }
      } else {
        pushNotification(
          db,
          reqObj.userId,
          'پاسخ جدید تیم خدمات بایونوا',
          `پاسخ جدیدی در پرونده ${reqObj.trackingCode} ثبت شد.`,
          `/services/track/${reqObj.id}`
        )
      }
    }

    writeDb(db)
    return res.status(201).json({ success: true, message: msg })
  })

  // Private Authorized File Upload (stored outside /public in /data/service-files/)
  app.post(
    '/api/services-center/requests/:id/files',
    express.raw({ type: 'application/octet-stream', limit: '26mb' }),
    (req: any, res: any) => {
      const user = getAuthUser(req)
      if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
      const db = readDb()
      const sc = ensureServicesCenter(db)
      const reqObj = sc.requests.find((r) => r.id === req.params.id)
      if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
      const accessRole = canViewRequest(user, reqObj)
      if (!accessRole) return res.status(403).json({ error: 'مجوز بارگذاری فایل در این پرونده را ندارید.' })

      if ((reqObj.files || []).length >= MAX_FILES_PER_REQUEST) {
        return res.status(400).json({ error: `سقف تعداد فایل‌های هر پرونده (${MAX_FILES_PER_REQUEST} فایل) تکمیل شده است.` })
      }

      let rawBytes: Buffer
      let originalName = ''
      let purpose: 'brief' | 'deliverable' | 'revision' | 'message' | 'receipt' = 'brief'

      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        rawBytes = req.body
        originalName = safeFileName(decodeURIComponent(String(req.header('x-file-name') || 'file.pdf')))
        const p = String(req.header('x-file-purpose') || 'brief')
        if (['brief', 'deliverable', 'revision', 'message', 'receipt'].includes(p)) {
          purpose = p as any
        }
      } else if (req.body && typeof req.body.contentBase64 === 'string') {
        originalName = safeFileName(String(req.body.fileName || 'file.pdf'))
        rawBytes = Buffer.from(req.body.contentBase64, 'base64')
        const p = String(req.body.purpose || 'brief')
        if (['brief', 'deliverable', 'revision', 'message', 'receipt'].includes(p)) {
          purpose = p as any
        }
      } else {
        return res.status(400).json({ error: 'محتوای فایل دریافت نشد.' })
      }

      if (purpose === 'deliverable' && accessRole === 'owner') {
        return res.status(403).json({ error: 'بارگذاری فایل تحویلی فقط توسط کارشناس یا مدیر مجاز است.' })
      }

      const ext = path.extname(originalName).toLowerCase()
      if (!validatePrivateBytes(ext, rawBytes)) {
        return res.status(400).json({
          error: 'فرمت فایل مجاز نیست، محتوای فایل با پسوند آن همخوانی ندارد یا حجم آن از ۲۵ مگابایت بیشتر است.'
        })
      }

      const storedName = `${crypto.randomUUID()}${ext}`
      const targetPath = path.resolve(privateFilesDir, storedName)
      if (!targetPath.startsWith(privateFilesDir + path.sep)) {
        return res.status(400).json({ error: 'مسیر ذخیره فایل نامعتبر است.' })
      }

      fs.writeFileSync(`${targetPath}.tmp`, rawBytes, { mode: 0o600 })
      fs.renameSync(`${targetPath}.tmp`, targetPath)

      const fileRecord = {
        id: `sfile-${crypto.randomUUID()}`,
        storedName,
        originalName,
        mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
        sizeBytes: rawBytes.length,
        uploadedByUserId: user.id,
        uploadedByName: user.name || 'کاربر',
        uploadedByRole: accessRole,
        purpose,
        deliveryVersion: null,
        moderationStatus: (accessRole === 'owner' ? 'pending' : 'approved') as ModerationStatus,
        createdAt: new Date().toISOString()
      }

      reqObj.files = reqObj.files || []
      reqObj.files.push(fileRecord)
      reqObj.updatedAt = new Date().toISOString()
      writeDb(db)

      return res.status(201).json({ success: true, file: fileRecord })
    }
  )

  // Private Authorized File Download (strict ownership + path confinement)
  app.get('/api/services-center/requests/:id/files/:fileId/download', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'برای دریافت فایل ابتدا وارد حساب کاربری شوید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    const accessRole = canViewRequest(user, reqObj)
    if (!accessRole) return res.status(403).json({ error: 'مجوز دریافت فایل‌های این پرونده را ندارید.' })

    const fileMeta = (reqObj.files || []).find((f) => f.id === req.params.fileId)
    if (!fileMeta) return res.status(404).json({ error: 'فایل یافت نشد.' })

    // Clients cannot download un-released QA deliverables
    if (accessRole === 'owner' && fileMeta.purpose === 'deliverable') {
      const releasedFileIds = new Set(
        (reqObj.deliveries || [])
          .filter((d) => Boolean(d.releasedToClientAt))
          .flatMap((d) => d.fileIds || [])
      )
      if (!releasedFileIds.has(fileMeta.id)) {
        return res.status(403).json({ error: 'این فایل تحویلی هنوز در مرحله بازبینی داخلی قرار دارد.' })
      }
    }

    const fullPath = path.resolve(privateFilesDir, path.basename(fileMeta.storedName))
    if (!fullPath.startsWith(privateFilesDir + path.sep) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'فایل در مخزن خصوصی یافت نشد.' })
    }

    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Content-Type', fileMeta.mimeType || 'application/octet-stream')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(fileMeta.originalName)}`
    )
    return res.sendFile(fullPath)
  })

  // Safe File Deletion (checks dependency & ownership)
  app.delete('/api/services-center/requests/:id/files/:fileId', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })

    const fileIdx = (reqObj.files || []).findIndex((f) => f.id === req.params.fileId)
    if (fileIdx < 0) return res.status(404).json({ error: 'فایل یافت نشد.' })
    const fileMeta = reqObj.files[fileIdx]

    const isSuper = user.role === 'superadmin'
    const isUploaderOwner = fileMeta.uploadedByUserId === user.id && ['draft', 'submitted', 'needs_info'].includes(reqObj.status)
    if (!isSuper && !isUploaderOwner) {
      return res.status(403).json({ error: 'حذف این فایل به دلیل سیاست نگهداری یا عدم مجوز امکان‌پذیر نیست.' })
    }
    const referencedInDelivery = (reqObj.deliveries || []).some((d) => (d.fileIds || []).includes(fileMeta.id))
    if (referencedInDelivery && !isSuper) {
      return res.status(409).json({ error: 'این فایل بخشی از تحویل ثبت‌شده است و قابل حذف نیست.' })
    }

    const fullPath = path.resolve(privateFilesDir, path.basename(fileMeta.storedName))
    if (fullPath.startsWith(privateFilesDir + path.sep) && fs.existsSync(fullPath)) {
      fs.rmSync(fullPath, { force: true })
    }
    reqObj.files.splice(fileIdx, 1)
    reqObj.updatedAt = new Date().toISOString()
    writeDb(db)
    addAuditLog('SERVICE_FILE_DELETED', user.name || user.email, `${reqObj.trackingCode} — ${fileMeta.originalName}`, req)
    return res.json({ success: true })
  })

  // Client requests revision within agreed revision policy
  app.post('/api/services-center/requests/:id/revisions', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    if (reqObj.userId !== user.id) return res.status(403).json({ error: 'فقط صاحب درخواست می‌تواند درخواست اصلاحیه ثبت کند.' })
    if (reqObj.status !== 'delivered') {
      return res.status(400).json({ error: 'درخواست اصلاحیه تنها پس از تحویل نسخه توسط تیم قابل ثبت است.' })
    }

    const details = String(req.body?.details || '').trim().slice(0, 3000)
    if (details.length < 10) {
      return res.status(400).json({ error: 'لطفاً موارد دقیق اصلاح را حداقل در ۱۰ کاراکتر توضیح دهید.' })
    }

    const acceptedQuote = reqObj.quotes.find((q) => q.version === reqObj.acceptedQuoteVersion)
    const maxRevisions = acceptedQuote?.revisionCount ?? 2
    if ((reqObj.revisions || []).length >= maxRevisions) {
      return res.status(400).json({
        error: `تعداد اصلاحات توافق‌شده در پیشنهاد (${maxRevisions.toLocaleString('fa-IR')} نوبت) تکمیل شده است. برای تغییرات جدید از طریق گفت‌وگو درخواست پیشنهاد تکمیلی بدهید.`
      })
    }

    const latestDelivery = [...(reqObj.deliveries || [])]
      .filter((d) => Boolean(d.releasedToClientAt))
      .sort((a, b) => b.version - a.version)[0]

    const now = new Date().toISOString()
    const rev = {
      id: `srev-${crypto.randomUUID()}`,
      deliveryVersion: latestDelivery?.version || 1,
      details,
      fileIds: Array.isArray(req.body?.fileIds)
        ? req.body.fileIds.filter((x: any) => typeof x === 'string' && (reqObj.files || []).some((f: any) => f.id === x))
        : [],
      status: 'open' as const,
      requestedByUserId: user.id,
      requestedAt: now,
      resolvedAt: null
    }

    reqObj.revisions = reqObj.revisions || []
    reqObj.revisions.push(rev)
    reqObj.status = 'revision_requested'
    reqObj.updatedAt = now

    pushEvent(reqObj, 'delivered', 'revision_requested', user, `ثبت درخواست اصلاحیه نوبت ${reqObj.revisions.length}`)
    notifyServiceManagers(
      db,
      'درخواست اصلاحیه جدید ثبت شد',
      `مشتری در پرونده ${reqObj.trackingCode} درخواست اصلاحیه ثبت کرد.`,
      '/admin?tab=services_center'
    )
    if (reqObj.assignedSpecialistId) {
      pushNotification(
        db,
        reqObj.assignedSpecialistId,
        'درخواست اصلاحیه روی پروژه شما',
        `پرونده ${reqObj.trackingCode} نیازمند اصلاحیه توافق‌شده است.`,
        '/admin?tab=services_center'
      )
    }

    writeDb(db)
    return res.status(201).json({ success: true, revision: rev, request: serializeRequestForRole(reqObj, 'owner', user) })
  })

  // Client confirms final delivery -> completed
  app.post('/api/services-center/requests/:id/complete', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled) return res.status(401).json({ error: 'نشست کاربری معتبر نیست.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'درخواست یافت نشد.' })
    if (reqObj.userId !== user.id) return res.status(403).json({ error: 'مجاز نیست.' })
    if (reqObj.status !== 'delivered') {
      return res.status(400).json({ error: 'تکمیل پروژه تنها پس از تحویل نهایی امکان‌پذیر است.' })
    }

    const now = new Date().toISOString()
    reqObj.status = 'completed'
    reqObj.timeline.completedAt = now
    reqObj.updatedAt = now
    pushEvent(reqObj, 'delivered', 'completed', user, 'تأیید تحویل نهایی و تکمیل پرونده توسط مشتری')
    notifyServiceManagers(
      db,
      'پرونده خدمات با تأیید مشتری تکمیل شد',
      `پرونده ${reqObj.trackingCode} توسط مشتری تأیید و تکمیل شد.`,
      '/admin?tab=services_center'
    )
    writeDb(db)
    return res.json({ success: true, request: serializeRequestForRole(reqObj, 'owner', user) })
  })

  // -------------------------------------------------------------------------
  // 3. ADMIN & SPECIALIST MANAGEMENT ROUTES
  // -------------------------------------------------------------------------
  app.get('/api/admin/services-center/overview', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled || !['superadmin', 'admin'].includes(user.role)) {
      return res.status(403).json({ error: 'دسترسی محدود به پرسنل و مدیران است.' })
    }
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const manager = isServiceManager(user)

    const visibleRequests = manager
      ? sc.requests
      : sc.requests.filter((r) => r.assignedSpecialistId === user.id)

    const nowMs = Date.now()
    const overdueCount = visibleRequests.filter((r) => {
      if (!['in_progress', 'internal_qa', 'revision_requested'].includes(r.status)) return false
      if (!r.timeline?.dueAt) return false
      return Date.parse(r.timeline.dueAt) < nowMs
    }).length

    const responseDurationsHours = visibleRequests
      .filter((r) => r.firstStaffResponseAt && r.createdAt)
      .map((r) => Math.max(0, (Date.parse(r.firstStaffResponseAt!) - Date.parse(r.createdAt)) / (1000 * 60 * 60)))
    const avgResponseHours =
      responseDurationsHours.length > 0
        ? Number((responseDurationsHours.reduce((a, b) => a + b, 0) / responseDurationsHours.length).toFixed(1))
        : null

    let collectedToman = 0
    let remainingToman = 0
    for (const r of visibleRequests) {
      if (['cancelled', 'rejected'].includes(r.status)) continue
      const accepted = r.quotes.find((q) => q.version === r.acceptedQuoteVersion && q.status === 'accepted')
      if (!accepted) continue
      for (const m of accepted.paymentSchedule || []) {
        if (m.paidAt) collectedToman += m.amountToman
        else remainingToman += m.amountToman
      }
    }

    const staffList = (db.users || [])
      .filter((u: any) => !u.disabled && ['admin', 'superadmin'].includes(u.role))
      .map((u: any) => ({ id: u.id, name: u.name, email: u.email, role: u.role }))

    const emailConfigured = Boolean(
      (process.env.EMAIL_API_URL && process.env.EMAIL_API_KEY) ||
        (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD)
    )
    const smsEnabled = process.env.SMS_ENABLED === 'true' && Boolean(process.env.MELIPAYAMAK_API_KEY)

    return res.json({
      isManager: manager,
      canEditCatalog: canManageCatalog(user),
      tariffValidUntil: sc.tariffValidUntil,
      tariffPolicyNote: sc.tariffPolicyNote,
      categories: [...sc.categories].sort((a, b) => a.order - b.order),
      services: [...sc.services].sort((a, b) => a.order - b.order),
      requests: [...visibleRequests]
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        .map((r) => serializeRequestForRole(r, manager ? 'manager' : 'specialist', user)),
      staffList: manager ? staffList : [],
      metrics: {
        totalRequests: visibleRequests.length,
        activeRequests: visibleRequests.filter((r) => !['draft', 'completed', 'cancelled', 'rejected'].includes(r.status)).length,
        overdueCount,
        avgResponseHours,
        collectedToman: manager || canAdmin(user, 'finance') ? collectedToman : null,
        remainingToman: manager || canAdmin(user, 'finance') ? remainingToman : null,
        publishedServices: sc.services.filter((s) => s.status === 'published').length,
        draftServices: sc.services.filter((s) => s.status === 'draft').length,
        pausedServices: sc.services.filter((s) => s.status === 'paused').length
      },
      integrationsStatus: {
        inAppNotifications: true,
        emailConfigured,
        smsEnabled,
        cardTransferActive: true,
        onlineGatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_MERCHANT_ID)
      }
    })
  })

  // Update tariff validity & policy note
  app.put('/api/admin/services-center/settings', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!canManageCatalog(user)) return res.status(403).json({ error: 'مجوز ویرایش تنظیمات تعرفه را ندارید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    if (typeof req.body?.tariffValidUntil === 'string' && req.body.tariffValidUntil.trim()) {
      sc.tariffValidUntil = req.body.tariffValidUntil.trim().slice(0, 32)
    }
    if (typeof req.body?.tariffPolicyNote === 'string' && req.body.tariffPolicyNote.trim()) {
      sc.tariffPolicyNote = req.body.tariffPolicyNote.trim().slice(0, 600)
    }
    writeDb(db)
    addAuditLog('SERVICE_TARIFF_SETTINGS_UPDATED', user.name || user.email, `اعتبار تعرفه: ${sc.tariffValidUntil}`, req)
    return res.json({ success: true, tariffValidUntil: sc.tariffValidUntil, tariffPolicyNote: sc.tariffPolicyNote })
  })

  // Create or update category
  app.post('/api/admin/services-center/categories', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!canManageCatalog(user)) return res.status(403).json({ error: 'مجوز مدیریت دسته‌بندی خدمات را ندارید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const body = req.body || {}
    const title = String(body.title || '').trim().slice(0, 120)
    if (title.length < 2) return res.status(400).json({ error: 'عنوان دسته‌بندی الزامی است.' })

    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().replace(/[^a-z0-9_-]/gi, '_').slice(0, 60)
        : `cat_${crypto.randomBytes(4).toString('hex')}`

    const existing = sc.categories.find((c) => c.id === id)
    const record: ServiceCategory = {
      id,
      title,
      shortTitle: String(body.shortTitle || title).trim().slice(0, 48),
      subtitle: String(body.subtitle || '').trim().slice(0, 200),
      description: String(body.description || '').trim().slice(0, 800),
      icon: String(body.icon || 'layers').trim().slice(0, 40),
      order: Number.isFinite(Number(body.order)) ? Number(body.order) : sc.categories.length + 1,
      published: body.published !== false
    }
    if (existing) Object.assign(existing, record)
    else sc.categories.push(record)

    writeDb(db)
    addAuditLog('SERVICE_CATEGORY_SAVED', user.name || user.email, `${record.id} — ${record.title}`, req)
    return res.json({ success: true, category: record })
  })

  // Create or update service in catalog (bumps priceVersion if pricing changed; never touches accepted quotes!)
  app.post('/api/admin/services-center/services', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!canManageCatalog(user)) return res.status(403).json({ error: 'مجوز مدیریت کاتالوگ خدمات را ندارید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const body = req.body || {}
    const title = String(body.title || '').trim().slice(0, 180)
    if (title.length < 3) return res.status(400).json({ error: 'عنوان خدمت باید حداقل ۳ کاراکتر باشد.' })
    if (!sc.categories.some((c) => c.id === body.categoryId)) {
      return res.status(400).json({ error: 'دسته‌بندی انتخاب‌شده معتبر نیست.' })
    }

    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().replace(/[^a-z0-9_-]/gi, '-').slice(0, 80)
        : `srv-${crypto.randomBytes(4).toString('hex')}`

    const existing = sc.services.find((s) => s.id === id)
    const now = new Date().toISOString()

    const pricingModel = ['fixed', 'from_price', 'range', 'hourly', 'unit', 'quote_required'].includes(body.pricingModel)
      ? body.pricingModel
      : 'quote_required'
    const basePriceToman =
      pricingModel === 'quote_required' || body.basePriceToman === '' || body.basePriceToman === null || body.basePriceToman === undefined
        ? null
        : Math.max(0, Math.round(Number(body.basePriceToman)))
    const maxPriceToman =
      pricingModel === 'range' && body.maxPriceToman
        ? Math.max(basePriceToman || 0, Math.round(Number(body.maxPriceToman)))
        : basePriceToman

    const priceChanged =
      existing &&
      (existing.basePriceToman !== basePriceToman ||
        existing.maxPriceToman !== maxPriceToman ||
        existing.pricingModel !== pricingModel)

    const nextService: ServiceCatalogItem = {
      ...(existing || createInitialServicesCenterState().services[0]),
      id,
      slug: String(body.slug || existing?.slug || id).trim().slice(0, 80),
      categoryId: body.categoryId,
      title,
      shortScope: String(body.shortScope || existing?.shortScope || '').trim().slice(0, 400),
      overview: String(body.overview || existing?.overview || body.shortScope || '').trim().slice(0, 2000),
      targetAudience: String(body.targetAudience || existing?.targetAudience || '').trim().slice(0, 400),
      formProfile: ['research', 'statistics', 'translation', 'design', 'web', 'automation', 'education'].includes(body.formProfile)
        ? body.formProfile
        : existing?.formProfile || 'research',
      status: ['published', 'draft', 'paused'].includes(body.status) ? body.status : existing?.status || 'draft',
      capacityStatus: ['open', 'limited', 'paused'].includes(body.capacityStatus)
        ? body.capacityStatus
        : existing?.capacityStatus || 'open',
      maxActiveOrders: Number.isFinite(Number(body.maxActiveOrders)) ? Math.max(0, Number(body.maxActiveOrders)) : existing?.maxActiveOrders ?? 10,
      order: Number.isFinite(Number(body.order)) ? Number(body.order) : existing?.order ?? sc.services.length + 1,
      priceVersion: existing ? (priceChanged ? (existing.priceVersion || 1) + 1 : existing.priceVersion || 1) : 1,
      pricingModel,
      unitLabel: String(body.unitLabel || existing?.unitLabel || 'پروژه').trim().slice(0, 80),
      baseVolumeLabel: String(body.baseVolumeLabel || existing?.baseVolumeLabel || 'مطابق دامنه').trim().slice(0, 100),
      estimatedHoursMin: body.estimatedHoursMin !== undefined && body.estimatedHoursMin !== '' ? Number(body.estimatedHoursMin) : existing?.estimatedHoursMin,
      estimatedHoursMax: body.estimatedHoursMax !== undefined && body.estimatedHoursMax !== '' ? Number(body.estimatedHoursMax) : existing?.estimatedHoursMax,
      internalHourlyRateToman:
        body.internalHourlyRateToman !== undefined && body.internalHourlyRateToman !== ''
          ? Math.max(0, Math.round(Number(body.internalHourlyRateToman)))
          : existing?.internalHourlyRateToman,
      publishHourlyRate: body.publishHourlyRate === true,
      basePriceToman,
      maxPriceToman,
      estimatedDaysMin: Math.max(1, Math.round(Number(body.estimatedDaysMin ?? existing?.estimatedDaysMin ?? 3))),
      estimatedDaysMax: Math.max(
        Math.max(1, Math.round(Number(body.estimatedDaysMin ?? existing?.estimatedDaysMin ?? 3))),
        Math.round(Number(body.estimatedDaysMax ?? existing?.estimatedDaysMax ?? 7))
      ),
      timelineStartCondition: String(body.timelineStartCondition || existing?.timelineStartCondition || '').trim().slice(0, 500),
      deliverables: Array.isArray(body.deliverables) ? body.deliverables.map((x: any) => String(x).trim()).filter(Boolean) : existing?.deliverables || [],
      outputFormats: Array.isArray(body.outputFormats) ? body.outputFormats.map((x: any) => String(x).trim()).filter(Boolean) : existing?.outputFormats || [],
      includedItems: Array.isArray(body.includedItems) ? body.includedItems.map((x: any) => String(x).trim()).filter(Boolean) : existing?.includedItems || [],
      excludedItems: Array.isArray(body.excludedItems) ? body.excludedItems.map((x: any) => String(x).trim()).filter(Boolean) : existing?.excludedItems || [],
      requiredInputs: Array.isArray(body.requiredInputs) ? body.requiredInputs.map((x: any) => String(x).trim()).filter(Boolean) : existing?.requiredInputs || [],
      revisionCount: Math.max(0, Math.round(Number(body.revisionCount ?? existing?.revisionCount ?? 2))),
      revisionScope: String(body.revisionScope || existing?.revisionScope || '').trim().slice(0, 500),
      rushAvailable: body.rushAvailable !== undefined ? Boolean(body.rushAvailable) : existing?.rushAvailable ?? true,
      rushMultiplier: Number.isFinite(Number(body.rushMultiplier)) ? Math.max(1.1, Number(body.rushMultiplier)) : existing?.rushMultiplier ?? 1.3,
      ownershipTerms: String(body.ownershipTerms || existing?.ownershipTerms || '').trim().slice(0, 500),
      supportDuration: String(body.supportDuration || existing?.supportDuration || '').trim().slice(0, 200),
      ethicalNotice: String(body.ethicalNotice || existing?.ethicalNotice || '').trim().slice(0, 800),
      requiresResearchEthics:
        body.requiresResearchEthics !== undefined
          ? Boolean(body.requiresResearchEthics)
          : existing?.requiresResearchEthics ?? body.categoryId === 'research_advisory',
      updatedAt: now
    }

    if (existing) Object.assign(existing, nextService)
    else sc.services.push(nextService)

    writeDb(db)
    addAuditLog(
      existing ? 'SERVICE_CATALOG_UPDATED' : 'SERVICE_CATALOG_CREATED',
      user.name || user.email,
      `${nextService.id} (${nextService.status}) — نسخه تعرفه ${nextService.priceVersion}`,
      req
    )
    return res.json({ success: true, service: nextService })
  })

  // Assign specialist to request
  app.patch('/api/admin/services-center/requests/:id/assign', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) return res.status(403).json({ error: 'مجوز تخصیص کارشناس را ندارید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده یافت نشد.' })

    const specialistId = req.body?.specialistId ? String(req.body.specialistId) : null
    const now = new Date().toISOString()
    if (!specialistId) {
      reqObj.assignedSpecialistId = null
      reqObj.assignedSpecialistName = null
      reqObj.assignedAt = null
    } else {
      const specialist = (db.users || []).find(
        (u: any) => u.id === specialistId && !u.disabled && ['admin', 'superadmin'].includes(u.role)
      )
      if (!specialist) return res.status(404).json({ error: 'کارشناس انتخاب‌شده در فهرست پرسنل فعال یافت نشد.' })
      reqObj.assignedSpecialistId = specialist.id
      reqObj.assignedSpecialistName = specialist.name || specialist.email
      reqObj.assignedAt = now
      pushNotification(
        db,
        specialist.id,
        'پروژه خدمات جدید به شما تخصیص یافت',
        `پرونده ${reqObj.trackingCode} (${reqObj.serviceTitleSnapshot}) برای بررسی و اجرا به شما تخصیص داده شد.`,
        '/admin?tab=services_center'
      )
    }

    if (reqObj.status === 'submitted') {
      reqObj.status = 'initial_review'
      pushEvent(reqObj, 'submitted', 'initial_review', user, `تخصیص کارشناس: ${reqObj.assignedSpecialistName || 'حذف تخصیص'}`)
    } else {
      pushEvent(reqObj, reqObj.status, reqObj.status, user, `تغییر کارشناس مسئول به: ${reqObj.assignedSpecialistName || 'تعیین‌نشده'}`)
    }
    if (!reqObj.firstStaffResponseAt) reqObj.firstStaffResponseAt = now
    reqObj.updatedAt = now
    writeDb(db)
    addAuditLog('SERVICE_SPECIALIST_ASSIGNED', user.name || user.email, `${reqObj.trackingCode} -> ${reqObj.assignedSpecialistName || 'هیچ‌کس'}`, req)
    return res.json({ success: true, request: reqObj })
  })

  // Create formal quote or supplemental scope quote
  app.post('/api/admin/services-center/requests/:id/quotes', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) return res.status(403).json({ error: 'مجوز صدور پیشنهاد قیمت را ندارید.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده یافت نشد.' })

    const body = req.body || {}
    const scope = String(body.scope || '').trim().slice(0, 3000)
    if (scope.length < 10) return res.status(400).json({ error: 'شرح دقیق دامنه و تعهدات پیشنهاد الزامی است.' })

    const baseAmountToman = Math.max(0, Math.round(Number(body.baseAmountToman) || 0))
    const discountToman = Math.min(baseAmountToman, Math.max(0, Math.round(Number(body.discountToman) || 0)))
    const netAmountToman = Math.max(0, baseAmountToman - discountToman)
    const timelineDays = Math.max(1, Math.min(365, Math.round(Number(body.timelineDays) || 5)))
    const revisionCount = Math.max(0, Math.min(10, Math.round(Number(body.revisionCount ?? 2))))
    const validDays = Math.max(1, Math.min(60, Math.round(Number(body.validDays) || 7)))
    const isSupplementalScope = Boolean(body.isSupplementalScope)

    const splitPayment = Boolean(body.splitPayment) && netAmountToman > 0
    const firstStagePercent = splitPayment ? Math.max(20, Math.min(80, Math.round(Number(body.firstStagePercent) || 50))) : 100
    const firstAmount = splitPayment ? Math.round((netAmountToman * firstStagePercent) / 100) : netAmountToman
    const secondAmount = Math.max(0, netAmountToman - firstAmount)

    const paymentSchedule = splitPayment
      ? [
          {
            index: 0,
            title: `مرحله اول (${firstStagePercent.toLocaleString('fa-IR')}٪ پیش‌پرداخت شروع کار)`,
            percent: firstStagePercent,
            amountToman: firstAmount,
            dueCondition: 'پیش از آغاز اجرا و پس از پذیرش پیشنهاد',
            paidAt: null,
            orderId: null
          },
          {
            index: 1,
            title: `مرحله دوم (${(100 - firstStagePercent).toLocaleString('fa-IR')}٪ تسویه پیش از تحویل نهایی)`,
            percent: 100 - firstStagePercent,
            amountToman: secondAmount,
            dueCondition: 'پیش از آزادسازی فایل تحویل نهایی',
            paidAt: null,
            orderId: null
          }
        ]
      : [
          {
            index: 0,
            title: 'پرداخت کامل (۱۰۰٪)',
            percent: 100,
            amountToman: netAmountToman,
            dueCondition: 'پس از پذیرش پیشنهاد و پیش از آغاز اجرا',
            paidAt: null,
            orderId: null
          }
        ]

    // Supersede any previously open 'sent' quote
    for (const q of reqObj.quotes || []) {
      if (q.status === 'sent') q.status = 'superseded'
    }

    const now = new Date().toISOString()
    const validUntil = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000).toISOString()
    const nextVersion = (reqObj.quotes?.length || 0) + 1

    const quote: ServiceQuote = {
      version: nextVersion,
      scope,
      deliverables: Array.isArray(body.deliverables)
        ? body.deliverables.map((x: any) => String(x).trim()).filter(Boolean)
        : [scope.slice(0, 160)],
      timelineDays,
      baseAmountToman,
      discountToman,
      netAmountToman,
      validUntil,
      revisionCount,
      revisionScope: String(body.revisionScope || 'اصلاحات منطبق بر دامنه مکتوب همین پیشنهاد').trim().slice(0, 400),
      paymentSchedule,
      cancellationTerms:
        String(body.cancellationTerms || 'پیش از شروع اجرا امکان لغو با کسر هزینه‌های کارشناسی انجام‌شده وجود دارد؛ پس از شروع اجرا تسویه متناسب با درصد پیشرفت خواهد بود.').trim().slice(0, 600),
      isSupplementalScope,
      notes: String(body.notes || '').trim().slice(0, 1000),
      status: 'sent',
      createdAt: now,
      createdBy: user.name || user.email
    }

    reqObj.quotes = reqObj.quotes || []
    reqObj.quotes.push(quote)
    const prev = reqObj.status
    if (!isSupplementalScope) {
      reqObj.status = 'quote_sent'
    }
    if (!reqObj.firstStaffResponseAt) reqObj.firstStaffResponseAt = now
    reqObj.updatedAt = now

    pushEvent(
      reqObj,
      prev,
      reqObj.status,
      user,
      `ارسال ${isSupplementalScope ? 'پیشنهاد تکمیلی افزایش دامنه' : 'پیشنهاد رسمی'} نسخه ${nextVersion} به مبلغ ${formatToman(netAmountToman)}`
    )
    pushNotification(
      db,
      reqObj.userId,
      isSupplementalScope ? 'پیشنهاد تکمیلی جدید ارسال شد' : 'پیشنهاد قیمت رسمی آماده بررسی است',
      `پیشنهاد نسخه ${nextVersion} برای پرونده ${reqObj.trackingCode} به مبلغ ${formatToman(netAmountToman)} ارسال شد. لطفاً در پنل پیگیری بررسی و تأیید نمایید.`,
      `/services/track/${reqObj.id}`
    )

    writeDb(db)
    addAuditLog(
      'SERVICE_QUOTE_SENT',
      user.name || user.email,
      `${reqObj.trackingCode} v${nextVersion} — ${netAmountToman} تومان`,
      req
    )
    return res.status(201).json({ success: true, quote, request: reqObj })
  })

  // Status transitions, ethical rejection with alternative, pause/delay tracking, disputes & refunds
  app.patch('/api/admin/services-center/requests/:id/status', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled || !['superadmin', 'admin'].includes(user.role)) {
      return res.status(403).json({ error: 'مجاز نیست.' })
    }
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده یافت نشد.' })

    const manager = isServiceManager(user)
    const isAssigned = reqObj.assignedSpecialistId === user.id
    if (!manager && !isAssigned) {
      return res.status(403).json({ error: 'فقط مدیر خدمات یا کارشناس تخصیص‌یافته مجاز به تغییر وضعیت است.' })
    }

    const nextStatus = req.body?.status as ServiceRequestStatus | undefined
    const note = String(req.body?.note || '').trim().slice(0, 1000)
    const now = new Date().toISOString()

    // Non-manager specialists can only move between in_progress <-> internal_qa
    if (!manager && nextStatus && !['in_progress', 'internal_qa'].includes(nextStatus)) {
      return res.status(403).json({ error: 'تغییر به این وضعیت تنها توسط مدیر خدمات مجاز است.' })
    }

    if (nextStatus && nextStatus !== reqObj.status) {
      const allowed = ALLOWED_STATUS_TRANSITIONS[reqObj.status] || []
      if (!allowed.includes(nextStatus)) {
        return res.status(400).json({
          error: `انتقال وضعیت از «${REQUEST_STATUS_LABELS[reqObj.status]}» به «${REQUEST_STATUS_LABELS[nextStatus] || nextStatus}» مجاز نیست.`
        })
      }

      const prev = reqObj.status
      reqObj.status = nextStatus

      if (nextStatus === 'rejected') {
        reqObj.rejectionReason = note || 'عدم انطباق درخواست با دامنه یا چارچوب اخلاقی خدمات بایونوا'
        if (req.body?.suggestedAlternativeServiceId) {
          const alt = sc.services.find((s) => s.id === req.body.suggestedAlternativeServiceId)
          if (alt) {
            reqObj.suggestedAlternativeServiceId = alt.id
            reqObj.suggestedAlternativeTitle = alt.title
          }
        }
      }

      if (nextStatus === 'paused') {
        reqObj.timeline.pausedAt = now
      } else if (prev === 'paused' && reqObj.timeline.pausedAt) {
        const pausedDays = Math.max(0, Math.ceil((Date.now() - Date.parse(reqObj.timeline.pausedAt)) / (1000 * 60 * 60 * 24)))
        reqObj.timeline.totalPausedDays = (reqObj.timeline.totalPausedDays || 0) + pausedDays
        reqObj.timeline.pausedAt = null
        if (reqObj.timeline.dueAt && pausedDays > 0) {
          reqObj.timeline.dueAt = new Date(Date.parse(reqObj.timeline.dueAt) + pausedDays * 24 * 60 * 60 * 1000).toISOString()
        }
      }

      if (nextStatus === 'in_progress') {
        if (!reqObj.timeline.prerequisitesCompletedAt) reqObj.timeline.prerequisitesCompletedAt = now
        if (!reqObj.timeline.dueAt) {
          const q = reqObj.quotes.find((x) => x.version === reqObj.acceptedQuoteVersion)
          if (q?.timelineDays) {
            reqObj.timeline.dueAt = new Date(Date.now() + q.timelineDays * 24 * 60 * 60 * 1000).toISOString()
          }
        }
      }

      if (nextStatus === 'disputed') {
        reqObj.disputeNote = note || 'پرونده در وضعیت رسیدگی به اختلاف قرار گرفت.'
      }

      if (nextStatus === 'completed') {
        reqObj.timeline.completedAt = now
      }

      pushEvent(reqObj, prev, nextStatus, user, note || `تغییر وضعیت به ${REQUEST_STATUS_LABELS[nextStatus]}`)
      pushNotification(
        db,
        reqObj.userId,
        `به‌روزرسانی وضعیت پرونده ${reqObj.trackingCode}`,
        `وضعیت درخواست شما به «${REQUEST_STATUS_LABELS[nextStatus]}» تغییر یافت.${note ? ` توضیح: ${note.slice(0, 140)}` : ''}`,
        `/services/track/${reqObj.id}`,
        nextStatus
      )
    }

    // Optional client delay logging or refund status (finance/manager only)
    if (manager && Number.isFinite(Number(req.body?.addClientDelayDays)) && Number(req.body.addClientDelayDays) > 0) {
      const addDays = Math.round(Number(req.body.addClientDelayDays))
      reqObj.timeline.clientDelayDays = (reqObj.timeline.clientDelayDays || 0) + addDays
      if (reqObj.timeline.dueAt) {
        reqObj.timeline.dueAt = new Date(Date.parse(reqObj.timeline.dueAt) + addDays * 24 * 60 * 60 * 1000).toISOString()
      }
      pushEvent(reqObj, reqObj.status, reqObj.status, user, `ثبت ${addDays} روز تأخیر ارسال پیش‌نیاز از سوی مشتری و تمدید متناسب موعد تحویل`)
    }

    if ((canAdmin(user, 'finance') || user.role === 'superadmin') && ['refund_requested', 'refunded'].includes(req.body?.financialStatus)) {
      reqObj.financialStatus = req.body.financialStatus
      reqObj.refundNote = String(req.body?.refundNote || note || '').slice(0, 500)
      pushEvent(reqObj, reqObj.status, reqObj.status, user, `به‌روزرسانی وضعیت مالی به ${req.body.financialStatus}: ${reqObj.refundNote}`)
    }

    if (!reqObj.firstStaffResponseAt) reqObj.firstStaffResponseAt = now
    reqObj.updatedAt = now
    writeDb(db)
    addAuditLog('SERVICE_REQUEST_STATUS_CHANGED', user.name || user.email, `${reqObj.trackingCode} -> ${reqObj.status}`, req)
    return res.json({ success: true, request: reqObj })
  })

  // Submit delivery version (Specialist or Manager -> enters internal_qa)
  app.post('/api/admin/services-center/requests/:id/deliveries', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || user.disabled || !['superadmin', 'admin'].includes(user.role)) {
      return res.status(403).json({ error: 'مجاز نیست.' })
    }
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده یافت نشد.' })
    const manager = isServiceManager(user)
    if (!manager && reqObj.assignedSpecialistId !== user.id) {
      return res.status(403).json({ error: 'فقط کارشناس تخصیص‌یافته یا مدیر خدمات می‌تواند نسخه تحویلی ثبت کند.' })
    }

    const summary = String(req.body?.summary || '').trim().slice(0, 2000)
    if (summary.length < 5) return res.status(400).json({ error: 'شرح نسخه تحویلی الزامی است.' })

    const fileIds = Array.isArray(req.body?.fileIds)
      ? req.body.fileIds.filter((fid: any) => (reqObj.files || []).some((f) => f.id === fid))
      : []
    const version = (reqObj.deliveries?.length || 0) + 1
    const now = new Date().toISOString()

    // Stamp deliveryVersion on linked files
    for (const f of reqObj.files || []) {
      if (fileIds.includes(f.id)) f.deliveryVersion = version
    }

    const releaseImmediately = manager && req.body?.releaseToClient === true
    const delivery = {
      version,
      summary,
      fileIds,
      qaStatus: releaseImmediately ? ('approved' as const) : ('pending_qa' as const),
      qaNotes: releaseImmediately ? 'تأیید و تحویل مستقیم توسط مدیر کنترل کیفیت' : '',
      deliveredByUserId: user.id,
      deliveredByName: user.name || 'کارشناس بایونوا',
      createdAt: now,
      releasedToClientAt: releaseImmediately ? now : null
    }

    reqObj.deliveries = reqObj.deliveries || []
    reqObj.deliveries.push(delivery)

    // Resolve open revisions if releasing
    if (releaseImmediately) {
      for (const rev of reqObj.revisions || []) {
        if (rev.status === 'open' || rev.status === 'in_progress') {
          rev.status = 'resolved'
          rev.resolvedAt = now
          rev.resolutionNote = `در نسخه تحویلی ${version} اعمال شد.`
        }
      }
    }

    const prev = reqObj.status
    reqObj.status = releaseImmediately ? 'delivered' : 'internal_qa'
    if (releaseImmediately) reqObj.timeline.deliveredAt = now
    reqObj.updatedAt = now

    pushEvent(
      reqObj,
      prev,
      reqObj.status,
      user,
      releaseImmediately
        ? `تأیید کیفیت و تحویل نسخه ${version} به مشتری`
        : `ثبت نسخه تحویلی ${version} جهت بازبینی داخلی و کنترل کیفیت`
    )

    if (releaseImmediately) {
      pushNotification(
        db,
        reqObj.userId,
        `نسخه تحویلی پرونده ${reqObj.trackingCode} آماده دریافت است`,
        `نسخه ${version} فایل‌های تحویلی پروژه شما پس از کنترل کیفیت در پنل پیگیری منتشر شد.`,
        `/services/track/${reqObj.id}`
      )
    } else {
      notifyServiceManagers(
        db,
        'تحویل جدید منتظر کنترل کیفیت داخلی',
        `نسخه ${version} پرونده ${reqObj.trackingCode} توسط ${user.name} جهت بازبینی داخلی ثبت شد.`,
        '/admin?tab=services_center'
      )
    }

    writeDb(db)
    return res.status(201).json({ success: true, delivery, request: reqObj })
  })

  // Internal QA approval / release to client (Manager only)
  app.patch('/api/admin/services-center/requests/:id/deliveries/:version/qa', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) return res.status(403).json({ error: 'تأیید کنترل کیفیت فقط توسط مدیر خدمات مجاز است.' })
    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده یافت نشد.' })

    const delivery = (reqObj.deliveries || []).find((d) => d.version === Number(req.params.version))
    if (!delivery) return res.status(404).json({ error: 'نسخه تحویلی یافت نشد.' })

    const decision = req.body?.decision
    if (!['approved', 'needs_fix'].includes(decision)) {
      return res.status(400).json({ error: 'نتیجه بازبینی نامعتبر است.' })
    }
    const qaNotes = String(req.body?.qaNotes || '').trim().slice(0, 1000)
    const now = new Date().toISOString()

    delivery.qaStatus = decision
    delivery.qaNotes = qaNotes
    const prev = reqObj.status

    if (decision === 'approved') {
      delivery.releasedToClientAt = now
      reqObj.status = 'delivered'
      reqObj.timeline.deliveredAt = now
      for (const rev of reqObj.revisions || []) {
        if (rev.status === 'open' || rev.status === 'in_progress') {
          rev.status = 'resolved'
          rev.resolvedAt = now
          rev.resolutionNote = `در نسخه تحویلی ${delivery.version} اعمال شد.`
        }
      }
      pushEvent(reqObj, prev, 'delivered', user, `تأیید کنترل کیفیت داخلی و تحویل نسخه ${delivery.version} به مشتری`)
      pushNotification(
        db,
        reqObj.userId,
        `تحویل نسخه ${delivery.version} پرونده ${reqObj.trackingCode}`,
        `خروجی پروژه شما پس از کنترل کیفیت داخلی آماده دانلود و بررسی است.`,
        `/services/track/${reqObj.id}`
      )
    } else {
      reqObj.status = 'in_progress'
      pushEvent(reqObj, prev, 'in_progress', user, `بازگشت نسخه ${delivery.version} به اجرا برای اصلاح داخلی: ${qaNotes || 'نیازمند بازبینی'}`)
      if (reqObj.assignedSpecialistId) {
        pushNotification(
          db,
          reqObj.assignedSpecialistId,
          'نیاز به اصلاح داخلی پیش از تحویل',
          `نسخه ${delivery.version} پرونده ${reqObj.trackingCode} نیازمند اصلاح داخلی است: ${qaNotes}`,
          '/admin?tab=services_center'
        )
      }
    }

    reqObj.updatedAt = now
    writeDb(db)
    return res.json({ success: true, delivery, request: reqObj })
  })

  // -------------------------------------------------------------------------
  // ADMIN-ONLY CONTENT MODERATION MODULE (Requests, Files & Comments)
  // -------------------------------------------------------------------------
  const parseModerationAction = (raw: unknown): 'approve' | 'reject' | 'request_revision' | null => {
    const val = String(raw || '').trim()
    if (val === 'approve' || val === 'reject' || val === 'request_revision') return val
    return null
  }

  const actionToStatus = (action: 'approve' | 'reject' | 'request_revision'): ModerationStatus => {
    if (action === 'approve') return 'approved'
    if (action === 'reject') return 'rejected'
    return 'revision_requested'
  }

  const effectiveRequestModStatus = (r: ServiceRequest): ModerationStatus => {
    if (r.moderationStatus) return r.moderationStatus
    if (r.status === 'rejected') return 'rejected'
    if (r.status === 'needs_info' || r.status === 'revision_requested') return 'revision_requested'
    if (['submitted', 'initial_review'].includes(r.status)) return 'pending'
    return 'approved'
  }

  // Unified Moderation Queue across all user-submitted requests, files & comments
  app.get('/api/admin/services-center/moderation-queue', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) {
      return res.status(403).json({ error: 'دسترسی به ماژول نظارت محتوای مرکز خدمات فقط برای مدیران مجاز است.' })
    }
    const db = readDb()
    const sc = ensureServicesCenter(db)

    const requestsQueue = [...sc.requests]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((r) => ({
        id: r.id,
        requestId: r.id,
        trackingCode: r.trackingCode,
        title: r.title,
        description: r.description,
        serviceId: r.serviceId,
        serviceTitle: r.serviceTitleSnapshot,
        userId: r.userId,
        userName: r.userName,
        userEmail: r.userEmail,
        userPhone: r.userPhone,
        workflowStatus: r.status,
        workflowStatusLabel: REQUEST_STATUS_LABELS[r.status] || r.status,
        moderationStatus: effectiveRequestModStatus(r),
        moderationNote: r.moderationNote || r.rejectionReason || '',
        moderatedByName: r.moderatedByName || '',
        moderatedAt: r.moderatedAt || null,
        filesCount: (r.files || []).filter((f) => f.uploadedByRole === 'owner').length,
        commentsCount: (r.messages || []).filter((m) => m.senderRole === 'client' && m.visibility === 'public').length,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
      }))

    const filesQueue: any[] = []
    const commentsQueue: any[] = []

    for (const r of sc.requests) {
      for (const f of r.files || []) {
        if (f.uploadedByRole !== 'owner') continue
        filesQueue.push({
          id: f.id,
          requestId: r.id,
          trackingCode: r.trackingCode,
          serviceTitle: r.serviceTitleSnapshot,
          requestTitle: r.title,
          originalName: f.originalName,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
          purpose: f.purpose,
          uploadedByName: f.uploadedByName || r.userName,
          uploadedByUserId: f.uploadedByUserId,
          moderationStatus: (f.moderationStatus || 'pending') as ModerationStatus,
          moderationNote: f.moderationNote || '',
          moderatedByName: f.moderatedByName || '',
          moderatedAt: f.moderatedAt || null,
          createdAt: f.createdAt
        })
      }

      for (const m of r.messages || []) {
        if (m.senderRole !== 'client' || m.visibility !== 'public') continue
        commentsQueue.push({
          id: m.id,
          requestId: r.id,
          trackingCode: r.trackingCode,
          serviceTitle: r.serviceTitleSnapshot,
          requestTitle: r.title,
          senderId: m.senderId,
          senderName: m.senderName || r.userName,
          body: m.body,
          fileIds: m.fileIds || [],
          moderationStatus: (m.moderationStatus || 'pending') as ModerationStatus,
          moderationNote: m.moderationNote || '',
          moderatedByName: m.moderatedByName || '',
          moderatedAt: m.moderatedAt || null,
          createdAt: m.createdAt
        })
      }
    }

    filesQueue.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    commentsQueue.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

    const pendingRequests = requestsQueue.filter((x) => x.moderationStatus === 'pending').length
    const pendingFiles = filesQueue.filter((x) => x.moderationStatus === 'pending').length
    const pendingComments = commentsQueue.filter((x) => x.moderationStatus === 'pending').length

    return res.json({
      requests: requestsQueue,
      files: filesQueue,
      comments: commentsQueue,
      counts: {
        pendingRequests,
        pendingFiles,
        pendingComments,
        totalPending: pendingRequests + pendingFiles + pendingComments
      }
    })
  })

  // Moderate a user-submitted service request (Approve / Reject / Request Revision)
  app.post('/api/admin/services-center/moderation/requests/:id', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) {
      return res.status(403).json({ error: 'فقط مدیران مرکز خدمات مجاز به نظارت بر درخواست‌ها هستند.' })
    }
    const action = parseModerationAction(req.body?.action)
    if (!action) {
      return res.status(400).json({ error: 'عملیات نظارتی معتبر نیست (approve / reject / request_revision).' })
    }
    const note = String(req.body?.note || '').trim().slice(0, 1000)

    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده درخواست یافت نشد.' })

    const now = new Date().toISOString()
    const nextModStatus = actionToStatus(action)
    const prevStatus = reqObj.status

    reqObj.moderationStatus = nextModStatus
    reqObj.moderationNote = note || null
    reqObj.moderatedByName = user.name || user.email
    reqObj.moderatedAt = now

    if (action === 'approve') {
      if (['submitted', 'initial_review', 'needs_info'].includes(reqObj.status)) {
        reqObj.status = 'expert_review'
      } else if (reqObj.status === 'revision_requested') {
        reqObj.status = 'in_progress'
      }
      pushEvent(
        reqObj,
        prevStatus,
        reqObj.status,
        user,
        note ? `تأیید نظارتی درخواست: ${note}` : 'تأیید نظارتی درخواست و ارسال برای بررسی کارشناسی'
      )
      pushNotification(
        db,
        reqObj.userId,
        `تأیید درخواست ${reqObj.trackingCode}`,
        `درخواست شما در مرکز خدمات بررسی و تأیید شد.${note ? ` توضیح: ${note.slice(0, 140)}` : ''}`,
        `/services/track/${reqObj.id}`
      )
    } else if (action === 'reject') {
      if (!['completed', 'cancelled'].includes(reqObj.status)) {
        reqObj.status = 'rejected'
      }
      reqObj.rejectionReason = note || 'درخواست با ضوابط یا دامنه اجرایی مرکز خدمات منطبق نبود.'
      if (req.body?.suggestedAlternativeServiceId) {
        const alt = sc.services.find((s) => s.id === req.body.suggestedAlternativeServiceId)
        if (alt) {
          reqObj.suggestedAlternativeServiceId = alt.id
          reqObj.suggestedAlternativeTitle = alt.title
        }
      }
      pushEvent(reqObj, prevStatus, reqObj.status, user, `رد نظارتی درخواست: ${reqObj.rejectionReason}`)
      pushNotification(
        db,
        reqObj.userId,
        `نتیجه بررسی درخواست ${reqObj.trackingCode}`,
        `درخواست شما قابل پذیرش نبود. دلیل: ${reqObj.rejectionReason.slice(0, 140)}`,
        `/services/track/${reqObj.id}`
      )
    } else {
      // request_revision
      if (['submitted', 'initial_review', 'expert_review'].includes(reqObj.status)) {
        reqObj.status = 'needs_info'
      } else if (reqObj.status === 'delivered') {
        reqObj.status = 'revision_requested'
      }
      const revText = note || 'لطفاً اطلاعات یا مدارک پرونده را تکمیل و اصلاح نمایید.'
      reqObj.messages = reqObj.messages || []
      reqObj.messages.push({
        id: `smsg-${crypto.randomUUID()}`,
        senderId: user.id,
        senderName: user.name || 'مدیر خدمات',
        senderRole: 'manager',
        visibility: 'public',
        body: `درخواست اصلاح و تکمیل پرونده: ${revText}`,
        moderationStatus: 'approved',
        createdAt: now
      })
      pushEvent(reqObj, prevStatus, reqObj.status, user, `درخواست اصلاح پرونده: ${revText}`)
      pushNotification(
        db,
        reqObj.userId,
        `نیاز به اصلاح پرونده ${reqObj.trackingCode}`,
        revText.slice(0, 160),
        `/services/track/${reqObj.id}`
      )
    }

    if (!reqObj.firstStaffResponseAt) reqObj.firstStaffResponseAt = now
    reqObj.updatedAt = now
    writeDb(db)
    addAuditLog(
      'SERVICE_MODERATION_REQUEST',
      user.name || user.email,
      `${reqObj.trackingCode} (${action})`,
      req
    )
    return res.json({ success: true, moderationStatus: nextModStatus, request: reqObj })
  })

  // Moderate a user-uploaded private file (Approve / Reject / Request Revision)
  app.post('/api/admin/services-center/moderation/requests/:id/files/:fileId', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) {
      return res.status(403).json({ error: 'فقط مدیران مرکز خدمات مجاز به نظارت بر فایل‌ها هستند.' })
    }
    const action = parseModerationAction(req.body?.action)
    if (!action) {
      return res.status(400).json({ error: 'عملیات نظارتی معتبر نیست.' })
    }
    const note = String(req.body?.note || '').trim().slice(0, 1000)

    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده درخواست یافت نشد.' })
    const file = (reqObj.files || []).find((f) => f.id === req.params.fileId)
    if (!file) return res.status(404).json({ error: 'فایل مورد نظر یافت نشد.' })

    const now = new Date().toISOString()
    const nextModStatus = actionToStatus(action)
    file.moderationStatus = nextModStatus
    file.moderationNote = note
    file.moderatedByName = user.name || user.email
    file.moderatedAt = now

    const actionFa = action === 'approve' ? 'تأیید' : action === 'reject' ? 'رد' : 'نیاز به اصلاح'
    pushEvent(
      reqObj,
      reqObj.status,
      reqObj.status,
      user,
      `نظارت بر فایل «${file.originalName}»: ${actionFa}${note ? ` — ${note}` : ''}`
    )

    if (action !== 'approve') {
      pushNotification(
        db,
        reqObj.userId,
        `بررسی فایل در پرونده ${reqObj.trackingCode}`,
        `فایل «${file.originalName}» به وضعیت «${actionFa}» تغییر یافت.${note ? ` توضیح: ${note.slice(0, 140)}` : ''}`,
        `/services/track/${reqObj.id}`
      )
    }

    if (!reqObj.firstStaffResponseAt) reqObj.firstStaffResponseAt = now
    reqObj.updatedAt = now
    writeDb(db)
    addAuditLog(
      'SERVICE_MODERATION_FILE',
      user.name || user.email,
      `${reqObj.trackingCode} / ${file.originalName} (${action})`,
      req
    )
    return res.json({ success: true, file })
  })

  // Moderate a user-submitted comment/message (Approve / Reject / Request Revision)
  app.post('/api/admin/services-center/moderation/requests/:id/comments/:messageId', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!isServiceManager(user)) {
      return res.status(403).json({ error: 'فقط مدیران مرکز خدمات مجاز به نظارت بر دیدگاه‌ها هستند.' })
    }
    const action = parseModerationAction(req.body?.action)
    if (!action) {
      return res.status(400).json({ error: 'عملیات نظارتی معتبر نیست.' })
    }
    const note = String(req.body?.note || '').trim().slice(0, 1000)

    const db = readDb()
    const sc = ensureServicesCenter(db)
    const reqObj = sc.requests.find((r) => r.id === req.params.id)
    if (!reqObj) return res.status(404).json({ error: 'پرونده درخواست یافت نشد.' })
    const msg = (reqObj.messages || []).find((m) => m.id === req.params.messageId)
    if (!msg) return res.status(404).json({ error: 'دیدگاه یا پیام مورد نظر یافت نشد.' })

    const now = new Date().toISOString()
    const nextModStatus = actionToStatus(action)
    msg.moderationStatus = nextModStatus
    msg.moderationNote = note
    msg.moderatedByName = user.name || user.email
    msg.moderatedAt = now

    const actionFa = action === 'approve' ? 'تأیید' : action === 'reject' ? 'رد' : 'نیاز به اصلاح'
    pushEvent(
      reqObj,
      reqObj.status,
      reqObj.status,
      user,
      `نظارت بر دیدگاه ${msg.senderName}: ${actionFa}${note ? ` — ${note}` : ''}`
    )

    if (action !== 'approve') {
      pushNotification(
        db,
        reqObj.userId,
        `بررسی دیدگاه شما در پرونده ${reqObj.trackingCode}`,
        `دیدگاه شما به وضعیت «${actionFa}» تغییر یافت.${note ? ` توضیح: ${note.slice(0, 140)}` : ''}`,
        `/services/track/${reqObj.id}`
      )
    }

    if (!reqObj.firstStaffResponseAt) reqObj.firstStaffResponseAt = now
    reqObj.updatedAt = now
    writeDb(db)
    addAuditLog(
      'SERVICE_MODERATION_COMMENT',
      user.name || user.email,
      `${reqObj.trackingCode} / ${msg.id} (${action})`,
      req
    )
    return res.json({ success: true, comment: msg })
  })
}
