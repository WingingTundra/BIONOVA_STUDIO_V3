import crypto from 'node:crypto'
import { digestToken } from './security.ts'
import { canAdmin } from '../src/lib/adminPermissions.ts'

export class AttendanceError extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

const configNumber = (key: string, fallback: number, min: number, max: number) => {
  const value = Number(process.env[key] ?? fallback)
  if (!Number.isInteger(value) || value < min || value > max) {
    throw Error('Invalid attendance configuration: ' + key)
  }
  return value
}

export class AttendanceStore {
  rotationMs = configNumber('ATTENDANCE_QR_ROTATION_SECONDS', 30, 5, 300) * 1000
  graceMs = configNumber('ATTENDANCE_QR_GRACE_SECONDS', 5, 0, 10) * 1000
  staticMs = configNumber('ATTENDANCE_QR_STATIC_TTL_MINUTES', 15, 1, 60) * 60000
  maxWindowMinutes = configNumber('ATTENDANCE_WINDOW_MAX_MINUTES', 600, 15, 600)
  defaultWindowMinutes = configNumber('ATTENDANCE_WINDOW_DEFAULT_MINUTES', 600, 15, this.maxWindowMinutes)

  constructor(public db: any, public readDb: () => any) {
    db.exec(`CREATE TABLE IF NOT EXISTS event_sessions_v5(id TEXT PRIMARY KEY,event_id TEXT NOT NULL,number INTEGER NOT NULL,title TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'PLANNED',required INTEGER NOT NULL DEFAULT 1,UNIQUE(event_id,number));
 CREATE TABLE IF NOT EXISTS attendance_windows_v5(id TEXT PRIMARY KEY,session_id TEXT NOT NULL REFERENCES event_sessions_v5(id),status TEXT NOT NULL,mode TEXT NOT NULL,ends_at INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS one_open_window_v5 ON attendance_windows_v5(session_id) WHERE status='OPEN';
 CREATE TABLE IF NOT EXISTS attendance_tokens_v5(hash TEXT PRIMARY KEY,window_id TEXT NOT NULL REFERENCES attendance_windows_v5(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS attendance_records_v5(session_id TEXT NOT NULL REFERENCES event_sessions_v5(id),user_id TEXT NOT NULL,status TEXT NOT NULL,method TEXT NOT NULL,at TEXT NOT NULL,actor_id TEXT NOT NULL,PRIMARY KEY(session_id,user_id));
 CREATE TABLE IF NOT EXISTS attendance_policy_v5(event_id TEXT PRIMARY KEY,allowed INTEGER NOT NULL DEFAULT 0,excused_counts INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS attendance_audit_v5(id INTEGER PRIMARY KEY,event_id TEXT NOT NULL,session_id TEXT,user_id TEXT,actor_id TEXT NOT NULL,action TEXT NOT NULL,reason TEXT NOT NULL,previous TEXT,next TEXT,at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS attendance_token_window_v5 ON attendance_tokens_v5(window_id);`)
  }

