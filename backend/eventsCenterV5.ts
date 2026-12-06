import { canAdmin } from '../src/lib/adminPermissions.ts'
import { classifyEventLifecycle, normalizeDeliveryFormat, parseEventTimestamp } from '../src/lib/eventsV5.ts'

export type RegistrationGroup = 'confirmed' | 'pending' | 'other'

export function classifyRegistrationStatus(status?: string): RegistrationGroup {
  const s = String(status || '').trim()
  if (['تأیید و پرداخت شد', 'تکمیل شده'].includes(s)) return 'confirmed'
  if (/(رد|لغو|منقضی|ناموفق|rejected|cancelled|canceled)/i.test(s)) return 'other'
  return 'pending'
}

export function buildEventRegistrations(db: any, eventId: string, opts: { canViewFinance?: boolean; search?: string; group?: string } = {}) {
  const event = (db.courses || []).find((c: any) => c.id === eventId && !c.deletedAt)
  if (!event) return null

  const usersById = new Map<string, any>((db.users || []).map((u: any) => [u.id, u]))
  const allOrders = (db.orders || []).filter((o: any) => o.serviceId === eventId)

  let items = allOrders.map((o: any) => {
    const user = usersById.get(o.userId)
    const group = classifyRegistrationStatus(o.status)
    return {
      orderId: o.id,
      userId: o.userId,
      name: user?.name || o.userName || 'کاربر',
      email: user?.email || o.userEmail || '',
      phone: user?.phone || o.userPhone || '',
      major: user?.major || '',
      educationLevel: user?.educationLevel || '',
      status: o.status || 'در انتظار پرداخت',
      group,
      paymentMethod: o.paymentMethod || '',
      attendanceMode: o.attendanceMode || o.deliveryMode || normalizeDeliveryFormat(event),
      registeredAt: o.createdAt || o.date || '',
      note: o.note || '',
      ...(opts.canViewFinance
        ? {
            amount: Number(o.amount) || 0,
            receiptStatus: o.receipt?.status || '',
          }
        : {}),
    }
  })

  const counts = {
    total: items.length,
    confirmed: items.filter((i: any) => i.group === 'confirmed').length,
    pending: items.filter((i: any) => i.group === 'pending').length,
    other: items.filter((i: any) => i.group === 'other').length,
  }

  if (opts.group && ['confirmed', 'pending', 'other'].includes(opts.group)) {
    items = items.filter((i: any) => i.group === opts.group)
  }

  if (opts.search && opts.search.trim()) {
    const q = opts.search.trim().toLowerCase()
    items = items.filter((i: any) =>
      [i.name, i.email, i.phone, i.status, i.orderId, i.major].some((v) => String(v || '').toLowerCase().includes(q))
    )
  }

  items.sort((a: any, b: any) => String(b.registeredAt || '').localeCompare(String(a.registeredAt || '')))

  return {
    event: {
      id: event.id,
      title: event.title,
      startsAt: event.startsAt || null,
      endsAt: event.endsAt || null,
      deliveryFormat: normalizeDeliveryFormat(event),
      lifecycle: classifyEventLifecycle(event),
    },
    counts,
    items,
  }
}

