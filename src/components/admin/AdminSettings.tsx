import { useEffect, useState } from 'react'
import { apiJson } from '@/lib/api'
import { toast } from 'sonner'
import {
  Mail,
  MessageSquare,
  Globe,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Send,
  Copy,
  KeyRound,
  Plus,
  Trash2,
  Save,
  Server,
  Lock,
  Cloud,
  CreditCard,
  Percent,
} from 'lucide-react'
import { DEFAULT_TAX_RATE_PERCENT, normalizeTaxRatePercent } from '@/lib/tax'

type SettingsSection = 'all' | 'payment' | 'smtp' | 'email_api' | 'sms' | 'domain_mail'
type DnsGuideProvider = 'zoho' | 'cloudflare_resend' | 'cpanel'

interface DnsCheckResult {
  domain: string
  checkedAt: string
  dkimSelector: string
  readyScore: number
  checks: {
    mx: { ok: boolean; records: Array<{ exchange: string; priority: number }>; summary: string }
    spf: { ok: boolean; records: string[]; summary: string }
    dmarc: { ok: boolean; records: string[]; summary: string }
    dkim: { ok: boolean; records: string[]; summary: string }
  }
}

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

const cardCls =
  'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6'

const EMAIL_API_PRESETS = [
  { id: 'resend', label: 'Resend API', apiUrl: 'https://api.resend.com/emails' },
  { id: 'brevo', label: 'Brevo API', apiUrl: 'https://api.brevo.com/v3/smtp/email' },
  { id: 'custom', label: 'HTTPS سفارشی', apiUrl: '' },
] as const

const SMTP_PRESETS = [
  { id: 'gmail', label: 'Gmail SMTP (smtp.gmail.com · پورت ۴۶۵ SSL)', host: 'smtp.gmail.com', port: 465, secure: true },
  { id: 'cpanel', label: 'هاست / cPanel (mail.bionovaac.ir)', host: 'mail.bionovaac.ir', port: 465, secure: true },
  { id: 'zoho', label: 'Zoho Mail (smtp.zoho.com)', host: 'smtp.zoho.com', port: 465, secure: true },
  { id: 'starttls', label: 'STARTTLS (پورت ۵۸۷)', host: '', port: 587, secure: false },
] as const

const DNS_GUIDES: Record<
  DnsGuideProvider,
  {
    title: string
    subtitle: string
    records: Array<{ type: string; host: string; value: string; priority?: string; note: string }>
  }
> = {
  zoho: {
    title: 'Zoho Mail (صندوق ورودی سازمانی روی bionovaac.ir + ارسال SMTP)',
    subtitle: 'مناسب برای دریافت و ارسال رسمی روی info@bionovaac.ir و اتصال مستقیم از بخش تنظیمات SMTP.',
    records: [
      { type: 'MX', host: '@', priority: '10', value: 'mx.zoho.com', note: 'سرور اصلی دریافت ایمیل' },
      { type: 'MX', host: '@', priority: '20', value: 'mx2.zoho.com', note: 'سرور پشتیبان دریافت ایمیل' },
      { type: 'MX', host: '@', priority: '50', value: 'mx3.zoho.com', note: 'سرور سوم دریافت ایمیل' },
      { type: 'TXT', host: '@', value: 'v=spf1 include:zohomail.com ~all', note: 'تأیید SPF دامنه' },
      {
        type: 'TXT',
        host: '_dmarc',
        value: 'v=DMARC1; p=quarantine; rua=mailto:info@bionovaac.ir; adkim=r; aspf=r',
        note: 'سیاست محافظت DMARC',
      },
      {
        type: 'TXT',
        host: 'zmail._domainkey',
        value: 'مقدار کلید عمومی DKIM دریافت‌شده از کنسول Zoho Mail',
        note: 'امضای دیجیتال DKIM (سلکتور: zmail)',
      },
    ],
  },
  cloudflare_resend: {
    title: 'Cloudflare Email Routing (دریافت) + Resend API (ارسال سریع)',
    subtitle: 'ایمیل‌های ورودی به info@bionovaac.ir به ایمیل مدیر هدایت می‌شوند و ارسال از طریق Email API انجام می‌شود.',
    records: [
      { type: 'MX', host: '@', priority: '10', value: 'route1.mx.cloudflare.net', note: 'Cloudflare Email Routing' },
      { type: 'MX', host: '@', priority: '20', value: 'route2.mx.cloudflare.net', note: 'سرور دوم Cloudflare' },
      { type: 'TXT', host: '@', value: 'v=spf1 include:_spf.mx.cloudflare.net include:amazonses.com ~all', note: 'تأیید SPF' },
      { type: 'TXT', host: '_dmarc', value: 'v=DMARC1; p=quarantine; rua=mailto:info@bionovaac.ir', note: 'سیاست DMARC' },
      {
        type: 'TXT',
        host: 'resend._domainkey',
        value: 'کلید DKIM اختصاصی دریافت‌شده از داشبورد Resend (Domains -> bionovaac.ir)',
        note: 'امضای DKIM سرویس Resend',
      },
    ],
  },
  cpanel: {
    title: 'ایمیل اختصاصی هاست (cPanel / DirectAdmin)',
    subtitle: 'صندوق info@bionovaac.ir را روی هاست ایجاد کرده و مشخصات mail.bionovaac.ir را در بخش SMTP ثبت کنید.',
    records: [
      { type: 'A', host: 'mail', value: 'آدرس IP سرور ایمیل هاست شما', note: 'بدون پروکسی Cloudflare (DNS Only)' },
      { type: 'MX', host: '@', priority: '0', value: 'mail.bionovaac.ir', note: 'هدایت ایمیل‌های ورودی' },
      { type: 'TXT', host: '@', value: 'v=spf1 a mx ip4:SERVER_IP ~all', note: 'جایگزینی SERVER_IP با آی‌پی واقعی' },
      { type: 'TXT', host: '_dmarc', value: 'v=DMARC1; p=quarantine; rua=mailto:info@bionovaac.ir', note: 'سیاست DMARC' },
      {
        type: 'TXT',
        host: 'default._domainkey',
        value: 'کلید DKIM تولیدشده در بخش Email Deliverability کنترل‌پنل هاست',
        note: 'امضای DKIM هاست',
      },
    ],
  },
}

function makeRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sms-test-${crypto.randomUUID()}`
  }
  return `sms-test-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

