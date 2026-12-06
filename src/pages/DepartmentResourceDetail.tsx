import {ResourceBlocks} from '@/components/ResourceBlocks'
import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Bookmark,
  Share2,
  Printer,
  Calendar,
  Clock,
  ExternalLink,
  ChevronLeft,
  GraduationCap,
  Sparkles,
  FileText
} from 'lucide-react'
import { useContent } from '@/context/ContentContext'
import { calculateDepartmentResourceReadTime } from '@/lib/readTime'
import {
  NURSING_BODY_SYSTEMS,
  MEDICINE_SPECIALTIES,
  RESOURCE_TYPES,
  getSystemNameFa,
  getResourceTypeNameFa,
  type DepartmentResource,
  type DepartmentId
} from '@/lib/departmentResources'
import { PageHeader } from '@/components/PageHeader'
import { toast } from 'sonner'

export default function DepartmentResourceDetail() {
  const { slug, resourceId } = useParams<{ slug: string; resourceId: string }>()
  const { content } = useContent()
  const navigate = useNavigate()
  const [activeSection, setActiveSection] = useState<string>('')

  // Find resource from content.departmentResources or fetch from API
  const resource = content.departmentResources?.find(
    (r) =>
      (r.slug === resourceId || r.id === resourceId) &&
      (slug ? r.department === slug : true) &&
      r.intendedAudience === 'professional'
  ) || content.departmentResources?.find(
    (r) => (r.slug === resourceId || r.id === resourceId)
  )

  const currentDepartment = content.departments.find((d) => d.slug === (resource?.department || slug))

  // Find system metadata
  const systemMeta =
    resource?.department === 'nursing'
      ? NURSING_BODY_SYSTEMS.find((s) => s.id === resource.bodySystem)
      : MEDICINE_SPECIALTIES.find((s) => s.id === resource?.bodySystem)

  const resourceTypeMeta = RESOURCE_TYPES.find((t) => t.id === resource?.resourceType)

  useEffect(() => {
    if (resource?.sections && resource.sections.length > 0) {
      setActiveSection(resource.sections[0].id)
    }
  }, [resource])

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
          <h2 className="text-2xl font-bold text-navy dark:text-white">مطلب آموزشی مورد نظر یافت نشد</h2>
          <p className="mt-2 text-muted-foreground dark:text-slate-400">
            ممکن است این منبع به آدرس دیگری منتقل شده یا در حال ویرایش باشد.
          </p>
          <Link
            to={`/departments/${slug || 'nursing'}`}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark transition"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت به دپارتمان {currentDepartment?.title || 'پرستاری'}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950">
      {/* Main Clinical Header */}
      <header className="border-b border-slate-200 bg-gradient-to-b from-white via-white to-slate-50/50 py-10 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
        <div className="container-x">
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800">
              <GraduationCap className="h-3.5 w-3.5" />
              {currentDepartment?.title || 'آموزش کادر درمان'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
              {systemMeta?.nameFa ? `دستگاه ${systemMeta.nameFa}` : getSystemNameFa(resource.bodySystem)}
              {systemMeta?.nameEn ? ` (${systemMeta.nameEn})` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
              {resourceTypeMeta?.labelFa || getResourceTypeNameFa(resource.resourceType)}
            </span>
            {resource.reviewStatus === 'reviewed' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                داوری‌شده توسط هیئت بالینی
              </span>
            )}
          </div>

          <h1 className="text-2xl md:text-4xl font-extrabold text-navy dark:text-white tracking-tight leading-snug">
            {resource.title}
          </h1>

          {resource.subtitle && (
            <p className="mt-3 text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
              {resource.subtitle}
            </p>
          )}

          {/* Academic Attribution & Textbook Reference Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400">
              {resource.primarySource && (
                <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                  <BookOpen className="h-4 w-4 text-primary shrink-0" />
                  <span>مرجع آکادمیک: <strong>{resource.primarySource}</strong></span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-400" />
                <span>{calculateDepartmentResourceReadTime(resource).toLocaleString('fa-IR')} دقیقه زمان مطالعه</span>
              </div>
              {resource.reviewer && (
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>داور علمی: {resource.reviewer}</span>
                </div>
              )}
            </div>

            {/* Actions: Copy Link, Print, Practice Questions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-750"
                title="کپی لینک"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">اشتراک</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-750"
                title="چاپ یا ذخیره PDF"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">نسخه چاپی / PDF</span>
              </button>
              <Link
                to={`/departments/${resource.department}/questions?system=${resource.bodySystem}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-white hover:bg-primary-dark transition shadow-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>بانک سوالات این دستگاه</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Layout with Sticky Sidebar TOC */}
      <div className="container-x py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Column */}
          <main className="lg:col-span-8 space-y-8">
            {/* Executive Clinical Summary */}
            <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-sky-50/40 p-6 md:p-8 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/90 dark:to-blue-950/30">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="h-5 w-5 text-blue-700 dark:text-blue-400" />
                <h2 className="text-lg font-bold text-blue-950 dark:text-blue-200">چکیده بالینی و اهداف یادگیری</h2>
              </div>
              <p className="text-sm md:text-base leading-8 text-slate-700 dark:text-slate-300">
                {resource.summary}
              </p>
            </section>

            {/* Structured Sections */}
            {resource.sections.map((sec, idx) => (
              <section
                key={sec.id}
                id={sec.id}
                className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-xs transition dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-4 mb-5 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-extrabold text-primary dark:bg-primary/20 dark:text-primary-foreground">
                      {idx + 1}
                    </span>
                    <h2 className="text-xl font-bold text-navy dark:text-white">{sec.title.replace(/^\s*[۰-۹0-9٠-٩]+\s*[.،:：)]\s*/, '')}</h2>
                  </div>
                </div>

                {/* Section Content */}
                <div className="prose prose-slate max-w-none text-slate-700 dark:text-slate-300 text-sm md:text-base leading-8 whitespace-pre-line font-sans">
                  <ResourceBlocks section={sec}/>
                </div>

                {/* Key Points Callout if present */}
                {sec.keyPoints && sec.keyPoints.length > 0 && (
                  <div className="mt-6 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-5 dark:border-emerald-850 dark:bg-emerald-950/40">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5 mb-3">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      نکات کلیدی بالینی (Clinical Pearls)
                    </h3>
                    <ul className="space-y-2 text-sm text-emerald-950 dark:text-emerald-200">
                      {sec.keyPoints.map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 mt-2 shrink-0" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ))}

            {!!resource.attachments?.length&&<section className="border rounded-2xl p-5 my-6 space-y-5"><h2 className="font-bold">تصویرها، نقشه ذهنی و فایل‌های همراه</h2>{resource.attachments?.map(a=><figure key={a.id}>{a.image&&<img src={a.fileUrl} alt={a.title} className="max-h-[700px] w-full object-contain rounded-xl"/>}<a className="text-primary underline" href={a.fileUrl} target="_blank" rel="noreferrer" download>{a.title} — دریافت فایل</a></figure>)}</section>}
        {/* References Section */}
            {resource.references && resource.references.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-4 mb-4 dark:border-slate-800">
                  <FileText className="h-5 w-5 text-slate-700 dark:text-slate-300" />
                  <h2 className="text-lg font-bold text-navy dark:text-white">مراجع علمی و گایدلاین‌ها (Academic References)</h2>
                </div>
                <ol className="space-y-3 text-xs md:text-sm text-slate-600 dark:text-slate-400 list-decimal list-inside leading-7">
                  {resource.references.map((ref, rIdx) => (
                    <li key={rIdx} className="pl-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{ref.text}</span>
                      {ref.doi && (
                        <span className="mr-2 text-slate-500 dark:text-slate-400 font-mono text-xs">
                          DOI: {ref.doi}
                        </span>
                      )}
                      {ref.url && (
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mr-2 inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          مشاهده منبع <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Bottom Next Step Callout */}
            <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4 dark:border-primary/40 dark:from-primary/20 dark:via-slate-900 dark:to-slate-900">
              <div>
                <h3 className="font-bold text-navy dark:text-white text-base">تسلط خود را ارزیابی کنید</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  پاسخ‌گویی به سوالات چهارگزینه‌ای شبیه‌سازی‌شده {systemMeta?.nameFa ? `دستگاه ${systemMeta.nameFa}` : getSystemNameFa(resource.bodySystem)} همراه با پاسخ تشریحی برونر
                </p>
              </div>
              <Link
                to={`/departments/${resource.department}/questions?system=${resource.bodySystem}`}
                className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-dark transition shrink-0"
              >
                آزمون مبحث {systemMeta?.nameFa || getSystemNameFa(resource.bodySystem)}
              </Link>
            </div>
          </main>

          {/* Sticky Sidebar */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Table of Contents */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-navy dark:text-white flex items-center gap-2 mb-4 border-b border-slate-100 pb-3 dark:border-slate-800">
                <BookOpen className="h-4 w-4 text-primary" />
                سرفصل‌های این راهنما
              </h3>
              <nav className="space-y-1">
                {resource.sections.map((sec, idx) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    onClick={() => setActiveSection(sec.id)}
                    className={`block rounded-lg px-3 py-2 text-xs transition leading-relaxed ${
                      activeSection === sec.id
                        ? 'bg-primary/10 font-bold text-primary border-r-2 border-primary dark:bg-primary/20 dark:text-primary-foreground'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-navy dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <span className="ml-1.5 opacity-60 font-mono">{idx + 1}.</span>
                    {sec.title.replace(/^\s*[۰-۹0-9٠-٩]+\s*[.،:：)]\s*/, '')}
                  </a>
                ))}
              </nav>
            </div>

            {/* Brunner Reference Card */}
            {systemMeta && 'brunnerChapterRef' in systemMeta && systemMeta.brunnerChapterRef && (
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 shadow-xs dark:border-amber-900/60 dark:bg-amber-950/40">
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-bold text-xs mb-2">
                  <Bookmark className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  منبع درسی برونر و سودارث
                </div>
                <p className="text-xs text-amber-950 dark:text-amber-200 leading-6">
                  {(systemMeta as any).brunnerChapterRef}
                </p>
                <div className="mt-3 border-t border-amber-200/60 dark:border-amber-900/60 pt-3 text-[11px] text-amber-800 dark:text-amber-300/80">
                  تمامی مفاهیم پاتوفیزیولوژی، ارزیابی، تشخیص و تدابیر پرستاری با سرفصل‌های آخرین ویراست کتاب مرجع تطبیق داده شده است.
                </div>
              </div>
            )}

            {/* Related Patient Guide Callout if this condition has a patient version */}
            <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 shadow-xs dark:border-teal-900/60 dark:bg-teal-950/40">
              <h3 className="text-xs font-bold text-teal-900 dark:text-teal-300 mb-2 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                نسخه آموزش به بیمار و خانواده
              </h3>
              <p className="text-xs text-teal-950 dark:text-teal-200 leading-6">
                برای آموزش به خانواده‌ها و بیماران، از نسخه ساده‌سازی‌شده بدون اصطلاحات پیچیده پزشکی در شاخه آموزش به بیمار استفاده فرمایید.
              </p>
              <Link
                to={`/patient-education/${resource.slug}`}
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline dark:text-teal-300"
              >
                مشاهده نسخه آموزش بیمار ({resource.title.split('(')[0].trim()})
                <ChevronLeft className="h-3 w-3" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
