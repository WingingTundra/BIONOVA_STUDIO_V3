import { useEffect, useState } from 'react'
import { apiJson } from '@/lib/api'
import { PasswordField } from '@/components/PasswordField'
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter'
import { Link } from 'react-router-dom'
import { KeyRound, Mail, RefreshCw, ShieldCheck, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react'

export default function PasswordRecovery() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [captcha, setCaptcha] = useState<any>(null)
  const [answer, setAnswer] = useState('')
  const [sent, setSent] = useState(false)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const refresh = () => apiJson('/api/auth/captcha').then(setCaptcha)

  useEffect(() => {
    refresh().catch(() => {
      setIsError(true)
      setMessage('دریافت کد امنیتی ناموفق بود. لطفاً صفحه را تازه‌سازی کنید.')
    })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    setIsError(false)
    try {
      const endpoint = sent ? '/api/auth/reset-password' : '/api/auth/forgot-password'
      const payload = sent
        ? { email: email.trim(), code: code.trim(), password }
        : { email: email.trim(), captchaId: captcha?.id, captcha: answer.trim() }
      const v = await apiJson(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      setMessage(v.message || 'درخواست با موفقیت انجام شد.')
      setIsError(false)
      if (!sent) {
        setSent(true)
      } else {
        setDone(true)
        setCode('')
        setPassword('')
      }
    } catch (err: any) {
      setIsError(true)
      setMessage(err.message || 'عملیات انجام نشد؛ دوباره تلاش کنید.')
    } finally {
      setBusy(false)
      setAnswer('')
      refresh().catch(() => {})
    }
  }

  return (
    <main className="container-x max-w-lg py-12 px-4" dir="rtl">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-primary">
            <KeyRound className="h-4 w-4" />
            <span>امنیت حساب کاربری بایونوا</span>
          </div>
          <h1 className="text-2xl font-black text-navy dark:text-white">بازیابی رمز عبور</h1>
          <p className="text-xs leading-7 text-slate-600 dark:text-slate-400">
            {done
              ? 'رمز عبور شما با موفقیت تغییر کرد و تمام نشست‌های قبلی برای امنیت حساب بسته شدند.'
              : sent
                ? 'کد ۶ رقمی ارسال‌شده به ایمیل خود (با اعتبار ۱۰ دقیقه) و رمز عبور جدید را وارد کنید.'
                : 'نشانی ایمیل حساب کاربری خود را وارد کنید تا در صورت وجود حساب فعال، کد یک‌بارمصرف بازیابی برایتان ارسال شود.'}
          </p>
        </div>

        {message && (
          <div
            role="status"
            className={`rounded-xl border p-3.5 text-xs leading-6 flex items-start gap-2.5 ${
              isError
                ? 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {isError ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{message}</span>
          </div>
        )}

        {!done ? (
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                ایمیل حساب کاربری
              </span>
              <input
                required
                type="email"
                dir="ltr"
                value={email}
                disabled={sent}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="border border-slate-300 dark:border-slate-700 p-3 rounded-xl w-full bg-transparent text-sm disabled:opacity-70"
              />
            </label>

            {sent ? (
              <>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">کد یک‌بارمصرف ایمیل (۶ رقمی)</span>
                  <input
                    required
                    inputMode="numeric"
                    dir="ltr"
                    maxLength={10}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    className="border border-slate-300 dark:border-slate-700 p-3 rounded-xl w-full bg-transparent text-center tracking-[0.4em] font-mono text-base"
                  />
                </label>

                <div className="space-y-2">
                  <label htmlFor="recovery-new-pw" className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                    رمز عبور جدید
                  </label>
                  <PasswordField
                    id="recovery-new-pw"
                    required
                    dir="ltr"
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="حداقل ۸ کاراکتر..."
                  />
                  <PasswordStrengthMeter password={password} />
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  {captcha && (
                    <img
                      src={captcha.image}
                      alt="کد امنیتی"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 h-[56px]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => refresh().catch(() => {})}
                    className="inline-flex items-center gap-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    کد جدید
                  </button>
                </div>
                <input
                  aria-label="کد امنیتی"
                  required
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="اعداد تصویر بالا را وارد کنید"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  className="border border-slate-300 dark:border-slate-700 p-3 rounded-xl w-full bg-transparent text-sm"
                />
              </div>
            )}

            <button
              disabled={busy}
              className="bg-primary hover:bg-primary/90 text-white font-bold rounded-xl p-3 text-sm transition disabled:opacity-60"
            >
              {busy ? 'در حال پردازش…' : sent ? 'ثبت رمز عبور جدید' : 'ارسال کد بازیابی'}
            </button>

            {sent && (
              <button
                type="button"
                onClick={() => {
                  setSent(false)
                  setCode('')
                  setMessage('')
                  refresh().catch(() => {})
                }}
                className="text-xs text-slate-500 hover:text-primary underline text-center"
              >
                تغییر ایمیل یا درخواست کد جدید
              </button>
            )}
          </form>
        ) : (
          <Link
            to="/login"
            className="block w-full text-center bg-primary hover:bg-primary/90 text-white font-bold rounded-xl p-3 text-sm transition"
          >
            ورود به حساب با رمز جدید
          </Link>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            اعتبار کد ۱۰ دقیقه · حداکثر ۵ تلاش
          </span>
          <Link className="text-primary font-semibold inline-flex items-center gap-1 hover:underline" to="/login">
            <ArrowRight className="h-3.5 w-3.5" />
            بازگشت به ورود
          </Link>
        </div>
      </div>
    </main>
  )
}
