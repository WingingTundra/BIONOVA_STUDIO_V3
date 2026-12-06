import crypto from 'node:crypto'

export type LogLevel = 'info' | 'warn' | 'error' | 'critical'
export type LogCategory =
  | 'auth'
  | 'security'
  | 'api_error'
  | 'client_error'
  | 'slow_request'
  | 'admin'
  | 'payment'
  | 'system'

export interface SystemLogInput {
  requestId?: string
  level?: LogLevel
  category: LogCategory
  event: string
  message: string
  userId?: string | null
  userEmail?: string | null
  userName?: string | null
  userRole?: string | null
  ip?: string | null
  method?: string | null
  route?: string | null
  status?: number | null
  durationMs?: number | null
  userAgent?: string | null
  metadata?: Record<string, unknown> | null
}

export interface SystemLogRecord {
  id: string
  requestId: string
  level: LogLevel
  category: LogCategory
  event: string
  message: string
  userId: string | null
  userEmail: string | null
  userName: string | null
  userRole: string | null
  ip: string | null
  method: string | null
  route: string | null
  status: number | null
  durationMs: number | null
  userAgent: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

const VALID_LEVELS = new Set<LogLevel>(['info', 'warn', 'error', 'critical'])
const VALID_CATEGORIES = new Set<LogCategory>([
  'auth',
  'security',
  'api_error',
  'client_error',
  'slow_request',
  'admin',
  'payment',
  'system',
])

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Recursively strips prototype-pollution keys (__proto__, constructor, prototype)
 * from untrusted JSON bodies and query objects.
 */
export function sanitizeObjectKeys<T>(input: T, depth = 0): T {
  if (depth > 16 || input === null || typeof input !== 'object') return input
  if (Buffer.isBuffer(input)) return input
  if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i++) {
      input[i] = sanitizeObjectKeys(input[i], depth + 1)
    }
    return input
  }
  const record = input as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      delete record[key]
      continue
    }
    record[key] = sanitizeObjectKeys(record[key], depth + 1)
  }
  return input
}

/**
 * Redacts passwords, bearer tokens, JWTs, cookies, and API keys before writing
 * any diagnostic string to persistent logs.
 */
export function redactSecrets(input: unknown, maxLen = 1000): string {
  if (input === null || input === undefined) return ''
  const str = String(input)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]')
    .replace(
      /([?&](?:token|access_token|refresh_token|api_key|apikey|key|secret|password|passwd|auth|session|code)=)[^&#\s]+/gi,
      '$1[REDACTED]'
    )
    .replace(
      /((?:password|passwd|secret|token|authorization|cookie|apiKey|smtpPassword|passwordHash)\s*[:=]\s*["']?)[^\s"',;}{]+/gi,
      '$1[REDACTED]'
    )
    .trim()
  return str.length > maxLen ? str.slice(0, maxLen) : str
}

export function generateRequestId(prefix = 'REQ'): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

function sanitizeMetadata(meta?: Record<string, unknown> | null): string | null {
  if (!meta || typeof meta !== 'object') return null
  const out: Record<string, unknown> = {}
  const entries = Object.entries(meta).slice(0, 24)
  for (const [k, v] of entries) {
    if (FORBIDDEN_OBJECT_KEYS.has(k)) continue
    if (/pass|secret|token|cookie|auth|apikey|hash/i.test(k)) {
      out[k] = '[REDACTED]'
    } else if (typeof v === 'string') {
      out[k] = redactSecrets(v, 300)
    } else if (typeof v === 'number' || typeof v === 'boolean' || v === null) {
      out[k] = v
    } else if (Array.isArray(v)) {
      out[k] = v.slice(0, 12).map((x) => redactSecrets(x, 120))
    } else if (v && typeof v === 'object') {
      out[k] = redactSecrets(JSON.stringify(v), 300)
    }
  }
  const serialized = JSON.stringify(out)
  return serialized.length > 4000 ? serialized.slice(0, 4000) : serialized
}

/**
 * Bounded memory-safe rate limiter that NEVER calls `.clear()` under high load.
 * Evicts expired keys first, then oldest keys (FIFO/LRU), preventing attackers
 * from flooding random IPs to wipe active rate limits or brute-force blocks.
 */
export class BoundedRateLimiter {
  private store = new Map<string, { count: number; resetAt: number }>()
  private timer: NodeJS.Timeout

  constructor(private maxEntries = 100_000) {
    this.timer = setInterval(() => this.sweepExpired(), 2 * 60 * 1000)
    this.timer.unref()
  }

  get size(): number {
    return this.store.size
  }

  sweepExpired(now = Date.now()): number {
    let removed = 0
    for (const [k, v] of this.store) {
      if (now > v.resetAt) {
        this.store.delete(k)
        removed++
      }
    }
    return removed
  }

  check(
    key: string,
    maxRequests: number,
    windowMs: number,
    now = Date.now()
  ): { allowed: boolean; remaining: number; retryAfterSec: number; count: number } {
    const existing = this.store.get(key)
    if (!existing || now > existing.resetAt) {
      if (existing) this.store.delete(key)
      if (this.store.size >= this.maxEntries) {
        this.sweepExpired(now)
        // If still at capacity, evict the oldest 10% (never clear the whole map!)
        if (this.store.size >= this.maxEntries) {
          const evictTarget = Math.max(1, Math.floor(this.maxEntries * 0.1))
          let evicted = 0
          for (const oldestKey of this.store.keys()) {
            this.store.delete(oldestKey)
            evicted++
            if (evicted >= evictTarget) break
          }
        }
      }
      this.store.set(key, { count: 1, resetAt: now + windowMs })
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - 1),
        retryAfterSec: Math.ceil(windowMs / 1000),
        count: 1,
      }
    }

    // Refresh insertion order for LRU behavior
    this.store.delete(key)
    this.store.set(key, existing)

    if (existing.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        count: existing.count,
      }
    }

    existing.count += 1
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - existing.count),
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      count: existing.count,
    }
  }

  close() {
    clearInterval(this.timer)
  }
}

