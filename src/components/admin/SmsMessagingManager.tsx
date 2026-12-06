import { AutomaticSmsPanel } from './AutomaticSmsPanel'
import { ArchiveButton } from './ArchiveControls'
import { apiJson, apiFetch } from '@/lib/api'
import { useRef, useState, useEffect } from 'react'
import {
  Smartphone,
  Send,
  AlertTriangle,
  History,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Layers,
  ShieldCheck,
  TestTube2,
  XCircle,
  Clock,
  Mail,
  Award,
  Paperclip,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useContent } from '@/context/ContentContext'
import { analyzeSmsMessage, type SmsAnalysis } from '@/lib/smsEncoding'
import { toast } from 'sonner'

const ENV_LABELS: Record<string, string> = {
  SMS_ENABLED: 'فعال‌سازی پیامک (SMS_ENABLED=true)',
  MELIPAYAMAK_API_KEY: 'کلید API کنسول جدید (MELIPAYAMAK_API_KEY)',
  MELIPAYAMAK_MODE: 'حالت ارسال (advanced یا shared)',
  MELIPAYAMAK_FROM: 'شماره خط فرستنده اختصاصی (MELIPAYAMAK_FROM)',
  MELIPAYAMAK_BODY_ID: 'شناسه الگوی تأییدشده (MELIPAYAMAK_BODY_ID)',
  MELIPAYAMAK_PATTERN_ARGS: 'آرایه متغیرهای الگو (MELIPAYAMAK_PATTERN_ARGS)',
  SMS_SITE_URL: 'نشانی عمومی سایت (SMS_SITE_URL)',
}

