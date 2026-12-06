import { apiJson } from '@/lib/api'
import { toUserFriendlyError } from '@/lib/errorMessages'
import { PasswordField } from '@/components/PasswordField'
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { RefreshCw, ShieldCheck, KeyRound, Mail, Lock, CheckCircle2, UserPlus, LogIn, AlertCircle, Sparkles, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/context/AuthContext'
import type { UserRole } from '@/lib/auth'

const initialForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  role: 'student' as UserRole,
  interests: '',
  persianFirstName: '',
  persianLastName: '',
  englishFirstName: '',
  englishLastName: '',
  educationLevel: '',
  educationOther: '',
  semester: '',
  major: '',
}

export default function Auth() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login, register, applySession } = useAuth()
  const isRegister = location.pathname === '/register'

  const searchParams = new URLSearchParams(location.search)
  const rawRedirect = (location.state as { from?: string } | null)?.from || searchParams.get('redirect') || ''
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.startsWith('/\\')
      ? rawRedirect
      : '/dashboard'
  const redirectSuffix = rawRedirect ? `?redirect=${encodeURIComponent(safeRedirect)}` : ''

  const [form, setForm] = useState(initialForm)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [captcha, setCaptcha] = useState<any>(null)
  const [answer, setAnswer] = useState('')
  const [code, setCode] = useState('')
  const [sendingCode, setSendingCode] = useState(false)
  const [emailRequired, setEmailRequired] = useState(false)
  const [showOptionalProfile, setShowOptionalProfile] = useState(false)
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password')
  const [otpPhone, setOtpPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpBusy, setOtpBusy] = useState(false)

  // First-run superadmin claim state (available only on fresh/unclaimed installs when SUPERADMIN_PASSWORD is unset)
  const [claimAvailable, setClaimAvailable] = useState(false)
  const [claimOpen, setClaimOpen] = useState(false)
  const [claimEmail, setClaimEmail] = useState('')
  const [claimPassword, setClaimPassword] = useState('')
  const [claimConfirm, setClaimConfirm] = useState('')
  const [claiming, setClaiming] = useState(false)

  const normalizeDigits = (val: string) =>
    val
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .trim()

  const refreshCaptcha = () => {
    setAnswer('')
    apiJson('/api/auth/captcha')
      .then(setCaptcha)
      .catch((e) => toast.error(toUserFriendlyError(e)))
  }

  useEffect(() => {
    refreshCaptcha()
    apiJson('/api/app/config')
      .then((v) => setEmailRequired(Boolean(v.emailLoginRequired)))
      .catch(() => {})
    if (!isRegister) {
      apiJson('/api/auth/bootstrap-status')
        .then((v) => {
          setClaimAvailable(Boolean(v?.claimAvailable))
          if (v?.ownerEmail) setClaimEmail(v.ownerEmail)
        })
        .catch(() => {})
    }
  }, [isRegister])

  const set =
    (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [key]: event.target.value })

  const handleSendEmailCode = async () => {
    if (!form.email.trim() || !form.password) {
      toast.error('ابتدا ایمیل و رمز عبور خود را وارد کنید.')
      return
    }
    setFormError('')
    setSendingCode(true)
    try {
      const v = await apiJson('/api/auth/email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email.trim(), password: form.password }),
      })
      toast.success(v.message || 'کد تأیید به ایمیل شما ارسال شد.')
    } catch (e: unknown) {
      const msg = toUserFriendlyError(e, 'ارسال کد تأیید انجام نشد. لطفاً دوباره تلاش کنید.')
      setFormError(msg)
      toast.error(msg)
    } finally {
      setSendingCode(false)
    }
  }

  const handleClaimSuperadmin = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!claimEmail.trim()) {
      const msg = 'ایمیل مدیر کل را وارد کنید.'
      setFormError(msg)
      toast.error(msg)
      return
    }
    if (claimPassword !== claimConfirm) {
      const msg = 'رمز عبور و تکرار آن یکسان نیستند.'
      setFormError(msg)
      toast.error(msg)
      return
    }
    const cleanCaptcha = normalizeDigits(answer)
    if (!cleanCaptcha) {
      const msg = 'کد امنیتی داخل تصویر را وارد کنید.'
      setFormError(msg)
      toast.error(msg)
      return
    }
    setClaiming(true)
    try {
      const res = await apiJson('/api/auth/bootstrap-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: claimEmail.trim(),
          password: claimPassword,
          captchaId: captcha?.id,
          captcha: cleanCaptcha,
        }),
      })
      toast.success(res.message || 'رمز عبور مدیر کل ثبت شد.')
      setClaimAvailable(false)
      setClaimOpen(false)
      setClaimPassword('')
      setClaimConfirm('')
      if (res.user && res.token) {
        applySession(res.user, res.token)
        navigate('/admin', { replace: true })
        return
      }
      setForm((prev) => ({ ...prev, email: res.email || claimEmail.trim(), password: '' }))
    } catch (err: unknown) {
      const msg = toUserFriendlyError(err, 'ثبت رمز مدیر کل انجام نشد. لطفاً دوباره تلاش کنید.')
      setFormError(msg)
      toast.error(msg)
    } finally {
      setClaiming(false)
      refreshCaptcha()
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError('')
    setBusy(true)
    const cleanCaptcha = normalizeDigits(answer)
    try {
      if (isRegister) {
        if (!form.persianFirstName.trim() || !form.persianLastName.trim()) {
          throw new Error('لطفاً نام و نام خانوادگی فارسی خود را وارد کنید.')
        }
        await register({
          ...form,
          captchaId: captcha?.id,
          captcha: cleanCaptcha,
          name: `${form.persianFirstName.trim()} ${form.persianLastName.trim()}`,
          interests: form.interests
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        })
      } else {
        await login(form.email, form.password, {
          captchaId: captcha?.id,
          captcha: cleanCaptcha,
          code: normalizeDigits(code),
        })
      }
      toast.success(isRegister ? 'حساب شما ساخته شد.' : 'خوش آمدید.')
      navigate(safeRedirect, { replace: true })
    } catch (error) {
      const msg = toUserFriendlyError(error, 'خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید.')
      setFormError(msg)
      toast.error(msg)
    } finally {
      setBusy(false)
      refreshCaptcha()
    }
  }

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    const cleanPhone = normalizeDigits(otpPhone)
    const cleanCaptcha = normalizeDigits(answer)
    if (!cleanPhone) {
      setFormError('شماره موبایل معتبر وارد کنید.')
      return
    }
    if (!cleanCaptcha) {
      setFormError('کد امنیتی داخل تصویر را وارد کنید.')
      return
    }
    setOtpBusy(true)
    try {
      const res = await apiJson('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanPhone,
          captchaId: captcha?.id,
          captcha: cleanCaptcha,
        }),
      })
      setOtpSent(true)
      toast.success(res.message || 'کد تأیید پیامک شد.')
    } catch (err: unknown) {
      const msg = toUserFriendlyError(err, 'ارسال کد پیامکی ناموفق بود.')
      setFormError(msg)
      toast.error(msg)
    } finally {
      setOtpBusy(false)
      refreshCaptcha()
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setOtpBusy(true)
    try {
      const res = await apiJson('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalizeDigits(otpPhone),
          code: normalizeDigits(otpCode),
        }),
      })
      if (res.user && res.token) {
        applySession(res.user, res.token)
        toast.success('با موفقیت وارد حساب کاربری شدید.')
        navigate(safeRedirect, { replace: true })
      }
    } catch (err: unknown) {
      const msg = toUserFriendlyError(err, 'کد تأیید صحیح نیست یا منقضی شده است.')
      setFormError(msg)
      toast.error(msg)
    } finally {
      setOtpBusy(false)
    }
  }

  const captchaBlock = (
    <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="auth-captcha" className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-primary" />
          تأیید امنیتی
        </Label>
        <button
          type="button"
          onClick={refreshCaptcha}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-primary hover:text-primary transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          کد جدید
        </button>
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {captcha ? (
          <img
            src={captcha.image}
            alt="کد امنیتی عددی"
            width={180}
            height={60}
            className="h-[52px] w-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white object-contain shrink-0 self-start"
          />
        ) : (
          <div className="h-[52px] w-[160px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 animate-pulse shrink-0" />
        )}
        <Input
          id="auth-captcha"
          aria-label="کد امنیتی"
          required
          dir="ltr"
          inputMode="numeric"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="اعداد تصویر را وارد کنید"
          className="h-[52px] font-mono text-center tracking-[0.3em] text-base bg-white dark:bg-slate-900"
        />
      </div>
    </div>
  )

  return (
    <div className="bio-grid min-h-[calc(100vh-72px)] py-10 sm:py-14 px-4 dark:bg-slate-950">
      <div className={`container-x ${isRegister ? 'max-w-2xl' : 'max-w-[460px]'} space-y-5`}>
        {/* Mode Switcher Header */}
        <div
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 md:p-9 dark:border-slate-800 dark:bg-slate-900"
          dir="rtl"
        >
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="font-latin text-[10px] font-extrabold uppercase tracking-[0.2em] text-primary leading-none">
                  BIONOVA
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  پورتال آموزشی و پژوهشی
                </p>
              </div>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-1 bg-slate-100/80 dark:bg-slate-950 text-xs">
              <Link
                to={`/login${redirectSuffix}`}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition-all ${
                  !isRegister
                    ? 'bg-navy text-white shadow-xs dark:bg-primary'
                    : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                ورود
              </Link>
              <Link
                to={`/register${redirectSuffix}`}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition-all ${
                  isRegister
                    ? 'bg-navy text-white shadow-xs dark:bg-primary'
                    : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                ثبت‌نام
              </Link>
            </div>
          </div>

          <h1 className="mt-5 text-2xl sm:text-[26px] font-black tracking-tight text-navy dark:text-white">
            {isRegister ? 'ساخت حساب کاربری جدید' : 'ورود به حساب کاربری'}
          </h1>
          <p className="mt-2 text-xs sm:text-sm leading-7 text-slate-600 dark:text-slate-400">
            {isRegister
              ? 'با نام فارسی، ایمیل و رمز عبور در چند ثانیه ثبت‌نام کنید؛ اطلاعات تکمیلی و گواهی‌نامه هر زمان در حساب کاربری قابل ویرایش است.'
              : 'ایمیل و رمز عبور خود را وارد کنید تا به داشبورد، دوره‌ها و خدمات بایونوا دسترسی داشته باشید.'}
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-6 font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* First-Run Superadmin Setup Banner (only shown when unclaimed and SUPERADMIN_PASSWORD is unset) */}
          {!isRegister && claimAvailable && (
            <div className="mt-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-950/70 p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-navy dark:text-white flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4 shrink-0 text-primary" />
                    راه‌اندازی اولیه حساب مدیر کل
                  </p>
                  <p className="text-[11px] leading-6 text-slate-600 dark:text-slate-400">
                    رمز عبور حساب مدیر کل هنوز تنظیم نشده است. یک رمز مطمئن انتخاب کنید تا حساب قفل و آماده ورود شود.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setClaimOpen((v) => !v)}
                  className="shrink-0 rounded-xl text-xs font-bold"
                >
                  {claimOpen ? 'بستن' : 'تنظیم رمز'}
                </Button>
              </div>

              {claimOpen && (
                <form onSubmit={handleClaimSuperadmin} className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="claim-email" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      ایمیل مدیر کل
                    </Label>
                    <Input
                      id="claim-email"
                      type="email"
                      dir="ltr"
                      required
                      value={claimEmail}
                      onChange={(e) => setClaimEmail(e.target.value)}
                      className="h-11 rounded-xl bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="claim-password" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      رمز عبور جدید مدیر کل
                    </Label>
                    <PasswordField
                      id="claim-password"
                      required
                      minLength={8}
                      maxLength={128}
                      dir="ltr"
                      autoComplete="new-password"
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder="حداقل ۸ کاراکتر..."
                    />
                    <PasswordStrengthMeter password={claimPassword} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="claim-confirm" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      تکرار رمز عبور
                    </Label>
                    <PasswordField
                      id="claim-confirm"
                      required
                      minLength={8}
                      maxLength={128}
                      dir="ltr"
                      autoComplete="new-password"
                      value={claimConfirm}
                      onChange={(e) => setClaimConfirm(e.target.value)}
                      placeholder="رمز عبور را مجدداً وارد کنید"
                    />
                    {claimConfirm.length > 0 && (
                      <p className={`text-[11px] font-bold ${claimPassword === claimConfirm ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {claimPassword === claimConfirm ? '✓ تکرار رمز عبور مطابقت دارد.' : '× تکرار رمز عبور با رمز اصلی یکسان نیست.'}
                      </p>
                    )}
                  </div>
                  {captchaBlock}
                  <Button disabled={claiming} type="submit" className="w-full h-11 rounded-xl gap-2 font-bold text-sm">
                    <CheckCircle2 className="h-4 w-4" />
                    {claiming ? 'در حال ثبت و قفل کردن…' : 'ثبت رمز عبور مدیر کل'}
                  </Button>
                </form>
              )}
            </div>
          )}

          {/* Login Method Selector (Password vs SMS OTP) */}
          {!isRegister && !claimOpen && (
            <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('password')
                  setFormError('')
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold transition-all ${
                  loginMethod === 'password'
                    ? 'bg-white dark:bg-slate-800 text-navy dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                ایمیل و رمز عبور
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('otp')
                  setFormError('')
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold transition-all ${
                  loginMethod === 'otp'
                    ? 'bg-white dark:bg-slate-800 text-navy dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                ورود با کد پیامکی
              </button>
            </div>
          )}

          {/* SMS OTP Login Form */}
          {!isRegister && !claimOpen && loginMethod === 'otp' && (
            <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="otp-phone" className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                  شماره موبایل ثبت‌شده
                </Label>
                <Input
                  id="otp-phone"
                  dir="ltr"
                  type="tel"
                  inputMode="tel"
                  required
                  disabled={otpSent}
                  value={otpPhone}
                  onChange={(e) => setOtpPhone(e.target.value)}
                  placeholder="09123456789"
                  className="h-11 font-mono"
                />
              </div>

              {!otpSent ? (
                <>
                  {captchaBlock}
                  <Button disabled={otpBusy} type="submit" className="w-full h-11 font-bold text-sm">
                    {otpBusy ? 'در حال ارسال کد...' : 'ارسال کد یک‌بارمصرف پیامکی'}
                  </Button>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="otp-code" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        کد تأیید ۶ رقمی
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false)
                          setOtpCode('')
                        }}
                        className="text-[11px] font-bold text-primary hover:underline"
                      >
                        تغییر شماره یا ارسال مجدد
                      </button>
                    </div>
                    <Input
                      id="otp-code"
                      dir="ltr"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="h-12 font-mono text-center text-lg tracking-[0.4em]"
                    />
                  </div>
                  <Button disabled={otpBusy} type="submit" className="w-full h-11 font-bold text-sm">
                    {otpBusy ? 'در حال تأیید...' : 'تأیید و ورود به حساب'}
                  </Button>
                </>
              )}
            </form>
          )}

          {/* Main Login / Register Form in Conventional Field Order */}
          {!claimOpen && (isRegister || loginMethod === 'password') && (
            <form onSubmit={submit} className="mt-7 grid gap-4 sm:grid-cols-2">
              {isRegister && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-persianFirstName" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      نام فارسی <span className="text-rose-500">*</span>
                    </Label>
                    <Input id="reg-persianFirstName" required value={form.persianFirstName} onChange={set('persianFirstName')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-persianLastName" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      نام خانوادگی فارسی <span className="text-rose-500">*</span>
                    </Label>
                    <Input id="reg-persianLastName" required value={form.persianLastName} onChange={set('persianLastName')} />
                  </div>
                </>
              )}

              {/* 1. Email */}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="auth-email" className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  ایمیل
                </Label>
                <Input
                  className="h-11"
                  id="auth-email"
                  required
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="name@example.com"
                />
              </div>

              {isRegister && (
                <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowOptionalProfile((v) => !v)}
                    className="flex w-full items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    <span>اطلاعات تکمیلی موبایل، تحصیلات و گواهی‌نامه (اختیاری)</span>
                    <span className="text-primary">{showOptionalProfile ? 'بستن' : 'تکمیل اختیاری'}</span>
                  </button>
                  {showOptionalProfile && (
                    <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-1.5">
                        <Label htmlFor="auth-phone" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          شماره موبایل
                        </Label>
                        <Input
                          className="h-10"
                          id="auth-phone"
                          dir="ltr"
                          inputMode="tel"
                          autoComplete="tel"
                          value={form.phone}
                          onChange={set('phone')}
                          placeholder="09123456789"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-educationLevel" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          وضعیت تحصیلی
                        </Label>
                        <select
                          id="reg-educationLevel"
                          value={form.educationLevel}
                          onChange={set('educationLevel')}
                          className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-navy dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 focus:outline-hidden focus:border-primary"
                        >
                          <option value="">انتخاب کنید</option>
                          <option value="bachelor">کارشناسی</option>
                          <option value="master">کارشناسی ارشد</option>
                          <option value="phd">دکتری</option>
                          <option value="medical">پزشکی / دندان‌پزشکی / داروسازی</option>
                          <option value="resident">رزیدنت / دستیار تخصصی</option>
                          <option value="faculty">عضو هیئت علمی</option>
                          <option value="graduate">فارغ‌التحصیل</option>
                          <option value="other">سایر</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-major" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          رشته یا حوزه تحصیلی
                        </Label>
                        <Input id="reg-major" value={form.major} onChange={set('major')} placeholder="مثلاً پرستاری، پزشکی یا آمار زیستی" />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-semester" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          ترم
                        </Label>
                        <Input id="reg-semester" value={form.semester} onChange={set('semester')} placeholder="مثلاً ۵ یا ندارد" />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-englishFirstName" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          نام انگلیسی (برای گواهی‌نامه)
                        </Label>
                        <Input id="reg-englishFirstName" dir="ltr" value={form.englishFirstName} onChange={set('englishFirstName')} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-englishLastName" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          نام خانوادگی انگلیسی
                        </Label>
                        <Input id="reg-englishLastName" dir="ltr" value={form.englishLastName} onChange={set('englishLastName')} />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="reg-interests" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          حوزه‌های مورد علاقه
                        </Label>
                        <Input id="reg-interests" value={form.interests} onChange={set('interests')} placeholder="با ویرگول جدا کنید" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. Password (+ prominent Forgot Password link directly underneath on Login) */}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="auth-password" className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  رمز عبور
                </Label>
                <PasswordField
                  id="auth-password"
                  required
                  dir="ltr"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={128}
                  value={form.password}
                  onChange={set('password')}
                  placeholder={isRegister ? 'حداقل ۸ کاراکتر...' : '••••••••'}
                />
                {!isRegister && (
                  <div className="pt-1">
                    <Link
                      to="/forgot-password"
                      className="inline-flex w-full items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs font-bold text-primary transition-colors hover:border-primary/40 hover:bg-primary/10 dark:border-primary/30 dark:bg-primary/10 dark:text-sky-300 dark:hover:bg-primary/20"
                    >
                      <span className="inline-flex items-center gap-2">
                        <KeyRound className="h-3.5 w-3.5 shrink-0" />
                        <span>رمز عبور خود را فراموش کرده‌اید؟</span>
                      </span>
                      <span className="underline underline-offset-4">بازیابی رمز عبور</span>
                    </Link>
                  </div>
                )}
                {isRegister && <PasswordStrengthMeter password={form.password} />}
              </div>

              {/* 3. Optional Email 2FA step (only after Email & Password are filled) */}
              {!isRegister && emailRequired && (
                <div className="sm:col-span-2 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="auth-email-code" className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                      تأیید دو مرحله‌ای ایمیل
                    </Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={sendingCode}
                      onClick={handleSendEmailCode}
                      className="text-xs font-bold"
                    >
                      {sendingCode ? 'در حال ارسال…' : 'ارسال کد تأیید به ایمیل'}
                    </Button>
                  </div>
                  <Input
                    id="auth-email-code"
                    aria-label="کد تأیید ایمیل"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={8}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="کد شش‌رقمی ارسال‌شده به ایمیل"
                    className="h-10 font-mono text-center tracking-[0.3em] bg-white dark:bg-slate-900"
                    required
                  />
                </div>
              )}

              {/* 4. CAPTCHA directly above Submit */}
              {captchaBlock}

              {/* 5. Submit */}
              <Button disabled={busy} className="w-full font-bold sm:col-span-2 h-11 text-sm" size="lg">
                {busy ? 'در حال بررسی…' : isRegister ? 'ساخت حساب کاربری' : 'ورود به حساب'}
              </Button>
            </form>
          )}

          <p className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {isRegister ? 'قبلاً ثبت‌نام کرده‌اید؟ ' : 'هنوز حساب کاربری ندارید؟ '}
            <Link className="font-bold text-primary hover:underline" to={(isRegister ? '/login' : '/register') + redirectSuffix}>
              {isRegister ? 'وارد شوید' : 'ثبت‌نام کنید'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
