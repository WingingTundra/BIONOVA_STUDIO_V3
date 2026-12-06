import {ResourceBlocks} from '@/components/ResourceBlocks'
import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Heart,
  ArrowRight,
  ShieldAlert,
  PhoneCall,
  Printer,
  Share2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  BookOpen,
  RotateCcw,
} from 'lucide-react'
import { useContent } from '@/context/ContentContext'
import { calculateDepartmentResourceReadTime } from '@/lib/readTime'
import { toast } from 'sonner'

export default function PatientResourceDetail() {
  const { resourceId } = useParams<{ resourceId: string }>()
  const { content } = useContent()

  // Find patient-oriented resource matching slug or id
  const resource =
    content.departmentResources?.find(
      (r) =>
        (r.slug === resourceId || r.id === resourceId) &&
        r.intendedAudience === 'patient'
    ) ||
    content.departmentResources?.find(
      (r) => r.slug === resourceId || r.id === resourceId
    )

  const storageKey = resource ? `bionova_patient_checklist_v1:${resource.id || resource.slug}` : ''
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!storageKey) return
    try {
      const raw = window.localStorage.getItem(storageKey)
      setCheckedItems(raw ? JSON.parse(raw) : {})
    } catch {
      setCheckedItems({})
    }
  }, [storageKey])

  const totalChecklistCount = useMemo(
    () => (resource?.sections || []).reduce((sum, sec) => sum + (sec.keyPoints?.length || 0), 0),
    [resource]
  )

  const completedChecklistCount = useMemo(
    () => Object.values(checkedItems).filter(Boolean).length,
    [checkedItems]
  )

  const toggleChecklistItem = (key: string) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      if (!next[key]) delete next[key]
      try {
        if (storageKey) window.localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        // ignore storage quota errors
      }
      return next
    })
  }

  const resetChecklist = () => {
    setCheckedItems({})
    try {
      if (storageKey) window.localStorage.removeItem(storageKey)
    } catch {
      // ignore
    }
  }

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href)
    toast.success('لینک صفحه در حافظه کپی شد.')
  }

  const handlePrint = () => {
    window.print()
  }

  if (!resource) {
    return (
      <div className="min-h-[60vh] bg-slate-50/70 dark:bg-slate-950">
        <div className="container-x py-20 text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-amber-500 mb-4" />
          <h2 className="text-2xl font-bold text-navy dark:text-white">راهنمای مورد نظر یافت نشد</h2>
          <p className="mt-2 text-muted-foreground dark:text-slate-400 text-sm">
            ممکن است نشانی این صفحه تغییر کرده یا مطلب در حال بازبینی باشد.
          </p>
          <Link
            to="/patient-education"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 transition"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت به فهرست راهنماهای آموزش به بیمار
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950 print:bg-white print:pb-4">
      <div className="container-x py-8 max-w-5xl space-y-8 print:py-2 print:space-y-4">
        {/* Prominent Medical Disclaimer Banner */}
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/95 p-5 shadow-sm dark:border-amber-600/60 dark:bg-amber-950/40">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="text-xs md:text-sm text-amber-950 dark:text-amber-200 leading-relaxed space-y-1">
              <strong className="font-extrabold text-amber-900 dark:text-amber-300 block text-sm">
                یادآوری مهم برای بیماران و خانواده‌های گرامی:
              </strong>
              <p>
                مطالب این راهنما صرفاً برای ارتقای دانش سلامت شما نگاشته شده و جایگزین دستورات و معاینه پزشک معالج نیست. در صورت هرگونه تغییر در حال عمومی، تشدید علائم یا شرایط اورژانسی، فوراً با ۱۱۵ یا پزشک تماس بگیرید.
              </p>
            </div>
          </div>
        </div>

        {/* Patient Article Header */}
        <article className="rounded-3xl border border-slate-200/90 bg-white p-6 md:p-10 shadow-sm space-y-8 dark:border-slate-800 dark:bg-slate-900 print:border-0 print:shadow-none print:p-0">
          <header className="border-b border-slate-100 pb-8 space-y-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <Heart className="h-3.5 w-3.5" />
                راهنمای بیمار و خانواده
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {calculateDepartmentResourceReadTime(resource).toLocaleString('fa-IR')} دقیقه مطالعه
              </span>
              {resource.reviewStatus === 'reviewed' && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    بازبینی‌شده توسط کادر آموزش سلامت
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl md:text-4xl font-extrabold text-navy dark:text-white tracking-tight leading-snug">
              {resource.title}
            </h1>

            {resource.subtitle && (
              <p className="text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                {resource.subtitle}
              </p>
            )}

            {/* Actions Bar for Patient & Caregiver */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                تهیه‌شده در شورای آموزش سلامت و پرستاری بایونوا
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>اشتراک با خانواده</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>چاپ راهنما / ذخیره PDF</span>
                </button>
              </div>
            </div>
          </header>

          {/* Interactive Care Checklist Progress Summary */}
          {totalChecklistCount > 0 && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 flex-1 min-w-[220px]">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  <span>پیشرفت چک‌لیست مراقبت خانگی</span>
                  <span className="tabular-nums">
                    {completedChecklistCount.toLocaleString('fa-IR')} از {totalChecklistCount.toLocaleString('fa-IR')} مورد انجام شد
                  </span>
                </div>
                <div className="h-2 rounded-full bg-emerald-100 dark:bg-emerald-950 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${Math.round((completedChecklistCount / Math.max(1, totalChecklistCount)) * 100)}%` }}
                  />
                </div>
              </div>
              {completedChecklistCount > 0 && (
                <button
                  type="button"
                  onClick={resetChecklist}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 print:hidden"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  پاک‌کردن تیک‌ها
                </button>
              )}
            </div>
          )}

          {/* Intro Box: What is this guide about? */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-6 md:p-7 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <h2 className="text-base font-extrabold text-emerald-950 dark:text-emerald-300 flex items-center gap-2 mb-2">
              <BookOpen className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              خلاصه آنچه در این راهنما می‌آموزید:
            </h2>
            <p className="text-sm md:text-base leading-8 text-emerald-950/90 dark:text-emerald-200 font-medium">
              {resource.summary}
            </p>
          </div>

          {/* Structured Sections */}
          <div className="space-y-8">
            {resource.sections.map((sec, idx) => (
              <section
                key={sec.id}
                id={sec.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/40 p-6 md:p-8 space-y-4 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="flex items-center gap-2.5 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-xs font-extrabold text-white tabular-nums">
                    {(idx + 1).toLocaleString('fa-IR')}
                  </span>
                  <h2 className="text-lg md:text-xl font-extrabold text-navy dark:text-white">
                    {sec.title.replace(/^\s*[۰-۹0-9٠-٩]+\s*[.،:：)]\s*/, '')}
                  </h2>
                </div>

                <div className="text-sm md:text-base leading-8 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  <ResourceBlocks section={sec}/>
                </div>

                {/* Key Points as Interactive Persistent Care Checklist */}
                {sec.keyPoints && sec.keyPoints.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 mt-4 dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      چک‌لیست عملی مراقبت برای شما و همراهانتان:
                    </h3>
                    <ul className="space-y-2 text-xs md:text-sm text-slate-700 dark:text-slate-300">
                      {sec.keyPoints.map((pt, pIdx) => {
                        const key = `${sec.id}:${pIdx}`
                        const checked = Boolean(checkedItems[key])
                        return (
                          <li key={key}>
                            <label className="flex items-start gap-2.5 cursor-pointer select-none rounded-lg p-1.5 -mx-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleChecklistItem(key)}
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                              />
                              <span className={checked ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
                                {pt}
                              </span>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Emergency Alert Box */}
          <div className="rounded-2xl border-2 border-red-200 bg-red-50/70 p-6 md:p-7 space-y-3 dark:border-rose-800/80 dark:bg-rose-950/40">
            <div className="flex items-center gap-2 text-red-900 dark:text-rose-300 font-extrabold text-base">
              <PhoneCall className="h-5 w-5 text-red-600 dark:text-rose-400" />
              <span>شماره‌های امدادی و اضطراری</span>
            </div>
            <p className="text-xs md:text-sm text-red-950 dark:text-rose-200 leading-relaxed">
              در صورت تنگی نفس حاد، درد شدید پشت یا قفسه سینه، کاهش ناگهانی هوشیاری، خون‌ریزی غیرعادی یا هرگونه علامت نگران‌کننده دیگر، بی‌درنگ با فوریت‌های پزشکی (۱۱۵) تماس بگیرید یا به نزدیک‌ترین اورژانس بیمارستان مراجعه فرمایید.
            </p>
          </div>

          {/* References & Review Notice */}
          {resource.references && resource.references.length > 0 && (
            <div className="border-t border-slate-100 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 space-y-1">
              <p className="font-semibold text-slate-700 dark:text-slate-300">منابع علمی مورد استفاده:</p>
              <ul className="list-disc list-inside space-y-0.5">
                {resource.references.map((ref, idx) => (
                  <li key={idx}>{ref.text}</li>
                ))}
              </ul>
            </div>
          )}
        </article>

        {/* Back Link */}
        <div className="text-center print:hidden">
          <Link
            to="/patient-education"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-xs font-bold text-slate-800 hover:bg-slate-50 transition shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ArrowRight className="h-4 w-4" />
            مشاهده سایر راهنماهای آموزش به بیمار
          </Link>
        </div>
      </div>
    </div>
  )
}
