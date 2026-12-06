import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Home,
  Lock,
  Mail,
  RefreshCw,
  WifiOff,
  BookOpen,
  GraduationCap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorPageShellProps {
  code: string
  codeEn: string
  title: string
  description: string
  tone?: 'primary' | 'amber' | 'rose' | 'slate'
  icon: React.ReactNode
  showRetry?: boolean
  showQuickLinks?: boolean
  primaryAction?: { label: string; to: string }
}

const TONE_STYLES = {
  primary: 'bg-primary/10 text-primary border-primary/20',
  amber: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900',
  rose: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
}

export function ErrorPageShell({
  code,
  codeEn,
  title,
  description,
  tone = 'primary',
  icon,
  showRetry = false,
  showQuickLinks = false,
  primaryAction,
}: ErrorPageShellProps) {
  const navigate = useNavigate()

  return (
    <section
      dir="rtl"
      className="bio-grid flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-16 dark:bg-slate-950"
    >
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-12">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${TONE_STYLES[tone]}`}>
          {icon}
        </div>

        <p className="mt-6 font-latin text-xs font-bold uppercase tracking-[0.25em] text-primary">
          BIONOVA / {codeEn}
        </p>

        <div className="mt-2 text-5xl font-black tracking-tight text-navy dark:text-white sm:text-6xl">
          {code}
        </div>

        <h1 className="mt-3 text-xl font-extrabold text-navy dark:text-white sm:text-2xl">
          {title}
        </h1>

        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-600 dark:text-slate-400">
          {description}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {showRetry && (
            <Button
              type="button"
              onClick={() => navigate(0)}
              className="gap-2 rounded-xl font-bold"
            >
              <RefreshCw className="h-4 w-4" />
              تلاش مجدد
            </Button>
          )}

          {primaryAction ? (
            <Button asChild className="gap-2 rounded-xl font-bold">
              <Link to={primaryAction.to}>{primaryAction.label}</Link>
            </Button>
          ) : (
            <Button asChild variant={showRetry ? 'outline' : 'default'} className="gap-2 rounded-xl font-bold">
              <Link to="/">
                <Home className="h-4 w-4" />
                بازگشت به صفحه اصلی
              </Link>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(-1)}
            className="gap-2 rounded-xl font-bold"
          >
            <ArrowRight className="h-4 w-4" />
            صفحه قبلی
          </Button>
        </div>

        {showQuickLinks && (
          <div className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800">
            <p className="mb-3 text-xs font-bold text-slate-500 dark:text-slate-400">
              مسیرهای پرکاربرد سامانه
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <Link
                to="/courses"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-slate-700 transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                دوره‌ها و رویدادها
              </Link>
              <Link
                to="/departments"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-slate-700 transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
              >
                <BookOpen className="h-3.5 w-3.5" />
                دپارتمان‌های تخصصی
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-slate-700 transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
              >
                <Mail className="h-3.5 w-3.5" />
                پشتیبانی و تماس با ما
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export function ForbiddenPage() {
  return (
    <ErrorPageShell
      code="۴۰۳"
      codeEn="ACCESS RESTRICTED"
      title="دسترسی به این بخش محدود است"
      description="حساب کاربری شما مجوز مشاهده این صفحه را ندارد. اگر با حساب دیگری ثبت‌نام کرده‌اید، ابتدا وارد همان حساب شوید."
      tone="amber"
      icon={<Lock className="h-7 w-7" />}
      primaryAction={{ label: 'ورود به حساب کاربری', to: '/login' }}
      showQuickLinks
    />
  )
}

export function ServerErrorPage() {
  return (
    <ErrorPageShell
      code="۵۰۰"
      codeEn="UNEXPECTED ERROR"
      title="خطای غیرمنتظره‌ای رخ داد"
      description="در پردازش درخواست شما مشکلی پیش آمد. جای نگرانی نیست؛ لطفاً لحظاتی بعد دوباره تلاش کنید یا به صفحه اصلی بازگردید."
      tone="rose"
      icon={<AlertTriangle className="h-7 w-7" />}
      showRetry
      showQuickLinks
    />
  )
}

export function ServiceUnavailablePage() {
  return (
    <ErrorPageShell
      code="۵۰۳"
      codeEn="TEMPORARILY UNAVAILABLE"
      title="ارتباط با سرور موقتاً برقرار نشد"
      description="سرور در حال به‌روزرسانی است یا اتصال اینترنت شما دچار اختلال شده است. لطفاً چند لحظه دیگر دوباره تلاش کنید."
      tone="slate"
      icon={<WifiOff className="h-7 w-7" />}
      showRetry
    />
  )
}

export function NotFoundContent() {
  return (
    <ErrorPageShell
      code="۴۰۴"
      codeEn="PAGE NOT FOUND"
      title="صفحه‌ای که دنبالش هستید پیدا نشد"
      description="ممکن است نشانی صفحه تغییر کرده باشد یا این بخش دیگر در دسترس نباشد. از مسیرهای زیر می‌توانید سریع‌تر به هدف خود برسید."
      tone="primary"
      icon={<Compass className="h-7 w-7" />}
      showQuickLinks
    />
  )
}
