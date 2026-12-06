import crypto from 'node:crypto'
import dns from 'node:dns/promises'
import { isIP } from 'node:net'
import { canAdmin } from '../src/lib/adminPermissions.ts'
import { buildEventRegistrations } from './eventsCenterV5.ts'
import { smsConfig, smsLoginConfig } from './smsTransport.ts'
import { bankDigits } from '../src/lib/bankDetails.ts'
import { emailTransportConfig } from './authV5.ts'

export const DEFAULT_BRAND_DOMAIN = 'bionovaac.ir'
export const DEFAULT_BRAND_EMAIL = 'info@bionovaac.ir'
export const DEFAULT_BRAND_ALIASES = ['info@bionovaac.ir', 'support@bionovaac.ir', 'noreply@bionovaac.ir']

const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function maskSecret(value?: string): string {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (raw.length <= 4) return '••••'
  return `••••••${raw.slice(-4)}`
}

export function isValidDomain(domain: string): boolean {
  const normalized = String(domain || '').trim().toLowerCase()
  return normalized.length > 3 && normalized.length <= 253 && DOMAIN_REGEX.test(normalized)
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number.parseInt(n, 10))
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = parts
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

function isPrivateIpv6(ip: string): boolean {
  const norm = ip.toLowerCase()
  if (norm === '::1' || norm === '::') return true
  if (norm.startsWith('fc') || norm.startsWith('fd') || norm.startsWith('fe80:')) return true
  if (norm.startsWith('::ffff:')) return isPrivateIpv4(norm.slice(7))
  return false
}

export function isPublicHost(hostname: string): boolean {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!host || host.length > 253) return false
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    return false
  }
  const ipType = isIP(host)
  if (ipType === 4) return !isPrivateIpv4(host)
  if (ipType === 6) return !isPrivateIpv6(host)
  return DOMAIN_REGEX.test(host)
}

export function isSafeHttpsApiUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim())
    if (parsed.protocol !== 'https:') return false
    if (parsed.username || parsed.password) return false
    return isPublicHost(parsed.hostname)
  } catch {
    return false
  }
}

export interface StoredSmsIntegration {
  enabled?: boolean
  mode?: 'shared' | 'advanced'
  apiKey?: string
  from?: string
  bodyId?: string
  loginBodyId?: string
  patternArgs?: string
  siteUrl?: string
  autoNotifications?: boolean
  maxSegments?: number
  updatedAt?: string
  updatedBy?: string
}

export interface StoredEmailIntegration {
  transport?: 'smtp' | 'api'
  providerPreset?: 'smtp' | 'resend' | 'brevo' | 'mailgun' | 'postmark' | 'custom'
  fromName?: string
  fromEmail?: string
  replyTo?: string
  smtpHost?: string
  smtpPort?: number
  smtpSecure?: boolean
  smtpUser?: string
  smtpPassword?: string
  apiUrl?: string
  apiKey?: string
  emailLoginRequired?: boolean
  domain?: string
  domainAliases?: string[]
  dkimSelector?: string
  updatedAt?: string
  updatedBy?: string
}

export function resolveEffectiveSmsEnv(db: any, baseEnv: Record<string, any> = process.env): Record<string, any> {
  const saved: StoredSmsIntegration | undefined = db?.integrations?.sms
  if (!saved || !saved.updatedAt) return baseEnv
  const merged: Record<string, any> = { ...baseEnv }
  if (typeof saved.enabled === 'boolean') merged.SMS_ENABLED = saved.enabled ? 'true' : 'false'
  if (saved.mode === 'shared' || saved.mode === 'advanced') merged.MELIPAYAMAK_MODE = saved.mode
  if (saved.apiKey) merged.MELIPAYAMAK_API_KEY = saved.apiKey
  if (saved.from !== undefined) merged.MELIPAYAMAK_FROM = saved.from
  if (saved.bodyId !== undefined) merged.MELIPAYAMAK_BODY_ID = saved.bodyId
  if (saved.loginBodyId !== undefined) merged.MELIPAYAMAK_LOGIN_BODY_ID = saved.loginBodyId
  if (saved.patternArgs !== undefined) merged.MELIPAYAMAK_PATTERN_ARGS = saved.patternArgs
  if (saved.siteUrl) {
    merged.SMS_SITE_URL = saved.siteUrl
    merged.SITE_URL = saved.siteUrl
  }
  if (typeof saved.autoNotifications === 'boolean') {
    merged.SMS_AUTO_NOTIFICATIONS = saved.autoNotifications ? 'true' : 'false'
  }
  if (saved.maxSegments) merged.SMS_NOTIFICATION_MAX_SEGMENTS = String(saved.maxSegments)
  return merged
}

