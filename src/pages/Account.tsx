import { PasswordField, PASSWORD_REQUIREMENTS } from '@/components/PasswordField'
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter'
import { useEffect, useState } from 'react'
import { Navigate, Link, useNavigate } from 'react-router-dom'
import { ArrowRight, User, Lock, ShieldAlert, Save, KeyRound } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { apiJson } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { BionovaLoader } from '@/components/BionovaLoader'

const PROFILE_FIELDS: Array<[string, string, { required?: boolean; dir?: 'ltr' | 'rtl'; type?: string }]> = [
  ['name', 'نام نمایشی', { required: true }],
  ['email', 'ایمیل / نام کاربری', { required: true, dir: 'ltr', type: 'email' }],
  ['phone', 'شماره تماس', { dir: 'ltr' }],
  ['persianFirstName', 'نام فارسی', {}],
  ['persianLastName', 'نام خانوادگی فارسی', {}],
  ['englishFirstName', 'نام انگلیسی (جهت گواهی‌نامه)', { dir: 'ltr' }],
  ['englishLastName', 'نام خانوادگی انگلیسی', { dir: 'ltr' }],
  ['educationLevel', 'مقطع تحصیلی', {}],
  ['major', 'رشته تحصیلی', {}],
  ['semester', 'ترم', {}],
]

export default function Account() {
  const { user, authReady, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState<Record<string, string>>({})
  const [emailPassword, setEmailPassword] = useState('')
  const [currentPassword, setCurrent] = useState('')
  const [newPassword, setNew] = useState('')
  const [confirm, setConfirm] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    if (user) {
      setForm(
        Object.fromEntries(
          PROFILE_FIELDS.map(([k]) => [k, String((user as any)[k] || '')])
        )
      )
    }
  }, [user?.id])

  if (!authReady && !user) return <BionovaLoader />
  if (!user) return <Navigate to="/login" replace />

  const emailChanged = form.email && form.email.trim().toLowerCase() !== user.email.toLowerCase()

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await apiJson('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, currentPassword: emailPassword }),
      })
      await refreshUser()
      setEmailPassword('')
      toast.success('اطلاعات حساب کاربری ذخیره شد.')
    } catch (err: any) {
      toast.error(err.message || 'ذخیره اطلاعات انجام نشد.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirm) {
      toast.error('تکرار رمز جدید یکسان نیست.')
      return
    }
    setSavingPassword(true)
    try {
      await apiJson('/api/user/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      logout()
      toast.success('رمز عبور با موفقیت تغییر کرد؛ اکنون با رمز جدید وارد شوید.')
      navigate('/login')
    } catch (err: any) {
      toast.error(err.message || 'تغییر رمز عبور انجام نشد.')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-slate-50/50 dark:bg-slate-950 py-10 px-4" dir="rtl">
      <div className="container-x max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <nav aria-label="مسیر صفحه" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Link to="/" className="hover:text-primary transition-colors">خانه</Link>
              <span aria-hidden="true">/</span>
              <Link to="/dashboard" className="hover:text-primary transition-colors">پنل کاربری</Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">تنظیمات حساب</span>
            </nav>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-navy dark:text-white">
              تنظیمات حساب کاربری و امنیت
            </h1>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت به پنل کاربری
          </Link>
        </div>

        {user.mustChangePassword && (
          <div
            role="alert"
            className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 sm:p-5 flex items-start gap-3 text-amber-950 dark:text-amber-200"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-amber-600" />
            <p className="text-xs sm:text-sm leading-7">
              برای فعال‌شدن کامل عملیات حساب کاربری، ابتدا رمز عبور اولیه را در بخش «تغییر رمز عبور» در پایین تغییر دهید و سپس دوباره وارد شوید.
            </p>
          </div>
        )}

        {/* Personal Profile Card */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-navy dark:text-white">اطلاعات هویتی و تحصیلی</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                نام فارسی و انگلیسی دقیق برای صدور گواهی‌نامه‌های رسمی استفاده می‌شود.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {PROFILE_FIELDS.map(([key, label, opts]) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`acc-${key}`} className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {label} {opts.required && <span className="text-rose-500">*</span>}
                </Label>
                <Input
                  id={`acc-${key}`}
                  type={opts.type || 'text'}
                  dir={opts.dir}
                  value={form[key] || ''}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  required={opts.required}
                  className="h-10"
                />
              </div>
            ))}
          </div>

          {emailChanged && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 space-y-2">
              <Label htmlFor="acc-email-pw" className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                رمز فعلی (برای تأیید تغییر ایمیل الزامی است)
              </Label>
              <PasswordField
                id="acc-email-pw"
                autoComplete="current-password"
                dir="ltr"
                required
                className="h-10 bg-white dark:bg-slate-900"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
              />
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingProfile || user.mustChangePassword}
              className="gap-2 font-bold px-6"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'در حال ذخیره…' : 'ذخیره اطلاعات شخصی'}
            </Button>
          </div>
        </form>

        {/* Password Change Card */}
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy/10 dark:bg-primary/15 text-navy dark:text-primary">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-navy dark:text-white">تغییر رمز عبور</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                پس از تغییر رمز عبور، همه نشست‌های فعال قبلی برای امنیت حساب بسته می‌شوند.
              </p>
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3.5 text-xs leading-6 text-slate-600 dark:text-slate-300">
            {PASSWORD_REQUIREMENTS}
          </p>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pw-current" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                رمز فعلی
              </Label>
              <PasswordField
                id="pw-current"
                required
                dir="ltr"
                autoComplete="current-password"
                className="h-10"
                value={currentPassword}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pw-new" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  رمز جدید
                </Label>
                <PasswordField
                  id="pw-new"
                  required
                  dir="ltr"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  className="h-10"
                  value={newPassword}
                  onChange={(e) => setNew(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pw-confirm" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  تکرار رمز جدید
                </Label>
                <PasswordField
                  id="pw-confirm"
                  required
                  dir="ltr"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  className="h-10"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
            </div>

            <PasswordStrengthMeter password={newPassword} compact />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingPassword}
              className="gap-2 font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary px-6"
            >
              <KeyRound className="h-4 w-4" />
              {savingPassword ? 'در حال تغییر رمز…' : 'تغییر رمز و خروج از نشست‌ها'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
