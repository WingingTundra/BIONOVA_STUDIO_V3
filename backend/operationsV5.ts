import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { canAdmin } from '../src/lib/adminPermissions.ts'
import { getServicesCenterCommandGroups } from './servicesCenterV5.ts'
import { digestToken } from './security.ts'
import { emailTransportConfig } from './authV5.ts'
import { smsConfig } from './smsTransport.ts'
import { resolveEffectiveEmailEnv, resolveEffectiveSmsEnv } from './integrationsConfig.ts'

function safeStatSize(targetPath: string): number {
  try {
    return fs.existsSync(targetPath) ? fs.statSync(targetPath).size : 0
  } catch {
    return 0
  }
}

function directoryStats(dirPath: string): { count: number; bytes: number; latestName: string | null; latestAt: string | null } {
  try {
    if (!fs.existsSync(dirPath)) return { count: 0, bytes: 0, latestName: null, latestAt: null }
    let count = 0
    let bytes = 0
    let latestMtime = 0
    let latestName: string | null = null
    const stack = [dirPath]
    while (stack.length > 0) {
      const current = stack.pop()!
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name)
        if (entry.isDirectory()) {
          stack.push(full)
        } else if (entry.isFile()) {
          const st = fs.statSync(full)
          count += 1
          bytes += st.size
          if (st.mtimeMs > latestMtime) {
            latestMtime = st.mtimeMs
            latestName = entry.name
          }
        }
      }
    }
    return {
      count,
      bytes,
      latestName,
      latestAt: latestMtime > 0 ? new Date(latestMtime).toISOString() : null,
    }
  } catch {
    return { count: 0, bytes: 0, latestName: null, latestAt: null }
  }
}

function opaqueSessionKey(tokenHash: string): string {
  return crypto.createHash('sha256').update(`bionova-sess:${tokenHash}`).digest('hex').slice(0, 16)
}

function extractRequestToken(req: any): string {
  const header = String(req.headers?.authorization || '')
  if (header.startsWith('Bearer ')) return header.slice(7).trim()
  const cookieHeader = String(req.headers?.cookie || '')
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    if (k === 'bionova_session_v3' || k === 'bionova_session') {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim())
      } catch {
        return part.slice(idx + 1).trim()
      }
    }
  }
  return ''
}