export function resolveEffectiveEmailEnv(db: any, baseEnv: Record<string, any> = process.env): Record<string, any> {
  const saved: StoredEmailIntegration | undefined = db?.integrations?.email
  if (!saved || !saved.updatedAt) return baseEnv
  const merged: Record<string, any> = { ...baseEnv }
  if (saved.fromEmail) {
    merged.EMAIL_FROM = saved.fromName ? `${saved.fromName} <${saved.fromEmail}>` : saved.fromEmail
  }
  if (saved.replyTo) merged.EMAIL_REPLY_TO = saved.replyTo
  if (saved.providerPreset) merged.EMAIL_API_PROVIDER = saved.providerPreset
  if (typeof saved.emailLoginRequired === 'boolean') {
    merged.EMAIL_LOGIN_REQUIRED = saved.emailLoginRequired ? 'true' : 'false'
  }
  if (saved.transport === 'api') {
    delete merged.SMTP_HOST
    delete merged.SMTP_USER
    delete merged.SMTP_PASSWORD
    if (saved.apiUrl) merged.EMAIL_API_URL = saved.apiUrl
    if (saved.apiKey) merged.EMAIL_API_KEY = saved.apiKey
  } else if (saved.transport === 'smtp') {
    delete merged.EMAIL_API_URL
    delete merged.EMAIL_API_KEY
    if (saved.smtpHost) merged.SMTP_HOST = saved.smtpHost
    if (saved.smtpPort) merged.SMTP_PORT = String(saved.smtpPort)
    if (typeof saved.smtpSecure === 'boolean') merged.SMTP_SECURE = saved.smtpSecure ? 'true' : 'false'
    if (saved.smtpUser !== undefined) merged.SMTP_USER = saved.smtpUser
    if (saved.smtpPassword) merged.SMTP_PASSWORD = saved.smtpPassword
  }
  return merged
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function renderBrandedEmailHtml(subject: string, body: string, senderEmail: string): string {
  const paragraphs = String(body || '')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.85;color:#1e293b;font-size:15px;">${escapeHtml(p).replaceAll('\n', '<br/>')}</p>`)
    .join('')
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Tahoma,Arial,sans-serif;direction:rtl;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#0f172a;padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;color:#94a3b8;letter-spacing:1px;">BIONOVA · bionovaac.ir</div>
      <h1 style="margin:8px 0 0;font-size:18px;font-weight:700;">${escapeHtml(subject)}</h1>
    </div>
    <div style="padding:24px;">${paragraphs}</div>
    <div style="padding:16px 24px;background:#f1f5f9;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;">
      ارسال‌شده از سیستم ایمیل رسمی بایونوا (${escapeHtml(senderEmail)}) · <a href="https://bionovaac.ir" style="color:#4f46e5;text-decoration:none;">bionovaac.ir</a>
    </div>
  </div>
</body>
</html>`
}

export function registerIntegrationsRoutes(
  app: any,
  { readDb, writeDb, getAuthUser, requireSuperAdmin, rateLimiter, addAuditLog, deliverEmail, onSmsConfigChanged }: any
) {
  // ── 1. SMS API CONFIGURATION (SuperAdmin-only) ─────────────────────────────
  app.get('/api/admin/integrations/sms', requireSuperAdmin, (_req: any, res: any) => {
    const db = readDb()
    const saved: StoredSmsIntegration = db.integrations?.sms || {}
    const effective = resolveEffectiveSmsEnv(db, process.env)
    const status = smsConfig(effective)
    const login = smsLoginConfig(effective)
    res.set('Cache-Control', 'no-store')
    return res.json({
      source: saved.updatedAt ? 'panel' : process.env.MELIPAYAMAK_API_KEY ? 'env' : 'unconfigured',
      config: {
        enabled: saved.updatedAt ? Boolean(saved.enabled) : effective.SMS_ENABLED === 'true',
        mode: saved.mode || (effective.MELIPAYAMAK_MODE === 'advanced' ? 'advanced' : 'shared'),
        hasApiKey: Boolean(saved.apiKey || process.env.MELIPAYAMAK_API_KEY),
        apiKeyMasked: maskSecret(saved.apiKey || process.env.MELIPAYAMAK_API_KEY),
        from: saved.from ?? effective.MELIPAYAMAK_FROM ?? '',
        bodyId: saved.bodyId ?? effective.MELIPAYAMAK_BODY_ID ?? '',
        loginBodyId: effective.MELIPAYAMAK_LOGIN_BODY_ID ?? '',
        patternArgs: saved.patternArgs ?? effective.MELIPAYAMAK_PATTERN_ARGS ?? '["{message}"]',
        siteUrl: saved.siteUrl || effective.SMS_SITE_URL || effective.SITE_URL || `https://${DEFAULT_BRAND_DOMAIN}`,
        autoNotifications: saved.updatedAt ? Boolean(saved.autoNotifications) : effective.SMS_AUTO_NOTIFICATIONS === 'true',
        maxSegments: saved.maxSegments || Number.parseInt(effective.SMS_NOTIFICATION_MAX_SEGMENTS || '2', 10) || 2,
        updatedAt: saved.updatedAt || null,
        updatedBy: saved.updatedBy || null,
      },
      status: {
        enabled: status.enabled,
        mode: status.mode,
        configurationError: status.configurationError,
        loginEnabled: login.enabled,
        loginConfigurationError: login.configurationError,
        from: status.from,
        bodyId: status.bodyId,
      },
    })
  })

  app.put('/api/admin/integrations/sms', requireSuperAdmin, (req: any, res: any) => {
    const body = req.body || {}
    const db = readDb()
    const prev: StoredSmsIntegration = db.integrations?.sms || {}

    const mode = body.mode === 'advanced' ? 'advanced' : 'shared'
    const enabled = Boolean(body.enabled)
    const autoNotifications = Boolean(body.autoNotifications)
    const from = String(body.from || '').trim().slice(0, 40)
    const bodyId = String(body.bodyId || '').trim().slice(0, 30)
    const loginBodyId = body.loginBodyId === undefined ? prev.loginBodyId : bankDigits(body.loginBodyId).trim()
    if (loginBodyId && (!/^\d+$/.test(loginBodyId) || !Number.isSafeInteger(Number(loginBodyId)) || Number(loginBodyId) <= 0)) {
      return res.status(400).json({ error: 'کد الگوی ورود باید یک عدد صحیح مثبت باشد.' })
    }
    const patternArgs = String(body.patternArgs || '["{message}"]').trim().slice(0, 400)
    const siteUrl = String(body.siteUrl || `https://${DEFAULT_BRAND_DOMAIN}`).trim().slice(0, 200)
    const maxSegments = Math.max(1, Math.min(5, Number.parseInt(String(body.maxSegments || 2), 10) || 2))

    if (siteUrl && !isSafeHttpsApiUrl(siteUrl)) {
      return res.status(400).json({ error: 'نشانی سایت باید با https:// و دامنه عمومی معتبر وارد شود.' })
    }
    if (mode === 'shared' && bodyId && !/^\d+$/.test(bodyId)) {
      return res.status(400).json({ error: 'کد الگوی ملی‌پیامک (Body ID) باید عددی باشد.' })
    }
    if (patternArgs) {
      try {
        const parsed = JSON.parse(patternArgs)
        if (!Array.isArray(parsed) || !parsed.length || parsed.some((v) => typeof v !== 'string')) {
          return res.status(400).json({ error: 'آرایه متغیرهای الگو باید JSON معتبر از رشته‌ها باشد (مثلاً ["{message}"] ).' })
        }
      } catch {
        return res.status(400).json({ error: 'ساختار JSON متغیرهای الگو معتبر نیست.' })
      }
    }

    const incomingApiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    const nextApiKey = body.clearApiKey ? '' : incomingApiKey || prev.apiKey || ''

    db.integrations = db.integrations || {}
    db.integrations.sms = {
      enabled,
      mode,
      apiKey: nextApiKey,
      from,
      bodyId,
      loginBodyId,
      patternArgs,
      siteUrl,
      autoNotifications,
      maxSegments,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user?.name || req.user?.email || 'مدیر کل',
    }
    writeDb(db)
    if (typeof onSmsConfigChanged === 'function') {
      try {
        onSmsConfigChanged()
      } catch {
        /* non-fatal */
      }
    }
    addAuditLog('UPDATE_SMS_INTEGRATION', req.user?.name || 'مدیر کل', `mode=${mode}, enabled=${enabled}, auto=${autoNotifications}`, req)

    const effective = resolveEffectiveSmsEnv(db, process.env)
    const status = smsConfig(effective)
    const login = smsLoginConfig(effective)
    res.set('Cache-Control', 'no-store')
    return res.json({
      success: true,
      hasApiKey: Boolean(nextApiKey || process.env.MELIPAYAMAK_API_KEY),
      apiKeyMasked: maskSecret(nextApiKey || process.env.MELIPAYAMAK_API_KEY),
      status: {
        enabled: status.enabled,
        mode: status.mode,
        configurationError: status.configurationError,
        loginEnabled: login.enabled,
        loginConfigurationError: login.configurationError,
      },
    })
  })

  // ── 2. EMAIL API / SMTP & DOMAIN MAIL CONFIGURATION (SuperAdmin-only) ──────
  app.get('/api/admin/integrations/email', requireSuperAdmin, (_req: any, res: any) => {
    const db = readDb()
    const saved: StoredEmailIntegration = db.integrations?.email || {}
    const effective = resolveEffectiveEmailEnv(db, process.env)
    const status = emailTransportConfig(effective)
    const rawFrom = effective.EMAIL_FROM || DEFAULT_BRAND_EMAIL
    const fromMatch = rawFrom.match(/<([^>]+)>/)
    const fallbackEmail = fromMatch ? fromMatch[1] : rawFrom

    res.set('Cache-Control', 'no-store')
    return res.json({
      source: saved.updatedAt ? 'panel' : status.configured ? 'env' : 'unconfigured',
      config: {
        transport: saved.transport || (effective.EMAIL_API_URL ? 'api' : 'smtp'),
        providerPreset: saved.providerPreset || (effective.EMAIL_API_URL ? 'resend' : 'smtp'),
        fromName: saved.fromName ?? 'بایونوا | BioNOVA',
        fromEmail: saved.fromEmail || fallbackEmail || DEFAULT_BRAND_EMAIL,
        replyTo: saved.replyTo ?? effective.EMAIL_REPLY_TO ?? DEFAULT_BRAND_EMAIL,
        smtpHost: saved.smtpHost ?? effective.SMTP_HOST ?? '',
        smtpPort: saved.smtpPort || Number.parseInt(effective.SMTP_PORT || '587', 10) || 587,
        smtpSecure: saved.updatedAt ? Boolean(saved.smtpSecure) : effective.SMTP_SECURE === 'true',
        smtpUser: saved.smtpUser ?? effective.SMTP_USER ?? '',
        hasSmtpPassword: Boolean(saved.smtpPassword || process.env.SMTP_PASSWORD),
        smtpPasswordMasked: maskSecret(saved.smtpPassword || process.env.SMTP_PASSWORD),
        apiUrl: saved.apiUrl ?? effective.EMAIL_API_URL ?? '',
        hasApiKey: Boolean(saved.apiKey || process.env.EMAIL_API_KEY),
        apiKeyMasked: maskSecret(saved.apiKey || process.env.EMAIL_API_KEY),
        emailLoginRequired: saved.updatedAt ? Boolean(saved.emailLoginRequired) : effective.EMAIL_LOGIN_REQUIRED === 'true',
        domain: saved.domain || DEFAULT_BRAND_DOMAIN,
        domainAliases: Array.isArray(saved.domainAliases) && saved.domainAliases.length ? saved.domainAliases : DEFAULT_BRAND_ALIASES,
        dkimSelector: saved.dkimSelector || 'default',
        updatedAt: saved.updatedAt || null,
        updatedBy: saved.updatedBy || null,
      },
      status: {
        configured: status.configured,
        transport: status.transport,
        fromDomain: status.fromDomain,
        smtpPort: status.smtpPort,
        missingVars: status.missingVars,
        emailLoginRequired: effective.EMAIL_LOGIN_REQUIRED === 'true',
      },
    })
  })

  app.put('/api/admin/integrations/email', requireSuperAdmin, (req: any, res: any) => {
    const body = req.body || {}
    const db = readDb()
    const prev: StoredEmailIntegration = db.integrations?.email || {}

    const transport: 'smtp' | 'api' =
      body.transport === 'api' || body.transport === 'smtp'
        ? body.transport
        : prev.transport || 'smtp'
    const allowedPresets = ['smtp', 'resend', 'brevo', 'mailgun', 'postmark', 'custom'] as const
    const providerPreset = allowedPresets.includes(body.providerPreset)
      ? body.providerPreset
      : prev.providerPreset || (transport === 'api' ? 'resend' : 'smtp')
    const fromName = String(body.fromName ?? prev.fromName ?? 'بایونوا | BioNOVA').trim().slice(0, 120)
    const fromEmail = String(body.fromEmail ?? prev.fromEmail ?? DEFAULT_BRAND_EMAIL).trim().toLowerCase()
    const replyTo = String(body.replyTo ?? prev.replyTo ?? '').trim().toLowerCase()
    const domain = String(body.domain ?? prev.domain ?? DEFAULT_BRAND_DOMAIN).trim().toLowerCase()
    const dkimSelector =
      String(body.dkimSelector ?? prev.dkimSelector ?? 'default')
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, '')
        .slice(0, 64) || 'default'

    if (!EMAIL_REGEX.test(fromEmail)) {
      return res.status(400).json({ error: 'نشانی ایمیل فرستنده (From) معتبر نیست.' })
    }
    if (replyTo && !EMAIL_REGEX.test(replyTo)) {
      return res.status(400).json({ error: 'نشانی ایمیل پاسخ (Reply-To) معتبر نیست.' })
    }
    if (!isValidDomain(domain)) {
      return res.status(400).json({ error: 'نام دامنه معتبر نیست (مثلاً bionovaac.ir).' })
    }

    const smtpHost = String(body.smtpHost !== undefined ? body.smtpHost : prev.smtpHost || '').trim().slice(0, 253)
    const smtpPort = Math.max(
      1,
      Math.min(65535, Number.parseInt(String(body.smtpPort ?? prev.smtpPort ?? 587), 10) || 587)
    )
    const smtpSecure =
      typeof body.smtpSecure === 'boolean' ? body.smtpSecure : Boolean(prev.smtpSecure)
    const smtpUser = String(body.smtpUser !== undefined ? body.smtpUser : prev.smtpUser || '').trim().slice(0, 200)
    const apiUrl = String(body.apiUrl !== undefined ? body.apiUrl : prev.apiUrl || '').trim().slice(0, 400)

    if (smtpHost && !isPublicHost(smtpHost)) {
      return res.status(400).json({ error: 'میزبان SMTP باید یک دامنه یا آدرس عمومی معتبر باشد (آدرس‌های داخلی مجاز نیستند).' })
    }
    if (apiUrl && !isSafeHttpsApiUrl(apiUrl)) {
      return res.status(400).json({ error: 'نشانی API ایمیل باید HTTPS و روی میزبان عمومی معتبر باشد.' })
    }

    const incomingSmtpPass = typeof body.smtpPassword === 'string' ? body.smtpPassword.trim() : ''
    const nextSmtpPassword = body.clearSmtpPassword ? '' : incomingSmtpPass || prev.smtpPassword || ''
    const incomingApiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    const nextApiKey = body.clearApiKey ? '' : incomingApiKey || prev.apiKey || ''

    const rawAliases = Array.isArray(body.domainAliases) ? body.domainAliases : prev.domainAliases || DEFAULT_BRAND_ALIASES
    const domainAliases = [...new Set(rawAliases.map((a: any) => String(a || '').trim().toLowerCase()).filter((a: string) => EMAIL_REGEX.test(a)))].slice(0, 12)
    if (!domainAliases.includes(fromEmail)) domainAliases.unshift(fromEmail)

    db.integrations = db.integrations || {}
    db.integrations.email = {
      transport,
      providerPreset,
      fromName,
      fromEmail,
      replyTo,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPassword: nextSmtpPassword,
      apiUrl,
      apiKey: nextApiKey,
      emailLoginRequired:
        typeof body.emailLoginRequired === 'boolean'
          ? body.emailLoginRequired
          : Boolean(prev.emailLoginRequired),
      domain,
      domainAliases,
      dkimSelector,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user?.name || req.user?.email || 'مدیر کل',
    }
    writeDb(db)
    addAuditLog('UPDATE_EMAIL_INTEGRATION', req.user?.name || 'مدیر کل', `transport=${transport}, preset=${providerPreset}, from=${fromEmail}`, req)

    const effective = resolveEffectiveEmailEnv(db, process.env)
    const status = emailTransportConfig(effective)
    res.set('Cache-Control', 'no-store')
    return res.json({
      success: true,
      status: {
        configured: status.configured,
        transport: status.transport,
        fromDomain: status.fromDomain,
        smtpPort: status.smtpPort,
        missingVars: status.missingVars,
      },
      hasSmtpPassword: Boolean(nextSmtpPassword || process.env.SMTP_PASSWORD),
      smtpPasswordMasked: maskSecret(nextSmtpPassword || process.env.SMTP_PASSWORD),
      hasApiKey: Boolean(nextApiKey || process.env.EMAIL_API_KEY),
      apiKeyMasked: maskSecret(nextApiKey || process.env.EMAIL_API_KEY),
    })
  })

  // ── 3. DIRECT OFFICIAL DOMAIN EMAIL COMPOSER (info@bionovaac.ir) ──────────
  app.get('/api/admin/integrations/email/history', requireSuperAdmin, (_req: any, res: any) => {
    const db = readDb()
    res.set('Cache-Control', 'no-store')
    return res.json({ items: (db.sentEmails || []).slice(-60).reverse() })
  })

  app.post(
    '/api/admin/integrations/email/send',
    requireSuperAdmin,
    rateLimiter('admin-direct-email', 15, 15 * 60 * 1000),
    async (req: any, res: any) => {
      const db = readDb()
      const effective = resolveEffectiveEmailEnv(db, process.env)
      const cfg = emailTransportConfig(effective)
      if (!cfg.configured) {
        return res.status(503).json({ error: 'ابتدا سرویس SMTP یا Email API را در همین بخش پیکربندی و ذخیره کنید.' })
      }
      const to = String(req.body?.to || '').trim().toLowerCase()
      const subject = String(req.body?.subject || '').trim().slice(0, 180)
      const message = String(req.body?.message || '').trim().slice(0, 8000)
      const fromAlias = String(req.body?.fromAlias || '').trim().toLowerCase()

      if (!EMAIL_REGEX.test(to)) return res.status(400).json({ error: 'نشانی ایمیل گیرنده معتبر نیست.' })
      if (!subject || !message) return res.status(400).json({ error: 'موضوع و متن ایمیل الزامی است.' })

      const savedEmail: StoredEmailIntegration = db.integrations?.email || {}
      const allowedAliases = Array.isArray(savedEmail.domainAliases) && savedEmail.domainAliases.length ? savedEmail.domainAliases : DEFAULT_BRAND_ALIASES
      const senderEmail = fromAlias && allowedAliases.includes(fromAlias) ? fromAlias : savedEmail.fromEmail || DEFAULT_BRAND_EMAIL
      const envForSend = {
        ...effective,
        EMAIL_FROM: savedEmail.fromName ? `${savedEmail.fromName} <${senderEmail}>` : senderEmail,
      }

      try {
        await deliverEmail(
          {
            to,
            subject,
            text: `${message}\n\n—\nارسال‌شده از سیستم ایمیل رسمی بایونوا (${senderEmail})\nhttps://bionovaac.ir`,
            html: renderBrandedEmailHtml(subject, message, senderEmail),
          },
          envForSend
        )
        const latest = readDb()
        latest.sentEmails = Array.isArray(latest.sentEmails) ? latest.sentEmails : []
        latest.sentEmails.push({
          id: crypto.randomUUID(),
          from: senderEmail,
          to,
          subject,
          preview: message.slice(0, 160),
          sentBy: req.user?.name || req.user?.email || 'مدیر کل',
          status: 'sent',
          sentAt: new Date().toISOString(),
        })
        if (latest.sentEmails.length > 200) latest.sentEmails = latest.sentEmails.slice(-200)
        writeDb(latest)
        addAuditLog('SEND_OFFICIAL_EMAIL', req.user?.name || 'مدیر کل', `${senderEmail} -> ${to} (${subject})`, req)
        return res.json({ success: true, from: senderEmail, to })
      } catch (err: any) {
        const latest = readDb()
        latest.sentEmails = Array.isArray(latest.sentEmails) ? latest.sentEmails : []
        latest.sentEmails.push({
          id: crypto.randomUUID(),
          from: senderEmail,
          to,
          subject,
          preview: message.slice(0, 160),
          sentBy: req.user?.name || req.user?.email || 'مدیر کل',
          status: 'failed',
          error: 'ارسال با خطای سرور ایمیل مواجه شد.',
          sentAt: new Date().toISOString(),
        })
        if (latest.sentEmails.length > 200) latest.sentEmails = latest.sentEmails.slice(-200)
        writeDb(latest)
        return res.status(502).json({ error: err?.message || 'ارسال ایمیل انجام نشد؛ تنظیمات SMTP یا API را بررسی کنید.' })
      }
    }
  )

  // ── 4. LIVE DNS VERIFICATION FOR bionovaac.ir DOMAIN EMAIL ─────────────────
  app.get(
    '/api/admin/security/domain-email-dns',
    requireSuperAdmin,
    rateLimiter('domain-dns-check', 20, 5 * 60 * 1000),
    async (req: any, res: any) => {
      const db = readDb()
      const savedDomain = db.integrations?.email?.domain || DEFAULT_BRAND_DOMAIN
      const domain = String(req.query?.domain || savedDomain || DEFAULT_BRAND_DOMAIN).trim().toLowerCase()
      const dkimSelector = String(req.query?.dkimSelector || db.integrations?.email?.dkimSelector || 'default')
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, '')
        .slice(0, 64)

      if (!isValidDomain(domain)) {
        return res.status(400).json({ error: 'نام دامنه معتبر نیست.' })
      }

      const safeResolve = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
        try {
          return await Promise.race([
            fn(),
            new Promise<T>((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), 4500)),
          ])
        } catch {
          return fallback
        }
      }

      const [mxRaw, txtRaw, dmarcRaw, dkimRaw] = await Promise.all([
        safeResolve(() => dns.resolveMx(domain), []),
        safeResolve(() => dns.resolveTxt(domain), []),
        safeResolve(() => dns.resolveTxt(`_dmarc.${domain}`), []),
        dkimSelector ? safeResolve(() => dns.resolveTxt(`${dkimSelector}._domainkey.${domain}`), []) : Promise.resolve([]),
      ])

      const mxRecords = [...mxRaw]
        .sort((a, b) => a.priority - b.priority)
        .map((r) => ({ exchange: r.exchange, priority: r.priority }))
      const txtStrings = txtRaw.map((chunks) => chunks.join(''))
      const spfRecords = txtStrings.filter((s) => /^v=spf1\b/i.test(s.trim()))
      const dmarcRecords = dmarcRaw.map((chunks) => chunks.join('')).filter((s) => /^v=DMARC1\b/i.test(s.trim()))
      const dkimRecords = dkimRaw.map((chunks) => chunks.join('')).filter((s) => /v=DKIM1|p=/i.test(s))

      res.set('Cache-Control', 'no-store')
      return res.json({
        domain,
        checkedAt: new Date().toISOString(),
        dkimSelector,
        checks: {
          mx: {
            ok: mxRecords.length > 0,
            records: mxRecords,
            summary: mxRecords.length
              ? `${mxRecords.length} رکورد MX فعال یافت شد (${mxRecords[0].exchange}).`
              : 'هیچ رکورد MX روی دامنه یافت نشد؛ دریافت ایمیل روی info@bionovaac.ir فعال نیست.',
          },
          spf: {
            ok: spfRecords.length > 0,
            records: spfRecords,
            summary: spfRecords.length
              ? 'رکورد SPF فعال است و سرورهای مجاز ارسال ایمیل مشخص شده‌اند.'
              : 'رکورد SPF یافت نشد؛ احتمال رفتن ایمیل‌های ارسالی به پوشه Spam بالاست.',
          },
          dmarc: {
            ok: dmarcRecords.length > 0,
            records: dmarcRecords,
            summary: dmarcRecords.length
              ? 'سیاست DMARC فعال است و از جعل هویت دامنه محافظت می‌کند.'
              : 'رکورد DMARC یافت نشد؛ افزودن _dmarc برای تحویل مطمئن توصیه می‌شود.',
          },
          dkim: {
            ok: dkimRecords.length > 0,
            records: dkimRecords,
            summary: dkimRecords.length
              ? `امضای DKIM با سلکتور «${dkimSelector}» تأیید شد.`
              : `رکورد DKIM برای سلکتور «${dkimSelector}» یافت نشد (ممکن است سلکتور سرویس‌دهنده شما نام دیگری مثل zmail یا resend داشته باشد).`,
          },
        },
        readyScore: [mxRecords.length > 0, spfRecords.length > 0, dmarcRecords.length > 0, dkimRecords.length > 0].filter(Boolean).length,
      })
    }
  )

  // ── 5. FULL EVENTS EXCEL DATASET EXPORT ENDPOINT ───────────────────────────
  app.get('/api/admin/exports/events-full', (req: any, res: any) => {
    const user = getAuthUser(req)
    if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' })
    if (!canAdmin(user, 'events') && !canAdmin(user, 'finance') && user.role !== 'superadmin') {
      return res.status(403).json({ error: 'مجوز دریافت گزارش جامع رویدادها را ندارید.' })
    }

    const db = readDb()
    const canViewFinance = canAdmin(user, 'finance') || user.role === 'superadmin'
    const activeCourses = (db.courses || []).filter((c: any) => !c.deletedAt)
    const attendanceList = Array.isArray(db.attendance) ? db.attendance : []
    const waitlistRaw = Array.isArray(db.eventWaitlist) ? db.eventWaitlist : []

    const eventsSummary: any[] = []
    const allRegistrations: any[] = []

    for (const ev of activeCourses) {
      const built = buildEventRegistrations(db, ev.id, { canViewFinance })
      const counts = built?.counts || { total: 0, confirmed: 0, pending: 0, other: 0 }
      const evAttendance = attendanceList.filter((a: any) => a.courseId === ev.id)
      const presentCount = evAttendance.filter((a: any) => a.status === 'حاضر' || a.status === 'present').length
      const evWaitlist = waitlistRaw.filter((w: any) => w.eventId === ev.id || w.courseId === ev.id)

      eventsSummary.push({
        id: ev.id,
        title: ev.title,
        status: ev.status || '',
        format: ev.format || ev.deliveryFormat || '',
        instructor: ev.instructor || '',
        startsAt: ev.startsAt || ev.date || '',
        endsAt: ev.endsAt || '',
        capacity: ev.capacity ?? '',
        confirmedCount: counts.confirmed,
        pendingCount: counts.pending,
        totalOrders: counts.total,
        waitlistCount: evWaitlist.length,
        presentCount,
        ...(canViewFinance ? { priceAmount: Number(ev.priceAmount || 0) } : {}),
      })

      for (const item of built?.items || []) {
        allRegistrations.push({
          eventId: ev.id,
          eventTitle: ev.title,
          ...item,
        })
      }
    }

    const waitlist = waitlistRaw.map((w: any) => {
      const ev = activeCourses.find((c: any) => c.id === (w.eventId || w.courseId))
      return {
        eventTitle: ev?.title || w.eventTitle || w.eventId || '',
        userName: w.userName || w.name || '',
        userEmail: w.userEmail || w.email || '',
        userPhone: w.userPhone || w.phone || '',
        createdAt: w.createdAt || '',
      }
    })

    const attendance = attendanceList.map((a: any) => {
      const ev = activeCourses.find((c: any) => c.id === a.courseId)
      return {
        eventTitle: ev?.title || a.courseTitle || a.courseId || '',
        userName: a.userName || '',
        userEmail: a.userEmail || '',
        sessionName: a.sessionName || a.sessionTitle || '',
        status: a.status || '',
        date: a.date || a.createdAt || '',
      }
    })

    res.set('Cache-Control', 'no-store')
    return res.json({
      generatedAt: new Date().toISOString(),
      canViewFinance,
      events: eventsSummary,
      registrations: allRegistrations,
      waitlist,
      attendance,
    })
  })
}