export class SystemLogger {
  private maxRows = 50_000
  private retentionDays = 30
  private writeCounter = 0

  constructor(private db: any) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS system_logs_v6 (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL,
        level TEXT NOT NULL,
        category TEXT NOT NULL,
        event TEXT NOT NULL,
        message TEXT NOT NULL,
        user_id TEXT,
        user_email TEXT,
        user_name TEXT,
        user_role TEXT,
        ip TEXT,
        method TEXT,
        route TEXT,
        status INTEGER,
        duration_ms INTEGER,
        user_agent TEXT,
        metadata TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_syslogs_created ON system_logs_v6(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_syslogs_request_id ON system_logs_v6(request_id);
      CREATE INDEX IF NOT EXISTS idx_syslogs_cat_created ON system_logs_v6(category, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_syslogs_lvl_created ON system_logs_v6(level, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_syslogs_user_created ON system_logs_v6(user_id, created_at DESC);
    `)
  }

  log(input: SystemLogInput): string {
    const id = crypto.randomUUID()
    const requestId = redactSecrets(input.requestId || generateRequestId(), 48) || generateRequestId()
    const level: LogLevel = VALID_LEVELS.has(input.level as LogLevel) ? (input.level as LogLevel) : 'info'
    const category: LogCategory = VALID_CATEGORIES.has(input.category) ? input.category : 'system'
    const event = redactSecrets(input.event || 'EVENT', 80) || 'EVENT'
    const message = redactSecrets(input.message || '', 800)
    const createdAt = new Date().toISOString()

    try {
      this.db
        .prepare(
          `INSERT INTO system_logs_v6 (
            id, request_id, level, category, event, message,
            user_id, user_email, user_name, user_role,
            ip, method, route, status, duration_ms, user_agent, metadata, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          requestId,
          level,
          category,
          event,
          message,
          input.userId ? redactSecrets(input.userId, 80) : null,
          input.userEmail ? redactSecrets(input.userEmail, 160) : null,
          input.userName ? redactSecrets(input.userName, 160) : null,
          input.userRole ? redactSecrets(input.userRole, 40) : null,
          input.ip ? redactSecrets(input.ip, 64) : null,
          input.method ? redactSecrets(input.method, 16) : null,
          input.route ? redactSecrets(String(input.route).split(/[?#]/)[0], 240) : null,
          Number.isFinite(Number(input.status)) ? Math.floor(Number(input.status)) : null,
          Number.isFinite(Number(input.durationMs)) ? Math.max(0, Math.round(Number(input.durationMs))) : null,
          input.userAgent ? redactSecrets(input.userAgent, 260) : null,
          sanitizeMetadata(input.metadata),
          createdAt
        )

      this.writeCounter++
      if (this.writeCounter % 500 === 0) {
        this.enforceRetention()
      }
    } catch {
      // Logging must never crash a user request
    }
    return requestId
  }

  enforceRetention(): number {
    let deleted = 0
    try {
      const cutoff = new Date(Date.now() - this.retentionDays * 24 * 60 * 60 * 1000).toISOString()
      const res1 = this.db.prepare('DELETE FROM system_logs_v6 WHERE created_at < ?').run(cutoff)
      deleted += Number(res1?.changes || 0)

      const countRow = this.db.prepare('SELECT COUNT(*) AS c FROM system_logs_v6').get() as any
      const total = Number(countRow?.c || 0)
      if (total > this.maxRows) {
        const overflow = total - this.maxRows
        const res2 = this.db
          .prepare(
            'DELETE FROM system_logs_v6 WHERE id IN (SELECT id FROM system_logs_v6 ORDER BY created_at ASC LIMIT ?)'
          )
          .run(overflow)
        deleted += Number(res2?.changes || 0)
      }
    } catch {
      // non-blocking
    }
    return deleted
  }

  prune(olderThanDays = 30): number {
    const safeDays = Math.max(0, Math.min(365, Math.floor(Number(olderThanDays) || 0)))
    try {
      if (safeDays === 0) {
        const r = this.db.prepare('DELETE FROM system_logs_v6').run()
        return Number(r?.changes || 0)
      }
      const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000).toISOString()
      const r = this.db.prepare('DELETE FROM system_logs_v6 WHERE created_at < ?').run(cutoff)
      return Number(r?.changes || 0)
    } catch {
      return 0
    }
  }

  query(params: {
    q?: string
    category?: string
    level?: string
    requestId?: string
    userId?: string
    limit?: number
    offset?: number
  } = {}): { items: SystemLogRecord[]; total: number; limit: number; offset: number } {
    const where: string[] = ['1=1']
    const args: any[] = []

    if (params.category && VALID_CATEGORIES.has(params.category as LogCategory)) {
      where.push('category = ?')
      args.push(params.category)
    }
    if (params.level && VALID_LEVELS.has(params.level as LogLevel)) {
      where.push('level = ?')
      args.push(params.level)
    } else if (params.level === 'errors') {
      where.push("level IN ('error','critical')")
    }
    if (params.requestId && typeof params.requestId === 'string' && params.requestId.trim()) {
      where.push('request_id = ?')
      args.push(params.requestId.trim().slice(0, 64))
    }
    if (params.userId && typeof params.userId === 'string' && params.userId.trim()) {
      where.push('user_id = ?')
      args.push(params.userId.trim().slice(0, 80))
    }
    if (params.q && typeof params.q === 'string' && params.q.trim()) {
      const needle = `%${params.q.trim().slice(0, 120).toLowerCase()}%`
      where.push(
        '(LOWER(request_id) LIKE ? OR LOWER(event) LIKE ? OR LOWER(message) LIKE ? OR LOWER(COALESCE(user_email,\'\')) LIKE ? OR LOWER(COALESCE(user_name,\'\')) LIKE ? OR LOWER(COALESCE(route,\'\')) LIKE ? OR LOWER(COALESCE(ip,\'\')) LIKE ?)'
      )
      args.push(needle, needle, needle, needle, needle, needle, needle)
    }

    const whereSql = where.join(' AND ')
    const total = Number(
      (this.db.prepare(`SELECT COUNT(*) AS c FROM system_logs_v6 WHERE ${whereSql}`).get(...args) as any)?.c || 0
    )
    const limit = Math.max(1, Math.min(200, Math.floor(Number(params.limit) || 50)))
    const offset = Math.max(0, Math.floor(Number(params.offset) || 0))

    const rows = this.db
      .prepare(`SELECT * FROM system_logs_v6 WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...args, limit, offset) as any[]

    const items: SystemLogRecord[] = rows.map((r) => {
      let parsedMeta: Record<string, unknown> | null = null
      if (r.metadata) {
        try {
          parsedMeta = JSON.parse(String(r.metadata))
        } catch {
          parsedMeta = null
        }
      }
      return {
        id: String(r.id),
        requestId: String(r.request_id),
        level: r.level as LogLevel,
        category: r.category as LogCategory,
        event: String(r.event),
        message: String(r.message),
        userId: r.user_id ?? null,
        userEmail: r.user_email ?? null,
        userName: r.user_name ?? null,
        userRole: r.user_role ?? null,
        ip: r.ip ?? null,
        method: r.method ?? null,
        route: r.route ?? null,
        status: r.status ?? null,
        durationMs: r.duration_ms ?? null,
        userAgent: r.user_agent ?? null,
        metadata: parsedMeta,
        createdAt: String(r.created_at),
      }
    })

    return { items, total, limit, offset }
  }

  stats(): {
    totalStored: number
    last24hTotal: number
    authFailures24h: number
    securityBlocks24h: number
    serverErrors24h: number
    clientErrors24h: number
    slowRequests24h: number
    avgDurationMs24h: number
  } {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    try {
      const totalStored = Number(
        (this.db.prepare('SELECT COUNT(*) AS c FROM system_logs_v6').get() as any)?.c || 0
      )
      const row = this.db
        .prepare(
          `SELECT
            COUNT(*) AS total24h,
            SUM(CASE WHEN category='auth' AND level IN ('warn','error','critical') THEN 1 ELSE 0 END) AS authFailures,
            SUM(CASE WHEN category='security' THEN 1 ELSE 0 END) AS securityBlocks,
            SUM(CASE WHEN category='api_error' THEN 1 ELSE 0 END) AS serverErrors,
            SUM(CASE WHEN category='client_error' THEN 1 ELSE 0 END) AS clientErrors,
            SUM(CASE WHEN category='slow_request' THEN 1 ELSE 0 END) AS slowRequests,
            AVG(CASE WHEN duration_ms IS NOT NULL THEN duration_ms END) AS avgDuration
           FROM system_logs_v6 WHERE created_at >= ?`
        )
        .get(since) as any

      return {
        totalStored,
        last24hTotal: Number(row?.total24h || 0),
        authFailures24h: Number(row?.authFailures || 0),
        securityBlocks24h: Number(row?.securityBlocks || 0),
        serverErrors24h: Number(row?.serverErrors || 0),
        clientErrors24h: Number(row?.clientErrors || 0),
        slowRequests24h: Number(row?.slowRequests || 0),
        avgDurationMs24h: row?.avgDuration ? Math.round(Number(row.avgDuration)) : 0,
      }
    } catch {
      return {
        totalStored: 0,
        last24hTotal: 0,
        authFailures24h: 0,
        securityBlocks24h: 0,
        serverErrors24h: 0,
        clientErrors24h: 0,
        slowRequests24h: 0,
        avgDurationMs24h: 0,
      }
    }
  }
}

export function registerSystemLogsRoutes(
  app: any,
  { systemLogger, requireLevel1Admin, requireSuperAdmin, addAuditLog }: any
) {
  app.get('/api/admin/system-logs', requireLevel1Admin, (req: any, res: any) => {
    res.setHeader('Cache-Control', 'no-store')
    const result = systemLogger.query({
      q: typeof req.query.q === 'string' ? req.query.q : '',
      category: typeof req.query.category === 'string' ? req.query.category : '',
      level: typeof req.query.level === 'string' ? req.query.level : '',
      requestId: typeof req.query.requestId === 'string' ? req.query.requestId : '',
      userId: typeof req.query.userId === 'string' ? req.query.userId : '',
      limit: Number(req.query.limit) || 50,
      offset: Number(req.query.offset) || 0,
    })
    return res.json({
      ...result,
      stats: systemLogger.stats(),
    })
  })

  app.delete('/api/admin/system-logs/prune', requireSuperAdmin, (req: any, res: any) => {
    res.setHeader('Cache-Control', 'no-store')
    const days = req.body?.olderThanDays !== undefined ? Number(req.body.olderThanDays) : 30
    const removed = systemLogger.prune(days)
    addAuditLog?.(
      'PRUNE_SYSTEM_LOGS',
      req.user?.name || 'مدیر کل',
      `پاک‌سازی ${removed} رکورد لاگ سیستمی (قدیمی‌تر از ${Math.max(0, Math.floor(days))} روز)`,
      req
    )
    return res.json({ success: true, removed, stats: systemLogger.stats() })
  })
}