export function AdminSettings({
  onJumpToSmsCenter,
}: {
  onJumpToSmsCenter?: () => void
}) {
  const [section, setSection] = useState<SettingsSection>('all')
  const [loading, setLoading] = useState(true)

  // SMS API Credentials state
  const [smsSource, setSmsSource] = useState<'panel' | 'env' | 'unconfigured'>('unconfigured')
  const [smsStatus, setSmsStatus] = useState<any>(null)
  const [smsForm, setSmsForm] = useState({
    enabled: false,
    mode: 'shared' as 'shared' | 'advanced',
    apiKey: '',
    hasApiKey: false,
    apiKeyMasked: '',
    from: '',
    bodyId: '',
    loginBodyId: '',
    patternArgs: '["{message}"]',
    siteUrl: 'https://bionovaac.ir',
    autoNotifications: false,
    maxSegments: 2,
    updatedAt: '' as string | null,
    updatedBy: '' as string | null,
  })
  const [savingSms, setSavingSms] = useState(false)
  const [testSmsPhone, setTestSmsPhone] = useState('')
  const [confirmTestSmsPaid, setConfirmTestSmsPaid] = useState(false)
  const [sendingTestSms, setSendingTestSms] = useState(false)

  // Email (SMTP + Email API + Domain Mail) state
  const [emailSource, setEmailSource] = useState<'panel' | 'env' | 'unconfigured'>('unconfigured')
  const [emailStatus, setEmailStatus] = useState<any>(null)
  const [emailForm, setEmailForm] = useState({
    transport: 'smtp' as 'smtp' | 'api',
    providerPreset: 'smtp',
    fromName: 'بایونوا | BioNOVA',
    fromEmail: 'info@bionovaac.ir',
    replyTo: 'info@bionovaac.ir',
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPassword: '',
    hasSmtpPassword: false,
    smtpPasswordMasked: '',
    apiUrl: '',
    apiKey: '',
    hasApiKey: false,
    apiKeyMasked: '',
    emailLoginRequired: false,
    domain: 'bionovaac.ir',
    domainAliases: ['info@bionovaac.ir', 'support@bionovaac.ir', 'noreply@bionovaac.ir'],
    dkimSelector: 'default',
    updatedAt: '' as string | null,
    updatedBy: '' as string | null,
  })
  const [savingSmtp, setSavingSmtp] = useState(false)
  const [savingEmailApi, setSavingEmailApi] = useState(false)
  const [testEmailTo, setTestEmailTo] = useState('')
  const [sendingTestEmail, setSendingTestEmail] = useState(false)

  // Domain mail & DNS state
  const [dnsGuide, setDnsGuide] = useState<DnsGuideProvider>('zoho')
  const [dnsResult, setDnsResult] = useState<DnsCheckResult | null>(null)
  const [checkingDns, setCheckingDns] = useState(false)
  const [newAlias, setNewAlias] = useState('')

  // Direct official email composer
  const [composeForm, setComposeForm] = useState({
    fromAlias: 'info@bionovaac.ir',
    to: '',
    subject: '',
    message: '',
  })
  const [sendingOfficial, setSendingOfficial] = useState(false)
  const [sentHistory, setSentHistory] = useState<any[]>([])

  // Payment Gateway state
  const [paymentSource, setPaymentSource] = useState<'panel' | 'env' | 'default'>('default')
  const [paymentStatus, setPaymentStatus] = useState<any>(null)
  const [paymentTxs, setPaymentTxs] = useState<any[]>([])
  const [paymentForm, setPaymentForm] = useState({
    enabled: true,
    provider: 'sandbox' as 'sandbox' | 'zarinpal' | 'idpay',
    sandbox: true,
    merchantId: '',
    hasMerchantId: false,
    merchantIdMasked: '',
    apiKey: '',
    hasApiKey: false,
    apiKeyMasked: '',
    callbackBase: '',
    bundleDiscountPercent: 10,
    updatedAt: '' as string | null,
    updatedBy: '' as string | null,
  })
  const [savingPayment, setSavingPayment] = useState(false)
  const [testingPayment, setTestingPayment] = useState(false)
  const [paymentTestResult, setPaymentTestResult] = useState<{
    ok: boolean
    message: string
    latencyMs?: number
    sandbox?: boolean
  } | null>(null)

  // Super Admin Global Tax Settings (strictly independent from discounts and refund policy)
  const [taxForm, setTaxForm] = useState<{
    ratePercent: number
    updatedAt: string | null
    updatedBy: string | null
  }>({
    ratePercent: DEFAULT_TAX_RATE_PERCENT,
    updatedAt: null,
    updatedBy: null,
  })
  const [savingTax, setSavingTax] = useState(false)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [smsRes, emailRes, historyRes, payRes, taxRes] = await Promise.all([
        apiJson('/api/admin/integrations/sms'),
        apiJson('/api/admin/integrations/email'),
        apiJson('/api/admin/integrations/email/history').catch(() => ({ items: [] })),
        apiJson('/api/admin/integrations/payment').catch(() => null),
        apiJson('/api/admin/tax/settings').catch(() => null),
      ])
      if (taxRes) {
        setTaxForm({
          ratePercent: normalizeTaxRatePercent(taxRes.ratePercent, DEFAULT_TAX_RATE_PERCENT),
          updatedAt: taxRes.updatedAt || null,
          updatedBy: taxRes.updatedBy || null,
        })
      }
      if (payRes) {
        setPaymentSource(payRes.source || 'default')
        setPaymentStatus(payRes.status || null)
        setPaymentTxs(Array.isArray(payRes.recentTransactions) ? payRes.recentTransactions : [])
        setPaymentForm((prev) => ({
          ...prev,
          ...(payRes.config || {}),
          merchantId: '',
          apiKey: '',
        }))
      }
      setSmsSource(smsRes.source)
      setSmsStatus(smsRes.status)
      setSmsForm((prev) => ({
        ...prev,
        ...smsRes.config,
        apiKey: '',
      }))

      setEmailSource(emailRes.source)
      setEmailStatus(emailRes.status)
      setEmailForm((prev) => ({
        ...prev,
        ...emailRes.config,
        smtpPassword: '',
        apiKey: '',
      }))
      setComposeForm((prev) => ({
        ...prev,
        fromAlias: emailRes.config?.fromEmail || 'info@bionovaac.ir',
      }))
      setSentHistory(Array.isArray(historyRes?.items) ? historyRes.items : [])
    } catch (e: any) {
      toast.error(e.message || 'خطا در بارگذاری تنظیمات سامانه')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
  }, [])

  const savePaymentSettings = async (opts?: { clearMerchantId?: boolean; clearApiKey?: boolean }) => {
    setSavingPayment(true)
    try {
      const res = await apiJson('/api/admin/integrations/payment', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: paymentForm.enabled,
          provider: paymentForm.provider,
          sandbox: paymentForm.sandbox,
          merchantId: paymentForm.merchantId,
          apiKey: paymentForm.apiKey,
          clearMerchantId: Boolean(opts?.clearMerchantId),
          clearApiKey: Boolean(opts?.clearApiKey),
          callbackBase: paymentForm.callbackBase,
          bundleDiscountPercent: paymentForm.bundleDiscountPercent,
        }),
      })
      setPaymentStatus(res.status)
      setPaymentTestResult(null)
      toast.success('تنظیمات درگاه پرداخت آنلاین با موفقیت ذخیره شد.')
      await loadAll()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات درگاه پرداخت ناموفق بود.')
    } finally {
      setSavingPayment(false)
    }
  }

  const saveTaxSettings = async () => {
    const normalized = normalizeTaxRatePercent(taxForm.ratePercent, -1)
    if (normalized < 0 || normalized > 100) {
      toast.error('نرخ مالیات سراسری باید عددی بین ۰ تا ۱۰۰ درصد باشد.')
      return
    }
    setSavingTax(true)
    try {
      const res = await apiJson('/api/admin/tax/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ratePercent: normalized }),
      })
      setTaxForm({
        ratePercent: normalizeTaxRatePercent(res?.ratePercent, normalized),
        updatedAt: res?.updatedAt || new Date().toISOString(),
        updatedBy: res?.updatedBy || null,
      })
      toast.success('نرخ مالیات سراسری با موفقیت ذخیره شد و بر خریدهای آینده اعمال می‌شود.')
    } catch (e: any) {
      toast.error(e.message || 'ذخیره نرخ مالیات سراسری ناموفق بود.')
    } finally {
      setSavingTax(false)
    }
  }

  const handleTestPaymentConnection = async () => {
    setTestingPayment(true)
    setPaymentTestResult(null)
    try {
      const res = await apiJson('/api/admin/integrations/payment/test', { method: 'POST' })
      setPaymentTestResult({
        ok: Boolean(res?.ok),
        message: res?.message || 'اتصال درگاه با موفقیت آزمایش شد.',
        latencyMs: res?.latencyMs,
        sandbox: res?.sandbox,
      })
      toast.success(res?.message || 'آزمایش اتصال درگاه انجام شد.')
    } catch (e: any) {
      const msg = e?.message || 'آزمایش اتصال درگاه ناموفق بود.'
      setPaymentTestResult({ ok: false, message: msg })
      toast.error(msg)
    } finally {
      setTestingPayment(false)
    }
  }

  const saveSmtpSettings = async (opts?: { clearSmtpPassword?: boolean; activateSmtp?: boolean }) => {
    setSavingSmtp(true)
    try {
      const nextTransport = opts?.activateSmtp ? 'smtp' : emailForm.transport
      const res = await apiJson('/api/admin/integrations/email', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transport: nextTransport,
          providerPreset: nextTransport === 'smtp' ? 'smtp' : emailForm.providerPreset,
          fromName: emailForm.fromName,
          fromEmail: emailForm.fromEmail,
          replyTo: emailForm.replyTo,
          smtpHost: emailForm.smtpHost,
          smtpPort: emailForm.smtpPort,
          smtpSecure: emailForm.smtpSecure,
          smtpUser: emailForm.smtpUser,
          smtpPassword: emailForm.smtpPassword,
          clearSmtpPassword: Boolean(opts?.clearSmtpPassword),
          emailLoginRequired: emailForm.emailLoginRequired,
        }),
      })
      setEmailStatus(res.status)
      toast.success(
        opts?.activateSmtp
          ? 'تنظیمات SMTP ذخیره و به‌عنوان مسیر فعال ارسال ایمیل تنظیم شد.'
          : 'تنظیمات SMTP با رمزنگاری امن در پایگاه داده ذخیره شد.'
      )
      await loadAll()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات SMTP ناموفق بود.')
    } finally {
      setSavingSmtp(false)
    }
  }

  const saveEmailApiSettings = async (opts?: { clearApiKey?: boolean; activateApi?: boolean }) => {
    setSavingEmailApi(true)
    try {
      const nextTransport = opts?.activateApi ? 'api' : emailForm.transport
      const res = await apiJson('/api/admin/integrations/email', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transport: nextTransport,
          providerPreset: emailForm.providerPreset === 'smtp' ? 'resend' : emailForm.providerPreset,
          fromName: emailForm.fromName,
          fromEmail: emailForm.fromEmail,
          replyTo: emailForm.replyTo,
          apiUrl: emailForm.apiUrl,
          apiKey: emailForm.apiKey,
          clearApiKey: Boolean(opts?.clearApiKey),
          emailLoginRequired: emailForm.emailLoginRequired,
        }),
      })
      setEmailStatus(res.status)
      toast.success(
        opts?.activateApi
          ? 'پیکربندی Email API ذخیره و به‌عنوان مسیر فعال ارسال ایمیل تنظیم شد.'
          : 'پیکربندی Email API با رمزنگاری امن در پایگاه داده ذخیره شد.'
      )
      await loadAll()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات Email API ناموفق بود.')
    } finally {
      setSavingEmailApi(false)
    }
  }

  const saveDomainSettings = async (aliasesOverride?: string[]) => {
    setSavingSmtp(true)
    try {
      await apiJson('/api/admin/integrations/email', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: emailForm.domain,
          domainAliases: aliasesOverride || emailForm.domainAliases,
          dkimSelector: emailForm.dkimSelector,
        }),
      })
      toast.success('تنظیمات دامنه و نشانی‌های ایمیل ذخیره شد.')
      await loadAll()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات دامنه ناموفق بود.')
    } finally {
      setSavingSmtp(false)
    }
  }

  const saveSmsCredentials = async (clearApiKey = false) => {
    setSavingSms(true)
    try {
      const res = await apiJson('/api/admin/integrations/sms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: smsForm.enabled,
          mode: smsForm.mode,
          apiKey: smsForm.apiKey,
          clearApiKey,
          from: smsForm.from,
          bodyId: smsForm.bodyId,
          loginBodyId: smsForm.loginBodyId,
          patternArgs: smsForm.patternArgs,
          siteUrl: smsForm.siteUrl,
          autoNotifications: smsForm.autoNotifications,
          maxSegments: smsForm.maxSegments,
        }),
      })
      setSmsStatus(res.status)
      toast.success('اعتبارنامه‌های API پیامک با رمزنگاری امن ذخیره و فوراً اعمال شد.')
      await loadAll()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره اعتبارنامه‌های پیامک ناموفق بود.')
    } finally {
      setSavingSms(false)
    }
  }

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true)
    try {
      const res = await apiJson('/api/admin/security/email-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: testEmailTo.trim() || undefined }),
      })
      toast.success(res.message || 'ایمیل آزمایشی ارسال شد.')
    } catch (e: any) {
      toast.error(e.message || 'ارسال ایمیل آزمایشی ناموفق بود.')
    } finally {
      setSendingTestEmail(false)
    }
  }

  const handleSendTestSms = async () => {
    if (!testSmsPhone.trim()) return toast.error('شماره موبایل مقصد (مثلاً 09123456789) را وارد کنید.')
    if (!confirmTestSmsPaid) return toast.error('تیک تأیید ارسال پیامک آزمایشی را بزنید.')
    setSendingTestSms(true)
    try {
      const res = await apiJson('/api/admin/messages/test-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testSmsPhone.trim(),
          confirmSms: true,
          requestId: makeRequestId(),
          content: 'پیامک آزمایشی تنظیمات سامانه بایونوا (bionovaac.ir)',
        }),
      })
      toast.success(res.message || 'درخواست پیامک آزمایشی ثبت شد.')
      setConfirmTestSmsPaid(false)
    } catch (e: any) {
      toast.error(e.message || 'ارسال پیامک آزمایشی ناموفق بود.')
    } finally {
      setSendingTestSms(false)
    }
  }

  const runLiveDnsCheck = async () => {
    setCheckingDns(true)
    try {
      const params = new URLSearchParams({
        domain: emailForm.domain || 'bionovaac.ir',
        dkimSelector: emailForm.dkimSelector || 'default',
      })
      const data = await apiJson(`/api/admin/security/domain-email-dns?${params.toString()}`)
      setDnsResult(data)
      toast.success(`بررسی زنده DNS برای ${data.domain} انجام شد (${data.readyScore} از ۴ رکورد فعال).`)
    } catch (e: any) {
      toast.error(e.message || 'بررسی DNS ناموفق بود.')
    } finally {
      setCheckingDns(false)
    }
  }

  const handleSendOfficialEmail = async () => {
    if (!composeForm.to.trim() || !composeForm.subject.trim() || !composeForm.message.trim()) {
      return toast.error('گیرنده، موضوع و متن ایمیل را کامل کنید.')
    }
    setSendingOfficial(true)
    try {
      const res = await apiJson('/api/admin/integrations/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(composeForm),
      })
      toast.success(`ایمیل رسمی از ${res.from} به ${res.to} ارسال شد.`)
      setComposeForm((prev) => ({ ...prev, subject: '', message: '' }))
      const historyRes = await apiJson('/api/admin/integrations/email/history').catch(() => ({ items: [] }))
      setSentHistory(Array.isArray(historyRes?.items) ? historyRes.items : [])
    } catch (e: any) {
      toast.error(e.message || 'ارسال ایمیل رسمی ناموفق بود.')
    } finally {
      setSendingOfficial(false)
    }
  }

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} کپی شد.`)
    } catch {
      toast.error('کپی انجام نشد.')
    }
  }

  const addAlias = async () => {
    const cleaned = newAlias.trim().toLowerCase()
    const full = cleaned.includes('@') ? cleaned : `${cleaned}@${emailForm.domain || 'bionovaac.ir'}`
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(full)) {
      return toast.error('نشانی ایمیل معتبر نیست (مثلاً support@bionovaac.ir).')
    }
    if (emailForm.domainAliases.includes(full)) {
      return toast.error('این نشانی از قبل در فهرست وجود دارد.')
    }
    const next = [...emailForm.domainAliases, full]
    setEmailForm((prev) => ({ ...prev, domainAliases: next }))
    setNewAlias('')
    await saveDomainSettings(next)
  }

  const removeAlias = async (alias: string) => {
    if (emailForm.domainAliases.length <= 1) return toast.error('حداقل یک نشانی فرستنده باید باقی بماند.')
    const next = emailForm.domainAliases.filter((a) => a !== alias)
    setEmailForm((prev) => ({ ...prev, domainAliases: next }))
    await saveDomainSettings(next)
  }

  const showPayment = section === 'all' || section === 'payment'
  const showSmtp = section === 'all' || section === 'smtp'
  const showEmailApi = section === 'all' || section === 'email_api'
  const showSms = section === 'all' || section === 'sms'
  const showDomainMail = section === 'domain_mail'
  const activeGuide = DNS_GUIDES[dnsGuide]

  return (
    <section className="space-y-6" dir="rtl">
      {/* Top Status & Controls Header */}
      <header className={`${cardCls} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>تنظیمات زیرساخت ارتباطی مدیر کل · ذخیره‌سازی رمزنگاری‌شده در پایگاه داده</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            پیکربندی SMTP، اعتبارنامه‌های SMS API و سرویس Email API
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            مقادیر ذخیره‌شده در این بخش به‌صورت رمزنگاری‌شده در شیء پیکربندی امن سرور ذخیره شده و جایگزین متغیرهای <code className="font-mono text-slate-700 dark:text-slate-300">.env</code> می‌شوند (بدون نیاز به راه‌اندازی مجدد).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0 text-xs">
          <div className="flex items-center gap-1.5">
            {emailStatus?.configured ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            )}
            <span className="text-slate-500 dark:text-slate-400">ایمیل:</span>
            <strong className="text-slate-900 dark:text-white">
              {emailStatus?.configured
                ? `فعال (${emailStatus.transport === 'api' ? 'Email API' : 'SMTP'})`
                : 'پیکربندی نشده'}
            </strong>
          </div>

          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">/</span>

          <div className="flex items-center gap-1.5">
            {smsStatus?.enabled ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            )}
            <span className="text-slate-500 dark:text-slate-400">پیامک:</span>
            <strong className="text-slate-900 dark:text-white">
              {smsStatus?.enabled ? 'فعال (ملی‌پیامک)' : 'غیرفعال / ناقص'}
            </strong>
          </div>

          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">/</span>

          <div className="flex items-center gap-1.5">
            {paymentStatus?.enabled ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            )}
            <span className="text-slate-500 dark:text-slate-400">درگاه پرداخت:</span>
            <strong className="text-slate-900 dark:text-white">
              {paymentStatus?.enabled
                ? paymentStatus?.liveConfigured
                  ? `متصل (${paymentStatus.providerLabel})`
                  : 'حالت آزمایشی (Sandbox)'
                : 'غیرفعال'}
            </strong>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </button>
        </div>
      </header>

      {/* Clean Segmented Section Selector */}
      <nav
        aria-label="بخش‌های تنظیمات مدیر کل"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-1.5"
      >
        {(
          [
            ['all', 'همه تنظیمات API و درگاه'],
            ['payment', 'درگاه پرداخت آنلاین (تومان)'],
            ['smtp', 'تنظیمات SMTP'],
            ['email_api', 'پیکربندی Email API'],
            ['sms', 'اعتبارنامه‌های SMS API'],
            ['domain_mail', 'ایمیل دامنه bionovaac.ir و DNS'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              section === key
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* ── SECTION 0: INSTANT ONLINE PAYMENT GATEWAY ────────────────────── */}
      {showPayment && (
        <div className={`${cardCls} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>درگاه پرداخت آنلاین شتابی (زرین‌پال / آی‌دی‌پی / شبیه‌ساز تست)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                منبع فعلی:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {paymentSource === 'panel'
                    ? 'تنظیمات امن پایگاه داده'
                    : paymentSource === 'env'
                    ? 'متغیرهای .env'
                    : 'حالت پیش‌فرض آزمایشی (Sandbox)'}
                </strong>
                {' · '}واحد پرداخت مشتریان:{' '}
                <strong className="text-primary">تومان (تسویه و تأیید خودکار از سمت سرور)</strong>
                {paymentForm.updatedAt && ` · آخرین ذخیره توسط ${paymentForm.updatedBy || 'مدیر کل'}`}
              </p>
            </div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {paymentStatus?.liveConfigured
                ? 'کلید مرچنت واقعی ثبت شده است'
                : 'در نبود کلید مرچنت واقعی، پرداخت‌ها از مسیر تست امن داخلی پردازش می‌شوند'}
            </div>
          </div>

          {paymentForm.enabled && (!paymentStatus?.liveConfigured || paymentForm.sandbox || paymentForm.provider === 'sandbox') && (
            <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
              <div>
                <p className="font-bold">درگاه پرداخت آنلاین در حالت شبیه‌ساز / آزمایشی (Sandbox) فعال است</p>
                <p className="text-[11px] mt-0.5 opacity-90">
                  زیرساخت کامل پرداخت آنی در سراسر سایت آماده است. پس از دریافت Merchant ID زرین‌پال یا API Key آیدی‌پی، آن را در کادرهای زیر وارد کرده و تیک حالت آزمایشی را بردارید تا درگاه شتابی واقعی فعال شود.
                </p>
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <label className="flex items-center justify-between gap-3 py-3 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  فعال‌سازی دکمه پرداخت آنلاین آنی برای کاربران
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  علاوه بر کارت‌به‌کارت، گزینه پرداخت آنی بانکی در سبد خرید و خدمات نمایش داده می‌شود.
                </div>
              </div>
              <input
                type="checkbox"
                checked={paymentForm.enabled}
                onChange={(e) => setPaymentForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="h-4 w-4 accent-primary shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-3 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  حالت آزمایشی (Sandbox Mode)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  هنگام تست یا پیش از دریافت نماد/مرچنت نهایی روشن بگذارید تا تراکنش آزمایشی با موفقیت شبیه‌سازی شود.
                </div>
              </div>
              <input
                type="checkbox"
                checked={paymentForm.sandbox}
                onChange={(e) => setPaymentForm((p) => ({ ...p, sandbox: e.target.checked }))}
                className="h-4 w-4 accent-primary shrink-0"
              />
            </label>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>ارائه‌دهنده درگاه (PSP)</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">PAYMENT_GATEWAY_PROVIDER</span>
              </span>
              <select
                value={paymentForm.provider}
                onChange={(e) =>
                  setPaymentForm((p) => ({
                    ...p,
                    provider: e.target.value as 'sandbox' | 'zarinpal' | 'idpay',
                  }))
                }
                className={inputCls}
              >
                <option value="sandbox">شبیه‌ساز داخلی بایونوا (Sandbox Simulator)</option>
                <option value="zarinpal">زرین‌پال (Zarinpal v4 — تومان)</option>
                <option value="idpay">آی‌دی‌پی (IDPay v1.1)</option>
              </select>
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>کد پذیرنده / Merchant ID</span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {paymentForm.hasMerchantId ? `ذخیره‌شده: ${paymentForm.merchantIdMasked}` : 'MERCHANT_ID'}
                </span>
              </span>
              <input
                type="password"
                dir="ltr"
                value={paymentForm.merchantId}
                onChange={(e) => setPaymentForm((p) => ({ ...p, merchantId: e.target.value }))}
                placeholder={paymentForm.hasMerchantId ? 'برای حفظ کد ذخیره‌شده خالی بگذارید' : 'مثلاً 36-char Zarinpal Merchant UUID'}
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>کلید API (برای IDPay / درگاه‌های دارای Token)</span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {paymentForm.hasApiKey ? `ذخیره‌شده: ${paymentForm.apiKeyMasked}` : 'API_KEY'}
                </span>
              </span>
              <input
                type="password"
                dir="ltr"
                value={paymentForm.apiKey}
                onChange={(e) => setPaymentForm((p) => ({ ...p, apiKey: e.target.value }))}
                placeholder={paymentForm.hasApiKey ? 'برای حفظ کلید ذخیره‌شده خالی بگذارید' : 'X-API-KEY یا توکن اختیاری'}
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block lg:col-span-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نشانی پایه بازگشت از بانک (Callback Base URL — اختیاری)</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">CALLBACK_BASE</span>
              </span>
              <input
                type="url"
                dir="ltr"
                value={paymentForm.callbackBase}
                onChange={(e) => setPaymentForm((p) => ({ ...p, callbackBase: e.target.value }))}
                placeholder="https://bionovaac.ir (خالی = تشخیص خودکار از درخواست کاربر)"
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                تخفیف خودکار خرید تجمیعی سبد (۲+ آیتم) — درصد
              </span>
              <input
                type="number"
                dir="ltr"
                min={0}
                max={50}
                step={1}
                value={paymentForm.bundleDiscountPercent}
                onChange={(e) =>
                  setPaymentForm((p) => ({
                    ...p,
                    bundleDiscountPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  }))
                }
                className={`${inputCls} font-mono tabular-nums`}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap gap-2">
              {paymentForm.hasMerchantId && (
                <button
                  type="button"
                  disabled={savingPayment}
                  onClick={() => void savePaymentSettings({ clearMerchantId: true })}
                  className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold whitespace-nowrap"
                >
                  پاک کردن Merchant ID
                </button>
              )}
              {paymentForm.hasApiKey && (
                <button
                  type="button"
                  disabled={savingPayment}
                  onClick={() => void savePaymentSettings({ clearApiKey: true })}
                  className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold whitespace-nowrap"
                >
                  پاک کردن API Key
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={testingPayment || savingPayment}
                onClick={() => void handleTestPaymentConnection()}
                className="h-9 px-3.5 rounded-lg border border-primary/40 text-primary hover:bg-primary/5 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${testingPayment ? 'animate-spin' : ''}`} />
                {testingPayment ? 'در حال آزمایش...' : 'آزمایش اتصال درگاه'}
              </button>
              <button
                type="button"
                disabled={savingPayment}
                onClick={() => void savePaymentSettings()}
                className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {savingPayment ? 'در حال ذخیره...' : 'ذخیره تنظیمات درگاه پرداخت'}
              </button>
            </div>
          </div>

          {paymentTestResult && (
            <div
              role="status"
              className={`p-3.5 rounded-lg border text-xs flex items-start gap-2 ${
                paymentTestResult.ok
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
              }`}
            >
              {paymentTestResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <div className="flex-1">
                <p className="font-bold">{paymentTestResult.message}</p>
                {typeof paymentTestResult.latencyMs === 'number' && (
                  <p className="text-[11px] opacity-80 mt-0.5 font-mono tabular-nums">
                    زمان پاسخ سرور درگاه: {paymentTestResult.latencyMs.toLocaleString('fa-IR')} میلی‌ثانیه
                  </p>
                )}
              </div>
            </div>
          )}

          {paymentTxs.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                آخرین تراکنش‌های درگاه پرداخت ({paymentTxs.length.toLocaleString('fa-IR')})
              </div>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 font-bold">شناسه</th>
                      <th className="py-2 px-3 font-bold">کاربر</th>
                      <th className="py-2 px-3 font-bold">درگاه</th>
                      <th className="py-2 px-3 font-bold">مبلغ (تومان)</th>
                      <th className="py-2 px-3 font-bold">وضعیت</th>
                      <th className="py-2 px-3 font-bold">کد رهگیری</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paymentTxs.slice(0, 12).map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 px-3 font-mono text-[11px]" dir="ltr">{tx.id}</td>
                        <td className="py-2 px-3">{tx.userName || tx.userId}</td>
                        <td className="py-2 px-3 font-mono text-[11px]">
                          {tx.provider}{tx.sandbox ? ' (تست)' : ''}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums font-bold">
                          {Number(tx.amountToman || 0).toLocaleString('fa-IR')} تومان
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={
                              tx.status === 'verified'
                                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                                : tx.status === 'failed'
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : 'text-amber-600 dark:text-amber-400 font-bold'
                            }
                          >
                            {tx.status === 'verified' ? 'تأیید و تسویه شده' : tx.status === 'failed' ? 'ناموفق' : 'در انتظار پرداخت'}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] tabular-nums" dir="ltr">
                          {tx.refId || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── SECTION 0B: SUPER ADMIN GLOBAL TAX SYSTEM ────────────────────── */}
      {showPayment && (
        <div className={`${cardCls} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Percent className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>سیستم مالیات سراسری محصولات و خدمات (مختص مدیر کل)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                این نرخ به‌صورت یکپارچه روی تمام خریدهای آینده (پمفلت‌ها، اشتراک‌های بانک سؤال، دوره‌های آنلاین/حضوری و خدمات) در تسویه‌حساب محاسبه و در سفارش ذخیره می‌شود. سفارش‌های پیشین نرخ و مبلغ مالیات ثبت‌شدهٔ خود را حفظ می‌کنند و تغییری نمی‌کنند.
              </p>
            </div>
            {taxForm.updatedAt && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                آخرین تغییر توسط {taxForm.updatedBy || 'مدیر کل'} در{' '}
                {new Date(taxForm.updatedAt).toLocaleDateString('fa-IR')}
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-[260px_1fr] items-end gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                نرخ مالیات سراسری (درصد، پیش‌فرض ۱۰٪)
              </span>
              <input
                type="number"
                dir="ltr"
                min={0}
                max={100}
                step={0.1}
                value={taxForm.ratePercent}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  setTaxForm((prev) => ({
                    ...prev,
                    ratePercent: Number.isFinite(val) ? Math.max(0, Math.min(100, val)) : 0,
                  }))
                }}
                className={`${inputCls} font-mono tabular-nums font-bold`}
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-2.5 text-xs">
              <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                مثال محاسبه برای مبلغ پایه{' '}
                <strong className="text-slate-900 dark:text-white">۱۰۰٬۰۰۰ تومان</strong>:{' '}
                مالیات{' '}
                <strong className="text-primary">
                  {Math.round((100000 * normalizeTaxRatePercent(taxForm.ratePercent, 10)) / 100).toLocaleString('fa-IR')} تومان
                </strong>{' '}
                · جمع کل{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {(100000 + Math.round((100000 * normalizeTaxRatePercent(taxForm.ratePercent, 10)) / 100)).toLocaleString('fa-IR')} تومان
                </strong>
              </span>
              <button
                type="button"
                disabled={savingTax}
                onClick={() => void saveTaxSettings()}
                className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                {savingTax ? 'در حال ذخیره...' : 'ذخیره نرخ مالیات سراسری'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Sender Identity Bar (applies to both SMTP & Email API) */}
      {(showSmtp || showEmailApi) && (
        <div className={`${cardCls} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                هویت فرستنده ایمیل و مسیر فعال ارسال
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                منبع فعلی:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {emailSource === 'panel' ? 'تنظیمات امن پایگاه داده' : emailSource === 'env' ? 'متغیرهای .env' : 'تنظیم نشده'}
                </strong>
                {' · '}مسیر فعال فعلی:{' '}
                <strong className="text-primary">
                  {emailForm.transport === 'api' ? 'Email HTTP API' : 'سرور SMTP مستقیم'}
                </strong>
                {emailForm.updatedAt && ` · آخرین ذخیره توسط ${emailForm.updatedBy || 'مدیر کل'}`}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
              <button
                type="button"
                onClick={() => setEmailForm((p) => ({ ...p, transport: 'smtp' }))}
                className={`px-3 py-1.5 rounded-md font-bold whitespace-nowrap transition-colors ${
                  emailForm.transport === 'smtp'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                مسیر فعال: SMTP
              </button>
              <button
                type="button"
                onClick={() => setEmailForm((p) => ({ ...p, transport: 'api' }))}
                className={`px-3 py-1.5 rounded-md font-bold whitespace-nowrap transition-colors ${
                  emailForm.transport === 'api'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                مسیر فعال: Email API
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نام فرستنده</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">EMAIL_FROM</span>
              </span>
              <input
                type="text"
                value={emailForm.fromName}
                onChange={(e) => setEmailForm((p) => ({ ...p, fromName: e.target.value }))}
                placeholder="بایونوا | BioNOVA"
                className={inputCls}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نشانی ایمیل فرستنده</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">EMAIL_FROM</span>
              </span>
              <input
                type="email"
                dir="ltr"
                value={emailForm.fromEmail}
                onChange={(e) => setEmailForm((p) => ({ ...p, fromEmail: e.target.value }))}
                placeholder="info@bionovaac.ir"
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نشانی پاسخ (Reply-To)</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">EMAIL_REPLY_TO</span>
              </span>
              <input
                type="email"
                dir="ltr"
                value={emailForm.replyTo}
                onChange={(e) => setEmailForm((p) => ({ ...p, replyTo: e.target.value }))}
                placeholder="info@bionovaac.ir"
                className={`${inputCls} font-mono`}
              />
            </label>
          </div>
        </div>
      )}

      {/* ── SECTION 1: DEDICATED SMTP SETTINGS ───────────────────────────── */}
      {showSmtp && (
        <div className={`${cardCls} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Server className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>تنظیمات سرور SMTP (SMTP Settings)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                متصل به متغیرهای <code className="font-mono">SMTP_HOST</code>، <code className="font-mono">SMTP_PORT</code>، <code className="font-mono">SMTP_SECURE</code>، <code className="font-mono">SMTP_USER</code> و <code className="font-mono">SMTP_PASSWORD</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SMTP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setEmailForm((p) => ({
                      ...p,
                      transport: 'smtp',
                      providerPreset: 'smtp',
                      smtpHost: preset.host || p.smtpHost,
                      smtpPort: preset.port,
                      smtpSecure: preset.secure,
                    }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {emailForm.smtpHost.toLowerCase().includes('gmail') && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 leading-6">
              برای اتصال مستقیم <strong className="font-mono">Gmail SMTP</strong> (مطابق <span className="font-mono">mailer.py</span>)، در حساب گوگل <span className="font-bold">2-Step Verification</span> را فعال کنید و یک <span className="font-bold">App Password ۱۶ رقمی</span> ساخته و در فیلد رمز عبور (<span className="font-mono">SMTP_PASSWORD</span>) قرار دهید. پس از ذخیره، تمام گواهی‌نامه‌ها و مرکز اعلان مستقیماً از طریق جیمیل با پیوست PDF ارسال می‌شوند.
            </div>
          )}

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="space-y-1.5 block lg:col-span-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>میزبان SMTP</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">SMTP_HOST</span>
              </span>
              <input
                type="text"
                dir="ltr"
                value={emailForm.smtpHost}
                onChange={(e) => setEmailForm((p) => ({ ...p, smtpHost: e.target.value }))}
                placeholder="smtp.gmail.com یا mail.bionovaac.ir"
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>پورت SMTP</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">SMTP_PORT</span>
              </span>
              <input
                type="number"
                dir="ltr"
                min={1}
                max={65535}
                value={emailForm.smtpPort}
                onChange={(e) => {
                  const port = Number(e.target.value) || 587
                  setEmailForm((p) => ({ ...p, smtpPort: port, smtpSecure: port === 465 }))
                }}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </label>

            <label className="flex items-center gap-2.5 pt-6 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={emailForm.smtpSecure}
                onChange={(e) => setEmailForm((p) => ({ ...p, smtpSecure: e.target.checked }))}
                className="h-4 w-4 accent-primary"
              />
              <span>اتصال SSL/TLS (SMTP_SECURE)</span>
            </label>

            <label className="space-y-1.5 block lg:col-span-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نام کاربری SMTP</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">SMTP_USER</span>
              </span>
              <input
                type="text"
                dir="ltr"
                value={emailForm.smtpUser}
                onChange={(e) => setEmailForm((p) => ({ ...p, smtpUser: e.target.value }))}
                placeholder="info@bionovaac.ir"
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block lg:col-span-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>رمز عبور SMTP / App Password</span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {emailForm.hasSmtpPassword ? `ذخیره‌شده: ${emailForm.smtpPasswordMasked}` : 'SMTP_PASSWORD'}
                </span>
              </span>
              <input
                type="password"
                dir="ltr"
                value={emailForm.smtpPassword}
                onChange={(e) => setEmailForm((p) => ({ ...p, smtpPassword: e.target.value }))}
                placeholder={emailForm.hasSmtpPassword ? 'برای حفظ رمز ذخیره‌شده خالی بگذارید' : 'رمز عبور صندوق ایمیل'}
                className={`${inputCls} font-mono`}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              {emailForm.hasSmtpPassword && (
                <button
                  type="button"
                  disabled={savingSmtp}
                  onClick={() => void saveSmtpSettings({ clearSmtpPassword: true })}
                  className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold whitespace-nowrap"
                >
                  پاک کردن رمز SMTP ذخیره‌شده
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingSmtp}
                onClick={() => void saveSmtpSettings({ activateSmtp: false })}
                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                ذخیره SMTP
              </button>
              <button
                type="button"
                disabled={savingSmtp}
                onClick={() => void saveSmtpSettings({ activateSmtp: true })}
                className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {savingSmtp ? 'در حال ذخیره...' : 'ذخیره و فعال‌سازی مسیر SMTP'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION 2: DEDICATED EMAIL API CONFIGURATION ─────────────────── */}
      {showEmailApi && (
        <div className={`${cardCls} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Cloud className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>پیکربندی Email API (Email API Configuration)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                متصل به متغیرهای <code className="font-mono">EMAIL_API_PROVIDER</code>، <code className="font-mono">EMAIL_API_URL</code>، <code className="font-mono">EMAIL_API_KEY</code> و <code className="font-mono">EMAIL_LOGIN_REQUIRED</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {EMAIL_API_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setEmailForm((p) => ({
                      ...p,
                      providerPreset: preset.id,
                      apiUrl: preset.apiUrl || p.apiUrl,
                    }))
                  }
                  className={`h-8 px-3 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                    emailForm.providerPreset === preset.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نشانی HTTPS سرویس Email API</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">EMAIL_API_URL</span>
              </span>
              <input
                type="url"
                dir="ltr"
                value={emailForm.apiUrl}
                onChange={(e) => setEmailForm((p) => ({ ...p, apiUrl: e.target.value }))}
                placeholder="https://api.resend.com/emails"
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>کلید API (Bearer / api-key)</span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {emailForm.hasApiKey ? `ذخیره‌شده: ${emailForm.apiKeyMasked}` : 'EMAIL_API_KEY'}
                </span>
              </span>
              <input
                type="password"
                dir="ltr"
                value={emailForm.apiKey}
                onChange={(e) => setEmailForm((p) => ({ ...p, apiKey: e.target.value }))}
                placeholder={emailForm.hasApiKey ? 'برای حفظ کلید ذخیره‌شده خالی بگذارید' : 're_xxxxxxxx...'}
                className={`${inputCls} font-mono`}
              />
            </label>
          </div>

          <label className="flex items-center justify-between gap-3 py-3 border-y border-slate-100 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                الزام کد یک‌بارمصرف ایمیل هنگام ورود (<code className="font-mono text-[11px]">EMAIL_LOGIN_REQUIRED</code>)
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                تنها پس از آزمایش موفق ارسال ایمیل فعال کنید تا ورود کاربران متوقف نشود.
              </div>
            </div>
            <input
              type="checkbox"
              checked={emailForm.emailLoginRequired}
              onChange={(e) => setEmailForm((p) => ({ ...p, emailLoginRequired: e.target.checked }))}
              className="h-4 w-4 accent-primary shrink-0"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {emailForm.hasApiKey && (
                <button
                  type="button"
                  disabled={savingEmailApi}
                  onClick={() => void saveEmailApiSettings({ clearApiKey: true })}
                  className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold whitespace-nowrap"
                >
                  پاک کردن کلید Email API
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingEmailApi}
                onClick={() => void saveEmailApiSettings({ activateApi: false })}
                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                ذخیره Email API
              </button>
              <button
                type="button"
                disabled={savingEmailApi}
                onClick={() => void saveEmailApiSettings({ activateApi: true })}
                className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {savingEmailApi ? 'در حال ذخیره...' : 'ذخیره و فعال‌سازی مسیر Email API'}
              </button>
            </div>
          </div>

          {/* Live Test Email Bar */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <label className="flex-1 space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                تست زنده ارسال ایمیل روی مسیر فعال ({emailStatus?.transport === 'api' ? 'Email API' : 'SMTP'})
              </span>
              <input
                type="email"
                dir="ltr"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder="ایمیل مقصد آزمایشی (خالی = ایمیل حساب مدیر کل)"
                className={`${inputCls} font-mono`}
              />
            </label>
            <button
              type="button"
              disabled={sendingTestEmail || !emailStatus?.configured}
              onClick={() => void handleSendTestEmail()}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingTestEmail ? 'در حال ارسال...' : 'ارسال ایمیل آزمایشی'}
            </button>
          </div>
        </div>
      )}

      {/* ── SECTION 3: DEDICATED SMS API CREDENTIALS ─────────────────────── */}
      {showSms && (
        <div className={`${cardCls} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>اعتبارنامه‌های API پیامک (SMS API Credentials — ملی‌پیامک)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                منبع فعلی:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {smsSource === 'panel' ? 'تنظیمات امن پایگاه داده' : smsSource === 'env' ? 'متغیرهای .env' : 'تنظیم نشده'}
                </strong>
                {' · '}متغیرها: <code className="font-mono">SMS_ENABLED</code>، <code className="font-mono">MELIPAYAMAK_API_KEY</code>، <code className="font-mono">MELIPAYAMAK_MODE</code>
              </p>
            </div>
            {onJumpToSmsCenter && (
              <button
                type="button"
                onClick={onJumpToSmsCenter}
                className="h-9 px-3 rounded-lg border border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 text-xs font-bold whitespace-nowrap"
              >
                باز کردن مرکز ارسال پیامک
              </button>
            )}
          </div>

          {smsStatus?.configurationError && (
            <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>اعلان و ارسال عمومی · {smsStatus.configurationError}</span>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <label className="flex items-center justify-between gap-3 py-3 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  فعال‌سازی ارسال پیامک واقعی (<code className="font-mono text-[10px]">SMS_ENABLED</code>)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  کلید قطع و وصل اصلی برای جلوگیری از ارسال ناخواسته پیامک
                </div>
              </div>
              <input
                type="checkbox"
                checked={smsForm.enabled}
                onChange={(e) => setSmsForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="h-4 w-4 accent-primary shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-3 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  پیامک خودکار اعلان‌ها (<code className="font-mono text-[10px]">SMS_AUTO_NOTIFICATIONS</code>)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  ارسال خودکار اعلان‌های مهم به موبایل کاربران دارای رضایت پیامک
                </div>
              </div>
              <input
                type="checkbox"
                checked={smsForm.autoNotifications}
                onChange={(e) => setSmsForm((p) => ({ ...p, autoNotifications: e.target.checked }))}
                className="h-4 w-4 accent-primary shrink-0"
              />
            </label>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>حالت ارسال ملی‌پیامک</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">MELIPAYAMAK_MODE</span>
              </span>
              <select
                value={smsForm.mode}
                onChange={(e) => setSmsForm((p) => ({ ...p, mode: e.target.value as 'shared' | 'advanced' }))}
                className={inputCls}
              >
                <option value="shared">خط اشتراکی الگو (shared / Body ID — عبور از بلک‌لیست)</option>
                <option value="advanced">خط اختصاصی (advanced / From)</option>
              </select>
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>کلید API ملی‌پیامک</span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {smsForm.hasApiKey ? `ذخیره‌شده: ${smsForm.apiKeyMasked}` : 'MELIPAYAMAK_API_KEY'}
                </span>
              </span>
              <input
                type="password"
                dir="ltr"
                value={smsForm.apiKey}
                onChange={(e) => setSmsForm((p) => ({ ...p, apiKey: e.target.value }))}
                placeholder={smsForm.hasApiKey ? 'برای حفظ کلید ذخیره‌شده خالی بگذارید' : 'کلید API کنسول جدید ملی‌پیامک'}
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">کد الگوی ورود پیامکی</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={smsForm.loginBodyId}
                onChange={(e) => setSmsForm((p) => ({ ...p, loginBodyId: e.target.value }))}
                className={`${inputCls} font-mono tabular-nums`}
              />
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                الگوی تأییدشدهٔ ورود باید فقط یک متغیر برای کد شش‌رقمی داشته باشد.
              </span>
              {smsForm.loginBodyId && smsStatus && (
                <span className="block text-xs">
                  {smsStatus.loginEnabled ? 'تنظیمات الگوی ورود کامل است.' : smsStatus.loginConfigurationError}
                </span>
              )}
            </label>

            {smsForm.mode === 'shared' ? (
              <>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                    <span>کد الگوی اعلان و ارسال عمومی (Body ID)</span>
                    <span className="font-mono text-[10px] text-slate-400" dir="ltr">MELIPAYAMAK_BODY_ID</span>
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={smsForm.bodyId}
                    onChange={(e) => setSmsForm((p) => ({ ...p, bodyId: e.target.value }))}
                    placeholder="مثلاً 245180"
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </label>

                <div className="space-y-1.5">
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                      <span>آرایه متغیرهای الگو (JSON)</span>
                      <span className="font-mono text-[10px] text-slate-400" dir="ltr">MELIPAYAMAK_PATTERN_ARGS</span>
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      value={smsForm.patternArgs}
                      onChange={(e) => setSmsForm((p) => ({ ...p, patternArgs: e.target.value }))}
                      placeholder='["{message}"]'
                      className={`${inputCls} font-mono`}
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {(
                      [
                        ['فقط متن پیام', '["{message}"]'],
                        ['پیام + نشانی سایت', '["{message}","{siteUrl}"]'],
                      ] as const
                    ).map(([label, jsonPreset]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setSmsForm((p) => ({ ...p, patternArgs: jsonPreset }))}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                          smsForm.patternArgs.trim() === jsonPreset
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                  <span>شماره خط اختصاصی ارسال‌کننده</span>
                  <span className="font-mono text-[10px] text-slate-400" dir="ltr">MELIPAYAMAK_FROM</span>
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={smsForm.from}
                  onChange={(e) => setSmsForm((p) => ({ ...p, from: e.target.value }))}
                  placeholder="مثلاً 50004001234567"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </label>
            )}

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>نشانی دامنه در پیامک‌ها</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">SMS_SITE_URL</span>
              </span>
              <input
                type="url"
                dir="ltr"
                value={smsForm.siteUrl}
                onChange={(e) => setSmsForm((p) => ({ ...p, siteUrl: e.target.value }))}
                placeholder="https://bionovaac.ir"
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>سقف پارت پیامک خودکار</span>
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">SMS_NOTIFICATION_MAX_SEGMENTS</span>
              </span>
              <select
                value={smsForm.maxSegments}
                onChange={(e) => setSmsForm((p) => ({ ...p, maxSegments: Number(e.target.value) }))}
                className={inputCls}
              >
                <option value={1}>۱ پارت (حداکثر ۷۰ کاراکتر)</option>
                <option value={2}>۲ پارت (حداکثر ۱۳۴ کاراکتر — پیشنهادی)</option>
                <option value={3}>۳ پارت (حداکثر ۲۰۱ کاراکتر)</option>
                <option value={4}>۴ پارت</option>
                <option value={5}>۵ پارت</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              {smsForm.hasApiKey && (
                <button
                  type="button"
                  disabled={savingSms}
                  onClick={() => void saveSmsCredentials(true)}
                  className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold whitespace-nowrap"
                >
                  پاک کردن کلید SMS API
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={savingSms}
              onClick={() => void saveSmsCredentials(false)}
              className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              {savingSms ? 'در حال ذخیره...' : 'ذخیره اعتبارنامه‌های پیامک'}
            </button>
          </div>

          {/* Live Single-Number Test SMS Bar */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <label className="flex-1 space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  تست ارسال یک پیامک آزمایشی (پس از ذخیره و فعال‌سازی درگاه)
                </span>
                <input
                  type="tel"
                  dir="ltr"
                  value={testSmsPhone}
                  onChange={(e) => setTestSmsPhone(e.target.value)}
                  placeholder="09123456789"
                  className={`${inputCls} font-mono`}
                />
              </label>
              <button
                type="button"
                disabled={sendingTestSms || !smsStatus?.enabled || !confirmTestSmsPaid}
                onClick={() => void handleSendTestSms()}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingTestSms ? 'در حال ارسال...' : 'ارسال پیامک آزمایشی'}
              </button>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmTestSmsPaid}
                onChange={(e) => setConfirmTestSmsPaid(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>آگاهم که ارسال پیامک آزمایشی از اعتبار ملی‌پیامک کسر می‌شود و ارسال تک‌شماره‌ای را تأیید می‌کنم.</span>
            </label>
          </div>
        </div>
      )}

      {/* ── SECTION 4: CUSTOM DOMAIN EMAIL SYSTEM (bionovaac.ir) ─────────── */}
      {showDomainMail && (
        <div className="space-y-6">
          {/* Live DNS Verification */}
          <div className={`${cardCls} space-y-5`}>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>بررسی زنده رکوردهای DNS ایمیل اختصاصی ({emailForm.domain})</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  برای داشتن صندوق ایمیل واقعی مانند <code className="font-mono font-bold text-slate-800 dark:text-slate-200">info@bionovaac.ir</code>، رکوردهای MX، SPF، DMARC و DKIM باید روی دامنه ثبت شوند.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-bold text-slate-500">دامنه</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={emailForm.domain}
                    onChange={(e) => setEmailForm((p) => ({ ...p, domain: e.target.value }))}
                    className="h-9 w-36 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-mono"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] font-bold text-slate-500">سلکتور DKIM</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={emailForm.dkimSelector}
                    onChange={(e) => setEmailForm((p) => ({ ...p, dkimSelector: e.target.value }))}
                    placeholder="default / zmail"
                    className="h-9 w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-mono"
                  />
                </label>
                <button
                  type="button"
                  disabled={checkingDns}
                  onClick={() => void runLiveDnsCheck()}
                  className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {checkingDns ? 'در حال بررسی...' : 'بررسی زنده DNS'}
                </button>
              </div>
            </div>

            {dnsResult && (
              <div className="space-y-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    وضعیت آماده‌باش دامنه <strong className="font-mono">{dnsResult.domain}</strong>:{' '}
                    <strong className="tabular-nums text-primary">{dnsResult.readyScore.toLocaleString('fa-IR')} از ۴ رکورد فعال</strong>
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    بررسی‌شده در {new Date(dnsResult.checkedAt).toLocaleTimeString('fa-IR')}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(
                    [
                      ['MX (دریافت ایمیل)', dnsResult.checks.mx],
                      ['SPF (مجوز ارسال)', dnsResult.checks.spf],
                      ['DMARC (ضد جعل)', dnsResult.checks.dmarc],
                      [`DKIM (${dnsResult.dkimSelector})`, dnsResult.checks.dkim],
                    ] as const
                  ).map(([title, item]) => (
                    <div
                      key={title}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5 bg-slate-50/60 dark:bg-slate-950/40"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="text-slate-900 dark:text-white">{title}</span>
                        {item.ok ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-5">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DNS Setup Guides */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  راهنمای رکوردهای DNS آماده کپی برای {emailForm.domain}
                </div>
                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-[11px]">
                  {(
                    [
                      ['zoho', 'Zoho Mail'],
                      ['cloudflare_resend', 'Cloudflare + Resend'],
                      ['cpanel', 'هاست / cPanel'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDnsGuide(id)}
                      className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap ${
                        dnsGuide === id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">{activeGuide.subtitle}</p>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">نوع</th>
                      <th className="py-2.5 px-3 font-bold">Host</th>
                      <th className="py-2.5 px-3 font-bold">مقدار (Value)</th>
                      <th className="py-2.5 px-3 font-bold">توضیح</th>
                      <th className="py-2.5 px-3 font-bold text-left">کپی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeGuide.records.map((rec, i) => (
                      <tr key={`${rec.type}-${rec.host}-${i}`}>
                        <td className="py-2.5 px-3 font-mono font-bold text-primary whitespace-nowrap">
                          {rec.type}
                          {rec.priority ? ` (${rec.priority})` : ''}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap" dir="ltr">
                          {rec.host}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all" dir="ltr">
                          {rec.value}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400">{rec.note}</td>
                        <td className="py-2.5 px-3 text-left">
                          <button
                            type="button"
                            onClick={() => void copyText(rec.value, `مقدار ${rec.type}`)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Copy className="h-3 w-3" />
                            کپی
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Managed Domain Aliases + Official Composer */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className={`${cardCls} space-y-4`}>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                  نشانی‌های ایمیل مجاز روی دامنه {emailForm.domain}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  این نشانی‌ها برای ارسال مکاتبات رسمی از سامانه در دسترس هستند.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={newAlias}
                  onChange={(e) => setNewAlias(e.target.value)}
                  placeholder={`مثلاً info@${emailForm.domain} یا research`}
                  className={`${inputCls} font-mono flex-1`}
                />
                <button
                  type="button"
                  onClick={() => void addAlias()}
                  className="h-10 px-4 rounded-lg bg-navy dark:bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {emailForm.domainAliases.map((alias) => (
                  <div key={alias} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-100" dir="ltr">
                      {alias}
                    </span>
                    <div className="flex items-center gap-2">
                      {alias === emailForm.fromEmail && (
                        <span className="text-[11px] font-bold text-primary">فرستنده اصلی</span>
                      )}
                      {emailForm.domainAliases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void removeAlias(alias)}
                          className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          aria-label={`حذف ${alias}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`${cardCls} space-y-4`}>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Send className="h-4 w-4 text-primary" aria-hidden="true" />
                  ارسال ایمیل رسمی از نشانی {emailForm.domain}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  ارسال مستقیم ایمیل با قالب رسمی بایونوا از طریق SMTP یا Email API فعال.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">فرستنده</span>
                  <select
                    dir="ltr"
                    value={composeForm.fromAlias}
                    onChange={(e) => setComposeForm((p) => ({ ...p, fromAlias: e.target.value }))}
                    className={`${inputCls} font-mono`}
                  >
                    {emailForm.domainAliases.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">گیرنده (To)</span>
                  <input
                    type="email"
                    dir="ltr"
                    value={composeForm.to}
                    onChange={(e) => setComposeForm((p) => ({ ...p, to: e.target.value }))}
                    placeholder="recipient@example.com"
                    className={`${inputCls} font-mono`}
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">موضوع</span>
                <input
                  type="text"
                  value={composeForm.subject}
                  onChange={(e) => setComposeForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="موضوع مکاتبه رسمی..."
                  className={inputCls}
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">متن پیام</span>
                <textarea
                  rows={4}
                  value={composeForm.message}
                  onChange={(e) => setComposeForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="متن ایمیل را بنویسید..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={sendingOfficial || !emailStatus?.configured}
                  onClick={() => void handleSendOfficialEmail()}
                  className="h-9 px-4 rounded-lg bg-navy dark:bg-primary text-white hover:opacity-95 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sendingOfficial ? 'در حال ارسال...' : 'ارسال ایمیل رسمی'}
                </button>
              </div>
            </div>
          </div>

          {/* Sent Official Emails History */}
          {sentHistory.length > 0 && (
            <div className={`${cardCls} space-y-3`}>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                تاریخچه ایمیل‌های رسمی ارسالی ({sentHistory.length.toLocaleString('fa-IR')})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">فرستنده</th>
                      <th className="py-2.5 px-3 font-bold">گیرنده</th>
                      <th className="py-2.5 px-3 font-bold">موضوع</th>
                      <th className="py-2.5 px-3 font-bold">وضعیت</th>
                      <th className="py-2.5 px-3 font-bold text-left">زمان</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sentHistory.slice(0, 20).map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3 font-mono text-[11px]" dir="ltr">{item.from}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px]" dir="ltr">{item.to}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{item.subject}</td>
                        <td className="py-2.5 px-3">
                          <span className={item.status === 'sent' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold'}>
                            {item.status === 'sent' ? 'ارسال شد' : 'ناموفق'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-left tabular-nums text-slate-500">
                          {item.sentAt ? new Date(item.sentAt).toLocaleString('fa-IR') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default AdminSettings
