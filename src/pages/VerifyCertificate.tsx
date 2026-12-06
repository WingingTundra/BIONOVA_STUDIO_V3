import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Award,
  CheckCircle2,
  XCircle,
  Search,
  ShieldCheck,
  Calendar,
  Building2,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api'
import { persianDateLabel } from '@/lib/mediaPresentation'
import { toast } from 'sonner'

interface VerifiedCertificate {
  code: string
  certificateNo?: string
  title: string
  courseTitle: string
  courseNameEn?: string
  holderName: string
  holderNameEn?: string
  role?: 'student' | 'instructor'
  docType: string
  issuedAt: string
  issuedBy: string
  expiresAt?: string | null
  pdfAvailable?: boolean
}

export default function VerifyCertificate() {
  const { code: routeCode } = useParams()
  const navigate = useNavigate()

  const [query, setQuery] = useState(routeCode || '')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<VerifiedCertificate | null>(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const verifyCode = async (targetCode: string) => {
    const clean = targetCode.trim()
    if (!clean) {
      setError('لطفاً شناسه یا کد استعلام گواهی‌نامه را وارد کنید.')
      setResult(null)
      return
    }
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await apiFetch(`/api/certificates/verify/${encodeURIComponent(clean)}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.valid) {
        setError(data.error || 'گواهی‌نامه‌ای با این کد در سامانه یافت نشد.')
      } else {
        setResult(data.certificate)
      }
    } catch {
      setError('امکان استعلام در حال حاضر برقرار نشد؛ لطفاً دوباره تلاش کنید.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (routeCode) {
      setQuery(routeCode)
      void verifyCode(routeCode)
    }
  }, [routeCode])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = query.trim()
    if (!clean) return
    navigate(`/verify-certificate/${encodeURIComponent(clean)}`, { replace: true })
    void verifyCode(clean)
  }

  const handleCopyShareLink = async () => {
    if (!result) return
    const url = `${window.location.origin}/verify-certificate/${encodeURIComponent(result.code)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('لینک استعلام رسمی گواهی‌نامه کپی شد.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('کپی لینک انجام نشد.')
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PageHeader
        no="07"
        titleEn="Certificate Verification"
        title="استعلام اصالت گواهی‌نامه‌ها"
        description="شناسه مندرج روی گواهی‌نامه رسمی بایونوا (شرکت آینده‌سازان زیست‌پژوه) را وارد کنید تا اصالت آن به‌صورت آنلاین تأیید شود."
      />

      <main className="container-x max-w-2xl py-12 space-y-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <ShieldCheck className="h-4 w-4" />
            <span>سامانه استعلام رسمی مدارک آموزشی و پژوهشی</span>
          </div>
          <label htmlFor="cert-code-input" className="block text-sm font-bold text-navy dark:text-white">
            شناسه یا کد گواهی‌نامه
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              id="cert-code-input"
              dir="ltr"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="مثال: cert-1730000000000"
              className="h-11 font-mono text-sm"
              required
            />
            <Button
              type="submit"
              disabled={loading}
              className="h-11 px-6 gap-2 font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary"
            >
              <Search className="h-4 w-4" />
              {loading ? 'در حال استعلام…' : 'استعلام گواهی‌نامه'}
            </Button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-6">
            برای حفظ حریم خصوصی، در استعلام عمومی تنها نام دارنده، عنوان دوره، تاریخ صدور و صادرکننده نمایش داده می‌شود.
          </p>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-6 flex items-start gap-3.5"
          >
            <XCircle className="h-6 w-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-rose-800 dark:text-rose-200">گواهی‌نامه تأیید نشد</h2>
              <p className="text-xs leading-6 text-rose-700 dark:text-rose-300">{error}</p>
            </div>
          </div>
        )}

        {result && (
          <section
            aria-label="نتیجه استعلام گواهی‌نامه"
            className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-md space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    گواهی‌نامه معتبر و ثبت‌شده در سامانه رسمی
                  </p>
                  <h2 className="text-lg font-extrabold text-navy dark:text-white mt-0.5">
                    {result.title}
                  </h2>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyShareLink}
                className="gap-1.5 text-xs font-bold"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'کپی شد' : 'کپی لینک استعلام'}
              </Button>
            </div>

            <dl className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-4">
                <dt className="text-xs text-slate-500 dark:text-slate-400">نام دارنده گواهی‌نامه</dt>
                <dd className="mt-1 font-bold text-navy dark:text-white">{result.holderName}</dd>
                {result.holderNameEn && (
                  <dd className="mt-0.5 text-xs font-mono text-amber-700 dark:text-amber-300" dir="ltr">
                    {result.holderNameEn}
                  </dd>
                )}
                {result.role === 'instructor' && (
                  <span className="mt-1.5 inline-block rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                    مدرس رویداد (Instructor)
                  </span>
                )}
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-4">
                <dt className="text-xs text-slate-500 dark:text-slate-400">شماره گواهی / شناسه یکتا</dt>
                <dd className="mt-1 font-mono font-bold text-primary" dir="ltr">
                  {result.certificateNo || result.code}
                </dd>
                {result.expiresAt && (
                  <dd className="mt-1 text-[11px] text-slate-500">
                    نگهداری فایل تا {persianDateLabel(result.expiresAt)}
                  </dd>
                )}
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-4 sm:col-span-2">
                <dt className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-primary" />
                  دوره یا رویداد مرتبط
                </dt>
                <dd className="mt-1 font-bold text-navy dark:text-white">{result.courseTitle}</dd>
                {result.courseNameEn && (
                  <dd className="mt-0.5 text-xs font-mono text-slate-500" dir="ltr">
                    {result.courseNameEn}
                  </dd>
                )}
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-4">
                <dt className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  تاریخ صدور
                </dt>
                <dd className="mt-1 font-semibold text-navy dark:text-white">
                  {persianDateLabel(result.issuedAt)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-4">
                <dt className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  مرجع صادرکننده
                </dt>
                <dd className="mt-1 font-semibold text-navy dark:text-white">{result.issuedBy}</dd>
              </div>
            </dl>
          </section>
        )}

        <div className="text-center pt-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            مشاهده گواهی‌نامه‌های من در پنل کاربری
          </Link>
        </div>
      </main>
    </div>
  )
}