  tx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const r = fn()
      this.db.exec('COMMIT')
      return r
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }

  event(id: string) {
    const e = this.readDb().courses.find((e: any) => e.id === id && !e.deletedAt && !e.cancelled)
    if (!e) throw new AttendanceError('رویداد در دسترس نیست.', 404)
    return e
  }

  session(id: string) {
    const s = this.db.prepare('SELECT * FROM event_sessions_v5 WHERE id=?').get(id)
    if (!s) throw new AttendanceError('جلسه یافت نشد.', 404)
    this.event(s.event_id)
    return s
  }

  eligible(event: string, user: string, session?: string) {
    const db = this.readDb()
    return (
      db.users.some(
        (u: any) =>
          u.id === user &&
          !u.disabled &&
          !(u.accessLimit === 'suspended' && (!u.limitUntil || u.limitUntil > Date.now()))
      ) &&
      db.orders.some(
        (o: any) =>
          o.userId === user &&
          o.serviceId === event &&
          ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status) &&
          (!o.sessionIds || o.sessionIds.includes(session))
      )
    )
  }

  audit(
    event: string,
    session: string | null,
    user: string | null,
    actor: string,
    action: string,
    reason = '',
    previous: any = null,
    next: any = null
  ) {
    this.db
      .prepare(
        'INSERT INTO attendance_audit_v5(event_id,session_id,user_id,actor_id,action,reason,previous,next,at) VALUES(?,?,?,?,?,?,?,?,?)'
      )
      .run(event, session, user, actor, action, reason, previous, next, new Date().toISOString())
  }

  private expireStaleWindows(eventId?: string) {
    const now = Date.now()
    const expired = eventId
      ? this.db
          .prepare(
            "SELECT w.id, w.session_id FROM attendance_windows_v5 w JOIN event_sessions_v5 s ON s.id=w.session_id WHERE s.event_id=? AND w.status='OPEN' AND w.ends_at<=?"
          )
          .all(eventId, now)
      : this.db
          .prepare("SELECT id, session_id FROM attendance_windows_v5 WHERE status='OPEN' AND ends_at<=?")
          .all(now)
    for (const w of expired) {
      this.db.prepare("UPDATE attendance_windows_v5 SET status='EXPIRED' WHERE id=?").run(w.id)
      this.db.prepare('DELETE FROM attendance_tokens_v5 WHERE window_id=?').run(w.id)
    }
  }

  configure(event: string, count: number, actor: string) {
    this.event(event)
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      throw new AttendanceError('تعداد جلسات باید بین ۱ و ۱۰۰ باشد.')
    }
    return this.tx(() => {
      const insert = this.db.prepare('INSERT OR IGNORE INTO event_sessions_v5 VALUES(?,?,?,?,?,?)')
      for (let n = 1; n <= count; n++) {
        insert.run(crypto.randomUUID(), event, n, `جلسه ${n}`, 'PLANNED', 1)
      }
      // Restore previously archived empty sessions within the new range
      this.db
        .prepare("UPDATE event_sessions_v5 SET status='PLANNED' WHERE event_id=? AND number<=? AND status='ARCHIVED'")
        .run(event, count)

      // Safely archive extra PLANNED sessions that have zero attendance records (never delete history!)
      const extraSessions = this.db
        .prepare('SELECT id, number, status FROM event_sessions_v5 WHERE event_id=? AND number>?')
        .all(event, count)
      for (const s of extraSessions) {
        const recordCount = Number(
          this.db.prepare('SELECT COUNT(*) AS count FROM attendance_records_v5 WHERE session_id=?').get(s.id)?.count || 0
        )
        if (s.status === 'PLANNED' && recordCount === 0) {
          this.db.prepare("UPDATE event_sessions_v5 SET status='ARCHIVED' WHERE id=?").run(s.id)
        }
      }

      this.audit(event, null, null, actor, 'CONFIGURE_SESSIONS', `تنظیم ${count} جلسه`, null, String(count))
      return this.sessions(event)
    })
  }

  sessions(event: string, includeArchived = false) {
    if (includeArchived) {
      return this.db.prepare('SELECT * FROM event_sessions_v5 WHERE event_id=? ORDER BY number').all(event)
    }
    return this.db
      .prepare(
        "SELECT s.* FROM event_sessions_v5 s WHERE s.event_id=? AND (s.status!='ARCHIVED' OR EXISTS (SELECT 1 FROM attendance_records_v5 r WHERE r.session_id=s.id)) ORDER BY s.number"
      )
      .all(event)
  }

  renameSession(id: string, title: string, actor: string) {
    const s = this.session(id)
    const cleaned = String(title || '').trim()
    if (cleaned.length < 2 || cleaned.length > 120) {
      throw new AttendanceError('عنوان جلسه باید بین ۲ تا ۱۲۰ نویسه باشد.')
    }
    return this.tx(() => {
      this.db.prepare('UPDATE event_sessions_v5 SET title=? WHERE id=?').run(cleaned, id)
      this.audit(s.event_id, id, null, actor, 'RENAME_SESSION', 'تغییر عنوان جلسه', s.title, cleaned)
      return this.db.prepare('SELECT * FROM event_sessions_v5 WHERE id=?').get(id)
    })
  }

  open(id: string, actor: string, mode = 'DYNAMIC', durationMinutes?: number) {
    const s = this.session(id)
    if (!['DYNAMIC', 'STATIC', 'ONLINE_LINK'].includes(mode) || ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(s.status)) {
      throw new AttendanceError('جلسه یا حالت ثبت حضور معتبر نیست.')
    }
    const mins = durationMinutes === undefined ? this.defaultWindowMinutes : Number(durationMinutes)
    if (!Number.isInteger(mins) || mins < 5 || mins > this.maxWindowMinutes) {
      throw new AttendanceError(
        `مدت پنجره حضور باید بین ۵ دقیقه تا ${Math.floor(this.maxWindowMinutes / 60)} ساعت (${this.maxWindowMinutes} دقیقه) باشد.`
      )
    }
    return this.tx(() => {
      this.db
        .prepare("UPDATE attendance_windows_v5 SET status='CLOSED' WHERE session_id=? AND status='OPEN'")
        .run(id)
      const window = crypto.randomUUID()
      const endsAt = Date.now() + mins * 60000
      this.db
        .prepare('INSERT INTO attendance_windows_v5 VALUES(?,?,?,?,?)')
        .run(window, id, 'OPEN', mode, endsAt)
      this.db.prepare("UPDATE event_sessions_v5 SET status='OPEN' WHERE id=?").run(id)
      this.audit(s.event_id, id, null, actor, 'OPEN', `مدت پنجره ${mins} دقیقه (${mode})`, s.status, 'OPEN')
      return window
    })
  }

  rotate(window: string, actor: string) {
    const w = this.db.prepare('SELECT * FROM attendance_windows_v5 WHERE id=?').get(window)
    if (!w || w.status !== 'OPEN') throw new AttendanceError('پنجره حضور بسته است.')
    if (w.ends_at <= Date.now()) {
      this.tx(() => {
        this.db.prepare("UPDATE attendance_windows_v5 SET status='EXPIRED' WHERE id=?").run(window)
        this.db.prepare('DELETE FROM attendance_tokens_v5 WHERE window_id=?').run(window)
      })
      throw new AttendanceError('پنجره حضور منقضی شده است.')
    }
    const s = this.session(w.session_id)
    return this.tx(() => {
      const token = crypto.randomBytes(32).toString('base64url')
      const expires =
        w.mode === 'ONLINE_LINK'
          ? w.ends_at
          : Math.min(
              w.ends_at,
              Date.now() + (w.mode === 'DYNAMIC' ? this.rotationMs + this.graceMs : this.staticMs)
            )
      this.db.prepare('DELETE FROM attendance_tokens_v5 WHERE expires<?').run(Date.now())
      if (w.mode === 'STATIC' || w.mode === 'ONLINE_LINK') {
        this.db.prepare('DELETE FROM attendance_tokens_v5 WHERE window_id=?').run(window)
      }
      this.db.prepare('INSERT INTO attendance_tokens_v5 VALUES(?,?,?)').run(digestToken(token), window, expires)
      const checkedInCount = Number(
        this.db
          .prepare("SELECT COUNT(*) AS count FROM attendance_records_v5 WHERE session_id=? AND status='PRESENT'")
          .get(s.id)?.count || 0
      )
      this.audit(s.event_id, s.id, null, actor, 'ISSUE_TOKEN')
      return {
        token,
        expires,
        windowEndsAt: w.ends_at,
        checkedInCount,
        refreshMs: this.rotationMs,
        mode: w.mode,
        windowId: window,
        sessionId: s.id,
        eventTitle: this.event(s.event_id).title,
        sessionTitle: s.title,
      }
    })
  }

  close(id: string, actor: string, status = 'CLOSED') {
    const w = this.db.prepare('SELECT * FROM attendance_windows_v5 WHERE id=?').get(id)
    if (!w) throw new AttendanceError('پنجره یافت نشد.', 404)
    const s = this.session(w.session_id)
    this.tx(() => {
      this.db.prepare('UPDATE attendance_windows_v5 SET status=? WHERE id=?').run(status, id)
      this.db.prepare('DELETE FROM attendance_tokens_v5 WHERE window_id=?').run(id)
      this.audit(s.event_id, s.id, null, actor, status)
    })
  }

  mark(session: string, user: string, actor: string, status = 'PRESENT', method = 'MANUAL', reason = '') {
    const s = this.session(session)
    if (method === 'MANUAL' && ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(s.status)) {
      throw new AttendanceError('جلسه نهایی شده است؛ از اصلاح با دلیل استفاده کنید.')
    }
    if (!this.eligible(s.event_id, user, session)) {
      throw new AttendanceError('ثبت‌نام تأییدشده این جلسه لازم است.', 403)
    }
    if (!['PRESENT', 'ABSENT', 'EXCUSED'].includes(status)) {
      throw new AttendanceError('وضعیت نامعتبر است.')
    }
    const old = this.db
      .prepare('SELECT * FROM attendance_records_v5 WHERE session_id=? AND user_id=?')
      .get(session, user)
    if (old && method !== 'CORRECTION') return { status: 'already_checked_in', at: old.at }
    if (method === 'CORRECTION' && !reason.trim()) throw new AttendanceError('دلیل اصلاح لازم است.')
    const at = new Date().toISOString()
    this.db
      .prepare(
        'INSERT INTO attendance_records_v5 VALUES(?,?,?,?,?,?) ON CONFLICT(session_id,user_id) DO UPDATE SET status=excluded.status,method=excluded.method,actor_id=excluded.actor_id'
      )
      .run(session, user, status, method, at, actor)
    this.audit(s.event_id, session, user, actor, method, reason, old?.status || null, status)
    return { status: 'checked_in', at }
  }

  bulkMark(
    session: string,
    status: 'PRESENT' | 'ABSENT',
    actor: string,
    actorRole: string,
    reason = ''
  ) {
    const s = this.session(session)
    if (!['PRESENT', 'ABSENT'].includes(status)) {
      throw new AttendanceError('وضعیت گروهی فقط می‌تواند حاضر (PRESENT) یا غایب (ABSENT) باشد.')
    }
    const isFinalized = ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(s.status)
    if (isFinalized && actorRole !== 'superadmin') {
      throw new AttendanceError('این جلسه نهایی شده است؛ تغییر گروهی فقط با دسترسی مدیر کل امکان‌پذیر است.', 403)
    }
    const cleanReason =
      String(reason || '').trim().slice(0, 300) ||
      (status === 'PRESENT' ? 'ثبت گروهی حضور همه شرکت‌کنندگان' : 'ثبت گروهی غیبت همه شرکت‌کنندگان')
    const db = this.readDb()
    const participantIds = Array.from(
      new Set<string>(
        (db.orders || [])
          .filter((o: any) => o.serviceId === s.event_id && ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status) && o.userId)
          .map((o: any) => String(o.userId))
      )
    ).filter((uid) => (db.users || []).some((u: any) => u.id === uid))

    if (!participantIds.length) {
      return { updated: 0, total: 0, status }
    }

    const method = isFinalized ? 'CORRECTION' : 'MANUAL'
    const at = new Date().toISOString()

    return this.tx(() => {
      let updated = 0
      const upsert = this.db.prepare(
        'INSERT INTO attendance_records_v5 VALUES(?,?,?,?,?,?) ON CONFLICT(session_id,user_id) DO UPDATE SET status=excluded.status,method=excluded.method,at=excluded.at,actor_id=excluded.actor_id'
      )
      for (const userId of participantIds) {
        const old = this.db
          .prepare('SELECT status FROM attendance_records_v5 WHERE session_id=? AND user_id=?')
          .get(session, userId)
        if (old?.status === status) continue
        upsert.run(session, userId, status, method, at, actor)
        updated++
      }
      this.audit(
        s.event_id,
        session,
        null,
        actor,
        status === 'PRESENT' ? 'BULK_PRESENT' : 'BULK_ABSENT',
        `${cleanReason} (${updated} نفر به‌روزرسانی شد از ${participantIds.length} نفر)`,
        null,
        status
      )
      return { updated, total: participantIds.length, status }
    })
  }

  previewToken(token: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return { valid: false, reason: 'لینک یا کد حضور معتبر نیست.' }
    }
    const t = this.db
      .prepare(
        'SELECT w.*,t.expires FROM attendance_tokens_v5 t JOIN attendance_windows_v5 w ON w.id=t.window_id WHERE t.hash=?'
      )
      .get(digestToken(token))
    if (!t || t.status !== 'OPEN') {
      return { valid: false, reason: 'این لینک یا کد حضور بسته شده یا منقضی است.' }
    }
    if (t.ends_at <= Date.now() || t.expires <= Date.now()) {
      return { valid: false, reason: 'مهلت زمانی ثبت حضور برای این کد به پایان رسیده است.' }
    }
    const s = this.session(t.session_id)
    if (s.status !== 'OPEN') {
      return { valid: false, reason: 'پنجره حضور این جلسه در حال حاضر باز نیست.' }
    }
    const ev = this.event(s.event_id)
    return {
      valid: true,
      eventTitle: ev.title,
      sessionTitle: s.title,
      sessionNumber: s.number,
      mode: t.mode,
      windowEndsAt: t.ends_at,
    }
  }

  check(token: string, user: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AttendanceError('کد QR معتبر نیست یا منقضی شده است.')
    let expiredWindowId: string | null = null
    try {
      return this.tx(() => {
        const t = this.db
          .prepare(
            'SELECT w.*,t.expires FROM attendance_tokens_v5 t JOIN attendance_windows_v5 w ON w.id=t.window_id WHERE t.hash=?'
          )
          .get(digestToken(token))
        if (!t || t.status !== 'OPEN') {
          throw new AttendanceError('کد QR منقضی شده یا حضور بسته است.')
        }
        if (t.ends_at <= Date.now()) {
          expiredWindowId = t.id
          throw new AttendanceError('پنجره حضور این جلسه منقضی شده است.')
        }
        if (t.expires <= Date.now()) {
          throw new AttendanceError('کد QR منقضی شده است؛ لطفاً کد جدید را اسکن کنید.')
        }
        const s = this.session(t.session_id)
        if (s.status !== 'OPEN') throw new AttendanceError('حضور این جلسه باز نیست.')
        return this.mark(t.session_id, user, user, 'PRESENT', 'QR')
      })
    } catch (err) {
      if (expiredWindowId) {
        this.tx(() => {
          this.db.prepare("UPDATE attendance_windows_v5 SET status='EXPIRED' WHERE id=?").run(expiredWindowId)
          this.db.prepare('DELETE FROM attendance_tokens_v5 WHERE window_id=?').run(expiredWindowId)
        })
      }
      throw err
    }
  }

  auditHistory(eventId: string, limit = 100) {
    this.event(eventId)
    const safeLimit = Math.min(250, Math.max(1, Math.floor(Number(limit) || 100)))
    const db = this.readDb()
    const users = new Map<string, any>((db.users || []).map((u: any) => [u.id, u]))
    const sessions = new Map<string, any>(this.sessions(eventId, true).map((s: any) => [s.id, s]))
    return this.db
      .prepare('SELECT * FROM attendance_audit_v5 WHERE event_id=? ORDER BY id DESC LIMIT ?')
      .all(eventId, safeLimit)
      .map((entry: any) => ({
        ...entry,
        actorName: users.get(entry.actor_id)?.name || entry.actor_id,
        userName: entry.user_id ? users.get(entry.user_id)?.name || entry.user_id : null,
        sessionTitle: entry.session_id ? sessions.get(entry.session_id)?.title || entry.session_id : null,
      }))
  }

  report(event: string, query: any = {}) {
    this.event(event)
    this.expireStaleWindows(event)
    const rawSessions = this.sessions(event)
    const sessions = rawSessions.map((s: any) => {
      const win = this.db
        .prepare("SELECT id, mode, ends_at FROM attendance_windows_v5 WHERE session_id=? AND status='OPEN'")
        .get(s.id)
      const presentCount = Number(
        this.db
          .prepare("SELECT COUNT(*) AS count FROM attendance_records_v5 WHERE session_id=? AND status='PRESENT'")
          .get(s.id)?.count || 0
      )
      return {
        ...s,
        presentCount,
        activeWindow: win
          ? { id: win.id, mode: win.mode, endsAt: win.ends_at, checkedInCount: presentCount }
          : null,
      }
    })
    const policy =
      this.db.prepare('SELECT * FROM attendance_policy_v5 WHERE event_id=?').get(event) || {
        allowed: 0,
        excused_counts: 1,
      }
    const completed = sessions.filter((s: any) => s.required && s.status === 'COMPLETED')
    const final =
      sessions.some((s: any) => s.required && s.status !== 'CANCELLED' && s.status !== 'ARCHIVED') &&
      sessions
        .filter((s: any) => s.required && s.status !== 'CANCELLED' && s.status !== 'ARCHIVED')
        .every((s: any) => s.status === 'COMPLETED')
    const db = this.readDb()
    const ids = new Set(
      db.orders
        .filter((o: any) => o.serviceId === event && ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status))
        .map((o: any) => o.userId)
    )
    let rows = db.users
      .filter((u: any) => ids.has(u.id))
      .map((u: any) => {
        const marks = this.db
          .prepare(
            "SELECT r.* FROM attendance_records_v5 r JOIN event_sessions_v5 s ON s.id=r.session_id WHERE s.event_id=? AND s.status!='CANCELLED' AND r.user_id=?"
          )
          .all(event, u.id)
        const present = marks.filter((m: any) => m.status === 'PRESENT').length
        const excused = marks.filter((m: any) => m.status === 'EXCUSED').length
        const absent = completed.filter((s: any) => {
          const m = marks.find((m: any) => m.session_id === s.id)
          return !m || m.status === 'ABSENT' || (m.status === 'EXCUSED' && policy.excused_counts)
        }).length
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          marks,
          present,
          excused,
          absent,
          remaining: policy.allowed - absent,
          certificate: final
            ? absent <= policy.allowed
              ? 'ELIGIBLE'
              : 'INELIGIBLE'
            : absent > policy.allowed
              ? 'AT_RISK'
              : 'PENDING',
        }
      })
    const summary = {
      participants: rows.length,
      present: rows.reduce((n: number, r: any) => n + r.present, 0),
      atRisk: rows.filter((r: any) => r.certificate === 'AT_RISK').length,
      eligible: final ? rows.filter((r: any) => r.certificate === 'ELIGIBLE').length : null,
      final,
    }
    if (query.search) {
      const search = String(query.search).toLowerCase()
      rows = rows.filter((r: any) => (r.name + ' ' + r.email).toLowerCase().includes(search))
    }
    if (query.filter) rows = rows.filter((r: any) => r.certificate === query.filter)
    rows.sort((a: any, b: any) =>
      query.sort === 'attendance' ? b.present - a.present : a.name.localeCompare(b.name)
    )
    const total = rows.length
    const page = Math.max(1, Math.floor(Number(query.page) || 1))
    return {
      sessions,
      policy,
      summary,
      total,
      page,
      rows: rows.slice((page - 1) * 25, page * 25),
      windowConfig: {
        defaultMinutes: this.defaultWindowMinutes,
        maxMinutes: this.maxWindowMinutes,
        rotationSeconds: Math.round(this.rotationMs / 1000),
      },
    }
  }

  userRecords(userId: string) {
    const db = this.readDb()
    const courses = new Map<string, any>((db.courses || []).map((c: any) => [String(c.id), c]))
    const rows = this.db
      .prepare(
        `SELECT r.session_id, r.status, r.method, r.at, r.actor_id, s.event_id, s.number, s.title
         FROM attendance_records_v5 r
         JOIN event_sessions_v5 s ON s.id = r.session_id
         WHERE r.user_id = ? AND s.status != 'CANCELLED'
         ORDER BY r.at DESC`
      )
      .all(userId)
    const statusMap: Record<string, string> = {
      PRESENT: 'present',
      EXCUSED: 'excused',
      ABSENT: 'absent',
    }
    const methodLabel: Record<string, string> = {
      QR: 'ثبت خودکار با کد QR / لینک آنلاین',
      MANUAL: 'ثبت توسط برگزارکننده',
      CORRECTION: 'اصلاح ثبت‌شده توسط مدیر کل',
    }
    return rows.map((row: any) => {
      const course = courses.get(String(row.event_id))
      return {
        id: `v5-${row.session_id}-${userId}`,
        eventId: row.event_id,
        courseId: row.event_id,
        eventTitle: course?.title || 'رویداد آموزشی بایونوا',
        sessionId: row.session_id,
        sessionNumber: row.number,
        sessionTitle: row.title,
        status: statusMap[row.status] || 'absent',
        markedAt: row.at,
        markedBy: methodLabel[row.method] || 'سامانه حضور و غیاب',
        notes: row.title ? `${row.title} · ${methodLabel[row.method] || ''}`.trim() : methodLabel[row.method] || '',
      }
    })
  }
}