export function registerOperationsV5(
  app: any,
  { readDb, writeDb, getAuthUser, root, addAuditLog, questionStore, systemLogger, getScaleMetrics }: any
) {
  const owner = (req: any, res: any, next: any) => {
    const u = getAuthUser(req)
    if (!u || u.role !== 'superadmin') return res.sendStatus(403)
    req.user = u
    next()
  }

  app.get('/api/admin/monitor', owner, (_req: any, res: any) => {
    const disk = fs.statfsSync(root)
    const dataDir = path.join(root, 'data')
    const dataDiskFs = fs.existsSync(dataDir) ? fs.statfsSync(dataDir) : disk
    const db = readDb()
    const now = Date.now()
    const activeSessions = (db.sessions || []).filter((s: any) => Number(s.expiresAt) > now).length
    const mem = process.memoryUsage()
    const backups = directoryStats(path.join(dataDir, 'full-backups'))
    const serviceVault = directoryStats(path.join(dataDir, 'service-files'))
    const uploads = directoryStats(path.join(root, 'public', 'uploads'))

    let questionCount = 0
    let questionTrashCount = 0
    try {
      questionCount = Number(
        (questionStore.db.prepare('SELECT COUNT(*) AS c FROM questions WHERE deleted=0').get() as any)?.c || 0
      )
      questionTrashCount = Number(
        (questionStore.db.prepare('SELECT COUNT(*) AS c FROM questions WHERE deleted=1').get() as any)?.c || 0
      )
    } catch {
      // non-blocking
    }

    const openTicketsCount = (db.tickets || []).filter((t: any) => !['closed', 'بسته شده'].includes(t.status)).length
    const unreadContactsCount = (db.contactMessages || []).filter(
      (m: any) => !m.isRead && !m.read && !m.replied && !m.repliedAt
    ).length
    const pendingReceiptsCount = (db.orders || []).filter((o: any) =>
      ['در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status)
    ).length
    const pendingReviewsCount = (db.reviews || []).filter((r: any) => r.status === 'pending').length
    const pendingServiceRequestsCount = ((db as any).servicesCenter?.requests || []).filter((r: any) =>
      ['submitted', 'under_review', 'quote_sent', 'revision_requested'].includes(r.status)
    ).length

    const effEmail = resolveEffectiveEmailEnv(db, process.env)
    const effSms = resolveEffectiveSmsEnv(db, process.env)
    const emailCfg = emailTransportConfig(effEmail)
    const smsCfg = smsConfig(effSms)
    const smtpConfigured = emailCfg.configured
    const smsEnabled = effSms.SMS_ENABLED === 'true'
    const smsConfigured = smsCfg.enabled || Boolean(effSms.MELIPAYAMAK_API_KEY && (effSms.MELIPAYAMAK_FROM || effSms.MELIPAYAMAK_BODY_ID))

    res.json({
      uptime: process.uptime(),
      nodeVersion: process.version,
      platform: `${os.platform()} ${os.arch()}`,
      cpuCores: os.cpus()?.length || 1,
      load: os.loadavg(),
      memory: {
        total: os.totalmem(),
        free: os.freemem(),
        process: mem.rss,
        heapUsed: mem.heapUsed,
        heapTotal: mem.heapTotal,
      },
      disk: {
        total: disk.blocks * disk.bsize,
        free: disk.bavail * disk.bsize,
        used: (disk.blocks - disk.bfree) * disk.bsize,
      },
      dataDisk: {
        total: dataDiskFs.blocks * dataDiskFs.bsize,
        free: dataDiskFs.bavail * dataDiskFs.bsize,
      },
      storage: {
        dbBytes: safeStatSize(path.join(dataDir, 'db.json')),
        questionsSqliteBytes: safeStatSize(path.join(dataDir, 'questions.sqlite')),
        serviceVaultFiles: serviceVault.count,
        serviceVaultBytes: serviceVault.bytes,
        uploadsFiles: uploads.count,
        uploadsBytes: uploads.bytes,
        backupsCount: backups.count,
        backupsBytes: backups.bytes,
        latestBackupName: backups.latestName,
        latestBackupAt: backups.latestAt,
      },
      health: {
        vaultEncrypted: Boolean(process.env.DATA_ENCRYPTION_KEY),
        smtpConfigured,
        smsEnabled,
        smsConfigured,
        smsMode: process.env.MELIPAYAMAK_MODE || 'shared',
        activeSessions,
        ipBansCount: ((db as any).ipBans || []).length,
        recycleBinCount: ((db as any).recycleBin || []).length,
        usersCount: (db.users || []).length,
        staffCount: (db.users || []).filter((u: any) => ['admin', 'superadmin'].includes(u.role) && !u.disabled).length,
        ordersCount: (db.orders || []).length,
        coursesCount: (db.courses || []).length,
        questionCount,
        questionTrashCount,
        openTicketsCount,
        unreadContactsCount,
        pendingReceiptsCount,
        pendingReviewsCount,
        pendingServiceRequestsCount,
      },
      scale: typeof getScaleMetrics === 'function' ? getScaleMetrics() : undefined,
      logsStats: systemLogger ? systemLogger.stats() : undefined,
      note: 'فضای فایل‌سیستم میزبان mount؛ مصرف حافظه فرایند Node.js به‌صورت مستقل گزارش شده است.',
    })
  })

  // Superadmin Active Sessions Monitor & Revocation
  app.get('/api/admin/security/sessions', owner, (req: any, res: any) => {
    const db = readDb()
    const now = Date.now()
    const currentToken = extractRequestToken(req)
    const currentHash = currentToken ? digestToken(currentToken) : ''
    const userMap = new Map<string, any>((db.users || []).map((u: any) => [u.id, u]))

    const items = (db.sessions || [])
      .filter((s: any) => Number(s.expiresAt) > now)
      .map((s: any) => {
        const u = userMap.get(s.userId)
        return {
          sessionId: opaqueSessionKey(s.tokenHash),
          userId: s.userId,
          userName: u?.name || 'کاربر ناشناس',
          userEmail: u?.email || '',
          role: u?.role || 'student',
          ip: s.ip || u?.lastLoginIp || '',
          createdAt: s.createdAt || null,
          expiresAt: new Date(s.expiresAt).toISOString(),
          isCurrent: Boolean(currentHash && s.tokenHash === currentHash),
        }
      })
      .sort((a: any, b: any) => Number(b.isCurrent) - Number(a.isCurrent) || Date.parse(b.expiresAt) - Date.parse(a.expiresAt))

    res.json({ items, total: items.length })
  })

  app.delete('/api/admin/security/sessions/:id', owner, (req: any, res: any) => {
    const targetId = String(req.params.id || '').trim()
    if (!targetId) return res.status(400).json({ error: 'شناسه نشست معتبر نیست.' })
    const db = readDb()
    const currentToken = extractRequestToken(req)
    const currentHash = currentToken ? digestToken(currentToken) : ''

    const match = (db.sessions || []).find((s: any) => opaqueSessionKey(s.tokenHash) === targetId)
    if (!match) return res.status(404).json({ error: 'نشست مورد نظر یافت نشد یا منقضی شده است.' })
    if (currentHash && match.tokenHash === currentHash) {
      return res.status(400).json({ error: 'برای خروج از نشست فعلی از دکمه خروج حساب استفاده کنید.' })
    }

    db.sessions = (db.sessions || []).filter((s: any) => s.tokenHash !== match.tokenHash)
    writeDb(db)
    addAuditLog('REVOKE_SESSION', req.user.name, `قطع نشست کاربر ${match.userId}`, req)
    res.json({ success: true })
  })

  app.post('/api/admin/security/sessions/revoke-others', owner, (req: any, res: any) => {
    const db = readDb()
    const currentToken = extractRequestToken(req)
    const currentHash = currentToken ? digestToken(currentToken) : ''
    const before = (db.sessions || []).length
    db.sessions = (db.sessions || []).filter((s: any) => currentHash && s.tokenHash === currentHash)
    const revoked = Math.max(0, before - db.sessions.length)
    writeDb(db)
    addAuditLog('REVOKE_ALL_OTHER_SESSIONS', req.user.name, `قطع ${revoked} نشست فعال دیگر`, req)
    res.json({ success: true, revoked })
  })

  app.get('/api/admin/command-center', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user || !['superadmin', 'admin'].includes(user.role)) return res.sendStatus(403)
    const db = readDb()
    const groups: any[] = []

    if (canAdmin(user, 'support')) {
      groups.push({
        title: 'تیکت‌های منتظر پاسخ',
        tab: 'tickets',
        items: (db.tickets || [])
          .filter(
            (t: any) =>
              !['closed', 'بسته شده'].includes(t.status) &&
              (!t.messages?.length ||
                (t.messages.at(-1)?.senderType !== 'admin' && t.messages.at(-1)?.sender !== 'admin'))
          )
          .map((t: any) => ({ id: t.id, title: t.subject || t.title, at: t.updatedAt || t.createdAt })),
      })
      groups.push({
        title: 'پیام‌های تماس',
        tab: 'tickets',
        items: (db.contactMessages || [])
          .filter((m: any) => !m.isRead && !m.read && !m.replied && !m.repliedAt)
          .map((m: any) => ({ id: m.id, title: m.subject || m.name, at: m.createdAt })),
      })
    }

    if (canAdmin(user, 'finance')) {
      groups.push({
        title: 'رسیدهای در انتظار تأیید',
        tab: 'payments',
        items: (db.orders || [])
          .filter((o: any) => ['در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status))
          .map((o: any) => ({ id: o.id, title: o.serviceTitle, at: o.createdAt })),
      })
      groups.push({
        title: 'سفارش‌های چاپی در انتظار ارسال',
        tab: 'products',
        items: (db.orders || [])
          .filter(
            (o: any) =>
              o.deliveryMode === 'print' &&
              ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status) &&
              o.fulfillmentStatus !== 'delivered'
          )
          .map((o: any) => ({
            id: o.id,
            title: `${o.serviceTitle} (${o.userName || 'مشتری'})`,
            at: o.createdAt,
          })),
      })
      groups.push({
        title: 'سبدهای رهاشده نیازمند پیگیری',
        tab: 'abandoned',
        items: ((db as any).abandonedCheckouts || [])
          .filter((c: any) => c.status === 'abandoned')
          .map((c: any) => ({
            id: c.id,
            title: `${c.courseTitle || 'دوره'} — ${c.userName || c.userPhone || 'کاربر'}`,
            at: c.createdAt,
          })),
      })
    }

    if (canAdmin(user, 'events')) {
      groups.push({
        title: 'پرسش‌های بی‌پاسخ رویدادها',
        tab: 'event_questions',
        items: ((db as any).eventQuestions || [])
          .filter((q: any) => q.status !== 'answered' && !q.answer)
          .map((q: any) => ({
            id: q.id,
            title: `${q.eventTitle || 'رویداد'}: ${String(q.question || '').slice(0, 60)}`,
            at: q.createdAt,
          })),
      })
    }

    if (canAdmin(user, 'content')) {
      groups.push({
        title: 'مقاله‌های منتظر انتشار',
        tab: 'media',
        items: (db.researchArticles || [])
          .filter((a: any) => a.status === 'pending_review')
          .map((a: any) => ({ id: a.id, title: a.title, at: a.createdAt })),
      })
      groups.push({
        title: 'نظرات در انتظار تأیید',
        tab: 'reviews',
        items: ((db as any).reviews || [])
          .filter((r: any) => r.status === 'pending')
          .map((r: any) => ({
            id: r.id,
            title: `${r.eventTitle || 'رویداد'} — ${r.userName || 'کاربر'}`,
            at: r.createdAt,
          })),
      })
    }

    groups.push(...getServicesCenterCommandGroups(db, user))
    res.json(groups.map((g) => ({ ...g, count: g.items.length, items: g.items.slice(0, 20) })))
  })

  app.put('/api/admin/users/:id/limits', owner, (req: any, res: any) => {
    const db = readDb()
    const u = db.users.find((u: any) => u.id === req.params.id)
    if (!u) return res.sendStatus(404)
    if (u.role === 'superadmin') return res.status(400).json({ error: 'محدود کردن مدیرکل از این مسیر مجاز نیست.' })
    const until = req.body.until ? Date.parse(req.body.until) : null
    if (until !== null && (!Number.isFinite(until) || until <= Date.now())) {
      return res.status(400).json({ error: 'زمان پایان باید در آینده باشد.' })
    }
    if (!['none', 'readonly', 'suspended'].includes(req.body.mode)) return res.sendStatus(400)
    u.accessLimit = req.body.mode
    u.limitUntil = until
    u.limitReason = String(req.body.reason || '').slice(0, 500)
    if (req.body.mode === 'suspended') db.sessions = (db.sessions || []).filter((s: any) => s.userId !== u.id)
    writeDb(db)
    addAuditLog('USER_LIMIT', req.user.name, u.id, req)
    res.json({ success: true })
  })

  app.delete('/api/admin/recycle-bin/purge', owner, (req: any, res: any) => {
    if (req.body.confirm !== 'PURGE') return res.status(400).json({ error: 'تأیید حذف دائمی لازم است.' })
    const db = readDb()
    const count = (db.recycleBin || []).length
    for (const r of db.recycleBin || []) {
      if (r.kind === 'receipts') {
        const o = db.orders.find((o: any) => o.id === r.recordId)
        if (o?.receiptArchived) {
          delete o.receipt
          delete o.receiptImageUrl
        }
      }
    }
    db.recycleBin = []
    writeDb(db)
    addAuditLog('PURGE_RECYCLE_BIN', req.user.name, String(count), req)
    res.json({
      success: true,
      count,
      note: 'فایل‌های آپلود و نسخه‌های پشتیبان برای جلوگیری از حذف فایل مشترک خودکار پاک نمی‌شوند.',
    })
  })

  app.post('/api/admin/questions/purge-trash', owner, (req: any, res: any) => {
    if (req.body.confirm !== 'PURGE') return res.sendStatus(400)
    const db = questionStore.db
    const count = questionStore.transaction(() => {
      const ids = db.prepare('SELECT id FROM questions WHERE deleted=1').all()
      for (const r of ids) {
        db.prepare('DELETE FROM classification WHERE question_id=?').run(r.id)
        db.prepare('DELETE FROM revisions WHERE question_id=?').run(r.id)
        db.prepare('DELETE FROM questions WHERE id=?').run(r.id)
      }
      return ids.length
    })
    db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM;')
    addAuditLog('PURGE_QUESTION_TRASH', req.user.name, String(count), req)
    res.json({ count })
  })
}
