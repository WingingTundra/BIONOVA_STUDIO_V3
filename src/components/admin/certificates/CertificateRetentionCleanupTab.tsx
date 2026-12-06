import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  HardDrive,
  Play,
  Printer,
  Save,
  Search,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import {
  downloadSafeCsv,
  FIELD_CLS,
  UNIT_LABELS,
  type BatchRecord,
  type CertificateRetentionRule,
  type CertificateSettings,
  type RetentionMode,
  type RetentionUnit,
  type StorageBreakdownResponse,
} from './types'

interface Props {
  isSuperAdmin: boolean
  certificates: any[]
  courses: any[]
  batches: BatchRecord[]
  settings: CertificateSettings
  onSettingsChange: (next: CertificateSettings) => void
  onSaveSettings: (opts?: { applyRetentionToExisting?: boolean; overrideSettings?: CertificateSettings }) => Promise<void>
  breakdown: StorageBreakdownResponse | null
  onRefreshData: () => Promise<void>
}

export function CertificateRetentionCleanupTab({
  isSuperAdmin,
  certificates,
  courses,
  batches,
  settings,
  onSettingsChange,
  onSaveSettings,
  breakdown,
  onRefreshData,
}: Props) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCourseId, setFilterCourseId] = useState('')
  const [filterRole, setFilterRole] = useState<'all' | 'student' | 'instructor'>('all')
  const [selectedArchiveIds, setSelectedArchiveIds] = useState<Set<string>>(new Set())

  const [savingRetention, setSavingRetention] = useState(false)
  const [applyToExisting, setApplyToExisting] = useState(true)
  const [runningSweep, setRunningSweep] = useState(false)
  const [purging, setPurging] = useState(false)

  // Manual age purge controls
  const [ageValue, setAgeValue] = useState('30')
  const [ageUnit, setAgeUnit] = useState<'hours' | 'days'>('days')
  const [purgeMode, setPurgeMode] = useState<RetentionMode>('full')

  // Per-event override editing
  const [editingOverrideCourseId, setEditingOverrideCourseId] = useState<string | null>(null)
  const [overrideDraft, setOverrideDraft] = useState<CertificateRetentionRule>(settings.retention)

  // Event cleanup customization modal / drawer state
  const [cleanupTarget, setCleanupTarget] = useState<{ courseId: string; courseTitle: string } | null>(null)
  const [cleanupOpts, setCleanupOpts] = useState({
    mode: 'full' as RetentionMode,
    purgeParticipantLists: true,
    purgeNotifications: true,
    purgeEventWaitlist: false,
    purgeEventAttendance: false,
  })
  const [dryRunResult, setDryRunResult] = useState<any | null>(null)

  const retention = settings.retention

  const updateGlobalRetention = (patch: Partial<CertificateRetentionRule>) => {
    onSettingsChange({
      ...settings,
      retention: { ...retention, ...patch },
    })
  }

  const handleSaveGlobalRetention = async () => {
    setSavingRetention(true)
    try {
      await onSaveSettings({ applyRetentionToExisting: applyToExisting })
    } finally {
      setSavingRetention(false)
    }
  }

  const handleRunSweepNow = async () => {
    setRunningSweep(true)
    try {
      const res = await apiFetch('/api/admin/certificates/retention/run-now', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'اجرای پاکسازی ناموفق بود.')
      if (data.removedCount || data.cleanedFileCount || data.filesDeletedCount) {
        toast.success(
          `پاکسازی خودکار انجام شد: ${data.removedCount} رکورد حذف و ${data.filesDeletedCount} فایل (${data.freedMB} MB آزاد شد).`
        )
      } else {
        toast.info('هیچ گواهی‌نامه‌ای با زمان‌بندی فعلی منقضی نشده است.')
      }
      await onRefreshData()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در اجرای پاکسازی خودکار')
    } finally {
      setRunningSweep(false)
    }
  }

  const openEventOverrideEditor = (courseId: string, existing: CertificateRetentionRule | null) => {
    setEditingOverrideCourseId(courseId)
    setOverrideDraft(
      existing ? { ...existing } : { ...retention, enabled: true }
    )
  }

  const saveEventOverride = async (courseId: string, removeOverride = false) => {
    const nextOverrides = { ...(settings.eventOverrides || {}) }
    if (removeOverride) {
      delete nextOverrides[courseId]
    } else {
      nextOverrides[courseId] = overrideDraft
    }
    const updated: CertificateSettings = { ...settings, eventOverrides: nextOverrides }
    onSettingsChange(updated)
    await onSaveSettings({ applyRetentionToExisting: true, overrideSettings: updated })
    setEditingOverrideCourseId(null)
  }

  const previewEventCleanup = async (
    target: { courseId: string; courseTitle: string },
    opts = cleanupOpts
  ) => {
    setCleanupTarget(target)
    try {
      const res = await apiFetch('/api/admin/certificates/purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: target.courseId,
          ...opts,
          dryRun: true,
        }),
      })
      const data = await res.json()
      if (res.ok) setDryRunResult(data)
    } catch {
      setDryRunResult(null)
    }
  }

  const executeEventCleanup = async () => {
    if (!cleanupTarget) return
    const ok = await confirmAction(
      `آیا از پاک‌سازی گواهی‌نامه‌ها${cleanupOpts.purgeParticipantLists ? ' و فهرست شرکت‌کنندگان' : ''} برای «${cleanupTarget.courseTitle}» مطمئن هستید؟ این عملیات برگشت‌ناپذیر است.`,
      { title: 'تأیید پاک‌سازی دستی رویداد', confirmLabel: 'اجرای پاک‌سازی', destructive: true }
    )
    if (!ok) return
    setPurging(true)
    try {
      const res = await apiFetch('/api/admin/certificates/purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: cleanupTarget.courseId,
          ...cleanupOpts,
          dryRun: false,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'پاک‌سازی ناموفق بود.')
      toast.success(
        `پاک‌سازی «${cleanupTarget.courseTitle}» انجام شد: ${data.affectedCount} گواهی · ${data.batchesRemovedCount} لیست شرکت‌کننده · ${data.freedMB} MB فضای آزادشده.`
      )
      setCleanupTarget(null)
      setDryRunResult(null)
      await onRefreshData()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در پاک‌سازی رویداد')
    } finally {
      setPurging(false)
    }
  }

  const handleBulkPurge = async (scope: 'selected' | 'age') => {
    if (!isSuperAdmin) return
    const payload: Record<string, any> = {
      mode: purgeMode,
      purgeParticipantLists: true,
      purgeNotifications: true,
    }
    if (scope === 'selected') {
      if (!selectedArchiveIds.size) {
        toast.error('ابتدا گواهی‌نامه‌های موردنظر را از جدول انتخاب کنید.')
        return
      }
      payload.ids = Array.from(selectedArchiveIds)
    } else {
      const val = Number(ageValue)
      if (!Number.isFinite(val) || val <= 0) {
        toast.error('مدت زمان معتبر وارد کنید.')
        return
      }
      if (ageUnit === 'hours') payload.olderThanHours = val
      else payload.olderThanDays = val
    }

    const ok = await confirmAction(
      scope === 'selected'
        ? `${selectedArchiveIds.size.toLocaleString('fa-IR')} گواهی انتخاب‌شده (${purgeMode === 'full' ? 'حذف کامل از دیتابیس + فایل PDF' : 'فقط حذف فایل PDF'}) پاک‌سازی شوند؟`
        : `تمام گواهی‌نامه‌های قدیمی‌تر از ${ageValue} ${ageUnit === 'hours' ? 'ساعت' : 'روز'} (${purgeMode === 'full' ? 'حذف کامل از دیتابیس + فایل PDF' : 'فقط حذف فایل PDF'}) پاک‌سازی شوند؟`,
      { title: 'تأیید پاک‌سازی گواهی‌نامه‌ها', confirmLabel: 'اجرای پاک‌سازی', destructive: true }
    )
    if (!ok) return

    setPurging(true)
    try {
      const res = await apiFetch('/api/admin/certificates/purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'پاک‌سازی ناموفق بود.')
      toast.success(
        `پاک‌سازی انجام شد: ${data.affectedCount} گواهی · ${data.filesDeleted} فایل PDF حذف شد (${data.freedMB} MB آزاد شد).`
      )
      setSelectedArchiveIds(new Set())
      await onRefreshData()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در پاک‌سازی گواهی‌نامه‌ها')
    } finally {
      setPurging(false)
    }
  }

  const handleDeleteSingleCert = async (cert: any) => {
    const ok = await confirmAction(
      `آیا از حذف دائمی گواهی «${cert.certificateNo || cert.verificationCode}» متعلق به ${cert.userName} مطمئن هستید؟`,
      { title: 'حذف گواهی‌نامه', confirmLabel: 'حذف دائم', destructive: true }
    )
    if (!ok) return
    try {
      const res = await apiFetch(`/api/admin/certificates/${cert.id}?purgeNotifications=true`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'حذف ناموفق بود.')
      toast.success(
        data?.fileDeleted
          ? `گواهی و فایل PDF پاک‌سازی شدند (${((data.bytesFreed || 0) / 1024).toFixed(0)} KB آزاد شد).`
          : 'گواهی با موفقیت حذف شد.'
      )
      await onRefreshData()
    } catch (err: any) {
      toast.error(err?.message || 'حذف گواهی ناموفق بود.')
    }
  }

  const handleDeleteBatch = async (batch: BatchRecord, purgeCertificates: boolean) => {
    const ok = await confirmAction(
      purgeCertificates
        ? `آیا دسته «${batch.courseTitle}» همراه با تمام گواهی‌نامه‌های صادرشده و فهرست شرکت‌کنندگان آن به طور کامل حذف شود؟`
        : `آیا فقط فهرست شرکت‌کنندگان ذخیره‌شده دسته «${batch.courseTitle}» حذف شود؟ (گواهی‌ها حفظ می‌شوند)`,
      { title: 'حذف لیست شرکت‌کنندگان', confirmLabel: 'تأیید و حذف', destructive: true }
    )
    if (!ok) return
    try {
      const res = await apiFetch(
        `/api/admin/certificates/batches/${encodeURIComponent(batch.id)}?purgeCertificates=${purgeCertificates ? 'true' : 'false'}`,
        { method: 'DELETE' }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'حذف ناموفق بود.')
      toast.success(
        purgeCertificates
          ? `دسته و ${data.removedCount || 0} گواهی مرتبط حذف شدند (${data.freedMB || 0} MB آزاد شد).`
          : 'فهرست شرکت‌کنندگان ذخیره شده حذف شد.'
      )
      await onRefreshData()
    } catch (err: any) {
      toast.error(err?.message || 'حذف دسته ناموفق بود.')
    }
  }

  const filteredCerts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return certificates.filter((c) => {
      if (filterCourseId && filterCourseId !== 'manual' && c.courseId !== filterCourseId) return false
      if (filterCourseId === 'manual' && c.courseId && c.courseId !== 'manual') return false
      if (filterRole !== 'all' && (c.role || 'student') !== filterRole) return false
      if (!q) return true
      return [c.userName, c.recipientName, c.englishName, c.title, c.courseTitle, c.verificationCode, c.certificateNo, c.userEmail, c.recipientEmail]
        .some((v) => String(v || '').toLowerCase().includes(q))
    })
  }, [certificates, filterCourseId, filterRole, searchTerm])

  return (
    <div className="space-y-6">
      {/* 1. Automatic Timed Retention Configuration */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-navy dark:text-white">
              <Clock className="h-4 w-4 text-primary" />
              <span>زمان‌بندی حذف خودکار گواهی‌نامه‌ها (Auto-Cleanup & Space Saver)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleRunSweepNow()}
                disabled={runningSweep}
                className="h-9 text-xs gap-1.5"
              >
                <Play className="h-3.5 w-3.5" />
                {runningSweep ? 'در حال بررسی...' : 'اجرای بررسی و پاکسازی همین الان'}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSaveGlobalRetention()}
                disabled={savingRetention}
                className="h-9 text-xs gap-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                {savingRetention ? 'در حال ذخیره...' : 'ذخیره زمان‌بندی خودکار'}
              </Button>
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-3 items-end">
            <label className="flex items-center gap-2.5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 cursor-pointer text-xs font-bold">
              <input
                type="checkbox"
                checked={retention.enabled}
                onChange={(e) => updateGlobalRetention({ enabled: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <span>فعال‌سازی حذف خودکار پس از انقضا</span>
            </label>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">مدت نگهداری گواهی</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={1}
                  max={3650}
                  value={retention.afterValue}
                  onChange={(e) => updateGlobalRetention({ afterValue: Math.max(1, Number(e.target.value) || 1) })}
                  className="h-10 text-xs font-mono text-center"
                />
                <select
                  value={retention.afterUnit}
                  onChange={(e) => updateGlobalRetention({ afterUnit: e.target.value as RetentionUnit })}
                  className={`${FIELD_CLS} w-28`}
                >
                  <option value="hours">ساعت</option>
                  <option value="days">روز</option>
                  <option value="weeks">هفته</option>
                  <option value="months">ماه</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">نوع حذف هنگام انقضا</label>
              <select
                value={retention.mode}
                onChange={(e) => updateGlobalRetention({ mode: e.target.value as RetentionMode })}
                className={FIELD_CLS}
              >
                <option value="full">حذف کامل از دیتابیس + حذف فایل PDF از سرور</option>
                <option value="files_only">فقط حذف فایل PDF از سرور (حفظ کد استعلام)</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '۲۴ ساعت', v: 24, u: 'hours' as RetentionUnit },
                { label: '۷ روز', v: 7, u: 'days' as RetentionUnit },
                { label: '۱۴ روز', v: 14, u: 'days' as RetentionUnit },
                { label: '۳۰ روز', v: 30, u: 'days' as RetentionUnit },
                { label: '۳ ماه', v: 3, u: 'months' as RetentionUnit },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => updateGlobalRetention({ enabled: true, afterValue: p.v, afterUnit: p.u })}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={retention.purgeParticipantLists}
                onChange={(e) => updateGlobalRetention({ purgeParticipantLists: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <span>حذف خودکار فهرست شرکت‌کنندگان ذخیره‌شده پس از اتمام دسته</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={retention.purgeNotifications}
                onChange={(e) => updateGlobalRetention({ purgeNotifications: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <span>پاک‌سازی اعلان‌های گواهی منقضی‌شده</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-primary font-semibold">
              <input
                type="checkbox"
                checked={applyToExisting}
                onChange={(e) => setApplyToExisting(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>اعمال تایمر جدید بر گواهی‌نامه‌های موجود در سیستم هنگام ذخیره</span>
            </label>
          </div>

          {breakdown?.lastSweepAt && (
            <div className="text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">
              آخرین اجرای خودکار: {new Date(breakdown.lastSweepAt).toLocaleString('fa-IR')}
              {breakdown.lastSweepSummary
                ? ` — ${breakdown.lastSweepSummary.removedCount} رکورد حذف، ${((breakdown.lastSweepSummary.bytesFreed || 0) / (1024 * 1024)).toFixed(2)} MB آزاد شد.`
                : ''}
            </div>
          )}
        </div>
      )}

      {/* 2. Per-Event Breakdown, Custom Timer Override & Manual Event + Participant Cleanup */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-navy dark:text-white">
              <HardDrive className="h-4 w-4 text-amber-600" />
              <span>مدیریت فضای هر رویداد، تایمر اختصاصی و پاک‌سازی دستی رویداد و شرکت‌کنندگان</span>
            </div>
            <div className="text-xs text-slate-500">
              جمع فضای اشغال‌شده: <strong className="text-navy dark:text-white">{breakdown?.totalMB ?? 0} MB</strong>
            </div>
          </div>

          {!breakdown || breakdown.events.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
              هنوز هیچ گواهی یا فهرست شرکت‌کننده‌ای در دیتابیس ثبت نشده است.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {breakdown.events.map((ev) => (
                <div
                  key={ev.courseId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-navy dark:text-white">{ev.courseTitle}</div>
                      <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                        <span>{ev.certificatesCount.toLocaleString('fa-IR')} گواهی</span>
                        <span>{ev.totalMB} MB روی دیسک</span>
                        <span>{ev.batchesCount} لیست شرکت‌کننده ({ev.participantRowsCount} ردیف)</span>
                        <span>{ev.emailSentCount} ایمیل ارسالی</span>
                      </div>
                      {ev.overrideRule?.enabled ? (
                        <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 text-[10px] font-bold">
                          تایمر اختصاصی: حذف هر {ev.overrideRule.afterValue} {UNIT_LABELS[ev.overrideRule.afterUnit]}
                        </div>
                      ) : ev.nextExpiryAt ? (
                        <div className="mt-1.5 text-[10px] text-amber-700 dark:text-amber-400">
                          نزدیک‌ترین حذف خودکار: {new Date(ev.nextExpiryAt).toLocaleDateString('fa-IR')}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {editingOverrideCourseId === ev.courseId && (
                    <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-3 space-y-2 text-xs">
                      <div className="font-bold text-indigo-800 dark:text-indigo-200">تایمر اختصاصی برای این رویداد</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={overrideDraft.enabled}
                            onChange={(e) => setOverrideDraft((d) => ({ ...d, enabled: e.target.checked }))}
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          <span>فعال</span>
                        </label>
                        <Input
                          type="number"
                          min={1}
                          max={3650}
                          value={overrideDraft.afterValue}
                          onChange={(e) => setOverrideDraft((d) => ({ ...d, afterValue: Math.max(1, Number(e.target.value) || 1) }))}
                          className="h-8 w-20 text-xs font-mono text-center"
                        />
                        <select
                          value={overrideDraft.afterUnit}
                          onChange={(e) => setOverrideDraft((d) => ({ ...d, afterUnit: e.target.value as RetentionUnit }))}
                          className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                        >
                          <option value="hours">ساعت</option>
                          <option value="days">روز</option>
                          <option value="weeks">هفته</option>
                          <option value="months">ماه</option>
                        </select>
                        <select
                          value={overrideDraft.mode}
                          onChange={(e) => setOverrideDraft((d) => ({ ...d, mode: e.target.value as RetentionMode }))}
                          className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                        >
                          <option value="full">حذف کامل دیتابیس + PDF</option>
                          <option value="files_only">فقط حذف PDF</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button type="button" size="sm" className="h-7 text-[11px]" onClick={() => void saveEventOverride(ev.courseId)}>
                          ذخیره تایمر این رویداد
                        </Button>
                        {ev.overrideRule && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => void saveEventOverride(ev.courseId, true)}
                          >
                            حذف تایمر اختصاصی
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 text-[11px]"
                          onClick={() => setEditingOverrideCourseId(null)}
                        >
                          انصراف
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-[11px] gap-1 text-amber-700 border-amber-300 hover:bg-amber-50"
                      onClick={async () => {
                        try {
                          const res = await apiFetch('/api/admin/certificates/print-pack', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ courseId: ev.courseId, preferPrintable: true }),
                          })
                          if (!res.ok) {
                            const d = await res.json().catch(() => ({}))
                            throw new Error(d?.error || 'دریافت فایل چاپی ناموفق بود.')
                          }
                          const blob = await res.blob()
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `BioNOVA-PrintPack-${ev.courseId}.pdf`
                          a.click()
                          setTimeout(() => URL.revokeObjectURL(url), 1500)
                          toast.success('فایل یکپارچه پرینتی آماده چاپ دانلود شد.')
                        } catch (e: any) {
                          toast.error(e?.message || 'خطا در دانلود بسته چاپی')
                        }
                      }}
                    >
                      <Printer className="h-3 w-3" />
                      دانلود فایل یکپارچه پرینتی
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-[11px] gap-1"
                      onClick={() => openEventOverrideEditor(ev.courseId, ev.overrideRule)}
                    >
                      <Clock className="h-3 w-3" />
                      تایمر اختصاصی رویداد
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-[11px] gap-1 text-rose-600 border-rose-200 hover:bg-rose-50"
                      onClick={() => void previewEventCleanup({ courseId: ev.courseId, courseTitle: ev.courseTitle })}
                    >
                      <Trash2 className="h-3 w-3" />
                      پاک‌سازی دستی رویداد و شرکت‌کنندگان
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Event Manual Cleanup Preview Drawer */}
          {cleanupTarget && (
            <div className="rounded-2xl border-2 border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-rose-800 dark:text-rose-200">
                  <ShieldAlert className="h-4 w-4" />
                  <span>پاک‌سازی دستی سفارشی برای رویداد: {cleanupTarget.courseTitle}</span>
                </div>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setCleanupTarget(null)}>
                  بستن
                </Button>
              </div>

              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                <select
                  value={cleanupOpts.mode}
                  onChange={(e) => {
                    const next = { ...cleanupOpts, mode: e.target.value as RetentionMode }
                    setCleanupOpts(next)
                    void previewEventCleanup(cleanupTarget, next)
                  }}
                  className={FIELD_CLS}
                >
                  <option value="full">حذف کامل گواهی‌ها از دیتابیس + PDF</option>
                  <option value="files_only">حذف فقط فایل‌های PDF (کد استعلام حفظ شود)</option>
                </select>
                {[
                  ['purgeParticipantLists', 'حذف فهرست‌های شرکت‌کنندگان (اکسل/تلگرام)'],
                  ['purgeNotifications', 'حذف اعلان‌های گواهی‌نامه کاربران'],
                  ['purgeEventWaitlist', 'پاک‌سازی لیست انتظار (Waitlist) این رویداد'],
                  ['purgeEventAttendance', 'حذف سوابق حضور و غیاب کارگاه این رویداد'],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((cleanupOpts as any)[key])}
                      onChange={(e) => {
                        const next = { ...cleanupOpts, [key]: e.target.checked }
                        setCleanupOpts(next)
                        void previewEventCleanup(cleanupTarget, next)
                      }}
                      className="h-3.5 w-3.5 accent-rose-600"
                    />
                    <span className="text-[11px] font-medium">{label}</span>
                  </label>
                ))}
              </div>

              {dryRunResult && (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    پیش‌نمایش حذف: <strong>{dryRunResult.affectedCount}</strong> گواهی ·{' '}
                    <strong>{dryRunResult.filesDeleted}</strong> فایل PDF ({dryRunResult.freedMB} MB) ·{' '}
                    <strong>{dryRunResult.batchesRemovedCount}</strong> لیست شرکت‌کننده ({dryRunResult.participantRowsRemovedCount} ردیف) ·{' '}
                    <strong>{dryRunResult.notificationsRemovedCount}</strong> اعلان
                    {dryRunResult.waitlistRemovedCount ? ` · ${dryRunResult.waitlistRemovedCount} لیست انتظار` : ''}
                    {dryRunResult.attendanceRemovedCount ? ` · ${dryRunResult.attendanceRemovedCount} سابقه حضور` : ''}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={purging}
                    onClick={() => void executeEventCleanup()}
                    className="h-8 bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {purging ? 'در حال حذف...' : 'اجرای قطعی پاک‌سازی'}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Quick Age Purge Bar */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">حالت پاک‌سازی دستی بازه زمانی</label>
              <select value={purgeMode} onChange={(e) => setPurgeMode(e.target.value as RetentionMode)} className={FIELD_CLS}>
                <option value="full">حذف کامل از دیتابیس + PDF</option>
                <option value="files_only">حذف فقط PDF روی سرور</option>
              </select>
            </div>
            <div className="sm:col-span-2 flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">گواهی‌های قدیمی‌تر از:</label>
                <Input type="number" min={1} max={3650} value={ageValue} onChange={(e) => setAgeValue(e.target.value)} className="h-10 text-xs font-mono" />
              </div>
              <select value={ageUnit} onChange={(e) => setAgeUnit(e.target.value as 'hours' | 'days')} className={`${FIELD_CLS} w-28`}>
                <option value="days">روز پیش</option>
                <option value="hours">ساعت پیش</option>
              </select>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={purging}
              onClick={() => void handleBulkPurge('age')}
              className="h-10 text-xs border-rose-200 text-rose-600 hover:bg-rose-50"
            >
              پاک‌سازی بازه زمانی دلخواه
            </Button>
          </div>
        </div>
      )}

      {/* 3. Saved Imported Participant Lists (Batches) */}
      {batches.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-navy dark:text-white">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            <span>فهرست‌های شرکت‌کنندگان ذخیره‌شده ({batches.length.toLocaleString('fa-IR')} دسته)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-2.5 font-bold">رویداد / دسته</th>
                  <th className="p-2.5 font-bold">منبع ورودی</th>
                  <th className="p-2.5 font-bold">تعداد شرکت‌کننده</th>
                  <th className="p-2.5 font-bold">تاریخ ثبت</th>
                  <th className="p-2.5 font-bold">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {batches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-2.5">
                      <div className="font-bold text-navy dark:text-white">{b.courseTitle}</div>
                      <div className="text-[11px] font-mono text-slate-400" dir="ltr">
                        {b.id}
                      </div>
                    </td>
                    <td className="p-2.5 text-slate-600 dark:text-slate-300">
                      {b.sourceFileName || (b.sourceType === 'telegram' ? 'متن ۴خطی تلگرام' : b.sourceType === 'roster' ? 'لیست سایت' : 'اکسل/CSV')}
                    </td>
                    <td className="p-2.5 font-bold">{(b.participants?.length ?? b.totalCount).toLocaleString('fa-IR')} نفر</td>
                    <td className="p-2.5 text-slate-500">{new Date(b.createdAt).toLocaleDateString('fa-IR')}</td>
                    <td className="p-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1"
                          onClick={() =>
                            downloadSafeCsv(
                              `participants-${b.id}.csv`,
                              ['Name', 'English Name', 'Email', 'Phone', 'Role', 'Certificate ID'],
                              (b.participants || []).map((p) => [p.name, p.englishName, p.email, p.phone, p.role, p.certificateNo])
                            )
                          }
                        >
                          <Download className="h-3 w-3" /> خروجی CSV
                        </Button>
                        {isSuperAdmin && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] text-amber-700 border-amber-200 hover:bg-amber-50"
                              onClick={() => void handleDeleteBatch(b, false)}
                            >
                              حذف لیست
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50"
                              onClick={() => void handleDeleteBatch(b, true)}
                            >
                              حذف لیست + گواهی‌ها
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Full Issued Certificates Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            <Input
              placeholder="جستجو کد، نام فارسی/انگلیسی، ایمیل یا رویداد..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10 h-10 text-xs"
            />
          </div>
          <select value={filterCourseId} onChange={(e) => setFilterCourseId(e.target.value)} className={`${FIELD_CLS} max-w-[200px]`}>
            <option value="">همه رویدادها</option>
            <option value="manual">صدور تکی / دستی</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select value={filterRole} onChange={(e) => setFilterRole(e.target.value as any)} className={`${FIELD_CLS} max-w-[140px]`}>
            <option value="all">همه نقش‌ها</option>
            <option value="student">دانش‌پژوه</option>
            <option value="instructor">مدرس</option>
          </select>
          {selectedArchiveIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    const res = await apiFetch('/api/admin/certificates/print-pack', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ids: Array.from(selectedArchiveIds), preferPrintable: true }),
                    })
                    if (!res.ok) {
                      const d = await res.json().catch(() => ({}))
                      throw new Error(d?.error || 'دریافت بسته چاپی ناموفق بود.')
                    }
                    const blob = await res.blob()
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `BioNOVA-PrintPack-selected-${selectedArchiveIds.size}.pdf`
                    a.click()
                    setTimeout(() => URL.revokeObjectURL(url), 1500)
                    toast.success('فایل یکپارچه پرینتی موارد انتخاب‌شده آماده چاپ و دانلود شد.')
                  } catch (e: any) {
                    toast.error(e?.message || 'خطا در دانلود بسته چاپی')
                  }
                }}
                className="h-10 border-amber-300 bg-amber-50/80 text-amber-800 hover:bg-amber-100 text-xs gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                دانلود پرینتی یکجا ({selectedArchiveIds.size.toLocaleString('fa-IR')})
              </Button>
              {isSuperAdmin && (
                <Button
                  type="button"
                  size="sm"
                  disabled={purging}
                  onClick={() => void handleBulkPurge('selected')}
                  className="h-10 bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  پاک‌سازی {selectedArchiveIds.size.toLocaleString('fa-IR')} مورد انتخاب‌شده
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  {isSuperAdmin && (
                    <th className="p-3 w-10">
                      <input
                        type="checkbox"
                        checked={filteredCerts.length > 0 && filteredCerts.every((c) => selectedArchiveIds.has(String(c.id)))}
                        onChange={() => {
                          const ids = filteredCerts.map((c) => String(c.id))
                          const all = ids.length > 0 && ids.every((id) => selectedArchiveIds.has(id))
                          const next = new Set(selectedArchiveIds)
                          if (all) ids.forEach((id) => next.delete(id))
                          else ids.forEach((id) => next.add(id))
                          setSelectedArchiveIds(next)
                        }}
                        className="h-4 w-4 accent-primary"
                      />
                    </th>
                  )}
                  <th className="p-3 font-bold">شماره گواهی</th>
                  <th className="p-3 font-bold">دریافت‌کننده</th>
                  <th className="p-3 font-bold">رویداد / عنوان</th>
                  <th className="p-3 font-bold">وضعیت ارسال</th>
                  <th className="p-3 font-bold">تاریخ صدور / انقضا</th>
                  <th className="p-3 font-bold">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCerts.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin ? 7 : 6} className="p-10 text-center text-slate-500">
                      هیچ گواهی‌نامه‌ای با فیلتر انتخابی یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filteredCerts.map((cert) => {
                    const code = cert.certificateNo || cert.verificationCode || cert.id
                    return (
                      <tr key={cert.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        {isSuperAdmin && (
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedArchiveIds.has(String(cert.id))}
                              onChange={() => {
                                const next = new Set(selectedArchiveIds)
                                if (next.has(String(cert.id))) next.delete(String(cert.id))
                                else next.add(String(cert.id))
                                setSelectedArchiveIds(next)
                              }}
                              className="h-4 w-4 accent-primary"
                            />
                          </td>
                        )}
                        <td className="p-3 font-mono font-bold text-primary" dir="ltr">
                          <Link
                            to={`/verify-certificate/${encodeURIComponent(code)}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            {code}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-navy dark:text-white">{cert.recipientName || cert.userName}</span>
                            {cert.role === 'instructor' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                مدرس
                              </span>
                            )}
                          </div>
                          {cert.englishName && (
                            <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                              {cert.englishName}
                            </div>
                          )}
                          {(cert.recipientEmail || cert.userEmail) && (
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {cert.recipientEmail || cert.userEmail}
                            </div>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-navy dark:text-white">{cert.courseTitle}</div>
                          <div className="text-[11px] text-slate-500">{cert.courseNameEn || cert.title}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-col gap-0.5 text-[11px]">
                            <span className={cert.emailSent ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                              {cert.emailSent ? 'Gmail/Email: ارسال شد' : 'ایمیل: ارسال نشده'}
                            </span>
                            <span className={cert.notificationSent ? 'text-indigo-600' : 'text-slate-400'}>
                              {cert.userId ? (cert.notificationSent ? 'اعلان پنل: ارسال شد' : 'اعلان: ناموجود') : 'مهمان (بدون حساب سایت)'}
                            </span>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                              {cert.fileUrl && <span>آنلاین: {cert.fileSize || 'PDF'}</span>}
                              {cert.printFileUrl && <span className="text-amber-600">چاپی: {cert.printFileSize || 'PDF'}</span>}
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-slate-500">
                          <div>{new Date(cert.issuedAt).toLocaleDateString('fa-IR')}</div>
                          {cert.expiresAt && (
                            <div className="text-[10px] text-rose-600 mt-0.5">
                              حذف خودکار: {new Date(cert.expiresAt).toLocaleDateString('fa-IR')}
                            </div>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            {cert.fileUrl && (
                              <a
                                href={`/api/certificates/download/${encodeURIComponent(code)}?token=${encodeURIComponent(cert.downloadToken || '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="دانلود نسخه آنلاین (دارای مهر و امضا)"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            )}
                            {cert.printFileUrl && (
                              <a
                                href={`/api/certificates/download/${encodeURIComponent(code)}?variant=print&token=${encodeURIComponent(cert.printDownloadToken || '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300 bg-amber-50/70 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                title="دانلود نسخه پرینتی مدیریت (بدون مهر و امضا جهت چاپ حضوری)"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 px-2 text-[11px] gap-1"
                              title="ارسال اعلان و ایمیل گواهی"
                              onClick={async () => {
                                try {
                                  const res = await apiFetch('/api/admin/certificates/notify', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      ids: [cert.id],
                                      sendInApp: true,
                                      sendEmail: Boolean(cert.recipientEmail || cert.userEmail),
                                      attachPdf: true,
                                    }),
                                  })
                                  const d = await res.json()
                                  if (!res.ok) throw new Error(d?.error)
                                  toast.success(`اطلاع‌رسانی ارسال شد (ایمیل: ${d.emailSentCount}, اعلان: ${d.inAppSentCount})`)
                                  await onRefreshData()
                                } catch (e: any) {
                                  toast.error(e?.message || 'خطا در اطلاع‌رسانی')
                                }
                              }}
                            >
                              <Send className="h-3 w-3" />
                            </Button>
                            {isSuperAdmin && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleDeleteSingleCert(cert)}
                                className="h-8 w-8 p-0 text-rose-500 hover:bg-rose-50"
                                title="حذف گواهی"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