export function registerAttendanceV5(app: any, { store, getAuthUser, rateLimiter }: any) {
  app.get('/api/admin/events/:id/attendance-export', (r: any, res: any) => {
    if (!canAdmin(getAuthUser(r), 'events')) return res.sendStatus(403)
    try {
      const report = store.report(r.params.id, { ...r.query, page: 1 })
      const rows: any[] = []
      for (let page = 1; page <= Math.max(1, Math.ceil(report.total / 25)); page++) {
        rows.push(...store.report(r.params.id, { ...r.query, page }).rows)
      }
      const cell = (v: any) => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"'
      const records = [
        ['Name', 'Email', 'Present', 'Absences', 'Certificate', 'Allowed absences', ...report.sessions.map((s: any) => s.title)],
        ...rows.map((u: any) => [
          u.name,
          u.email,
          u.present,
          u.absent,
          u.certificate,
          report.policy.allowed,
          ...report.sessions.map((s: any) => u.marks.find((m: any) => m.session_id === s.id)?.status || 'UNMARKED'),
        ]),
      ]
      res
        .set({
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="attendance.csv"',
          'Cache-Control': 'no-store',
        })
        .send('\uFEFF' + records.map((r) => r.map(cell).join(',')).join('\r\n'))
    } catch {
      res.status(400).json({ error: 'دریافت گزارش ناموفق بود.' })
    }
  })

  const host = (req: any, res: any, next: any) => {
    if (process.env.ATTENDANCE_QR_ENABLED === 'false') return res.sendStatus(410)
    const u = getAuthUser(req)
    if (!canAdmin(u, 'events')) return res.sendStatus(403)
    req.user = u
    next()
  }
  const action = (fn: any) => (req: any, res: any) => {
    try {
      res.set('Cache-Control', 'no-store')
      res.json(fn(req))
    } catch (e: any) {
      res
        .status(e instanceof AttendanceError ? e.status : 500)
        .json({ error: e instanceof AttendanceError ? e.message : 'عملیات حضور انجام نشد.' })
    }
  }

  app.get('/api/admin/events/:id/attendance-v5', host, action((r: any) => store.report(r.params.id, r.query)))
  app.get(
    '/api/admin/events/:id/attendance-audit',
    host,
    action((r: any) => ({ items: store.auditHistory(r.params.id, r.query.limit) }))
  )
  app.post(
    '/api/admin/events/:id/sessions-v5',
    host,
    action((r: any) => store.configure(r.params.id, Number(r.body.count), r.user.id))
  )
  app.put(
    '/api/admin/events/:id/attendance-policy',
    host,
    action((r: any) => {
      store.event(r.params.id)
      if (
        !Number.isInteger(r.body.allowed) ||
        r.body.allowed < 0 ||
        r.body.allowed > 100 ||
        typeof r.body.excusedCounts !== 'boolean'
      ) {
        throw new AttendanceError('سیاست غیبت نامعتبر است.')
      }
      store.tx(() => {
        const old = store.db.prepare('SELECT * FROM attendance_policy_v5 WHERE event_id=?').get(r.params.id)
        store.db
          .prepare('INSERT OR REPLACE INTO attendance_policy_v5 VALUES(?,?,?)')
          .run(r.params.id, r.body.allowed, +r.body.excusedCounts)
        store.audit(
          r.params.id,
          null,
          null,
          r.user.id,
          'POLICY',
          'policy update',
          JSON.stringify(old || {}),
          JSON.stringify(r.body)
        )
      })
      return { success: true }
    })
  )
  app.post(
    '/api/admin/attendance-v5/:id/open',
    host,
    action((r: any) => {
      const durationMinutes =
        r.body.durationMinutes !== undefined && r.body.durationMinutes !== null && r.body.durationMinutes !== ''
          ? Number(r.body.durationMinutes)
          : undefined
      const id = store.open(r.params.id, r.user.id, r.body.mode || 'DYNAMIC', durationMinutes)
      return store.rotate(id, r.user.id)
    })
  )
  app.post('/api/admin/attendance-v5/:id/rotate', host, action((r: any) => store.rotate(r.params.id, r.user.id)))
  app.post(
    '/api/admin/attendance-v5/:id/close',
    host,
    action((r: any) => {
      store.close(r.params.id, r.user.id, r.body.revoke ? 'REVOKED' : 'CLOSED')
      return { success: true }
    })
  )
  app.patch(
    '/api/admin/attendance-v5/:id/title',
    host,
    action((r: any) => store.renameSession(r.params.id, String(r.body.title || ''), r.user.id))
  )
  app.patch(
    '/api/admin/attendance-v5/:id/status',
    host,
    action((r: any) => {
      const s = store.session(r.params.id)
      if (!['PLANNED', 'COMPLETED', 'CANCELLED'].includes(r.body.status) || !String(r.body.reason || '').trim()) {
        throw new AttendanceError('وضعیت و دلیل لازم است.')
      }
      store.tx(() => {
        const windows = store.db
          .prepare("SELECT id FROM attendance_windows_v5 WHERE session_id=? AND status='OPEN'")
          .all(s.id)
        for (const w of windows) {
          store.db.prepare("UPDATE attendance_windows_v5 SET status='CLOSED' WHERE id=?").run(w.id)
          store.db.prepare('DELETE FROM attendance_tokens_v5 WHERE window_id=?').run(w.id)
        }
        store.db.prepare('UPDATE event_sessions_v5 SET status=? WHERE id=?').run(r.body.status, s.id)
        store.audit(s.event_id, s.id, null, r.user.id, 'SESSION_STATUS', r.body.reason, s.status, r.body.status)
      })
      return { success: true }
    })
  )
  app.post(
    '/api/admin/attendance-v5/:id/manual',
    host,
    action((r: any) => {
      const status = r.body.status ? String(r.body.status) : 'PRESENT'
      return store.tx(() => store.mark(r.params.id, String(r.body.userId), r.user.id, status, 'MANUAL'))
    })
  )
  app.patch(
    '/api/admin/attendance-v5/:id/correct',
    host,
    action((r: any) => {
      if (r.user.role !== 'superadmin' || r.body.confirm !== true) {
        throw new AttendanceError('اصلاح با تأیید مدیرکل انجام می‌شود.', 403)
      }
      return store.tx(() =>
        store.mark(
          r.params.id,
          String(r.body.userId),
          r.user.id,
          r.body.status,
          'CORRECTION',
          String(r.body.reason || '')
        )
      )
    })
  )
  app.post(
    '/api/admin/attendance-v5/:id/bulk',
    host,
    action((r: any) =>
      store.bulkMark(
        r.params.id,
        r.body.status === 'ABSENT' ? 'ABSENT' : 'PRESENT',
        r.user.id,
        r.user.role,
        String(r.body.reason || '')
      )
    )
  )
  app.get(
    '/api/attendance/preview',
    rateLimiter('attendance-probes', 1000, 60000),
    action((r: any) => store.previewToken(String(r.query.token || '')))
  )
  app.post(
    '/api/attendance/check-in',
    (req: any, res: any, next: any) => {
      if (process.env.ATTENDANCE_QR_ENABLED === 'false') return res.sendStatus(410)
      const u = getAuthUser(req)
      if (!u) return res.sendStatus(401)
      req.user = u
      next()
    },
    rateLimiter('attendance-probes', 1000, 60000),
    action((r: any) => store.check(String(r.body.token || ''), r.user.id))
  )
}