export function registerEventsCenterV5(app: any, { readDb, writeDb, getAuthUser, addAuditLog }: any) {
  const requireEventOrFinance = (req: any, res: any, next: any) => {
    const user = getAuthUser(req)
    if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' })
    if (!canAdmin(user, 'events') && !canAdmin(user, 'finance')) {
      return res.status(403).json({ error: 'مجوز مشاهده ثبت‌نام‌های این رویداد را ندارید.' })
    }
    req.user = user
    next()
  }

  const requireEventAdmin = (req: any, res: any, next: any) => {
    const user = getAuthUser(req)
    if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' })
    if (!canAdmin(user, 'events')) {
      return res.status(403).json({ error: 'مجوز مدیریت رویدادها را ندارید.' })
    }
    req.user = user
    next()
  }

  app.get('/api/admin/events/:id/registrations', requireEventOrFinance, (req: any, res: any) => {
    const db = readDb()
    const canViewFinance = canAdmin(req.user, 'finance')
    const data = buildEventRegistrations(db, req.params.id, {
      canViewFinance,
      search: String(req.query.search || ''),
      group: String(req.query.group || ''),
    })
    if (!data) return res.status(404).json({ error: 'رویداد یافت نشد.' })
    res.set('Cache-Control', 'no-store')
    return res.json(data)
  })

  app.get('/api/admin/events/:id/registrations-export', requireEventOrFinance, (req: any, res: any) => {
    const db = readDb()
    const canViewFinance = canAdmin(req.user, 'finance')
    const data = buildEventRegistrations(db, req.params.id, {
      canViewFinance,
      search: String(req.query.search || ''),
      group: String(req.query.group || ''),
    })
    if (!data) return res.status(404).json({ error: 'رویداد یافت نشد.' })

    const cell = (v: any) => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"'
    const headers = [
      'Order ID',
      'Name',
      'Email',
      'Phone',
      'Status',
      'Group',
      'Attendance Mode',
      'Registered At',
      ...(canViewFinance ? ['Amount'] : []),
    ]
    const rows = data.items.map((item: any) => [
      item.orderId,
      item.name,
      item.email,
      item.phone,
      item.status,
      item.group,
      item.attendanceMode,
      item.registeredAt,
      ...(canViewFinance ? [item.amount ?? 0] : []),
    ])
    res
      .set({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="event-registrations-${encodeURIComponent(req.params.id)}.csv"`,
        'Cache-Control': 'no-store',
      })
      .send('\uFEFF' + [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n'))
  })

  app.patch('/api/admin/events/:id/details', requireEventAdmin, (req: any, res: any) => {
    const db = readDb()
    const idx = (db.courses || []).findIndex((c: any) => c.id === req.params.id && !c.deletedAt)
    if (idx === -1) return res.status(404).json({ error: 'رویداد یافت نشد.' })

    const existing = db.courses[idx]
    const body = req.body || {}

    const nextStartsAt = body.startsAt !== undefined ? String(body.startsAt || '').trim() : existing.startsAt
    const nextEndsAt = body.endsAt !== undefined ? String(body.endsAt || '').trim() : existing.endsAt

    if (nextStartsAt && parseEventTimestamp(nextStartsAt) === null) {
      return res.status(400).json({ error: 'تاریخ و ساعت شروع معتبر نیست.' })
    }
    if (nextEndsAt && parseEventTimestamp(nextEndsAt) === null) {
      return res.status(400).json({ error: 'تاریخ و ساعت پایان معتبر نیست.' })
    }
    if (nextStartsAt && nextEndsAt) {
      const sMs = parseEventTimestamp(nextStartsAt)!
      const eMs = parseEventTimestamp(nextEndsAt)!
      if (eMs <= sMs) {
        return res.status(400).json({ error: 'زمان پایان رویداد باید بعد از زمان شروع باشد.' })
      }
    }

    const deliveryFormat =
      body.deliveryFormat && ['online', 'physical', 'hybrid'].includes(body.deliveryFormat)
        ? body.deliveryFormat
        : normalizeDeliveryFormat(existing)

    const formatLabel =
      body.format !== undefined
        ? String(body.format).trim()
        : deliveryFormat === 'hybrid'
          ? 'ترکیبی (آنلاین و حضوری)'
          : deliveryFormat === 'physical'
            ? 'حضوری'
            : 'آنلاین'

    const parseOptNum = (v: any, fallback: any) => {
      if (v === undefined) return fallback
      if (v === '' || v === null) return undefined
      const n = Number(v)
      return Number.isFinite(n) && n >= 0 ? n : fallback
    }

    if (body.onlineAccessUrl !== undefined && String(body.onlineAccessUrl).trim()) {
      const rawUrl = String(body.onlineAccessUrl).trim()
      let validUrl = false
      try {
        const parsed = new URL(rawUrl)
        validUrl = ['https:', 'http:'].includes(parsed.protocol)
      } catch {
        validUrl = false
      }
      if (!validUrl) {
        return res.status(400).json({ error: 'لینک دسترسی آنلاین باید با https:// یا http:// آغاز شود.' })
      }
    }

    const updated = {
      ...existing,
      title: body.title !== undefined ? String(body.title).trim().slice(0, 200) || existing.title : existing.title,
      description:
        body.description !== undefined ? String(body.description).trim().slice(0, 8000) : existing.description,
      level: body.level !== undefined ? String(body.level).trim().slice(0, 80) : existing.level,
      duration: body.duration !== undefined ? String(body.duration).trim().slice(0, 80) : existing.duration,
      status: body.status !== undefined ? String(body.status).trim().slice(0, 80) : existing.status,
      cancelled: body.cancelled !== undefined ? Boolean(body.cancelled) : existing.cancelled,
      startsAt: nextStartsAt || undefined,
      endsAt: nextEndsAt || undefined,
      deliveryFormat,
      format: formatLabel,
      capacity: parseOptNum(body.capacity, existing.capacity),
      // Preserve both online and physical fields cleanly (crucial for hybrid events!)
      onlinePlatform:
        body.onlinePlatform !== undefined ? String(body.onlinePlatform).trim().slice(0, 120) : existing.onlinePlatform,
      onlineAccessUrl:
        body.onlineAccessUrl !== undefined
          ? String(body.onlineAccessUrl).trim().slice(0, 1000)
          : existing.onlineAccessUrl,
      onlineLinkReleased:
        body.onlineLinkReleased !== undefined ? Boolean(body.onlineLinkReleased) : existing.onlineLinkReleased,
      releaseTimingNotes:
        body.releaseTimingNotes !== undefined
          ? String(body.releaseTimingNotes).trim().slice(0, 400)
          : existing.releaseTimingNotes,
      onlineCapacity: parseOptNum(body.onlineCapacity, existing.onlineCapacity),
      onlinePrice: parseOptNum(body.onlinePrice, existing.onlinePrice),
      physicalAddress:
        body.physicalAddress !== undefined
          ? String(body.physicalAddress).trim().slice(0, 500)
          : existing.physicalAddress,
      locationNotes:
        body.locationNotes !== undefined ? String(body.locationNotes).trim().slice(0, 500) : existing.locationNotes,
      physicalCapacity: parseOptNum(body.physicalCapacity, existing.physicalCapacity),
      physicalPrice: parseOptNum(body.physicalPrice, existing.physicalPrice),
      price: body.price !== undefined ? String(body.price).trim().slice(0, 100) : existing.price,
      priceAmount: parseOptNum(body.priceAmount, existing.priceAmount) ?? existing.priceAmount,
    }

    db.courses[idx] = updated
    writeDb(db)
    if (addAuditLog) {
      addAuditLog('EVENT_UPDATE_DETAILS', req.user.name || 'مدیر رویدادها', `${updated.title} (${deliveryFormat})`, req)
    }
    return res.json({ success: true, course: updated })
  })

  // Duplicate an existing event cleanly (new ID, clears waitlist/cancelled/released link)
  app.post('/api/admin/events/:id/duplicate', requireEventAdmin, (req: any, res: any) => {
    const db = readDb()
    const existing = (db.courses || []).find((c: any) => c.id === req.params.id && !c.deletedAt)
    if (!existing) return res.status(404).json({ error: 'رویداد یافت نشد.' })

    const copyId = `course-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const copy = {
      ...structuredClone(existing),
      id: copyId,
      title: `${existing.title} (کپی)`,
      status: 'ثبت‌نام باز',
      cancelled: false,
      cancelReason: undefined,
      archivedAt: undefined,
      onlineLinkReleased: false,
      waitlist: [],
      createdAt: new Date().toISOString(),
    }
    db.courses.unshift(copy)
    writeDb(db)
    if (addAuditLog) {
      addAuditLog('EVENT_DUPLICATE', req.user.name || 'مدیر رویدادها', `کپی رویداد «${existing.title}» -> ${copyId}`, req)
    }
    return res.status(201).json({ success: true, course: copy })
  })

  // Safe lifecycle transitions: archive, cancel (with required reason), or reopen (preserves all orders/attendance/certificates)
  app.post('/api/admin/events/:id/lifecycle', requireEventAdmin, (req: any, res: any) => {
    const action = String(req.body?.action || '').trim()
    const reason = String(req.body?.reason || '').trim().slice(0, 500)
    if (!['archive', 'cancel', 'reopen'].includes(action)) {
      return res.status(400).json({ error: 'عملیات چرخه حیات نامعتبر است.' })
    }
    if (action === 'cancel' && reason.length < 3) {
      return res.status(400).json({ error: 'برای لغو رویداد، ثبت علت لغو الزامی است.' })
    }
    const db = readDb()
    const idx = (db.courses || []).findIndex((c: any) => c.id === req.params.id && !c.deletedAt)
    if (idx === -1) return res.status(404).json({ error: 'رویداد یافت نشد.' })

    const current = db.courses[idx]
    if (action === 'archive') {
      current.status = 'archived'
      current.archivedAt = new Date().toISOString()
    } else if (action === 'cancel') {
      current.cancelled = true
      current.status = 'cancelled'
      current.cancelReason = reason
      current.cancelledAt = new Date().toISOString()
    } else if (action === 'reopen') {
      current.cancelled = false
      current.cancelReason = undefined
      current.archivedAt = undefined
      current.status = 'ثبت‌نام باز'
    }
    db.courses[idx] = current
    writeDb(db)
    if (addAuditLog) {
      addAuditLog(
        `EVENT_${action.toUpperCase()}`,
        req.user.name || 'مدیر رویدادها',
        `${current.title}${reason ? ` — علت: ${reason}` : ''}`,
        req
      )
    }
    return res.json({ success: true, course: current })
  })

  // Revoke a previously released online access link
  app.post('/api/admin/events/:id/revoke-link', requireEventAdmin, (req: any, res: any) => {
    const db = readDb()
    const idx = (db.courses || []).findIndex((c: any) => c.id === req.params.id && !c.deletedAt)
    if (idx === -1) return res.status(404).json({ error: 'رویداد یافت نشد.' })

    db.courses[idx].onlineLinkReleased = false
    writeDb(db)
    if (addAuditLog) {
      addAuditLog('EVENT_REVOKE_LINK', req.user.name || 'مدیر رویدادها', `لغو انتشار لینک آنلاین «${db.courses[idx].title}»`, req)
    }
    return res.json({ success: true, course: db.courses[idx], message: 'انتشار لینک آنلاین لغو شد و دیگر برای کاربران نمایش داده نمی‌شود.' })
  })

  // Event-specific feedback (verified participant reviews & event Q&A)
  app.get('/api/admin/events/:id/feedback', requireEventAdmin, (req: any, res: any) => {
    const db = readDb()
    const course = (db.courses || []).find((c: any) => c.id === req.params.id && !c.deletedAt)
    if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' })
    const reviews = (db.reviews || []).filter(
      (r: any) => r.eventId === course.id || r.eventTitle === course.title
    )
    const questions = (db.eventQuestions || []).filter((q: any) => q.eventId === course.id)
    res.set('Cache-Control', 'no-store')
    return res.json({ reviews, questions })
  })
}
