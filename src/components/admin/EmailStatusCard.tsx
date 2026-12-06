import { useEffect, useState } from 'react'
import { Mail, CheckCircle2, AlertTriangle, RefreshCw, Send, ShieldCheck } from 'lucide-react'
import { apiJson } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'

interface EmailStatusResponse {
  configured: boolean
  transport: 'smtp' | 'api' | 'none'
  missingVars: string[]
  emailLoginRequired: boolean
  hasFrom: boolean
  fromDomain: string
  smtpPort: number | null
}

const TRANSPORT_LABELS: Record<string, string> = {
  smtp: 'SMTP مستقیم',
  api: 'وب‌سرویس ایمیل (HTTP API)',
  none: 'پیکربندی‌نشده',
}

export function EmailStatusCard() {
  const { user } = useAuth()
  const [status, setStatus] = useState<EmailStatusResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [testEmail, setTestEmail] = useState(user?.email || '')
  const [sending, setSending] = useState(false)
  const [lastResult, setLastResult] = useState<{ ok: boolean; message: string } | null>(null)

  const isSuperAdmin = user?.role === 'superadmin'

  const loadStatus = async () => {
    if (!isSuperAdmin) return
    setLoading(true)
    try {
      const data = await apiJson<EmailStatusResponse>('/api/admin/security/email-status')
      setStatus(data)
    } catch {
      setStatus(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isSuperAdmin) {
      loadStatus()
    } else {
      setLoading(false)
    }
  }, [isSuperAdmin])

  useEffect(() => {
    if (!testEmail && user?.email) {
      setTestEmail(user.email)
    }
  }, [user?.email])

  if (!isSuperAdmin) return null

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault()
    const target = testEmail.trim()
    if (!target || !target.includes('@')) {
      toast.error('لطفاً یک نشانی ایمیل معتبر وارد کنید.')
      return
    }
    setSending(true)
    setLastResult(null)
    try {
      const res = await apiJson('/api/admin/security/email-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: target }),
      })
      const msg = res?.message || 'ایمیل آزمایشی با موفقیت ارسال شد.'
      setLastResult({ ok: true, message: msg })
      toast.success(msg)
    } catch (err: any) {
      const msg = err?.message || 'ارسال ایمیل آزمایشی ناموفق بود.'
      setLastResult({ ok: false, message: msg })
      toast.error(msg)
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              وضعیت سرویس ایمیل (SMTP / API) و بازیابی رمز عبور
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ارسال کد بازیابی رمز، ورود دومرحله‌ای ایمیلی و تست زنده اتصال سرویس ایمیل
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadStatus}
          disabled={loading}
          className="h-8 gap-1.5 rounded-xl text-xs font-bold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          بروزرسانی
        </Button>
      </div>

      {loading ? (
        <p className="py-4 text-xs text-slate-500">در حال بررسی پیکربندی ایمیل...</p>
      ) : !status ? (
        <p className="py-4 text-xs text-rose-600">دریافت وضعیت ایمیل ناموفق بود.</p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[11px] font-bold text-slate-500">وضعیت اتصال</div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-black">
                {status.configured ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      آماده ارسال ({TRANSPORT_LABELS[status.transport] || status.transport})
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span className="text-amber-700 dark:text-amber-400">تنظیم‌نشده</span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[11px] font-bold text-slate-500">دامنه فرستنده / پورت</div>
              <div className="mt-1 truncate text-xs font-bold text-slate-800 dark:text-slate-200" dir="ltr">
                {status.fromDomain ? `@${status.fromDomain}` : '—'}
                {status.smtpPort ? ` (port ${status.smtpPort})` : ''}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[11px] font-bold text-slate-500">بازیابی رمز عبور ایمیلی</div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>{status.configured ? 'فعال و آماده' : 'نیازمند تنظیم متغیرهای ایمیل'}</span>
              </div>
            </div>
          </div>

          {Array.isArray(status.missingVars) && status.missingVars.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <strong className="font-black">متغیرهای محیطی مورد نیاز: </strong>
              <span dir="ltr" className="font-mono">
                {status.missingVars.join(', ')}
              </span>
            </div>
          )}

          <form onSubmit={handleSendTest} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              type="email"
              dir="ltr"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="test@example.com"
              className="h-10 flex-1 rounded-xl text-left text-xs"
              aria-label="ایمیل مقصد برای ارسال آزمایشی"
            />
            <Button
              type="submit"
              disabled={sending || !status.configured}
              className="h-10 gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? 'در حال ارسال...' : 'ارسال ایمیل آزمایشی'}
            </Button>
          </form>

          {lastResult && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                lastResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
              }`}
            >
              {lastResult.message}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