export function SmsMessagingManager({ onOpenIntegrations }: { onOpenIntegrations?: () => void } = {}) {
  const { content } = useContent()
  const courses = content.courses || []

  const [recipientType, setRecipientType] = useState<'all' | 'course' | 'custom'>('course')
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || '')
  const [customPhone, setCustomPhone] = useState('')
  const [channel, setChannel] = useState<'sms' | 'notification' | 'both'>('sms')
  const [message, setMessage] = useState('')
  const [confirmPaidSms, setConfirmPaidSms] = useState(false)
  const [sending, setSending] = useState(false)
  const [history, setHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Authorized single-number test SMS state
  const [testPhone, setTestPhone] = useState('')
  const [testText, setTestText] = useState('پیامک آزمایشی سامانه بایونوا (شرکت آینده‌سازان زیست‌پژوه)')
  const [confirmTestSms, setConfirmTestSms] = useState(false)
  const [sendingTest, setSendingTest] = useState(false)
  const [testResult, setTestResult] = useState<any>(null)
  const testReqRef = useRef({ signature: '', id: '' })

  const requestRef = useRef({ signature: '', id: '' })
  const [automatic, setAutomatic] = useState(false)
  const [gateway, setGateway] = useState<any>(null)

  // Connected Gmail / Email & Certificate Notification Center state
  const [emailStatus, setEmailStatus] = useState<any>(null)
  const [certList, setCertList] = useState<any[]>([])
  const [emailCourseFilter, setEmailCourseFilter] = useState<string>(courses[0]?.id || 'all')
  const [emailOnlyUnsent, setEmailOnlyUnsent] = useState(true)
  const [emailCustomTo, setEmailCustomTo] = useState('')
  const [emailSubject, setEmailSubject] = useState('اطلاع‌رسانی رسمی BioNOVA — گواهی‌نامه و منابع رویداد')
  const [emailBody, setEmailBody] = useState(
    'با سلام و احترام،\nگواهی‌نامه و پیام اطلاع‌رسانی جدید شما در سامانه بایونوا ثبت و آماده شده است.'
  )
  const [emailOfflineUrl, setEmailOfflineUrl] = useState('')
  const [emailAttachPdf, setEmailAttachPdf] = useState(true)
  const [emailSendInApp, setEmailSendInApp] = useState(true)
  const [sendingEmailCenter, setSendingEmailCenter] = useState(false)

  const loadGatewayStatus = () => {
    apiJson('/api/admin/messages/status')
      .then(setGateway)
      .catch(() => setGateway({ enabled: false }))
    apiJson('/api/admin/messages/email-status')
      .then(setEmailStatus)
      .catch(() => setEmailStatus({ configured: false }))
    apiJson('/api/admin/certificates')
      .then((rows) => setCertList(Array.isArray(rows) ? rows : []))
      .catch(() => setCertList([]))
  }

  useEffect(() => {
    loadGatewayStatus()
  }, [])

  useEffect(() => {
    if (!selectedCourseId && courses[0]?.id) {
      setSelectedCourseId(courses[0].id)
    }
  }, [courses, selectedCourseId])

  // Reset explicit paid confirmation whenever audience, channel, or content changes
  useEffect(() => {
    setConfirmPaidSms(false)
  }, [recipientType, selectedCourseId, customPhone, channel, message])

  useEffect(() => {
    setConfirmTestSms(false)
  }, [testPhone, testText])

  const analysis: SmsAnalysis = analyzeSmsMessage(message)
  const testAnalysis: SmsAnalysis = analyzeSmsMessage(testText)
  const needsPaidConfirm = channel !== 'notification' || automatic

  const loadHistory = async () => {
    setLoadingHistory(true)
    try {
      const res = await apiFetch('/api/admin/messages/history')
      const data = await res.json()
      if (Array.isArray(data)) setHistory(data)
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoadingHistory(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const handleTemplate = (tmplText: string) => {
    setMessage(tmplText)
  }

  const matchingCertRecipients = certList.filter((c) => {
    if (emailCourseFilter !== 'all') {
      if (emailCourseFilter === 'manual' && c.courseId && c.courseId !== 'manual') return false
      if (emailCourseFilter !== 'manual' && c.courseId !== emailCourseFilter) return false
    }
    if (emailOnlyUnsent && c.emailSent) return false
    return Boolean(c.recipientEmail || c.userEmail)
  })

  const handleSendEmailCenter = async (mode: 'certificates' | 'custom') => {
    if (!emailStatus?.configured) {
      toast.error('درگاه ایمیل / Gmail SMTP هنوز تنظیم نشده است.')
      return
    }
    setSendingEmailCenter(true)
    try {
      if (mode === 'certificates') {
        const ids = matchingCertRecipients.map((c) => c.id)
        if (!ids.length) {
          toast.error('هیچ گواهی دارای ایمیل با فیلتر انتخاب‌شده یافت نشد.')
          return
        }
        const res = await apiFetch('/api/admin/certificates/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids,
            sendInApp: emailSendInApp,
            sendEmail: true,
            attachPdf: emailAttachPdf,
            offlineResourceUrl: emailOfflineUrl.trim() || undefined,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error || 'ارسال اعلان گواهی ناموفق بود.')
        toast.success(
          `اطلاع‌رسانی گواهی انجام شد: ${data.emailSentCount} ایمیل جیمیل + ${data.inAppSentCount} اعلان داخل سایت.`
        )
      } else {
        const parsedEmails = emailCustomTo
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
        if (!parsedEmails.length) {
          toast.error('حداقل یک نشانی ایمیل مقصد وارد کنید.')
          return
        }
        const res = await apiFetch('/api/admin/messages/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipients: parsedEmails.map((email) => ({ email })),
            subject: emailSubject,
            message: emailBody,
            sendInApp: emailSendInApp,
            attachCertificatePdf: emailAttachPdf,
            courseId: emailCourseFilter !== 'all' ? emailCourseFilter : undefined,
            offlineResourceUrl: emailOfflineUrl.trim() || undefined,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error || 'ارسال ایمیل ناموفق بود.')
        toast.success(`${data.sentCount} ایمیل با موفقیت ارسال شد${data.failedCount ? ` (${data.failedCount} ناموفق)` : ''}.`)
        setEmailCustomTo('')
      }
      loadGatewayStatus()
      void loadHistory()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ارسال از مرکز اطلاع‌رسانی ایمیل')
    } finally {
      setSendingEmailCenter(false)
    }
  }

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testPhone.trim()) {
      toast.error('شماره موبایل مجاز برای تست را وارد کنید.')
      return
    }
    if (testAnalysis.segmentCount > 2) {
      toast.error('پیامک آزمایشی باید حداکثر ۲ پارت باشد.')
      return
    }
    if (!confirmTestSms) {
      toast.error('برای ارسال پیامک آزمایشی، تأیید صریح هزینه پیامک را فعال کنید.')
      return
    }
    const signature = JSON.stringify({ test: true, phone: testPhone.trim(), content: testText.trim() })
    if (testReqRef.current.signature !== signature) {
      testReqRef.current = { signature, id: crypto.randomUUID() }
    }
    setSendingTest(true)
    setTestResult(null)
    try {
      const res = await apiFetch('/api/admin/messages/test-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testPhone.trim(),
          content: testText.trim(),
          confirmSms: true,
          requestId: testReqRef.current.id,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'ارسال پیامک آزمایشی ناموفق بود.')
      setTestResult(data)
      if (['pending', 'unknown'].includes(data.record?.status)) toast.warning(data.message)
      else toast.success(data.message)
      setConfirmTestSms(false)
      testReqRef.current = { signature: '', id: '' }
      loadHistory()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setSendingTest(false)
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) {
      toast.error('متن پیام الزامی است.')
      return
    }

    if (channel !== 'notification' && analysis.segmentCount > 5) {
      toast.error('پیامک باید حداکثر پنج بخش باشد.')
      return
    }

    if (needsPaidConfirm && !confirmPaidSms) {
      toast.error('پیش از ارسال، تیک تأیید نهایی پرداخت هزینه پیامک را فعال کنید.')
      return
    }

    const signature = JSON.stringify({ recipientType, selectedCourseId, customPhone, channel, message: message.trim() })
    if (requestRef.current.signature !== signature) {
      requestRef.current = { signature, id: crypto.randomUUID() }
    }
    setSending(true)
    try {
      const res = await apiFetch('/api/admin/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: requestRef.current.id,
          confirmSms: needsPaidConfirm ? confirmPaidSms : false,
          recipientType,
          courseId: recipientType === 'course' ? selectedCourseId : undefined,
          recipientPhone: recipientType === 'custom' ? customPhone : undefined,
          channel,
          content: message.trim(),
          dispatchedBy: 'مدیریت ارتباطات و اطلاع‌رسانی',
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در ارسال پیام')

      if (['pending', 'unknown'].includes(data.record?.status)) toast.warning(data.message)
      else toast.success(data.message || 'درخواست ثبت شد.')
      setMessage('')
      setConfirmPaidSms(false)
      requestRef.current = { signature: '', id: '' }
      loadHistory()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  const missingVars: string[] = Array.isArray(gateway?.missingVars) ? gateway.missingVars : []

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Provider Configuration & Diagnostics Card */}
      <div
        className={`border rounded-2xl p-4 sm:p-5 text-xs leading-7 space-y-3 ${
          gateway?.enabled
            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20'
            : 'border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {gateway?.enabled ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            )}
            <strong className="text-sm text-navy dark:text-white">
              ملی‌پیامک · کنسول جدید ({gateway?.mode === 'shared' ? 'حالت الگوی خدماتی / خط اشتراکی' : 'حالت خط اختصاصی'})
            </strong>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenIntegrations && (
              <button
                type="button"
                onClick={onOpenIntegrations}
                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-90"
              >
                تنظیم کلید API پیامک
              </button>
            )}
            <button
              type="button"
              onClick={loadGatewayStatus}
              className="text-[11px] text-slate-600 dark:text-slate-300 hover:text-primary inline-flex items-center gap-1"
            >
              <RefreshCw className="h-3 w-3" />
              بررسی مجدد
            </button>
            <a
              href="https://console.melipayamak.com/"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline font-semibold"
            >
              کنسول ملی‌پیامک
            </a>
          </div>
        </div>

        <p className="text-slate-700 dark:text-slate-300">
          {gateway?.enabled
            ? gateway.mode === 'shared'
              ? `تنظیمات ارسال با خط اشتراکی کامل است · الگوی ${Number(gateway.bodyId).toLocaleString('fa-IR')} · ${Number(gateway.argsCount).toLocaleString('fa-IR')} متغیر · حداکثر ۱۰۰ مخاطب در هر ارسال.`
              : `تنظیمات پیامک کامل است · خط فرستنده ${gateway.from} · حداکثر ۱۰۰ شماره در هر ارسال.`
            : `ارسال پیامک هنوز فعال نیست. ${gateway?.configurationError || 'تنظیمات پیامک را در سرور تکمیل کنید.'} اعلان درون‌سایتی بدون سرویس پیامک کار می‌کند.`}
        </p>

        {!gateway?.enabled && missingVars.length > 0 && (
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-800 p-3 space-y-1.5">
            <div className="font-bold text-amber-800 dark:text-amber-300 text-[11px]">
              تنظیمات محیطی (Environment Variables) ناقص در سرور:
            </div>
            <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
              {missingVars.map((v) => (
                <li key={v} className="flex items-center gap-2">
                  <XCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                  <span className="font-mono text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{v}</span>
                  <span>{ENV_LABELS[v] || v}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          توجه: ثبت وضعیت «پذیرفته‌شده» به معنای پذیرش درخواست توسط API ملی‌پیامک است و تضمین قطعی تحویل به گوشی کاربر (در صورت انسداد پیامک تبلیغاتی یا خاموش بودن گوشی) نیست. وضعیت تحویل نهایی را در کنسول ملی‌پیامک پیگیری کنید.
        </p>
      </div>

      {/* Authorized Single-Number Test SMS Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-navy dark:text-white flex items-center gap-2">
              <TestTube2 className="h-4 w-4 text-primary" />
              ارسال پیامک آزمایشی (فقط یک شماره مجاز)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              برای اطمینان از صحت تنظیمات ملی‌پیامک پیش از فعال‌سازی ارسال گروهی یا خودکار، فقط به یک شماره آزمایشی مجاز پیام بفرستید.
            </p>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {testAnalysis.charCount} کاراکتر · {testAnalysis.segmentCount} پارت
          </span>
        </div>

        <form onSubmit={handleSendTestSms} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              شماره موبایل آزمایشی مجاز:
            </label>
            <Input
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="09123456789"
              className="h-10 text-xs bg-white dark:bg-slate-950 font-mono"
              dir="ltr"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              متن کوتاه آزمایشی (حداکثر ۲ پارت):
            </label>
            <Input
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              maxLength={300}
              className="h-10 text-xs bg-white dark:bg-slate-950"
            />
          </div>
          <div className="md:col-span-3">
            <Button
              type="submit"
              variant="outline"
              disabled={sendingTest || !gateway?.enabled || !testPhone.trim() || !confirmTestSms || testAnalysis.segmentCount > 2}
              className="w-full h-10 text-xs"
            >
              <Send className={`h-3.5 w-3.5 ml-1.5 ${sendingTest ? 'animate-spin' : ''}`} />
              {sendingTest ? 'در حال ارسال تست...' : 'ارسال پیامک تست'}
            </Button>
          </div>

          <div className="md:col-span-12">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmTestSms}
                onChange={(e) => setConfirmTestSms(e.target.checked)}
                disabled={!gateway?.enabled}
                className="rounded border-slate-300"
              />
              <span>
                تأیید می‌کنم این پیامک آزمایشی فقط به یک شماره مجاز ارسال می‌شود و هزینه آن از اعتبار ملی‌پیامک کسر خواهد شد.
              </span>
            </label>
          </div>
        </form>

        {testResult && (
          <div
            className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
              testResult.record?.status === 'accepted'
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300'
                : 'border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300'
            }`}
          >
            <span>{testResult.message}</span>
            {Array.isArray(testResult.record?.providerIds) && testResult.record.providerIds.length > 0 && (
              <span className="font-mono text-[11px]">شناسه پیگیری: {testResult.record.providerIds[0]}</span>
            )}
          </div>
        )}
      </section>

      <AutomaticSmsPanel onEnabled={setAutomatic} />

      {automatic && (
        <p className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/20 p-4 text-xs leading-7">
          ارسال خودکار فعال است؛ انتخاب «اعلان سایت» هم می‌تواند پیامک و هزینه ایجاد کند. انتخاب «پیامک + اعلان» فقط یک‌بار پیامک ارسال می‌کند.
        </p>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-black text-navy dark:text-white flex items-center gap-2">
            <Smartphone className="h-6 w-6 text-primary" />
            سامانه پیام‌رسانی و ارسال پیامک (SMS Gateway)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            اطلاع‌رسانی به دانشجویان دوره‌ها با رعایت لغو اشتراک پیامکی (Opt-Out) و پیگیری نتیجهٔ درخواست‌ها
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadHistory}
          disabled={loadingHistory}
          className="text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ml-1.5 ${loadingHistory ? 'animate-spin' : ''}`} />
          به‌روزرسانی تاریخچه
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Composer Form */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <form onSubmit={handleSend} className="space-y-4">
            {/* Target Audience */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  گروه مخاطبان پیام:
                </label>
                <select
                  value={recipientType}
                  onChange={(e) => setRecipientType(e.target.value as any)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-navy dark:text-white focus:ring-2 focus:ring-primary"
                >
                  <option value="course">دانشجویان یک رویداد خاص</option>
                  <option value="all">تمام کاربران ثبت‌نام شده در سایت</option>
                  <option value="custom">شماره موبایل یا مخاطب خاص</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  کانال ارسال پیام:
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as any)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-navy dark:text-white focus:ring-2 focus:ring-primary"
                >
                  <option value="sms">پیامک مخابراتی (SMS)</option>
                  <option value="notification">اعلان درون‌پلتفرمی (In-App)</option>
                  <option value="both">هردو (پیامک + اعلان سایت)</option>
                </select>
              </div>
            </div>

            {recipientType === 'course' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  انتخاب رویداد / دوره آموزشی مقصد:
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-navy dark:text-white focus:ring-2 focus:ring-primary"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {recipientType === 'custom' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  شماره موبایل گیرنده:
                </label>
                <Input
                  value={customPhone}
                  onChange={(e) => setCustomPhone(e.target.value)}
                  placeholder="۰۹۱۵۰۰۰۰۰۰۰"
                  className="h-10 text-xs bg-white dark:bg-slate-950 font-mono"
                  dir="ltr"
                />
              </div>
            )}

            {/* Quick Templates */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  قالب‌های آماده و استاندارد پیامک:
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleTemplate(
                      'دانش‌پژوه گرامی، جلسه جدید دوره تا ۳۰ دقیقه دیگر آغاز می‌شود. لینک ورود در داشبورد شما فعال شد: bionovaac.ir'
                    )
                  }
                  className="px-2.5 py-1 text-[11px] bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  شروع وبینار
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleTemplate(
                      'اسلایدهای آموزشی و فایل ضبط شده جلسه در پنل کاربری شما بارگذاری گردید: bionovaac.ir'
                    )
                  }
                  className="px-2.5 py-1 text-[11px] bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  بارگذاری فایل‌ها
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleTemplate(
                      'گواهی‌نامه رسمی پایان دوره صادر گردید. جهت دریافت مدرک خود به بخش مدارک داشبورد بایونوا مراجعه فرمایید.'
                    )
                  }
                  className="px-2.5 py-1 text-[11px] bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  صدور گواهی‌نامه
                </button>
              </div>
            </div>

            {/* Message Area */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                متن پیام:
              </label>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="متن پیامک یا اطلاعیه خود را بنویسید..."
                rows={4}
                className="text-xs bg-slate-50 dark:bg-slate-950 font-sans"
              />
            </div>

            {gateway?.mode === 'shared' && (
              <p className="text-xs text-muted-foreground leading-7">
                پیام با متن ثابتِ الگوی تأییدشده ارسال می‌شود و متن بالا در متغیر تنظیم‌شده قرار می‌گیرد. ترتیب متغیرها از تنظیمات سرور خوانده می‌شود. شمارش زیر فقط مربوط به متن واردشده است؛ هزینه و تعداد بخش نهایی شامل متن ثابت الگو و بقیهٔ متغیرها هم می‌شود.
              </p>
            )}

            {/* Live UCS-2 / GSM-7 Meter */}
            <div className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-primary" />
                  {gateway?.mode === 'shared' ? 'اندازهٔ متن متغیر اعلان:' : 'تحلیل مخابراتی پیام:'}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {analysis.encoding} ({analysis.isUnicode ? 'یونیکد فارسی' : 'لاتین استاندارد'})
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">تعداد کاراکتر</div>
                  <div className="font-mono font-bold text-navy dark:text-white mt-0.5">{analysis.charCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">تعداد بخش (پارت)</div>
                  <div
                    className={`font-mono font-bold mt-0.5 ${
                      analysis.segmentCount > 3 ? 'text-amber-500' : 'text-primary'
                    }`}
                  >
                    {analysis.segmentCount} پارت
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">باقیمانده در این پارت</div>
                  <div className="font-mono font-bold text-emerald-600 mt-0.5">
                    {analysis.charsLeftInCurrentSegment}
                  </div>
                </div>
              </div>

              {analysis.warning && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-[11px]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>{analysis.warning}</span>
                </div>
              )}
            </div>

            {/* Inline Explicit Paid-SMS Confirmation (replaces browser confirm) */}
            {needsPaidConfirm && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/20 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>تأییدیه ارسال پیامک هزینه‌دار</span>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none leading-6">
                  <input
                    type="checkbox"
                    checked={confirmPaidSms}
                    onChange={(e) => setConfirmPaidSms(e.target.checked)}
                    className="mt-1 rounded border-amber-400"
                  />
                  <span>
                    مخاطبان انتخاب‌شده، متن پیام و تعداد بخش ({analysis.segmentCount} پارت) را بررسی کرده‌ام و تأیید می‌کنم هزینه ارسال از اعتبار ملی‌پیامک کسر شود. کاربرانی که دریافت پیامک را غیرفعال کرده‌اند، به‌صورت خودکار حذف می‌شوند.
                  </span>
                </label>
              </div>
            )}

            <Button
              type="submit"
              disabled={
                sending ||
                !message.trim() ||
                (needsPaidConfirm && !confirmPaidSms) ||
                (channel !== 'notification' && (!gateway?.enabled || analysis.segmentCount > 5))
              }
              className="w-full text-xs bg-primary text-white hover:bg-primary/90 h-10"
            >
              <Send className={`h-3.5 w-3.5 ml-1.5 ${sending ? 'animate-spin' : ''}`} />
              {sending ? 'در حال ارسال پیام...' : 'تایید و ارسال نهایی پیام'}
            </Button>
          </form>
        </div>

        {/* History Column */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <span className="font-bold text-xs text-navy dark:text-white flex items-center gap-1.5">
              <History className="h-4 w-4 text-slate-400" />
              تاریخچه پیام‌های ارسالی اخیر
            </span>
            <span className="text-[10px] text-slate-400 font-mono">{history.length} رکورد</span>
          </div>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {history.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">هنوز پیامی ارسال نشده است.</div>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-semibold text-primary">
                      {h.isTest
                        ? '🧪 پیامک تست'
                        : h.channel === 'email_smtp_gmail'
                          ? '✉️ ایمیل جیمیل / SMTP'
                          : h.channel === 'email_api' || h.channel === 'email'
                            ? '✉️ ایمیل رسمی'
                            : h.channel === 'sms'
                              ? '📱 پیامک'
                              : h.channel === 'both'
                                ? '📲 پیامک + اعلان'
                                : '🔔 اعلان سایت'}
                    </span>
                    <span className="font-mono">{new Date(h.createdAt || h.sentAt).toLocaleDateString('fa-IR')}</span>
                  </div>

                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-[11px]">{h.content}</p>
                  <ArchiveButton kind="messages" id={h.id} onDone={loadHistory} label="حذف سابقه" />

                  <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-800 text-[10px] text-slate-500">
                    <span>
                      مخاطب: {h.recipientName || h.target || '—'}
                      {h.optOutSkippedCount > 0 && ` (${h.optOutSkippedCount} لغو اشتراک)`}
                    </span>
                    <span
                      className={`flex items-center gap-1 font-semibold ${
                        h.status === 'unknown'
                          ? 'text-amber-600'
                          : h.status === 'pending'
                            ? 'text-slate-500'
                            : 'text-emerald-600'
                      }`}
                    >
                      {h.status === 'unknown' ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : h.status === 'pending' ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {h.status === 'simulated'
                        ? 'ثبت آزمایشی؛ بدون ارسال واقعی'
                        : h.status === 'pending'
                          ? 'در انتظار نتیجه؛ کنسول را بررسی کنید'
                          : h.status === 'unknown'
                            ? 'نتیجه نامشخص؛ کنسول را بررسی کنید'
                            : h.status === 'accepted'
                              ? `پذیرفته‌شده در سرویس برای ${h.acceptedCount} شماره`
                              : `اعلان ثبت‌شده برای ${h.deliveredCount ?? 0} عضو`}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Connected Gmail / Email & Certificate Notification Center */}
      <section
        aria-label="مرکز اطلاع‌رسانی جیمیل و گواهی‌نامه‌ها"
        className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-black text-navy dark:text-white flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-600" />
              <span>مرکز اطلاع‌رسانی ایمیل / Gmail و آماده‌سازی گواهی‌نامه‌ها</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              اتصال مستقیم به درگاه Gmail SMTP برای ارسال اطلاع‌رسانی آماده شدن گواهی همراه با پیوست PDF و لینک محتوای آفلاین
            </p>
          </div>
          <div className="flex items-center gap-2">
            {emailStatus?.configured ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-bold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                متصل به {emailStatus.smtpHost || emailStatus.transport} ({emailStatus.senderEmail})
              </span>
            ) : (
              onOpenIntegrations && (
                <Button type="button" variant="outline" size="sm" onClick={onOpenIntegrations} className="h-8 text-xs">
                  تنظیم Gmail SMTP در یکپارچه‌سازی
                </Button>
              )
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          {/* Quick Notify Certificate Holders */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-navy dark:text-white">
              <Award className="h-4 w-4 text-amber-500" />
              <span>اطلاع‌رسانی گروهی آماده شدن گواهی‌نامه مشتریان</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              <select
                value={emailCourseFilter}
                onChange={(e) => setEmailCourseFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
              >
                <option value="all">همه رویدادها</option>
                {courses.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailOnlyUnsent}
                  onChange={(e) => setEmailOnlyUnsent(e.target.checked)}
                  className="h-3.5 w-3.5 accent-primary"
                />
                <span>فقط ایمیل‌های ارسال‌نشده</span>
              </label>
            </div>
            <Input
              dir="ltr"
              value={emailOfflineUrl}
              onChange={(e) => setEmailOfflineUrl(e.target.value)}
              placeholder="لینک اختیاری فایل ضبط‌شده / آفلاین رویداد..."
              className="h-9 text-xs font-mono"
            />
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={emailAttachPdf} onChange={(e) => setEmailAttachPdf(e.target.checked)} className="h-3.5 w-3.5 accent-primary" />
                <Paperclip className="h-3.5 w-3.5 text-indigo-600" />
                <span>پیوست فایل PDF گواهی</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={emailSendInApp} onChange={(e) => setEmailSendInApp(e.target.checked)} className="h-3.5 w-3.5 accent-primary" />
                <span>همراه با اعلان داخل سایت</span>
              </label>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                تعداد واجد شرایط ارسال ایمیل: <strong>{matchingCertRecipients.length.toLocaleString('fa-IR')}</strong> نفر
              </span>
              <Button
                type="button"
                size="sm"
                disabled={sendingEmailCenter || !emailStatus?.configured || matchingCertRecipients.length === 0}
                onClick={() => void handleSendEmailCenter('certificates')}
                className="h-9 text-xs gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingEmailCenter ? 'در حال ارسال...' : 'ارسال ایمیل گواهی‌ها با جیمیل'}
              </Button>
            </div>
          </div>

          {/* Direct Custom Email / Broadcast */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-navy dark:text-white">
              <Mail className="h-4 w-4 text-emerald-600" />
              <span>ارسال ایمیل دلخواه از طریق درگاه جیمیل / ایمیل رسمی</span>
            </div>
            <Input
              dir="ltr"
              value={emailCustomTo}
              onChange={(e) => setEmailCustomTo(e.target.value)}
              placeholder="user1@gmail.com, user2@gmail.com"
              className="h-9 text-xs font-mono"
            />
            <Input
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="موضوع ایمیل..."
              className="h-9 text-xs"
            />
            <Textarea
              rows={2}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="متن ایمیل یا پیام اطلاع‌رسانی..."
              className="text-xs"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={sendingEmailCenter || !emailStatus?.configured}
                onClick={() => void handleSendEmailCenter('custom')}
                className="h-9 text-xs gap-1.5"
              >
                <Mail className="h-3.5 w-3.5" />
                ارسال ایمیل سفارشی
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
