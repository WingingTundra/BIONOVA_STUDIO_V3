import { useEffect, useState, useCallback } from 'react'
import QRCode from 'qrcode'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useContent } from '@/context/ContentContext'
import { classifyEventLifecycle, sortEventsForCategory } from '@/lib/eventsV5'
import {
  QrCode,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  RefreshCw,
  Edit3,
  Check,
  X,
  ShieldAlert,
  History,
  Settings2,
  Copy,
  AlertTriangle,
  Plus,
  Link2,
  UserCheck,
  UserX,
  MessageSquareText,
} from 'lucide-react'

const statusLabel: Record<string, string> = {
  PLANNED: 'برنامه‌ریزی شده',
  OPEN: 'حضور باز',
  COMPLETED: 'تکمیل شده',
  CANCELLED: 'لغو شده',
  ARCHIVED: 'بایگانی',
}

const statusTone: Record<string, string> = {
  PLANNED: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  COMPLETED: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  ARCHIVED: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
}

const certLabel: Record<string, { text: string; cls: string }> = {
  ELIGIBLE: { text: 'واجد شرایط گواهی', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' },
  INELIGIBLE: { text: 'غیرواجد شرایط', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800' },
  AT_RISK: { text: 'در معرض خطر غیبت', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' },
  PENDING: { text: 'در جریان دوره', cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
}

const markLabel: Record<string, { text: string; cls: string }> = {
  PRESENT: { text: 'حاضر', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800' },
  ABSENT: { text: 'غایب', cls: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
  EXCUSED: { text: 'موجه', cls: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
}

const DURATION_OPTIONS = [
  { minutes: 600, label: '۱۰ ساعت (پیش‌فرض)' },
  { minutes: 360, label: '۶ ساعت' },
  { minutes: 240, label: '۴ ساعت' },
  { minutes: 120, label: '۲ ساعت' },
  { minutes: 60, label: '۱ ساعت' },
  { minutes: 30, label: '۳۰ دقیقه' },
]

function formatDurationLeft(ms: number): string {
  if (ms <= 0) return 'منقضی شده'
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export function AttendanceV5({ eventId: fixedEventId }: { eventId?: string } = {}) {
  const { user } = useAuth()
  const { content } = useContent()
  const courses = content.courses || []

  const sortedCourses = sortEventsForCategory(courses, 'all')
  const [selectedEventId, setSelectedEventId] = useState(fixedEventId || sortedCourses[0]?.id || '')
  const eventId = fixedEventId || selectedEventId

  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('name')
  const [page, setPage] = useState(1)
  const [sessionCount, setSessionCount] = useState(10)
  const [allowedAbsences, setAllowedAbsences] = useState(0)
  const [excusedCounts, setExcusedCounts] = useState(true)

  // QR Controls & Live Window State
  const [qrMode, setQrMode] = useState<'DYNAMIC' | 'STATIC' | 'ONLINE_LINK'>('ONLINE_LINK')
  const [durationMinutes, setDurationMinutes] = useState(600)
  const [activeQr, setActiveQr] = useState<any>(null)
  const [qrSvg, setQrSvg] = useState('')
  const [nowTick, setNowTick] = useState(Date.now())
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedChatText, setCopiedChatText] = useState(false)
  const [bulkDialog, setBulkDialog] = useState<{
    sessionId: string
    sessionTitle: string
    status: 'PRESENT' | 'ABSENT'
  } | null>(null)
  const [bulkBusy, setBulkBusy] = useState(false)

  // Inline Session Actions (zero prompt/confirm!)
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null)
  const [titleDraft, setTitleDraft] = useState('')
  const [statusDialog, setStatusDialog] = useState<{
    sessionId: string
    sessionTitle: string
    targetStatus: 'COMPLETED' | 'CANCELLED' | 'PLANNED'
    reason: string
  } | null>(null)
  const [markDialog, setMarkDialog] = useState<{
    sessionId: string
    sessionTitle: string
    sessionStatus: string
    userId: string
    userName: string
    currentStatus: string | null
    nextStatus: 'PRESENT' | 'ABSENT' | 'EXCUSED'
    reason: string
    confirmCorrection: boolean
    isCorrection: boolean
  } | null>(null)

  // Audit Log drawer
  const [showAudit, setShowAudit] = useState(false)
  const [auditItems, setAuditItems] = useState<any[]>([])
  const [auditLoading, setAuditLoading] = useState(false)

  // Feedback banners
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (fixedEventId) {
      setSelectedEventId(fixedEventId)
    } else if (!selectedEventId && sortedCourses[0]?.id) {
      setSelectedEventId(sortedCourses[0].id)
    }
  }, [fixedEventId, selectedEventId, sortedCourses])

  const loadReport = useCallback(async () => {
    if (!eventId) return
    setLoading(true)
    try {
      const qs = new URLSearchParams({ search, filter, sort, page: String(page) })
      const r = await apiFetch(`/api/admin/events/${eventId}/attendance-v5?${qs}`)
      if (r.ok) {
        const data = await r.json()
        setReport(data)
        if (data.sessions?.length) setSessionCount(data.sessions.length)
        if (data.policy) {
          setAllowedAbsences(Number(data.policy.allowed) || 0)
          setExcusedCounts(Boolean(data.policy.excused_counts))
        }
      } else {
        const err = await r.json().catch(() => ({}))
        setNotice({ type: 'error', text: err.error || 'دریافت گزارش حضور و غیاب ناموفق بود.' })
      }
    } finally {
      setLoading(false)
    }
  }, [eventId, search, filter, sort, page])

  useEffect(() => {
    setActiveQr(null)
    setQrSvg('')
    setShowAudit(false)
    setAuditItems([])
  }, [eventId])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const loadAudit = async () => {
    if (!eventId) return
    setAuditLoading(true)
    try {
      const r = await apiFetch(`/api/admin/events/${eventId}/attendance-audit?limit=100`)
      if (r.ok) {
        const d = await r.json()
        setAuditItems(d.items || [])
      }
    } finally {
      setAuditLoading(false)
    }
  }

  // Render QR SVG when token updates
  useEffect(() => {
    if (!activeQr?.token) {
      setQrSvg('')
      return
    }
    const url = `${location.origin}/attendance/${encodeURIComponent(activeQr.token)}`
    QRCode.toString(url, { type: 'svg', margin: 2, width: 240 })
      .then(setQrSvg)
      .catch(() => setQrSvg(''))
  }, [activeQr?.token])

  // 1-second ticker for countdown displays
  useEffect(() => {
    if (!activeQr) return
    const t = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(t)
  }, [activeQr])

  // Auto-rotate dynamic QR token every refreshMs (30s) inside the open window
  useEffect(() => {
    if (!activeQr || activeQr.mode !== 'DYNAMIC') return
    const timer = setInterval(async () => {
      try {
        const r = await apiFetch(`/api/admin/attendance-v5/${activeQr.windowId}/rotate`, { method: 'POST' })
        if (r.ok) {
          const rotated = await r.json()
          setActiveQr(rotated)
        } else {
          setActiveQr(null)
          loadReport()
        }
      } catch {
        // Keep current state until next tick or manual refresh
      }
    }, Math.max(5000, Number(activeQr.refreshMs) || 30000))
    return () => clearInterval(timer)
  }, [activeQr?.windowId, activeQr?.mode, activeQr?.refreshMs, loadReport])

  const handleConfigureSessions = async () => {
    setNotice(null)
    const r = await apiFetch(`/api/admin/events/${eventId}/sessions-v5`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: sessionCount }),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      setNotice({ type: 'error', text: data.error || 'ثبت تعداد جلسات ناموفق بود.' })
      return
    }
    setNotice({ type: 'success', text: `ساختار ${sessionCount} جلسه با حفظ کامل سوابق ثبت شد.` })
    loadReport()
  }

  const handleSavePolicy = async () => {
    setNotice(null)
    const r = await apiFetch(`/api/admin/events/${eventId}/attendance-policy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allowed: allowedAbsences, excusedCounts }),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      setNotice({ type: 'error', text: data.error || 'ذخیره سیاست غیبت ناموفق بود.' })
      return
    }
    setNotice({ type: 'success', text: 'سیاست مجاز غیبت و صدور گواهی ذخیره شد.' })
    loadReport()
  }

  const handleOpenQr = async (sessionId: string, overrideMode?: 'DYNAMIC' | 'STATIC' | 'ONLINE_LINK') => {
    setNotice(null)
    const modeToUse = overrideMode || qrMode
    const r = await apiFetch(`/api/admin/attendance-v5/${sessionId}/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: modeToUse, durationMinutes }),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      setNotice({ type: 'error', text: data.error || 'باز کردن پنجره حضور ناموفق بود.' })
      return
    }
    setActiveQr(data)
    setNowTick(Date.now())
    setNotice({
      type: 'success',
      text:
        modeToUse === 'ONLINE_LINK'
          ? `لینک و QR حضور آنلاین «${data.sessionTitle}» آماده اشتراک‌گذاری شد.`
          : `پنجره حضور «${data.sessionTitle}» با موفقیت باز شد.`,
    })
    loadReport()
  }

  const handleBulkMark = async () => {
    if (!bulkDialog) return
    setBulkBusy(true)
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/attendance-v5/${bulkDialog.sessionId}/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: bulkDialog.status }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'ثبت گروهی حضور انجام نشد.' })
        return
      }
      setNotice({
        type: 'success',
        text:
          bulkDialog.status === 'PRESENT'
            ? `همه شرکت‌کنندگان در «${bulkDialog.sessionTitle}» حاضر ثبت شدند (${Number(data.updated || 0).toLocaleString('fa-IR')} مورد به‌روزرسانی).`
            : `همه شرکت‌کنندگان در «${bulkDialog.sessionTitle}» غایب ثبت شدند (${Number(data.updated || 0).toLocaleString('fa-IR')} مورد به‌روزرسانی).`,
      })
      setBulkDialog(null)
      loadReport()
    } finally {
      setBulkBusy(false)
    }
  }

  const copyOnlineChatMessage = async () => {
    if (!activeQr?.token) return
    const url = `${location.origin}/attendance/${encodeURIComponent(activeQr.token)}`
    const message = `لطفاً برای ثبت حضور در «${activeQr.sessionTitle} — ${activeQr.eventTitle}» روی لینک زیر کلیک کنید:\n${url}`
    try {
      await navigator.clipboard.writeText(message)
      setCopiedChatText(true)
      setTimeout(() => setCopiedChatText(false), 2500)
    } catch {
      setNotice({ type: 'error', text: 'کپی پیام انجام نشد.' })
    }
  }

  const handleResumeWindow = async (windowId: string) => {
    setNotice(null)
    const r = await apiFetch(`/api/admin/attendance-v5/${windowId}/rotate`, { method: 'POST' })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      setNotice({ type: 'error', text: data.error || 'نمایش کد QR این جلسه ناموفق بود.' })
      loadReport()
      return
    }
    setActiveQr(data)
    setNowTick(Date.now())
  }

  const handleCloseQr = async (windowId: string, revoke = false) => {
    setNotice(null)
    const r = await apiFetch(`/api/admin/attendance-v5/${windowId}/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revoke }),
    })
    if (r.ok) {
      if (activeQr?.windowId === windowId) setActiveQr(null)
      setNotice({ type: 'success', text: revoke ? 'پنجره حضور ابطال و کدها نامعتبر شدند.' : 'پنجره حضور جلسه بسته شد.' })
      loadReport()
    }
  }

  const handleRenameSession = async (sessionId: string) => {
    if (!titleDraft.trim()) return
    setNotice(null)
    const r = await apiFetch(`/api/admin/attendance-v5/${sessionId}/title`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: titleDraft.trim() }),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      setNotice({ type: 'error', text: data.error || 'تغییر عنوان جلسه ناموفق بود.' })
      return
    }
    setEditingTitleId(null)
    setNotice({ type: 'success', text: 'عنوان جلسه به‌روزرسانی شد.' })
    loadReport()
  }

  const handleSubmitStatusDialog = async () => {
    if (!statusDialog || !statusDialog.reason.trim()) {
      setNotice({ type: 'error', text: 'وارد کردن دلیل تغییر وضعیت جلسه الزامی است.' })
      return
    }
    const r = await apiFetch(`/api/admin/attendance-v5/${statusDialog.sessionId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: statusDialog.targetStatus, reason: statusDialog.reason.trim() }),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      setNotice({ type: 'error', text: data.error || 'تغییر وضعیت جلسه ناموفق بود.' })
      return
    }
    if (activeQr?.sessionId === statusDialog.sessionId) setActiveQr(null)
    setStatusDialog(null)
    setNotice({ type: 'success', text: 'وضعیت جلسه با ثبت دلیل در گزارش ممیزی ذخیره شد.' })
    loadReport()
  }

  const handleSubmitMarkDialog = async () => {
    if (!markDialog) return
    setNotice(null)
    if (markDialog.isCorrection) {
      if (!markDialog.reason.trim() || !markDialog.confirmCorrection) {
        setNotice({ type: 'error', text: 'برای اصلاح ثبت حضور، دلیل اصلاح و تیک تأیید مدیرکل الزامی است.' })
        return
      }
      const r = await apiFetch(`/api/admin/attendance-v5/${markDialog.sessionId}/correct`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: markDialog.userId,
          status: markDialog.nextStatus,
          reason: markDialog.reason.trim(),
          confirm: true,
        }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'اصلاح حضور ناموفق بود.' })
        return
      }
      setMarkDialog(null)
      setNotice({ type: 'success', text: 'وضعیت حضور با ثبت گزارش اصلاح شد.' })
      loadReport()
    } else {
      const r = await apiFetch(`/api/admin/attendance-v5/${markDialog.sessionId}/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: markDialog.userId, status: markDialog.nextStatus }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'ثبت دستی حضور ناموفق بود.' })
        return
      }
      setMarkDialog(null)
      setNotice({ type: 'success', text: 'وضعیت حضور شرکت‌کننده ثبت شد.' })
      loadReport()
    }
  }

  const copyCheckInUrl = () => {
    if (!activeQr?.token) return
    const url = `${location.origin}/attendance/${encodeURIComponent(activeQr.token)}`
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    })
  }

  const tokenRemainingMs = activeQr ? Math.max(0, Number(activeQr.expires) - nowTick) : 0
  const windowRemainingMs = activeQr ? Math.max(0, Number(activeQr.windowEndsAt || activeQr.expires) - nowTick) : 0

  return (
    <div className="space-y-6" dir="rtl">
      {/* Feedback banner */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="rounded p-1 hover:bg-black/5">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Event Selector (when standalone) + Quick KPI Row */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <QrCode className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              حضور و غیاب جلسه‌محور (QR حضوری + لینک حضور آنلاین)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              مدیریت یکپارچه جلسات رویداد (جلسه ۱، ۲، ۳...)، ثبت گروهی همه حاضر/غایب، لینک آنلاین و بررسی خودکار شرط صدور گواهی
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!fixedEventId && (
              <select
                value={eventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value)
                  setPage(1)
                }}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {sortedCourses.map((c) => {
                  const cat = classifyEventLifecycle(c)
                  const badge =
                    cat === 'ongoing' ? '● در حال برگزاری' : cat === 'upcoming' ? 'پیش‌رو' : cat === 'completed' ? 'برگزار شده' : ''
                  return (
                    <option key={c.id} value={c.id}>
                      {c.title} {badge ? `(${badge})` : ''}
                    </option>
                  )
                })}
              </select>
            )}

            <button
              onClick={() => {
                const next = !showAudit
                setShowAudit(next)
                if (next) loadAudit()
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <History className="h-4 w-4" />
              تاریخچه تغییرات
            </button>

            {eventId && (
              <a
                href={`/api/admin/events/${eventId}/attendance-export?search=${encodeURIComponent(search)}&filter=${encodeURIComponent(filter)}&sort=${encodeURIComponent(sort)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70"
              >
                <Download className="h-4 w-4" />
                خروجی CSV
              </a>
            )}
          </div>
        </div>

        {/* Configuration Bar: Sessions & Absence Policy */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3 border border-slate-200/80 dark:border-slate-800">
            <Settings2 className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">تعداد جلسات رویداد:</span>
            <input
              type="number"
              min={1}
              max={100}
              value={sessionCount}
              onChange={(e) => setSessionCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
              className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-bold text-center font-mono tabular-nums"
            />
            <button
              onClick={handleConfigureSessions}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-primary px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
            >
              ذخیره ساختار جلسات
            </button>
            <button
              type="button"
              onClick={async () => {
                const nextCount = Math.min(100, (report?.sessions?.length || 0) + 1)
                setSessionCount(nextCount)
                const r = await apiFetch(`/api/admin/events/${eventId}/sessions-v5`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ count: nextCount }),
                })
                if (r.ok) {
                  setNotice({ type: 'success', text: `جلسه ${nextCount.toLocaleString('fa-IR')} به این رویداد اضافه و متصل شد.` })
                  loadReport()
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary dark:text-violet-300 hover:bg-primary/20"
            >
              <Plus className="h-3.5 w-3.5" />
              افزودن جلسه {((report?.sessions?.length || 0) + 1).toLocaleString('fa-IR')}
            </button>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 w-full">
              کاهش تعداد جلسات هرگز سوابق حضور ثبت‌شده را حذف نمی‌کند.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">سقف غیبت مجاز برای گواهی:</span>
            <input
              type="number"
              min={0}
              max={100}
              value={allowedAbsences}
              onChange={(e) => setAllowedAbsences(Math.max(0, Number(e.target.value) || 0))}
              className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm font-bold text-center font-mono tabular-nums"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={excusedCounts}
                onChange={(e) => setExcusedCounts(e.target.checked)}
                className="rounded border-slate-300"
              />
              غیبت موجه محاسبه شود
            </label>
            <button
              onClick={handleSavePolicy}
              className="mr-auto rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            >
              ذخیره سیاست
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        {report?.summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">شرکت‌کنندگان تأییدشده</div>
              <div className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums">{report.summary.participants}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-3">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">مجموع حضورهای ثبت‌شده</div>
              <div className="text-xl font-black text-emerald-800 dark:text-emerald-200 mt-1 font-mono tabular-nums">{report.summary.present}</div>
            </div>
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 p-3">
              <div className="text-xs text-amber-800 dark:text-amber-300">در معرض خطر غیبت</div>
              <div className="text-xl font-black text-amber-900 dark:text-amber-200 mt-1 font-mono tabular-nums">{report.summary.atRisk}</div>
            </div>
            <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-3">
              <div className="text-xs text-blue-700 dark:text-blue-300">واجد شرایط گواهی</div>
              <div className="text-xl font-black text-blue-900 dark:text-blue-200 mt-1 font-mono tabular-nums">
                {report.summary.final ? report.summary.eligible : 'پس از اتمام جلسات'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Active QR Code & Online Check-in Link Panel */}
      {activeQr && (
        <div className="rounded-2xl border-2 border-emerald-500/80 bg-emerald-50/70 dark:bg-emerald-950/25 p-5 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-6 items-start">
            <div className="flex flex-col items-center">
              <div
                className="rounded-2xl border border-emerald-200 bg-white p-3 shadow-xs"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 text-center">
                اسکن مستقیم با دوربین موبایل (شرکت‌کنندگان حضوری)
              </p>
            </div>

            <div className="space-y-4 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-white">
                  پنجره حضور فعال است
                </span>
                <span className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {activeQr.mode === 'ONLINE_LINK'
                    ? 'لینک حضور آنلاین (معتبر تا پایان پنجره)'
                    : activeQr.mode === 'DYNAMIC'
                      ? 'کد QR پویا (تغییر هر ۳۰ ثانیه)'
                      : 'کد QR ثابت (۱۵ دقیقه‌ای)'}
                </span>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{activeQr.eventTitle}</div>
                <h4 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{activeQr.sessionTitle}</h4>
              </div>

              {/* Dedicated Online Meeting Check-In Link Box */}
              <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-800 dark:text-sky-300">
                    <Link2 className="h-4 w-4 shrink-0" />
                    لینک مستقیم ثبت حضور برای کاربران آنلاین (گوگل میت، اسکای‌روم، زوم)
                  </span>
                  {activeQr.mode === 'DYNAMIC' && (
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      نکته: در حالت پویا لینک هر ۳۰ ثانیه عوض می‌شود — برای جلسات آنلاین حالت «لینک حضور آنلاین» را انتخاب کنید.
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    readOnly
                    dir="ltr"
                    value={`${location.origin}/attendance/${encodeURIComponent(activeQr.token)}`}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={copyCheckInUrl}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white hover:bg-primary/90 whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedLink ? 'لینک کپی شد!' : 'کپی لینک'}
                    </button>
                    <button
                      type="button"
                      onClick={copyOnlineChatMessage}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200 whitespace-nowrap"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      {copiedChatText ? 'متن چت کپی شد!' : 'کپی متن برای چت جلسه'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-white p-3 dark:border-emerald-800/60 dark:bg-slate-900">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    باقیمانده پنجره حضور
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums" dir="ltr">
                    {formatDurationLeft(windowRemainingMs)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    انقضا:{' '}
                    {new Date(activeQr.windowEndsAt || activeQr.expires).toLocaleTimeString('fa-IR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <RefreshCw className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    اعتبار لینک و کد فعلی
                  </div>
                  <div className="text-lg font-black text-blue-700 dark:text-blue-400 mt-1 font-mono tabular-nums" dir="ltr">
                    {formatDurationLeft(tokenRemainingMs)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeQr.mode === 'ONLINE_LINK'
                      ? 'ثابت تا پایان پنجره جلسه'
                      : activeQr.mode === 'DYNAMIC'
                        ? 'به‌روزرسانی خودکار امن'
                        : 'تمدید دستی'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    حضور ثبت‌شده در این جلسه
                  </div>
                  <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    {activeQr.checkedInCount ?? 0} نفر
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">به‌روزرسانی لحظه‌ای</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={() => handleResumeWindow(activeQr.windowId)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="h-4 w-4" />
                  تولید لینک/کد جدید و به‌روزرسانی
                </button>
                <button
                  onClick={() => handleCloseQr(activeQr.windowId, false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  <XCircle className="h-4 w-4" />
                  بستن فوری پنجره حضور
                </button>
                <button
                  onClick={() => handleCloseQr(activeQr.windowId, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/60"
                >
                  ابطال کامل توکن‌ها
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sessions Grid + QR Window Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            مدیریت جلسات رویداد ({report?.sessions?.length || 0} جلسه)
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">مدت پنجره QR:</label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.minutes} value={opt.minutes}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={qrMode}
              onChange={(e) => setQrMode(e.target.value as 'DYNAMIC' | 'STATIC' | 'ONLINE_LINK')}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="ONLINE_LINK">لینک حضور آنلاین + QR (معتبر تا پایان پنجره)</option>
              <option value="DYNAMIC">کد QR پویا (چرخش ۳۰ ثانیه‌ای — مخصوص حضوری)</option>
              <option value="STATIC">کد QR ثابت (۱۵ دقیقه‌ای)</option>
            </select>
          </div>
        </div>

        {/* Inline Bulk Attendance Confirmation Banner */}
        {bulkDialog && (
          <div className="rounded-xl border-2 border-primary/40 bg-primary/5 dark:bg-primary/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-extrabold text-navy dark:text-white">
                {bulkDialog.status === 'PRESENT'
                  ? `آیا همه شرکت‌کنندگان در «${bulkDialog.sessionTitle}» حاضر ثبت شوند؟`
                  : `آیا همه شرکت‌کنندگان در «${bulkDialog.sessionTitle}» غایب ثبت شوند؟`}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                وضعیت حضور تمام ثبت‌نام‌شدگان تأییدشده برای این جلسه یکجا ثبت و در تاریخچه تغییرات ذخیره می‌شود.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkMark}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  bulkDialog.status === 'PRESENT'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {bulkBusy
                  ? 'در حال ثبت...'
                  : bulkDialog.status === 'PRESENT'
                    ? 'بله، همه حاضر شوند'
                    : 'بله، همه غایب شوند'}
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setBulkDialog(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        {!report?.sessions?.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            هنوز جلسه‌ای برای این رویداد تعریف نشده است. تعداد جلسات را در بالا وارد کرده و دکمه «ذخیره ساختار جلسات» را بزنید.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {report.sessions.map((s: any) => {
              const isEditing = editingTitleId === s.id
              const hasActiveWin = Boolean(s.activeWindow)
              const canBulk =
                (!['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(s.status) || user?.role === 'superadmin') &&
                (report?.summary?.participants || 0) > 0
              return (
                <div
                  key={s.id}
                  className={`rounded-xl border p-4 transition-all ${
                    hasActiveWin
                      ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 ring-1 ring-emerald-200 dark:ring-emerald-900'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            className="w-full rounded-lg border border-emerald-400 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => handleRenameSession(s.id)}
                            className="rounded-lg bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                            title="ذخیره"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingTitleId(null)}
                            className="rounded-lg bg-slate-200 dark:bg-slate-800 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-300"
                            title="انصراف"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 dark:bg-primary text-[11px] font-bold text-white shrink-0 font-mono tabular-nums">
                            {s.number}
                          </span>
                          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{s.title}</span>
                          <button
                            onClick={() => {
                              setEditingTitleId(s.id)
                              setTitleDraft(s.title)
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                            title="تغییر عنوان جلسه"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-bold shrink-0 ${
                        statusTone[s.status] || statusTone.PLANNED
                      }`}
                    >
                      {statusLabel[s.status] || s.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>حاضران ثبت‌شده: <b className="font-mono tabular-nums">{s.presentCount ?? 0}</b> نفر</span>
                    {hasActiveWin && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        باز تا{' '}
                        {new Date(s.activeWindow.endsAt).toLocaleTimeString('fa-IR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>

                  {/* Primary Check-in Controls (QR & Online Link) */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {hasActiveWin ? (
                      <>
                        <button
                          onClick={() => handleResumeWindow(s.activeWindow.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          نمایش QR و لینک فعال
                        </button>
                        <button
                          onClick={() => handleCloseQr(s.activeWindow.id, false)}
                          className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                        >
                          بستن
                        </button>
                      </>
                    ) : (
                      s.status !== 'COMPLETED' &&
                      s.status !== 'CANCELLED' && (
                        <>
                          <button
                            onClick={() => handleOpenQr(s.id, 'DYNAMIC')}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 dark:bg-primary px-2.5 py-1.5 text-xs font-bold text-white hover:opacity-90 whitespace-nowrap"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            QR حضوری
                          </button>
                          <button
                            onClick={() => handleOpenQr(s.id, 'ONLINE_LINK')}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1.5 text-xs font-bold text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 whitespace-nowrap"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            لینک آنلاین
                          </button>
                        </>
                      )
                    )}
                  </div>

                  {/* Quick Bulk Present / Absent + Session Lifecycle Controls */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {canBulk && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setBulkDialog({
                              sessionId: s.id,
                              sessionTitle: s.title,
                              status: 'PRESENT',
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/80 dark:bg-emerald-950/30 px-2 py-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 whitespace-nowrap"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          همه حاضر
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBulkDialog({
                              sessionId: s.id,
                              sessionTitle: s.title,
                              status: 'ABSENT',
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/80 dark:bg-rose-950/30 px-2 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 whitespace-nowrap"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          همه غایب
                        </button>
                      </>
                    )}

                    {s.status !== 'COMPLETED' && s.status !== 'CANCELLED' && (
                      <button
                        onClick={() =>
                          setStatusDialog({
                            sessionId: s.id,
                            sessionTitle: s.title,
                            targetStatus: 'COMPLETED',
                            reason: 'پایان رسمی جلسه و نهایی‌سازی حضور و غیاب',
                          })
                        }
                        className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                      >
                        اتمام
                      </button>
                    )}

                    {s.status !== 'CANCELLED' && (
                      <button
                        onClick={() =>
                          setStatusDialog({
                            sessionId: s.id,
                            sessionTitle: s.title,
                            targetStatus: 'CANCELLED',
                            reason: '',
                          })
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700"
                      >
                        لغو
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Inline Status Confirmation Card */}
      {statusDialog && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-sm font-bold text-amber-950 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              تغییر وضعیت «{statusDialog.sessionTitle}» به{' '}
              {statusDialog.targetStatus === 'COMPLETED' ? 'تکمیل شده' : 'لغو شده'}
            </h5>
            <button onClick={() => setStatusDialog(null)} className="text-slate-500 hover:text-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-amber-900">
            {statusDialog.targetStatus === 'COMPLETED'
              ? 'با تکمیل جلسه، پنجره QR باز بسته می‌شود و وضعیت غیبت شرکت‌کنندگان بدون ثبت حضور در محاسبه گواهی لحاظ می‌گردد.'
              : 'جلسات لغوشده هرگز به عنوان غیبت در محاسبه گواهی شرکت‌کنندگان شمارش نمی‌شوند.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              value={statusDialog.reason}
              onChange={(e) => setStatusDialog({ ...statusDialog, reason: e.target.value })}
              placeholder="دلیل تغییر وضعیت را بنویسید (الزامی)..."
              className="flex-1 min-w-[220px] rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
            />
            <button
              onClick={handleSubmitStatusDialog}
              className="rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800"
            >
              تأیید و ثبت
            </button>
            <button
              onClick={() => setStatusDialog(null)}
              className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900"
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {/* Inline Manual Attendance / Superadmin Correction Card */}
      {markDialog && (
        <div className="rounded-2xl border-2 border-indigo-300 bg-indigo-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
              {markDialog.isCorrection ? <ShieldAlert className="h-4 w-4 text-indigo-600" /> : <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              {markDialog.isCorrection ? 'اصلاح وضعیت حضور (نیازمند تأیید مدیرکل)' : 'ثبت دستی حضور'} — {markDialog.userName} ({markDialog.sessionTitle})
            </h5>
            <button onClick={() => setMarkDialog(null)} className="text-slate-500 hover:text-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={markDialog.nextStatus}
              onChange={(e) => setMarkDialog({ ...markDialog, nextStatus: e.target.value as any })}
              className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value="PRESENT">حاضر (PRESENT)</option>
              <option value="EXCUSED">غیبت موجه (EXCUSED)</option>
              <option value="ABSENT">غایب (ABSENT)</option>
            </select>

            {markDialog.isCorrection && (
              <>
                <input
                  value={markDialog.reason}
                  onChange={(e) => setMarkDialog({ ...markDialog, reason: e.target.value })}
                  placeholder="دلیل اصلاح (الزامی)..."
                  className="flex-1 min-w-[200px] rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs"
                />
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markDialog.confirmCorrection}
                    onChange={(e) => setMarkDialog({ ...markDialog, confirmCorrection: e.target.checked })}
                  />
                  تأیید رسمی مدیرکل برای ثبت در گزارش ممیزی
                </label>
              </>
            )}

            <button
              onClick={handleSubmitMarkDialog}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              ذخیره وضعیت
            </button>
            <button
              onClick={() => setMarkDialog(null)}
              className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-indigo-900"
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {/* Session-by-Session Participant Matrix */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">ماتریس حضور و غیاب شرکت‌کنندگان به تفکیک جلسه</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              برای ثبت دستی روی سلول‌های ثبت‌نشده کلیک کنید. مدیرکل می‌تواند سوابق نهایی‌شده را با ذکر دلیل اصلاح کند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="جستجوی نام یا ایمیل..."
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">همه وضعیت‌های گواهی</option>
              <option value="ELIGIBLE">واجد شرایط گواهی</option>
              <option value="PENDING">در جریان دوره</option>
              <option value="AT_RISK">در معرض خطر</option>
              <option value="INELIGIBLE">غیرواجد شرایط</option>
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="name">مرتب‌سازی: نام</option>
              <option value="attendance">مرتب‌سازی: بیشترین حضور</option>
            </select>
          </div>
        </div>

        {loading && !report ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">در حال بارگذاری اطلاعات حضور و غیاب...</div>
        ) : !report?.rows?.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
            هیچ شرکت‌کننده تأییدشده‌ای مطابق فیلتر فعلی برای این رویداد یافت نشد.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800">
                <tr>
                  <th className="p-3 font-bold sticky right-0 bg-slate-50 dark:bg-slate-950 z-10 min-w-[180px]">شرکت‌کننده</th>
                  <th className="p-3 font-bold text-center">حضور</th>
                  <th className="p-3 font-bold text-center">غیبت</th>
                  <th className="p-3 font-bold text-center">وضعیت گواهی</th>
                  {(report.sessions || []).map((s: any) => (
                    <th key={s.id} className="p-3 font-bold text-center min-w-[96px]">
                      <div className="truncate max-w-[100px] mx-auto" title={s.title}>
                        {s.title}
                      </div>
                      <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                        {statusLabel[s.status] || s.status}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.rows.map((row: any) => {
                  const cert = certLabel[row.certificate] || certLabel.PENDING
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3 sticky right-0 bg-white dark:bg-slate-900 z-10 border-l border-slate-100 dark:border-slate-800">
                        <div className="font-bold text-slate-900 dark:text-white">{row.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{row.email}</div>
                      </td>
                      <td className="p-3 text-center font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{row.present}</td>
                      <td className="p-3 text-center font-bold text-rose-700 dark:text-rose-400 tabular-nums">{row.absent}</td>
                      <td className="p-3 text-center">
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${cert.cls}`}>
                          {cert.text}
                        </span>
                      </td>
                      {(report.sessions || []).map((s: any) => {
                        const m = row.marks.find((item: any) => item.session_id === s.id)
                        const style = m ? markLabel[m.status] : null
                        const isFinalizedOrMarked = Boolean(m) || ['COMPLETED', 'CANCELLED'].includes(s.status)
                        const canClick =
                          s.status !== 'CANCELLED' && (!isFinalizedOrMarked || user?.role === 'superadmin')
                        return (
                          <td key={s.id} className="p-2 text-center">
                            {s.status === 'CANCELLED' ? (
                              <span className="text-[11px] text-slate-400">لغوشده</span>
                            ) : (
                              <button
                                type="button"
                                disabled={!canClick}
                                onClick={() =>
                                  setMarkDialog({
                                    sessionId: s.id,
                                    sessionTitle: s.title,
                                    sessionStatus: s.status,
                                    userId: row.id,
                                    userName: row.name,
                                    currentStatus: m?.status || null,
                                    nextStatus: (m?.status as any) || 'PRESENT',
                                    reason: '',
                                    confirmCorrection: false,
                                    isCorrection: isFinalizedOrMarked,
                                  })
                                }
                                className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                                  style
                                    ? `${style.cls} ${canClick ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}`
                                    : canClick
                                      ? 'border-dashed border-slate-300 bg-white text-slate-500 hover:border-emerald-400 hover:text-emerald-700'
                                      : 'border-slate-200 bg-slate-50 text-slate-400 cursor-default'
                                }`}
                                title={
                                  m
                                    ? user?.role === 'superadmin'
                                      ? 'کلیک برای اصلاح مدیرکل'
                                      : `ثبت‌شده (${m.method})`
                                    : 'کلیک برای ثبت دستی حضور'
                                }
                              >
                                {style ? style.text : 'ثبت نشده'}
                              </button>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {report && report.total > 25 && (
          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <span>
              نمایش صفحه {report.page} از {Math.ceil(report.total / 25)} (مجموع {report.total} نفر)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
              >
                صفحه قبل
              </button>
              <button
                disabled={page >= Math.ceil(report.total / 25)}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
              >
                صفحه بعد
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Audit History Panel */}
      {showAudit && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              تاریخچه عملیات و اصلاحات حضور و غیاب
            </h4>
            <button
              onClick={loadAudit}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              تازه‌سازی
            </button>
          </div>
          {auditLoading ? (
            <div className="py-6 text-center text-xs text-slate-500">در حال بارگذاری گزارش ممیزی...</div>
          ) : !auditItems.length ? (
            <div className="py-6 text-center text-xs text-slate-500">هنوز عملیاتی برای این رویداد ثبت نشده است.</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-72">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b">
                  <tr>
                    <th className="p-2.5">زمان</th>
                    <th className="p-2.5">عملیات</th>
                    <th className="p-2.5">جلسه</th>
                    <th className="p-2.5">شرکت‌کننده</th>
                    <th className="p-2.5">انجام‌دهنده</th>
                    <th className="p-2.5">تغییر / دلیل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditItems.map((entry: any) => (
                    <tr key={entry.id}>
                      <td className="p-2.5 whitespace-nowrap text-slate-500">
                        {new Date(entry.at).toLocaleString('fa-IR')}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] font-bold text-slate-700">{entry.action}</td>
                      <td className="p-2.5">{entry.sessionTitle || '—'}</td>
                      <td className="p-2.5">{entry.userName || '—'}</td>
                      <td className="p-2.5">{entry.actorName || entry.actor_id}</td>
                      <td className="p-2.5 text-slate-600">
                        {entry.previous || entry.next ? `${entry.previous || '—'} ← ${entry.next || '—'}` : ''}
                        {entry.reason ? ` (${entry.reason})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
