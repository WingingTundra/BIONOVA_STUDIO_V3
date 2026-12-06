import { useEffect, useState, useCallback } from 'react'
import { apiFetch } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import type { DeliveryFormat, EventSessionFile, ManagedCourse } from '@/lib/content'
import {
  classifyEventLifecycle,
  deliveryFormatLabelFa,
  eventLifecycleLabelFa,
  formatEventDateFa,
  normalizeDeliveryFormat,
} from '@/lib/eventsV5'
import { AttendanceV5 } from './AttendanceV5'
import { downloadExcelWorkbook } from '@/lib/excelExport'
import {
  ArrowRight,
  Calendar,
  MapPin,
  Video,
  Globe,
  Users,
  QrCode,
  FileText,
  FileSpreadsheet,
  Save,
  Download,
  Bell,
  Send,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  Trash2,
  Plus,
  ExternalLink,
  AlertTriangle,
  Copy,
  Archive,
  RotateCcw,
  Ban,
  MessageSquare,
  Star,
  Link2Off,
} from 'lucide-react'

type DetailTab = 'overview' | 'registrations' | 'waitlist' | 'attendance' | 'materials' | 'feedback'

const toDateTimeLocal = (iso?: string) => {
  if (!iso) return ''
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return ''
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EventDetailWorkspace({
  course,
  initialTab = 'overview',
  onBack,
  onUpdated,
}: {
  course: ManagedCourse
  initialTab?: DetailTab
  onBack: () => void
  onUpdated?: () => void
}) {
  const { reloadCms } = useContent()
  const [tab, setTab] = useState<DetailTab>(initialTab)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  // Editable details form state (preserves both online & physical fields for Hybrid!)
  const [form, setForm] = useState({
    title: course.title || '',
    description: course.description || '',
    level: course.level || '',
    duration: course.duration || '',
    status: course.status || 'ثبت‌نام باز',
    cancelled: Boolean(course.cancelled),
    startsAt: toDateTimeLocal(course.startsAt),
    endsAt: toDateTimeLocal(course.endsAt),
    deliveryFormat: normalizeDeliveryFormat(course) as DeliveryFormat,
    capacity: course.capacity !== undefined ? String(course.capacity) : '',
    onlinePlatform: course.onlinePlatform || '',
    onlineAccessUrl: course.onlineAccessUrl || '',
    onlineLinkReleased: Boolean(course.onlineLinkReleased),
    releaseTimingNotes: course.releaseTimingNotes || '',
    onlineCapacity: course.onlineCapacity !== undefined ? String(course.onlineCapacity) : '',
    onlinePrice: course.onlinePrice !== undefined ? String(course.onlinePrice) : '',
    physicalAddress: course.physicalAddress || '',
    locationNotes: course.locationNotes || '',
    physicalCapacity: course.physicalCapacity !== undefined ? String(course.physicalCapacity) : '',
    physicalPrice: course.physicalPrice !== undefined ? String(course.physicalPrice) : '',
    price: course.price || '',
    priceAmount: String(course.priceAmount || 0),
  })

  // Registrations tab state
  const [regData, setRegData] = useState<any>(null)
  const [regLoading, setRegLoading] = useState(false)
  const [regGroup, setRegGroup] = useState<'all' | 'confirmed' | 'pending' | 'other'>('all')
  const [regSearch, setRegSearch] = useState('')

  // Quick actions & lifecycle modal state
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  const [showCancelBox, setShowCancelBox] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  // Feedback tab state (real reviews & Q&A for this event)
  const [feedbackData, setFeedbackData] = useState<{ reviews: any[]; questions: any[] } | null>(null)
  const [feedbackLoading, setFeedbackLoading] = useState(false)

  // Waitlist tab state
  const [waitlistItems, setWaitlistItems] = useState<any[]>([])
  const [waitlistLoading, setWaitlistLoading] = useState(false)
  const [waitlistMsg, setWaitlistMsg] = useState('')

  // Materials tab state
  const [newFile, setNewFile] = useState({
    title: '',
    sessionNumber: '1',
    sessionTitle: '',
    fileType: 'pdf' as EventSessionFile['fileType'],
    fileName: '',
    fileUrl: '',
    releaseTiming: 'before_event' as EventSessionFile['releaseTiming'],
  })

  useEffect(() => {
    setForm({
      title: course.title || '',
      description: course.description || '',
      level: course.level || '',
      duration: course.duration || '',
      status: course.status || 'ثبت‌نام باز',
      cancelled: Boolean(course.cancelled),
      startsAt: toDateTimeLocal(course.startsAt),
      endsAt: toDateTimeLocal(course.endsAt),
      deliveryFormat: normalizeDeliveryFormat(course) as DeliveryFormat,
      capacity: course.capacity !== undefined ? String(course.capacity) : '',
      onlinePlatform: course.onlinePlatform || '',
      onlineAccessUrl: course.onlineAccessUrl || '',
      onlineLinkReleased: Boolean(course.onlineLinkReleased),
      releaseTimingNotes: course.releaseTimingNotes || '',
      onlineCapacity: course.onlineCapacity !== undefined ? String(course.onlineCapacity) : '',
      onlinePrice: course.onlinePrice !== undefined ? String(course.onlinePrice) : '',
      physicalAddress: course.physicalAddress || '',
      locationNotes: course.locationNotes || '',
      physicalCapacity: course.physicalCapacity !== undefined ? String(course.physicalCapacity) : '',
      physicalPrice: course.physicalPrice !== undefined ? String(course.physicalPrice) : '',
      price: course.price || '',
      priceAmount: String(course.priceAmount || 0),
    })
  }, [course])

  const loadRegistrations = useCallback(async () => {
    setRegLoading(true)
    try {
      const qs = new URLSearchParams()
      if (regGroup !== 'all') qs.set('group', regGroup)
      if (regSearch.trim()) qs.set('search', regSearch.trim())
      const r = await apiFetch(`/api/admin/events/${course.id}/registrations?${qs}`)
      if (r.ok) {
        setRegData(await r.json())
      }
    } finally {
      setRegLoading(false)
    }
  }, [course.id, regGroup, regSearch])

  useEffect(() => {
    loadRegistrations()
  }, [loadRegistrations])

  const loadFeedback = useCallback(async () => {
    setFeedbackLoading(true)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/feedback`)
      if (r.ok) {
        setFeedbackData(await r.json())
      }
    } finally {
      setFeedbackLoading(false)
    }
  }, [course.id])

  const loadWaitlist = useCallback(async () => {
    setWaitlistLoading(true)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/waitlist`)
      if (r.ok) {
        const data = await r.json()
        setWaitlistItems(Array.isArray(data?.items) ? data.items : [])
      }
    } finally {
      setWaitlistLoading(false)
    }
  }, [course.id])

  useEffect(() => {
    if (tab === 'feedback') {
      loadFeedback()
    } else if (tab === 'waitlist') {
      loadWaitlist()
    }
  }, [tab, loadFeedback, loadWaitlist])

  const handleNotifyWaitlist = async () => {
    setActionBusy('waitlist-notify')
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/waitlist/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: waitlistMsg.trim() }),
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'اطلاع‌رسانی به لیست انتظار ناموفق بود.')
      setWaitlistItems(Array.isArray(data.items) ? data.items : waitlistItems)
      setWaitlistMsg('')
      setNotice({
        type: 'success',
        text: `اطلاع‌رسانی برای ${Number(data.totalEntries || 0).toLocaleString('fa-IR')} نفر ثبت شد (${Number(data.notifiedUsers || 0).toLocaleString('fa-IR')} اعلان درون‌برنامه‌ای).`,
      })
    } catch (e: any) {
      setNotice({ type: 'error', text: e.message || 'خطا در اطلاع‌رسانی لیست انتظار' })
    } finally {
      setActionBusy(null)
    }
  }

  const handleRemoveWaitlist = async (entryId: string) => {
    setActionBusy(`wl-${entryId}`)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/waitlist/${entryId}`, { method: 'DELETE' })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'حذف ردیف انجام نشد.')
      setWaitlistItems(Array.isArray(data.items) ? data.items : waitlistItems.filter((w) => w.id !== entryId))
    } catch (e: any) {
      setNotice({ type: 'error', text: e.message || 'خطا در حذف ردیف لیست انتظار' })
    } finally {
      setActionBusy(null)
    }
  }

  const handleSaveDetails = async () => {
    setSaving(true)
    setNotice(null)
    try {
      const payload = {
        ...form,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : '',
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : '',
        capacity: form.capacity !== '' ? Number(form.capacity) : null,
        onlineCapacity: form.onlineCapacity !== '' ? Number(form.onlineCapacity) : null,
        onlinePrice: form.onlinePrice !== '' ? Number(form.onlinePrice) : null,
        physicalCapacity: form.physicalCapacity !== '' ? Number(form.physicalCapacity) : null,
        physicalPrice: form.physicalPrice !== '' ? Number(form.physicalPrice) : null,
        priceAmount: Number(form.priceAmount) || 0,
      }
      const r = await apiFetch(`/api/admin/events/${course.id}/details`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'ذخیره جزئیات رویداد ناموفق بود.' })
        return
      }
      await reloadCms()
      onUpdated?.()
      setNotice({ type: 'success', text: 'جزئیات رویداد (از جمله اطلاعات آنلاین و حضوری) با موفقیت ذخیره شد.' })
    } finally {
      setSaving(false)
    }
  }

  const handleReleaseLinkAndNotify = async () => {
    if (!form.onlineAccessUrl.trim()) {
      setNotice({ type: 'error', text: 'ابتدا لینک ورود آنلاین را وارد کنید.' })
      return
    }
    setActionBusy('release')
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/release-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          onlineAccessUrl: form.onlineAccessUrl.trim(),
          onlinePlatform: form.onlinePlatform.trim() || 'اسکای‌روم',
        }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'انتشار لینک ناموفق بود.' })
        return
      }
      setForm((prev) => ({ ...prev, onlineLinkReleased: true }))
      await reloadCms()
      setNotice({ type: 'success', text: data.message || 'لینک دسترسی آنلاین منتشر و به ثبت‌نام‌کنندگان اطلاع‌رسانی شد.' })
    } finally {
      setActionBusy(null)
    }
  }

  const handleSendTodayReminder = async () => {
    setActionBusy('remind')
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/send-reminder`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'ارسال یادآور ناموفق بود.' })
        return
      }
      setNotice({ type: 'success', text: data.message || 'یادآور برگزاری رویداد برای ثبت‌نام‌کنندگان ارسال شد.' })
    } finally {
      setActionBusy(null)
    }
  }

  const handleRevokeOnlineLink = async () => {
    setActionBusy('revoke-link')
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/revoke-link`, { method: 'POST' })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'لغو انتشار لینک ناموفق بود.' })
        return
      }
      setForm((prev) => ({ ...prev, onlineLinkReleased: false }))
      await reloadCms()
      onUpdated?.()
      setNotice({ type: 'success', text: data.message || 'دسترسی عمومی به لینک آنلاین غیرفعال شد.' })
    } finally {
      setActionBusy(null)
    }
  }

  const handleDuplicateEvent = async () => {
    setActionBusy('duplicate')
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/duplicate`, { method: 'POST' })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'کپی‌برداری از رویداد ناموفق بود.' })
        return
      }
      await reloadCms()
      onUpdated?.()
      setNotice({
        type: 'success',
        text: `نسخه جدید «${data.course?.title || 'کپی رویداد'}» ایجاد شد و در فهرست رویدادها قابل ویرایش است.`,
      })
    } finally {
      setActionBusy(null)
    }
  }

  const handleLifecycleAction = async (action: 'archive' | 'cancel' | 'reopen') => {
    if (action === 'cancel' && cancelReason.trim().length < 3) {
      setNotice({ type: 'error', text: 'لطفاً دلیل لغو رویداد را به‌صورت شفاف وارد کنید (حداقل ۳ کاراکتر).' })
      return
    }
    setActionBusy(`lifecycle-${action}`)
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/lifecycle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason: action === 'cancel' ? cancelReason.trim() : undefined }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'تغییر وضعیت رویداد ناموفق بود.' })
        return
      }
      setShowCancelBox(false)
      setCancelReason('')
      await reloadCms()
      onUpdated?.()
      setNotice({
        type: 'success',
        text:
          action === 'archive'
            ? 'رویداد با حفظ کامل سوابق ثبت‌نام و حضور به آرشیو منتقل شد.'
            : action === 'cancel'
            ? 'رویداد با ثبت دلیل لغو شد و سوابق تاریخی آن حفظ گردید.'
            : 'رویداد مجدداً برای ثبت‌نام بازگشایی شد.',
      })
    } finally {
      setActionBusy(null)
    }
  }

  const handleAddSessionFile = async () => {
    if (!newFile.title.trim() || !newFile.fileUrl.trim()) {
      setNotice({ type: 'error', text: 'عنوان فایل و آدرس فایل الزامی است.' })
      return
    }
    setActionBusy('add-file')
    setNotice(null)
    try {
      const r = await apiFetch(`/api/admin/events/${course.id}/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newFile,
          sessionNumber: Number(newFile.sessionNumber) || 1,
          fileName: newFile.fileName.trim() || newFile.title.trim(),
        }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNotice({ type: 'error', text: data.error || 'افزودن فایل ناموفق بود.' })
        return
      }
      setNewFile({
        title: '',
        sessionNumber: '1',
        sessionTitle: '',
        fileType: 'pdf',
        fileName: '',
        fileUrl: '',
        releaseTiming: 'before_event',
      })
      await reloadCms()
      setNotice({ type: 'success', text: 'فایل آموزشی جلسه با موفقیت اضافه شد.' })
    } finally {
      setActionBusy(null)
    }
  }

  const handleDeleteFile = async (fileId: string) => {
    const r = await apiFetch(`/api/admin/events/${course.id}/files/${fileId}`, { method: 'DELETE' })
    if (r.ok) {
      await reloadCms()
      setNotice({ type: 'success', text: 'فایل جلسه حذف شد.' })
    }
  }

  const lifecycle = classifyEventLifecycle(course)
  const delivery = normalizeDeliveryFormat(course)
  const hasOnline = form.deliveryFormat === 'online' || form.deliveryFormat === 'hybrid'
  const hasPhysical = form.deliveryFormat === 'physical' || form.deliveryFormat === 'hybrid'

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Workspace Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400"
            >
              <ArrowRight className="h-4 w-4" />
              بازگشت به مرکز مدیریت رویدادها
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">{course.title}</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  lifecycle === 'ongoing'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : lifecycle === 'upcoming'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      : lifecycle === 'completed'
                        ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        : lifecycle === 'cancelled'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {eventLifecycleLabelFa(lifecycle)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60">
                {delivery === 'hybrid' ? <Globe className="h-3.5 w-3.5" /> : delivery === 'physical' ? <MapPin className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
                {deliveryFormatLabelFa(delivery)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatEventDateFa(course.startsAt)}
              </span>
              <span>ثبت‌نام تأییدشده: <b className="text-slate-800 dark:text-white tabular-nums">{regData?.counts?.confirmed ?? 0}</b> نفر</span>
              <span>در انتظار تأیید: <b className="text-amber-700 dark:text-amber-400 tabular-nums">{regData?.counts?.pending ?? 0}</b> نفر</span>
              <span>فایل‌ها: <b className="text-slate-800 dark:text-white tabular-nums">{course.sessionFiles?.length || 0}</b></span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSendTodayReminder}
              disabled={actionBusy === 'remind'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
            >
              <Bell className="h-4 w-4" />
              ارسال یادآور
            </button>
            <button
              type="button"
              onClick={handleDuplicateEvent}
              disabled={actionBusy === 'duplicate'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Copy className="h-4 w-4" />
              تکثیر رویداد
            </button>
            {lifecycle !== 'completed' && (
              <button
                type="button"
                onClick={() => handleLifecycleAction('archive')}
                disabled={actionBusy === 'lifecycle-archive'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Archive className="h-4 w-4" />
                آرشیو
              </button>
            )}
            {lifecycle !== 'cancelled' ? (
              <button
                type="button"
                onClick={() => setShowCancelBox((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/60"
              >
                <Ban className="h-4 w-4" />
                لغو رویداد
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleLifecycleAction('reopen')}
                disabled={actionBusy === 'lifecycle-reopen'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
              >
                <RotateCcw className="h-4 w-4" />
                بازگشایی مجدد
              </button>
            )}
            {lifecycle === 'completed' && (
              <button
                type="button"
                onClick={() => handleLifecycleAction('reopen')}
                disabled={actionBusy === 'lifecycle-reopen'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
              >
                <RotateCcw className="h-4 w-4" />
                خروج از آرشیو
              </button>
            )}
          </div>
        </div>

        {/* Inline Cancel Reason Confirmation Box (No window.prompt) */}
        {showCancelBox && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-3 dark:border-rose-800/60 dark:bg-rose-950/30">
            <p className="text-xs font-bold text-rose-900 dark:text-rose-200">
              لغو رویداد با حفظ سوابق ثبت‌نام، پرداخت و حضور — وارد کردن علت لغو الزامی است:
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="مثال: به تعویق افتادن زمان برگزاری به علت تداخل با آزمون سراسری..."
                className="flex-1 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-rose-800 dark:bg-slate-950 dark:text-slate-100"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLifecycleAction('cancel')}
                  disabled={actionBusy === 'lifecycle-cancel'}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  تأیید لغو رویداد
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelBox(false)
                    setCancelReason('')
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  انصراف
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
          {[
            { id: 'overview', label: 'نمای کلی و تنظیمات', icon: Calendar },
            {
              id: 'registrations',
              label: `ثبت‌نام‌ها و شرکت‌کنندگان (${regData?.counts?.total ?? 0})`,
              icon: Users,
            },
            {
              id: 'waitlist',
              label: `لیست انتظار (${waitlistItems.length})`,
              icon: Clock,
            },
            { id: 'attendance', label: 'جلسات و حضور و غیاب QR', icon: QrCode },
            {
              id: 'materials',
              label: `فایل‌ها و ضبط‌ها (${(course.sessionFiles?.length || 0) + (course.recordings?.length || 0)})`,
              icon: FileText,
            },
            {
              id: 'feedback',
              label: `بازخوردها و پرسش‌ها${feedbackData ? ` (${feedbackData.reviews.length + feedbackData.questions.length})` : ''}`,
              icon: MessageSquare,
            },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as DetailTab)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="text-xs font-bold opacity-70 hover:opacity-100">
            بستن
          </button>
        </div>
      )}

      {/* TAB 1: OVERVIEW & HYBRID-PRESERVING SETTINGS */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {lifecycle === 'undated' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              این رویداد تاریخ شروع معتبر ندارد و در دسته «نیازمند تاریخ» قرار گرفته است. برای مرتب‌سازی دقیق در لیست پیش‌رو، تاریخ و ساعت شروع را مشخص کنید.
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">اطلاعات پایه، زمان‌بندی و نحوه برگزاری</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">عنوان رویداد</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">توضیحات رویداد</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">تاریخ و ساعت شروع</label>
                <input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">تاریخ و ساعت پایان (اختیاری)</label>
                <input
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">قالب برگزاری</label>
                <select
                  value={form.deliveryFormat}
                  onChange={(e) => setForm({ ...form, deliveryFormat: e.target.value as DeliveryFormat })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="online">آنلاین (مجازی)</option>
                  <option value="physical">حضوری</option>
                  <option value="hybrid">ترکیبی / هیبرید (هم آنلاین و هم حضوری)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">وضعیت ثبت‌نام / رویداد</label>
                <div className="flex items-center gap-3">
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value,
                        cancelled: e.target.value === 'لغو شده',
                      })
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ثبت‌نام باز">ثبت‌نام باز</option>
                    <option value="در حال برگزاری">در حال برگزاری</option>
                    <option value="تکمیل ظرفیت">تکمیل ظرفیت</option>
                    <option value="برگزار شده">برگزار شده</option>
                    <option value="لغو شده">لغو شده</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.cancelled}
                      onChange={(e) => setForm({ ...form, cancelled: e.target.checked })}
                    />
                    لغوشده
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">مدت دوره</label>
                <input
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  placeholder="مثلاً ۱۰ جلسه / ۲۰ ساعت"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ظرفیت کل</label>
                <input
                  type="number"
                  min={0}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  placeholder="مثلاً 100"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Online Delivery Details (shown for Online AND Hybrid) */}
            {hasOnline && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    <Video className="h-4 w-4 text-blue-600" />
                    تنظیمات بخش آنلاین {form.deliveryFormat === 'hybrid' ? '(بخش آنلاین رویداد هیبرید)' : ''}
                  </h4>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      form.onlineLinkReleased ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {form.onlineLinkReleased ? 'لینک منتشر شده' : 'لینک هنوز منتشر نشده'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">پلتفرم برگزاری</label>
                    <input
                      value={form.onlinePlatform}
                      onChange={(e) => setForm({ ...form, onlinePlatform: e.target.value })}
                      placeholder="اسکای‌روم / گوگل میت / ادوبی کانکت"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">لینک ورود کلاس آنلاین</label>
                    <input
                      value={form.onlineAccessUrl}
                      onChange={(e) => setForm({ ...form, onlineAccessUrl: e.target.value })}
                      placeholder="https://..."
                      dir="ltr"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">ظرفیت بخش آنلاین</label>
                    <input
                      type="number"
                      min={0}
                      value={form.onlineCapacity}
                      onChange={(e) => setForm({ ...form, onlineCapacity: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">شهریه بخش آنلاین (تومان)</label>
                    <input
                      type="number"
                      min={0}
                      value={form.onlinePrice}
                      onChange={(e) => setForm({ ...form, onlinePrice: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.onlineLinkReleased}
                        onChange={(e) => setForm({ ...form, onlineLinkReleased: e.target.checked })}
                      />
                      نمایش لینک ورود برای شرکت‌کنندگان تأییدشده
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {form.onlineLinkReleased && (
                        <button
                          type="button"
                          onClick={handleRevokeOnlineLink}
                          disabled={actionBusy === 'revoke-link'}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Link2Off className="h-3.5 w-3.5" />
                          لغو انتشار لینک
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleReleaseLinkAndNotify}
                        disabled={actionBusy === 'release'}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        انتشار لینک به ثبت‌نام‌کنندگان تأییدشده
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Physical Delivery Details (shown for Physical AND Hybrid) */}
            {hasPhysical && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-4">
                <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-emerald-600" />
                  تنظیمات بخش حضوری {form.deliveryFormat === 'hybrid' ? '(بخش حضوری رویداد هیبرید)' : ''}
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">نشانی محل برگزاری</label>
                    <input
                      value={form.physicalAddress}
                      onChange={(e) => setForm({ ...form, physicalAddress: e.target.value })}
                      placeholder="نشانی دقیق سالن یا دانشگاه..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">توضیحات دسترسی و راهنمای مکان</label>
                    <input
                      value={form.locationNotes}
                      onChange={(e) => setForm({ ...form, locationNotes: e.target.value })}
                      placeholder="طبقه، شماره سالن، نکات پذیرش..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">ظرفیت بخش حضوری</label>
                    <input
                      type="number"
                      min={0}
                      value={form.physicalCapacity}
                      onChange={(e) => setForm({ ...form, physicalCapacity: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">شهریه بخش حضوری (تومان)</label>
                    <input
                      type="number"
                      min={0}
                      value={form.physicalPrice}
                      onChange={(e) => setForm({ ...form, physicalPrice: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={handleSaveDetails}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات رویداد'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REGISTRATIONS & PARTICIPANTS */}
      {tab === 'registrations' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">فهرست ثبت‌نام‌ها و شرکت‌کنندگان رویداد</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                تفکیک شرکت‌کنندگان تأییدشده از سفارش‌های در انتظار پرداخت یا ردشده
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const items = regData?.items || []
                  downloadExcelWorkbook(`event-${course.id}-${new Date().toISOString().slice(0, 10)}.xls`, [
                    {
                      name: 'ثبت‌نام‌کنندگان',
                      columns: [
                        { key: 'orderId', header: 'کد سفارش', width: 135 },
                        { key: 'name', header: 'نام و نام خانوادگی', width: 165 },
                        { key: 'email', header: 'ایمیل', width: 190 },
                        { key: 'phone', header: 'شماره تماس', width: 125 },
                        { key: 'major', header: 'رشته', width: 130 },
                        { key: 'educationLevel', header: 'مقطع', width: 110 },
                        { key: 'status', header: 'وضعیت', width: 135 },
                        { key: 'attendanceMode', header: 'نحوه حضور', width: 110 },
                        { key: 'registeredAt', header: 'زمان ثبت‌نام', width: 145 },
                      ],
                      rows: items,
                    },
                    {
                      name: 'خلاصه رویداد',
                      columns: [
                        { key: 'field', header: 'مشخصه', width: 160 },
                        { key: 'value', header: 'مقدار', width: 260 },
                      ],
                      rows: [
                        { field: 'عنوان رویداد', value: course.title },
                        { field: 'نحوه برگزاری', value: deliveryFormatLabelFa(normalizeDeliveryFormat(course)) },
                        { field: 'زمان شروع', value: formatEventDateFa(course.startsAt) },
                        { field: 'کل سفارش‌ها', value: regData?.counts?.total ?? items.length },
                        { field: 'ثبت‌نام قطعی', value: regData?.counts?.confirmed ?? 0 },
                        { field: 'در انتظار پرداخت', value: regData?.counts?.pending ?? 0 },
                      ],
                    },
                  ])
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <FileSpreadsheet className="h-4 w-4" />
                خروجی اکسل (.xls)
              </button>
              <a
                href={`/api/admin/events/${course.id}/registrations-export?group=${regGroup === 'all' ? '' : regGroup}&search=${encodeURIComponent(regSearch)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
              >
                <Download className="h-4 w-4" />
                CSV
              </a>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: `همه (${regData?.counts?.total ?? 0})` },
                { id: 'confirmed', label: `تأییدشده (${regData?.counts?.confirmed ?? 0})` },
                { id: 'pending', label: `در انتظار (${regData?.counts?.pending ?? 0})` },
                { id: 'other', label: `لغو / ردشده (${regData?.counts?.other ?? 0})` },
              ].map((g) => (
                <button
                  key={g.id}
                  onClick={() => setRegGroup(g.id as any)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    regGroup === g.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="جستجو با نام، ایمیل یا موبایل..."
                className="rounded-xl border border-slate-300 bg-slate-50 pr-9 pl-3 py-1.5 text-xs w-64"
              />
            </div>
          </div>

          {regLoading && !regData ? (
            <div className="py-8 text-center text-xs text-slate-500">در حال بارگذاری ثبت‌نام‌ها...</div>
          ) : !regData?.items?.length ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              هیچ ثبت‌نامی مطابق فیلتر انتخاب‌شده برای این رویداد یافت نشد.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-3 font-bold">شرکت‌کننده</th>
                    <th className="p-3 font-bold">تماس</th>
                    <th className="p-3 font-bold">وضعیت ثبت‌نام</th>
                    <th className="p-3 font-bold">نوع حضور</th>
                    <th className="p-3 font-bold">تاریخ ثبت</th>
                    {regData.items.some((i: any) => i.amount !== undefined) && (
                      <th className="p-3 font-bold">مبلغ</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {regData.items.map((item: any) => (
                    <tr key={item.orderId} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        {item.major && <div className="text-[11px] text-slate-500">{item.major}</div>}
                      </td>
                      <td className="p-3">
                        <div className="font-mono text-[11px] text-slate-700">{item.email || '—'}</div>
                        <div className="font-mono text-[11px] text-slate-500">{item.phone || '—'}</div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            item.group === 'confirmed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.group === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {item.group === 'confirmed' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : item.group === 'pending' ? (
                            <Clock className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {item.status}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">
                        {deliveryFormatLabelFa(item.attendanceMode || 'online')}
                      </td>
                      <td className="p-3 text-slate-500">
                        {item.registeredAt ? new Date(item.registeredAt).toLocaleDateString('fa-IR') : '—'}
                      </td>
                      {regData.items.some((i: any) => i.amount !== undefined) && (
                        <td className="p-3 font-bold text-slate-800">
                          {Number(item.amount || 0).toLocaleString('fa-IR')}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SESSIONS & QR ATTENDANCE */}
      {tab === 'attendance' && <AttendanceV5 eventId={course.id} />}

      {/* TAB 4: EVENT MATERIALS & RECORDINGS */}
      {tab === 'materials' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">فایل‌ها و جزوات جلسات رویداد</h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
              <input
                value={newFile.title}
                onChange={(e) => setNewFile({ ...newFile, title: e.target.value })}
                placeholder="عنوان فایل یا اسلاید..."
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                value={newFile.fileUrl}
                onChange={(e) => setNewFile({ ...newFile, fileUrl: e.target.value })}
                placeholder="آدرس فایل (/uploads/... یا https://...)"
                dir="ltr"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={newFile.sessionNumber}
                  onChange={(e) => setNewFile({ ...newFile, sessionNumber: e.target.value })}
                  placeholder="جلسه"
                  className="w-20 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-center"
                />
                <button
                  onClick={handleAddSessionFile}
                  disabled={actionBusy === 'add-file'}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  افزودن فایل
                </button>
              </div>
            </div>

            {!course.sessionFiles?.length ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                هنوز فایلی برای جلسات این رویداد ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {course.sessionFiles.map((file) => (
                  <div key={file.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div>
                      <div className="font-bold text-xs text-slate-900">
                        {file.sessionNumber ? `جلسه ${file.sessionNumber} — ` : ''}
                        {file.title}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">{file.fileUrl}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={file.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        onClick={() => handleDeleteFile(file.id)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recordings */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">ویدئوهای ضبط‌شده این رویداد</h3>
            {!course.recordings?.length ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                هنوز ضبطی برای این رویداد ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {course.recordings.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div>
                      <div className="font-bold text-xs text-slate-900">{rec.title}</div>
                      <div className="text-[11px] text-slate-500">{rec.platform || 'پلتفرم پخش'}</div>
                    </div>
                    <a
                      href={rec.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      مشاهده
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* TAB 5: EVENT FEEDBACK, REVIEWS & Q&A */}
      {tab === 'feedback' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Star className="h-4 w-4 text-amber-500" />
                دیدگاه‌ها و امتیازات واقعی شرکت‌کنندگان ({feedbackData?.reviews?.length ?? 0})
              </h3>
              <button
                type="button"
                onClick={loadFeedback}
                className="text-xs font-bold text-primary hover:underline"
              >
                به‌روزرسانی
              </button>
            </div>

            {feedbackLoading && !feedbackData ? (
              <p className="py-6 text-center text-xs text-slate-500">در حال بارگذاری بازخوردها...</p>
            ) : !feedbackData?.reviews?.length ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                هنوز دیدگاه یا امتیازی برای این رویداد ثبت نشده است.
              </div>
            ) : (
              <div className="space-y-3">
                {feedbackData.reviews.map((rev: any) => (
                  <div key={rev.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{rev.userName || 'شرکت‌کننده'}</span>
                      <div className="flex items-center gap-2 text-[11px] text-amber-700 font-bold">
                        <span>امتیاز کل: {rev.rating ?? '—'} / ۵</span>
                        {rev.professorRating && <span>تدریس: {rev.professorRating}</span>}
                        {rev.venueRating && <span>فضا: {rev.venueRating}</span>}
                        {rev.organizationRating && <span>میزبانی: {rev.organizationRating}</span>}
                      </div>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{rev.comment || rev.additionalFeedback}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="h-4 w-4 text-primary" />
              پرسش‌های ثبت‌شده درباره این رویداد ({feedbackData?.questions?.length ?? 0})
            </h3>
            {!feedbackData?.questions?.length ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                هنوز پرسشی برای این رویداد ثبت نشده است.
              </div>
            ) : (
              <div className="space-y-3">
                {feedbackData.questions.map((q: any) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{q.userName || 'کاربر'}</span>
                      <span className="text-[11px] text-slate-500">
                        {q.createdAt ? new Date(q.createdAt).toLocaleDateString('fa-IR') : ''}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800">{q.question}</p>
                    {q.answer ? (
                      <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-emerald-800">
                        <b>پاسخ ({q.answeredBy || 'تیم آموزشی'}):</b> {q.answer}
                      </p>
                    ) : (
                      <p className="text-[11px] text-amber-700 font-semibold">در انتظار پاسخ</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: WAITLIST MODERATION & NOTIFICATION */}
      {tab === 'waitlist' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <span>لیست انتظار ظرفیت رویداد ({waitlistItems.length.toLocaleString('fa-IR')})</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                مشاهده متقاضیان ثبت‌نام در صورت تکمیل ظرفیت و ارسال اعلان باز شدن صندلی
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadWaitlist()}
              className="text-xs font-bold text-primary hover:underline"
            >
              به‌روزرسانی
            </button>
          </div>

          {waitlistItems.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                متن اعلان باز شدن ظرفیت برای همه افراد لیست انتظار (اختیاری):
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={waitlistMsg}
                  onChange={(e) => setWaitlistMsg(e.target.value)}
                  placeholder={`ظرفیت جدید برای «${course.title}» باز شد. همین حالا می‌توانید ثبت‌نام کنید.`}
                  className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
                <button
                  type="button"
                  disabled={actionBusy === 'waitlist-notify'}
                  onClick={() => void handleNotifyWaitlist()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>{actionBusy === 'waitlist-notify' ? 'در حال ارسال...' : 'اطلاع‌رسانی به لیست انتظار'}</span>
                </button>
              </div>
            </div>
          )}

          {waitlistLoading ? (
            <p className="py-8 text-center text-xs text-slate-500">در حال بارگذاری لیست انتظار...</p>
          ) : waitlistItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              در حال حاضر هیچ درخواستی در لیست انتظار این رویداد ثبت نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                    <th className="p-3 font-semibold">نام</th>
                    <th className="p-3 font-semibold">شماره تماس / ایمیل</th>
                    <th className="p-3 font-semibold">زمان ثبت</th>
                    <th className="p-3 font-semibold">وضعیت اطلاع‌رسانی</th>
                    <th className="p-3 font-semibold text-left">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {waitlistItems.map((entry: any) => (
                    <tr key={entry.id}>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">{entry.userName}</td>
                      <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-300" dir="ltr">
                        {[entry.userPhone, entry.userEmail].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="p-3 tabular-nums text-slate-500">
                        {entry.requestedAt ? new Date(entry.requestedAt).toLocaleString('fa-IR') : '—'}
                      </td>
                      <td className="p-3">
                        {entry.notifiedAt ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            اطلاع داده شد ({new Date(entry.notifiedAt).toLocaleDateString('fa-IR')})
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">در صف انتظار</span>
                        )}
                      </td>
                      <td className="p-3 text-left">
                        <button
                          type="button"
                          disabled={actionBusy === `wl-${entry.id}`}
                          onClick={() => void handleRemoveWaitlist(entry.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>حذف</span>
                        </button>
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
