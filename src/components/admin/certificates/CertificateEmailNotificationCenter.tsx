import { useMemo, useState } from 'react'
import { Bell, CheckCircle2, Mail, Paperclip, RefreshCw, Save, Send, AlertTriangle, Link as LinkIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import {
  FIELD_CLS,
  type BatchRecord,
  type CertificateEmailConfig,
  type EngineStatus,
} from './types'

interface Props {
  certificates: any[]
  courses: any[]
  batches: BatchRecord[]
  engine: EngineStatus | null
  emailConfig: CertificateEmailConfig
  onEmailConfigChange: (next: CertificateEmailConfig) => void
  onSaveEmailConfig?: () => Promise<void> | void
  canSaveSettings?: boolean
  onRefreshData: () => Promise<void> | void
}

export function CertificateEmailNotificationCenter({
  certificates,
  courses,
  batches,
  engine,
  emailConfig,
  onEmailConfigChange,
  onSaveEmailConfig,
  canSaveSettings = false,
  onRefreshData,
}: Props) {
  const [filterCourseId, setFilterCourseId] = useState('all')
  const [filterBatchId, setFilterBatchId] = useState('all')
  const [filterEmailStatus, setFilterEmailStatus] = useState<'all' | 'unsent' | 'sent'>('unsent')
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [sendInApp, setSendInApp] = useState(true)
  const [sendEmail, setSendEmail] = useState(true)
  const [forceResendInApp, setForceResendInApp] = useState(false)
  const [dispatching, setDispatching] = useState(false)
  const [savingTpl, setSavingTpl] = useState(false)

  const filteredCerts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return certificates.filter((c) => {
      if (filterCourseId !== 'all') {
        if (filterCourseId === 'manual' && c.courseId && c.courseId !== 'manual') return false
        if (filterCourseId !== 'manual' && c.courseId !== filterCourseId) return false
      }
      if (filterBatchId !== 'all' && c.batchId !== filterBatchId) return false
      if (filterEmailStatus === 'unsent' && c.emailSent) return false
      if (filterEmailStatus === 'sent' && !c.emailSent) return false
      if (q) {
        const hit = [c.userName, c.recipientName, c.englishName, c.recipientEmail, c.userEmail, c.certificateNo, c.verificationCode, c.courseTitle]
          .some((v) => String(v || '').toLowerCase().includes(q))
        if (!hit) return false
      }
      return true
    })
  }, [certificates, filterCourseId, filterBatchId, filterEmailStatus, search])

  const unsentEmailCount = useMemo(
    () => certificates.filter((c) => !c.emailSent && (c.recipientEmail || c.userEmail)).length,
    [certificates]
  )

  const selectUnsentWithEmail = () => {
    const next = new Set(
      filteredCerts
        .filter((c) => !c.emailSent && Boolean(c.recipientEmail || c.userEmail))
        .map((c) => String(c.id))
    )
    setSelectedIds(next)
    toast.info(`${next.size.toLocaleString('fa-IR')} گواهی آماده ارسال ایمیل انتخاب شد.`)
  }

  const toggleAllVisible = () => {
    const visibleIds = filteredCerts.map((c) => String(c.id))
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id))
    const next = new Set(selectedIds)
    if (allSelected) {
      visibleIds.forEach((id) => next.delete(id))
    } else {
      visibleIds.forEach((id) => next.add(id))
    }
    setSelectedIds(next)
  }

  const handleDispatch = async (targetIds: string[]) => {
    if (!targetIds.length) {
      toast.error('حداقل یک گواهی‌نامه را برای اطلاع‌رسانی انتخاب کنید.')
      return
    }
    if (!sendInApp && !sendEmail) {
      toast.error('حداقل یکی از کانال‌های اعلان داخل سایت یا ایمیل/Gmail را فعال کنید.')
      return
    }
    if (sendEmail && !engine?.emailConfigured) {
      toast.error('درگاه Gmail/SMTP هنوز در تنظیمات یکپارچه‌سازی پیکربندی نشده است.')
      return
    }
    const ok = await confirmAction(
      `آیا برای ${targetIds.length.toLocaleString('fa-IR')} نفر اعلان/ایمیل آماده‌سازی گواهی ارسال شود؟${emailConfig.attachPdf && sendEmail ? ' (همراه با پیوست PDF گواهی‌نامه)' : ''}`,
      { title: 'تأیید ارسال از مرکز اطلاع‌رسانی گواهی‌نامه‌ها', confirmLabel: 'ارسال اکنون' }
    )
    if (!ok) return

    setDispatching(true)
    try {
      const res = await apiFetch('/api/admin/certificates/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: targetIds,
          sendInApp,
          sendEmail,
          attachPdf: emailConfig.attachPdf,
          subjectTemplate: emailConfig.subjectTemplate,
          bodyTemplate: emailConfig.bodyTemplate,
          offlineResourceUrl: emailConfig.includeOfflineLink ? emailConfig.offlineResourceUrl : '',
          replyTo: emailConfig.replyTo,
          forceResendInApp,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'ارسال ناموفق بود.')
      toast.success(
        `ارسال تکمیل شد: ${Number(data.emailSentCount || 0).toLocaleString('fa-IR')} ایمیل موفق · ${Number(data.inAppSentCount || 0).toLocaleString('fa-IR')} اعلان پنل کاربری${data.emailFailedCount ? ` · ${data.emailFailedCount} خطا` : ''}`
      )
      setSelectedIds(new Set())
      await onRefreshData()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در اطلاع‌رسانی گواهی‌نامه‌ها')
    } finally {
      setDispatching(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Gmail & Notification Connection Status Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 ${
          engine?.emailConfigured
            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/25'
            : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/25'
        }`}
      >
        <div className="flex items-start gap-3">
          {engine?.emailConfigured ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="text-xs leading-6">
            <div className="font-extrabold text-navy dark:text-white flex flex-wrap items-center gap-2">
              <span>مرکز اطلاع‌رسانی و ارسال جیمیل / ایمیل گواهی‌نامه‌ها</span>
              {engine?.emailConfigured ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">
                  متصل ({engine.emailHost || engine.emailTransport || 'SMTP'})
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px]">در انتظار پیکربندی SMTP / Gmail</span>
              )}
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              {engine?.emailConfigured
                ? `فرستنده فعال: ${engine.emailFrom || 'تنظیم‌شده'} — آماده ارسال PDF پیوست‌شده گواهی و لینک دسترسی آنلاین برای دانش‌پژوهان و مدرسان.`
                : 'برای ارسال مستقیم گواهی‌ها از طریق جیمیل، در تب تنظیمات سیستم ← یکپارچه‌سازی، پریست Gmail SMTP (smtp.gmail.com) و App Password را ذخیره کنید.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 font-bold text-slate-700 dark:text-slate-200">
            در انتظار ایمیل: <span className="text-primary">{unsentEmailCount.toLocaleString('fa-IR')}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void onRefreshData()} className="h-9 text-xs gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            بروزرسانی
          </Button>
        </div>
      </div>

      {/* Customizable Email Template & Offline Link Editor */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-navy dark:text-white">
            <Mail className="h-4 w-4 text-primary" />
            <span>سفارشی‌سازی متن ایمیل اطلاع‌رسانی و لینک محتوای آفلاین</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(engine?.emailPresets || []).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onEmailConfigChange({
                    ...emailConfig,
                    subjectTemplate: preset.subjectTemplate,
                    bodyTemplate: preset.bodyTemplate,
                  })
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {preset.label}
              </button>
            ))}
            {canSaveSettings && onSaveEmailConfig && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
                disabled={savingTpl}
                onClick={async () => {
                  setSavingTpl(true)
                  try {
                    await onSaveEmailConfig()
                  } finally {
                    setSavingTpl(false)
                  }
                }}
              >
                <Save className="h-3.5 w-3.5" />
                {savingTpl ? 'در حال ذخیره...' : 'ذخیره الگوی ایمیل'}
              </Button>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">موضوع ایمیل (Subject Template)</label>
            <Input
              value={emailConfig.subjectTemplate}
              onChange={(e) => onEmailConfigChange({ ...emailConfig, subjectTemplate: e.target.value })}
              className="text-xs font-mono"
              dir="auto"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
              <LinkIcon className="h-3.5 w-3.5 text-slate-400" />
              <span>لینک دسترسی آفلاین / ویدئوهای ضبط‌شده رویداد (اختیاری — معادل mailer.py)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={emailConfig.includeOfflineLink}
                onChange={(e) => onEmailConfigChange({ ...emailConfig, includeOfflineLink: e.target.checked })}
                className="h-4 w-4 accent-primary"
                title="افزودن لینک آفلاین به متن ایمیل"
              />
              <Input
                dir="ltr"
                value={emailConfig.offlineResourceUrl}
                onChange={(e) =>
                  onEmailConfigChange({
                    ...emailConfig,
                    offlineResourceUrl: e.target.value,
                    includeOfflineLink: Boolean(e.target.value.trim()),
                  })
                }
                placeholder="https://bionovaac.ir/events/... یا لینک دانلود فیلم دوره"
                className="text-xs font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">متن پیام ایمیل (متغیرهای مجاز)</label>
          <textarea
            rows={6}
            dir="auto"
            value={emailConfig.bodyTemplate}
            onChange={(e) => onEmailConfigChange({ ...emailConfig, bodyTemplate: e.target.value })}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs text-navy dark:text-white leading-6"
          />
          <p className="text-[11px] text-slate-500 mt-1" dir="ltr">
            Variables: {'{recipientNameEn}'}, {'{recipientName}'}, {'{courseTitle}'}, {'{courseTitleEn}'}, {'{certId}'}, {'{verifyUrl}'}, {'{downloadUrl}'}, {'{dashboardUrl}'}, {'{offlineLine}'}, {'{expiryLine}'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input type="checkbox" checked={sendInApp} onChange={(e) => setSendInApp(e.target.checked)} className="h-4 w-4 accent-primary" />
            <Bell className="h-3.5 w-3.5 text-amber-600" />
            <span>ارسال اعلان در زنگوله و داشبورد داخل سایت</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} className="h-4 w-4 accent-primary" />
            <Mail className="h-3.5 w-3.5 text-emerald-600" />
            <span>ارسال ایمیل از طریق درگاه جیمیل / SMTP</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={emailConfig.attachPdf}
              onChange={(e) => onEmailConfigChange({ ...emailConfig, attachPdf: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <Paperclip className="h-3.5 w-3.5 text-indigo-600" />
            <span>پیوست فایل PDF گواهی‌نامه در ایمیل</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-500">
            <input type="checkbox" checked={forceResendInApp} onChange={(e) => setForceResendInApp(e.target.checked)} className="h-3.5 w-3.5 accent-primary" />
            <span>ارسال مجدد اعلان داخل سایت (حتی اگر قبلاً ارسال شده)</span>
          </label>
        </div>
      </div>

      {/* Recipient Queue & One-Click Dispatch */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو نام، ایمیل یا کد گواهی..."
              className="h-9 max-w-[220px] text-xs"
            />
            <select value={filterCourseId} onChange={(e) => setFilterCourseId(e.target.value)} className={`${FIELD_CLS} max-w-[190px] h-9`}>
              <option value="all">همه رویدادها</option>
              <option value="manual">صدور دستی / بدون رویداد</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select value={filterBatchId} onChange={(e) => setFilterBatchId(e.target.value)} className={`${FIELD_CLS} max-w-[170px] h-9`}>
              <option value="all">همه دسته‌ها</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.courseTitle} ({b.totalCount})
                </option>
              ))}
            </select>
            <select value={filterEmailStatus} onChange={(e) => setFilterEmailStatus(e.target.value as any)} className={`${FIELD_CLS} max-w-[155px] h-9`}>
              <option value="unsent">فقط ارسال‌نشده‌ها</option>
              <option value="sent">فقط ایمیل ارسال‌شده</option>
              <option value="all">همه وضعیت‌ها</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={selectUnsentWithEmail} className="h-9 text-xs">
              انتخاب خودکار ایمیل‌های ارسال‌نشده
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={dispatching || selectedIds.size === 0}
              onClick={() => void handleDispatch(Array.from(selectedIds))}
              className="h-9 text-xs gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {dispatching ? 'در حال ارسال...' : `ارسال برای ${selectedIds.size.toLocaleString('fa-IR')} مورد انتخاب‌شده`}
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 sticky top-0 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={filteredCerts.length > 0 && filteredCerts.every((c) => selectedIds.has(String(c.id)))}
                    onChange={toggleAllVisible}
                    className="h-4 w-4 accent-primary"
                  />
                </th>
                <th className="p-3 font-bold">شماره گواهی</th>
                <th className="p-3 font-bold">گیرنده (فارسی / انگلیسی)</th>
                <th className="p-3 font-bold">ایمیل مقصد</th>
                <th className="p-3 font-bold">رویداد</th>
                <th className="p-3 font-bold">وضعیت ایمیل و اعلان</th>
                <th className="p-3 font-bold">اقدام سریع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-500">
                    هیچ گواهی‌نامه‌ای با فیلتر انتخابی در صف اطلاع‌رسانی نیست.
                  </td>
                </tr>
              ) : (
                filteredCerts.map((cert) => {
                  const idStr = String(cert.id)
                  const emailAddr = cert.recipientEmail || cert.userEmail
                  return (
                    <tr key={idStr} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(idStr)}
                          onChange={() => {
                            const next = new Set(selectedIds)
                            if (next.has(idStr)) next.delete(idStr)
                            else next.add(idStr)
                            setSelectedIds(next)
                          }}
                          className="h-4 w-4 accent-primary"
                        />
                      </td>
                      <td className="p-3 font-mono font-bold text-primary" dir="ltr">
                        {cert.certificateNo || cert.verificationCode}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-navy dark:text-white">{cert.recipientName || cert.userName}</div>
                        {cert.englishName && (
                          <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                            {cert.englishName}
                          </div>
                        )}
                      </td>
                      <td className="p-3 font-mono text-[11px]" dir="ltr">
                        {emailAddr || <span className="text-rose-500 font-sans">بدون ایمیل</span>}
                      </td>
                      <td className="p-3">{cert.courseTitle}</td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1">
                          {cert.emailSent ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                              <CheckCircle2 className="h-3 w-3" /> ایمیل ارسال شد
                            </span>
                          ) : cert.emailError ? (
                            <span className="text-[11px] text-rose-600" title={cert.emailError}>
                              خطا: {String(cert.emailError).slice(0, 32)}
                            </span>
                          ) : (
                            <span className="text-[11px] text-amber-600 font-medium">ایمیل ارسال نشده</span>
                          )}
                          <span className="text-[10px] text-slate-500">
                            {cert.userId
                              ? cert.notificationSent
                                ? 'اعلان پنل کاربری: ارسال شد'
                                : 'اعلان پنل کاربری: آماده'
                              : 'شرکت‌کننده مهمان (ایمیل مستقیم)'}
                          </span>
                        </div>
                      </td>
                      <td className="p-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={dispatching}
                          onClick={() => void handleDispatch([idStr])}
                          className="h-8 text-[11px] gap-1"
                        >
                          <Send className="h-3 w-3" />
                          {cert.emailSent ? 'ارسال مجدد' : 'ارسال اکنون'}
                        </Button>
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
  )
}
