import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle
} from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { MODERATION_STATUS_LABELS, type ModerationStatus } from '@/lib/servicesCenter'

interface ModerationRequestItem {
  id: string
  requestId: string
  trackingCode: string
  title: string
  description: string
  serviceId: string
  serviceTitle: string
  userId: string
  userName: string
  userEmail: string
  userPhone: string
  workflowStatus: string
  workflowStatusLabel: string
  moderationStatus: ModerationStatus
  moderationNote: string
  moderatedByName: string
  moderatedAt: string | null
  filesCount: number
  commentsCount: number
  createdAt: string
  updatedAt: string
}

interface ModerationFileItem {
  id: string
  requestId: string
  trackingCode: string
  serviceTitle: string
  requestTitle: string
  originalName: string
  mimeType: string
  sizeBytes: number
  purpose: string
  uploadedByName: string
  uploadedByUserId: string
  moderationStatus: ModerationStatus
  moderationNote: string
  moderatedByName: string
  moderatedAt: string | null
  createdAt: string
}

interface ModerationCommentItem {
  id: string
  requestId: string
  trackingCode: string
  serviceTitle: string
  requestTitle: string
  senderId: string
  senderName: string
  body: string
  fileIds: string[]
  moderationStatus: ModerationStatus
  moderationNote: string
  moderatedByName: string
  moderatedAt: string | null
  createdAt: string
}

interface ModerationQueueResponse {
  requests: ModerationRequestItem[]
  files: ModerationFileItem[]
  comments: ModerationCommentItem[]
  counts: {
    pendingRequests: number
    pendingFiles: number
    pendingComments: number
    totalPending: number
  }
}

type ModerationKindFilter = 'all' | 'requests' | 'files' | 'comments'
type ModerationStatusFilter = 'pending' | 'all' | 'revision_requested' | 'approved' | 'rejected'
type ModerationAction = 'approve' | 'reject' | 'request_revision'

const PURPOSE_LABELS: Record<string, string> = {
  brief: 'فایل شرح نیاز',
  revision: 'فایل اصلاحیه',
  message: 'پیوست پیام',
  receipt: 'رسید مالی',
  deliverable: 'فایل تحویلی'
}

function fmtSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '۰ بایت'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fa-IR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function statusTone(status: ModerationStatus): string {
  if (status === 'approved') return 'text-emerald-700 dark:text-emerald-400'
  if (status === 'rejected') return 'text-rose-700 dark:text-rose-400'
  if (status === 'revision_requested') return 'text-amber-700 dark:text-amber-400'
  return 'text-sky-700 dark:text-sky-400'
}

export function ServicesCenterModerationModule({
  onOpenRequest,
  onAfterModeration
}: {
  onOpenRequest?: (requestId: string) => void
  onAfterModeration?: () => void
}) {
  const [queue, setQueue] = useState<ModerationQueueResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [kindFilter, setKindFilter] = useState<ModerationKindFilter>('all')
  const [statusFilter, setStatusFilter] = useState<ModerationStatusFilter>('pending')
  const [search, setSearch] = useState('')
  const [notesByKey, setNotesByKey] = useState<Record<string, string>>({})
  const [busyKey, setBusyKey] = useState('')

  const loadQueue = async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const res = await apiFetch('/api/admin/services-center/moderation-queue')
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'دریافت صف نظارت مرکز خدمات ناموفق بود.')
      setQueue(body)
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری صف نظارت.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void loadQueue()
  }, [])

  const handleModerate = async (
    kind: 'request' | 'file' | 'comment',
    requestId: string,
    itemId: string,
    action: ModerationAction
  ) => {
    const key = `${kind}:${itemId}`
    const note = (notesByKey[key] || '').trim()

    if ((action === 'reject' || action === 'request_revision') && !note) {
      toast.error(
        action === 'reject'
          ? 'لطفاً پیش از رد کردن، دلیل مختصری برای متقاضی بنویسید.'
          : 'لطفاً پیش از درخواست اصلاح، توضیح موارد نیازمند اصلاح را بنویسید.'
      )
      return
    }

    setBusyKey(`${key}:${action}`)
    try {
      let endpoint = `/api/admin/services-center/moderation/requests/${encodeURIComponent(requestId)}`
      if (kind === 'file') {
        endpoint = `/api/admin/services-center/moderation/requests/${encodeURIComponent(requestId)}/files/${encodeURIComponent(itemId)}`
      } else if (kind === 'comment') {
        endpoint = `/api/admin/services-center/moderation/requests/${encodeURIComponent(requestId)}/comments/${encodeURIComponent(itemId)}`
      }

      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت نتیجه نظارت ناموفق بود.')

      const actionLabel =
        action === 'approve'
          ? 'تأیید شد'
          : action === 'reject'
            ? 'رد شد'
            : 'درخواست اصلاح ثبت و به متقاضی اطلاع داده شد'
      toast.success(`عملیات نظارتی با موفقیت انجام شد (${actionLabel}).`)
      setNotesByKey((prev) => ({ ...prev, [key]: '' }))
      await loadQueue(true)
      onAfterModeration?.()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت تصمیم نظارتی.')
    } finally {
      setBusyKey('')
    }
  }

  const handleDownloadFile = async (requestId: string, fileId: string, fileName: string) => {
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(requestId)}/files/${encodeURIComponent(fileId)}/download`
      )
      if (!res.ok) throw new Error('دریافت فایل مجاز نیست.')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در دانلود فایل.')
    }
  }

  const unifiedItems = useMemo(() => {
    if (!queue) return []
    const q = search.trim().toLowerCase()
    const matchStatus = (st: ModerationStatus) => statusFilter === 'all' || st === statusFilter
    const matchQuery = (fields: Array<string | undefined | null>) =>
      !q || fields.some((f) => String(f || '').toLowerCase().includes(q))

    const rows: Array<
      | { kind: 'request'; createdAt: string; item: ModerationRequestItem }
      | { kind: 'file'; createdAt: string; item: ModerationFileItem }
      | { kind: 'comment'; createdAt: string; item: ModerationCommentItem }
    > = []

    if (kindFilter === 'all' || kindFilter === 'requests') {
      for (const r of queue.requests) {
        if (!matchStatus(r.moderationStatus)) continue
        if (!matchQuery([r.trackingCode, r.title, r.serviceTitle, r.userName, r.userEmail, r.description])) continue
        rows.push({ kind: 'request', createdAt: r.createdAt, item: r })
      }
    }

    if (kindFilter === 'all' || kindFilter === 'files') {
      for (const f of queue.files) {
        if (!matchStatus(f.moderationStatus)) continue
        if (!matchQuery([f.trackingCode, f.originalName, f.serviceTitle, f.requestTitle, f.uploadedByName])) continue
        rows.push({ kind: 'file', createdAt: f.createdAt, item: f })
      }
    }

    if (kindFilter === 'all' || kindFilter === 'comments') {
      for (const c of queue.comments) {
        if (!matchStatus(c.moderationStatus)) continue
        if (!matchQuery([c.trackingCode, c.body, c.serviceTitle, c.requestTitle, c.senderName])) continue
        rows.push({ kind: 'comment', createdAt: c.createdAt, item: c })
      }
    }

    return rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  }, [queue, kindFilter, statusFilter, search])

  const counts = queue?.counts || {
    pendingRequests: 0,
    pendingFiles: 0,
    pendingComments: 0,
    totalPending: 0
  }

  return (
    <section className="space-y-5" dir="rtl" aria-label="ماژول نظارت محتوای ارسالی کاربران در مرکز خدمات">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">کل صف در انتظار بررسی</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {counts.totalPending.toLocaleString('fa-IR')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">مجموع درخواست، فایل و دیدگاه</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setKindFilter('requests')
            setStatusFilter('pending')
          }}
          className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-primary/50 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">درخواست‌های خدمت منتظر</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy dark:text-white">
            {counts.pendingRequests.toLocaleString('fa-IR')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">پرونده‌های ثبت‌شده کاربران</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setKindFilter('files')
            setStatusFilter('pending')
          }}
          className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-primary/50 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">فایل‌های ارسالی منتظر</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy dark:text-white">
            {counts.pendingFiles.toLocaleString('fa-IR')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">مدارک، فایل خام و پیوست‌ها</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setKindFilter('comments')
            setStatusFilter('pending')
          }}
          className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-primary/50 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">دیدگاه‌ها و پیام‌های منتظر</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy dark:text-white">
            {counts.pendingComments.toLocaleString('fa-IR')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">پیام‌های ارسالی در پرونده‌ها</p>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-950 p-1 border border-slate-200/80 dark:border-slate-800 text-xs">
            {(
              [
                ['all', `همه محتوا`],
                ['requests', `درخواست‌ها (${(queue?.requests.length || 0).toLocaleString('fa-IR')})`],
                ['files', `فایل‌ها (${(queue?.files.length || 0).toLocaleString('fa-IR')})`],
                ['comments', `دیدگاه‌ها (${(queue?.comments.length || 0).toLocaleString('fa-IR')})`]
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setKindFilter(id)}
                className={`rounded-md px-3 py-1.5 font-bold whitespace-nowrap transition-colors ${
                  kindFilter === id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو بر اساس کد پیگیری، کاربر، فایل یا متن..."
                className="h-9 w-64 max-w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-8 pe-3 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ModerationStatusFilter)}
              aria-label="فیلتر وضعیت نظارت"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value="pending">فقط در انتظار بررسی</option>
              <option value="revision_requested">نیازمند اصلاح</option>
              <option value="approved">تأییدشده</option>
              <option value="rejected">ردشده</option>
              <option value="all">همه وضعیت‌ها</option>
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadQueue(false)}
              disabled={loading}
              className="h-9 gap-1.5 text-xs font-semibold whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>بروزرسانی صف</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Loading / Error / Empty / Moderation Feed */}
      {loading && !queue ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500">
          در حال دریافت صف نظارت مرکز خدمات...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => void loadQueue(false)} className="text-xs">
            تلاش مجدد
          </Button>
        </div>
      ) : unifiedItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            موردی مطابق با فیلتر انتخابی در صف نظارت وجود ندارد
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            برای مشاهده تاریخچه موارد بررسی‌شده، فیلتر وضعیت را روی «همه وضعیت‌ها» قرار دهید.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {unifiedItems.map((entry) => {
            const key = `${entry.kind}:${entry.item.id}`
            const noteValue = notesByKey[key] ?? ''
            const isBusy = busyKey.startsWith(`${key}:`)
            const modStatus = entry.item.moderationStatus

            return (
              <article
                key={key}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                {/* Header Row: Unboxed Clean Metadata */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                        {entry.kind === 'request' && <FolderKanban className="h-3.5 w-3.5 text-primary" />}
                        {entry.kind === 'file' && <FileText className="h-3.5 w-3.5 text-primary" />}
                        {entry.kind === 'comment' && <MessageSquare className="h-3.5 w-3.5 text-primary" />}
                        <span>
                          {entry.kind === 'request'
                            ? 'درخواست خدمت'
                            : entry.kind === 'file'
                              ? 'فایل ارسالی کاربر'
                              : 'دیدگاه / پیام کاربر'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300" dir="ltr">
                        {entry.item.trackingCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.item.serviceTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{fmtDate(entry.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-bold ${statusTone(modStatus)}`}>
                        {MODERATION_STATUS_LABELS[modStatus]}
                      </span>
                    </div>

                    {entry.kind === 'request' && (
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {entry.item.title}
                      </h3>
                    )}
                    {entry.kind === 'file' && (
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                        <span dir="ltr" className="font-mono">
                          {entry.item.originalName}
                        </span>
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          ({fmtSize(entry.item.sizeBytes)} · {PURPOSE_LABELS[entry.item.purpose] || entry.item.purpose})
                        </span>
                      </h3>
                    )}
                    {entry.kind === 'comment' && (
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        پیام از {entry.item.senderName} در پرونده «{entry.item.requestTitle}»
                      </h3>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {entry.kind === 'file' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void handleDownloadFile(
                            entry.item.requestId,
                            entry.item.id,
                            entry.item.originalName
                          )
                        }
                        className="h-8 gap-1.5 text-xs font-semibold whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>دانلود و بررسی فایل</span>
                      </Button>
                    )}

                    {onOpenRequest && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenRequest(entry.item.requestId)}
                        className="h-8 gap-1.5 text-xs font-semibold whitespace-nowrap"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>باز کردن پرونده</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Body Content Preview */}
                <div className="text-xs leading-6 text-slate-700 dark:text-slate-300 space-y-2">
                  {entry.kind === 'request' && (
                    <>
                      <p className="whitespace-pre-line">{entry.item.description || 'شرحی ثبت نشده است.'}</p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                        <span>متقاضی: {entry.item.userName}</span>
                        {entry.item.userPhone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span dir="ltr" className="font-mono">
                              {entry.item.userPhone}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>وضعیت اجرا: {entry.item.workflowStatusLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {entry.item.filesCount.toLocaleString('fa-IR')} فایل ·{' '}
                          {entry.item.commentsCount.toLocaleString('fa-IR')} پیام
                        </span>
                      </div>
                    </>
                  )}

                  {entry.kind === 'file' && (
                    <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
                      <span>ارسال‌کننده: {entry.item.uploadedByName}</span>
                      <span aria-hidden="true">·</span>
                      <span>عنوان پرونده: {entry.item.requestTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-mono text-[11px] text-slate-500">
                        {entry.item.mimeType}
                      </span>
                    </div>
                  )}

                  {entry.kind === 'comment' && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-3.5 whitespace-pre-line text-slate-800 dark:text-slate-200">
                      {entry.item.body}
                    </div>
                  )}

                  {entry.item.moderationNote && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        یادداشت نظارتی قبلی{entry.item.moderatedByName ? ` (${entry.item.moderatedByName})` : ''}:{' '}
                      </span>
                      {entry.item.moderationNote}
                    </div>
                  )}
                </div>

                {/* Moderation Note & Clear Action Bar (Approve / Request Revision / Reject) */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center gap-3">
                  <input
                    type="text"
                    value={noteValue}
                    onChange={(e) =>
                      setNotesByKey((prev) => ({
                        ...prev,
                        [key]: e.target.value
                      }))
                    }
                    placeholder="توضیح نظارتی برای متقاضی (برای «درخواست اصلاح» و «رد کردن» الزامی است)..."
                    className="h-9 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
                  />

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() =>
                        void handleModerate(entry.kind, entry.item.requestId, entry.item.id, 'approve')
                      }
                      className="h-9 px-3.5 gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>تأیید (Approve)</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() =>
                        void handleModerate(entry.kind, entry.item.requestId, entry.item.id, 'request_revision')
                      }
                      className="h-9 px-3.5 gap-1.5 text-xs font-bold border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>درخواست اصلاح (Revision)</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() =>
                        void handleModerate(entry.kind, entry.item.requestId, entry.item.id, 'reject')
                      }
                      className="h-9 px-3.5 gap-1.5 text-xs font-bold border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>رد کردن (Reject)</span>
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
