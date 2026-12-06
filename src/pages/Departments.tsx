import { ClinicalLibrary } from '@/components/ClinicalLibrary'
import {EducationalMaterials} from '@/components/EducationalMaterials'
import { QuestionAtlasSection } from '@/components/questions/QuestionAtlasSection'
import { departmentExams } from '@/lib/questionBank'
import { useState, useMemo, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  HeartPulse,
  Wind,
  Droplets,
  Activity,
  Layers,
  Brain,
  Flame,
  ShieldCheck,
  Baby,
  Stethoscope,
  Users,
  Smile,
  GraduationCap,
  Sparkles,
  ChevronLeft,
  Search,
  Filter,
  CheckCircle2,
  FileText,
  Clock
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { useContent } from '@/context/ContentContext'
import {
  NURSING_BODY_SYSTEMS,
  MEDICINE_SPECIALTIES,
  RESOURCE_TYPES,
  getSystemNameFa,
  getResourceTypeNameFa,
  type NursingBodySystem,
  type ResourceType,
  type DepartmentResource
} from '@/lib/departmentResources'
import { SEOOptimizer } from '@/lib/seoOptimizer'
import { calculateDepartmentResourceReadTime } from '@/lib/readTime'

const iconMap: Record<string, any> = {
  HeartPulse,
  Wind,
  Droplets,
  Activity,
  Layers,
  Brain,
  Flame,
  ShieldCheck,
  Baby,
  Stethoscope,
  Users,
  Smile
}

export default function Departments() {
  const { content } = useContent()
  const { slug } = useParams<{ slug?: string }>()

  // Search & Filter State
  const [selectedSystem, setSelectedSystem] = useState<string>('all')
  const [selectedType, setSelectedType] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')

  const [, setTaxTick] = useState(0)
  useEffect(() => {
    const onTax = () => setTaxTick((v) => v + 1)
    window.addEventListener('question-taxonomy', onTax)
    return () => window.removeEventListener('question-taxonomy', onTax)
  }, [])

  const departmentList = useMemo(
    () =>
      (content.departments || [])
        .filter((d) => !d.archived && d.visible !== false)
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    [content.departments]
  )
  const selectedDept = slug ? departmentList.find((d) => d.slug === slug || d.id === slug) : null

  // Filter department resources
  const resources = useMemo(() => {
    let list: DepartmentResource[] = content.departmentResources || []

    // Only professional audience in departments branch
    list = list.filter((r) => r.intendedAudience === 'professional' && r.publicationStatus === 'published')

    if (slug) {
      list = list.filter((r) => (r.department === slug || r.departments?.includes(slug)))
    }

    if (selectedSystem !== 'all') {
      list = list.filter((r) => r.bodySystem === selectedSystem)
    }

    if (selectedType !== 'all') {
      list = list.filter((r) => r.resourceType === selectedType)
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.summary.toLowerCase().includes(q) ||
          (r.subtitle && r.subtitle.toLowerCase().includes(q)) ||
          r.tags?.some((t) => t.toLowerCase().includes(q))
      )
    }

    return list
  }, [content.departmentResources, slug, selectedSystem, selectedType, searchQuery])

  // Dynamic OpenGraph & Schema.org structured metadata for Departments pages
  useEffect(() => {
    const publishedProResources = (content.departmentResources || []).filter(
      (r) => r.intendedAudience === 'professional' && r.publicationStatus === 'published'
    )
    if (slug && selectedDept) {
      const deptKey = selectedDept.id || slug
      const deptResources = publishedProResources.filter(
        (r) => r.department === slug || r.department === deptKey || r.departments?.includes(slug) || r.departments?.includes(deptKey)
      )
      const deptExams = departmentExams
        .filter((exam) => !exam.archived && exam.department === deptKey)
        .map((exam) => ({ id: exam.id, title: exam.title, description: exam.description }))
      SEOOptimizer.optimizeDepartmentDetail(selectedDept, deptResources, deptExams)
    } else if (!slug) {
      SEOOptimizer.optimizeDepartmentsIndex(departmentList, publishedProResources.length)
    }
    return () => {
      SEOOptimizer.clearStructuredData()
    }
  }, [slug, selectedDept, departmentList, content.departmentResources])

  // If a department slug was requested but does not exist or is hidden/archived
  if (slug && !selectedDept) {
    return (
      <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950" dir="rtl">
        <PageHeader
          no="02"
          titleEn="DEPARTMENTS"
          title="دپارتمان درخواستی یافت نشد"
          description="ممکن است این دپارتمان هنوز منتشر نشده یا به بایگانی منتقل شده باشد."
        />
        <div className="container-x py-12 text-center space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            برای مشاهده دپارتمان‌های فعال به فهرست اصلی دپارتمان‌ها بازگردید.
          </p>
          <Link
            to="/departments"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white"
          >
            مشاهده همه دپارتمان‌ها
          </Link>
        </div>
      </div>
    )
  }

  // If a department is selected, render department-specific view
  if (slug && selectedDept) {
    const deptKey = selectedDept.slug || selectedDept.id || slug
    const isNursing = deptKey === 'nursing'
    const isMedicine = deptKey === 'medicine'
    const deptExams = departmentExams.filter((exam) => !exam.archived && exam.department === deptKey)

    return (
      <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950">
        <PageHeader
          no="02"
          titleEn={(selectedDept.titleEn || selectedDept.slug).toUpperCase()}
          title={`دپارتمان ${selectedDept.title}`}
          description={selectedDept.description}
        />

        <div className="container-x pt-6"><QuestionAtlasSection department={deptKey}/></div>
        <section className="container-x py-6" dir="rtl">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-xl font-bold">آزمون‌های این دپارتمان</h2>
            <Link to={`/departments/${selectedDept.slug}/questions`} className="text-xs font-bold text-primary hover:underline">
              ورود به بانک سؤال این دپارتمان
            </Link>
          </div>
          {deptExams.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {deptExams.map((exam) => (
                <Link
                  key={exam.id}
                  to={`/departments/${selectedDept.slug}/exams/${exam.id}`}
                  className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-primary font-bold"
                >
                  {exam.title}
                </Link>
              ))}
              <Link to="/departments/exams" className="rounded-xl border p-4 text-sm">
                همهٔ آزمون‌های تخصصی
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
              <span>هنوز آزمون اختصاصی برای دپارتمان «{selectedDept.title}» ثبت نشده است.</span>
              <Link to="/departments/exams" className="text-primary font-bold hover:underline">
                مشاهده همه آزمون‌های تخصصی
              </Link>
            </div>
          )}
        </section>

        {/* Department Navigation Action Bar */}
        <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="container-x py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              منابع آموزشی و آزمون‌های تخصصی دپارتمان {selectedDept.title}
            </div>

            {/* Direct CTA to Question Bank */}
            <Link
              to={`/departments/${slug}/questions`}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark transition shadow-xs"
            >
              <Sparkles className="h-4 w-4" />
              <span>بانک سوالات و آزمون‌های این دپارتمان</span>
            </Link>
          </div>
        </div>

        <div className="container-x py-10 space-y-10">
          {/* Nursing Brunner Systems Grid */}
          {isNursing && (
            <section className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <GraduationCap className="h-6 w-6 text-primary" />
                    ۱۲ دستگاه فیزیولوژیک برونر و سودارث (Brunner & Suddarth)
                  </h2>
                  <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-1">
                    ساختار آموزشی نظام‌مند مطابق با فصول مرجع داخلی-جراحی ویراست ۱۵ برونر. برای مشاهده منابع هر دستگاه روی آن کلیک کنید.
                  </p>
                </div>
                {selectedSystem !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedSystem('all')}
                    className="self-start text-xs font-bold text-primary hover:underline"
                  >
                    نمایش همه دستگاه‌ها
                  </button>
                )}
              </div>

              {/* 12 Systems Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {NURSING_BODY_SYSTEMS.map((sys) => {
                  const Icon = iconMap[sys.iconName] || BookOpen
                  const isSelected = selectedSystem === sys.id
                  const count = (content.departmentResources || []).filter(
                    (r) => (r.department === 'nursing' || r.departments?.includes('nursing')) && r.bodySystem === sys.id && r.intendedAudience === 'professional'
                  ).length

                  return (
                    <button
                      key={sys.id}
                      type="button"
                      onClick={() => setSelectedSystem(isSelected ? 'all' : sys.id)}
                      className={`flex flex-col items-center justify-center rounded-2xl p-4 text-center transition-all border ${
                        isSelected
                          ? 'border-primary bg-primary text-white shadow-md ring-2 ring-primary/30'
                          : 'border-slate-200/80 bg-white hover:border-primary/50 hover:bg-slate-50 text-navy dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl mb-2.5 transition ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-foreground'
                        }`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-bold leading-snug line-clamp-2">
                        {sys.nameFa}
                      </span>
                      <span
                        className={`text-[10px] mt-1 font-mono transition ${
                          isSelected ? 'text-white/80' : 'text-slate-400 dark:text-slate-400'
                        }`}
                      >
                        {count > 0 ? `${count} منبع بالینی` : 'پوشش رفرنس'}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Selected System Info Box */}
              {selectedSystem !== 'all' && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 dark:border-blue-900/60 dark:bg-blue-950/40">
                  {(() => {
                    const sys = NURSING_BODY_SYSTEMS.find((s) => s.id === selectedSystem)
                    if (!sys) return null
                    return (
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-blue-950 dark:text-blue-200 text-sm">دستگاه {sys.nameFa} ({sys.nameEn})</span>
                            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-900/60 dark:text-blue-300">
                              فصول مرتبط برونر
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-blue-900 dark:text-blue-300 leading-relaxed">
                            {sys.description}
                          </p>
                          <p className="mt-1 text-[11px] text-blue-800 dark:text-blue-400 font-medium">
                            {sys.brunnerChapterRef}
                          </p>
                        </div>
                        <Link
                          to={`/departments/nursing/questions?system=${sys.id}`}
                          className="shrink-0 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 transition"
                        >
                          آزمون تخصصی {sys.nameFa}
                        </Link>
                      </div>
                    )
                  })()}
                </div>
              )}
            </section>
          )}

          {/* Medicine Specialties Grid */}
          {isMedicine && (
            <section className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <Stethoscope className="h-6 w-6 text-primary" />
                    تخصص‌های بالینی پزشکی (Medicine Specialties)
                  </h2>
                  <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-1">
                    راهنماهای تشخیص و درمان، الگوریتم‌های اورژانس و مدیریت دارویی مبتنی بر گایدلاین‌های بالینی.
                  </p>
                </div>
                {selectedSystem !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedSystem('all')}
                    className="self-start text-xs font-bold text-primary hover:underline"
                  >
                    نمایش همه تخصص‌ها
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {MEDICINE_SPECIALTIES.map((spec) => {
                  const isSelected = selectedSystem === spec.id
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => setSelectedSystem(isSelected ? 'all' : spec.id)}
                      className={`flex flex-col items-center justify-center rounded-2xl p-4 text-center transition-all border ${
                        isSelected
                          ? 'border-primary bg-primary text-white shadow-md'
                          : 'border-slate-200/80 bg-white hover:border-primary/50 text-navy dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:border-slate-700'
                      }`}
                    >
                      <span className="text-xs font-bold">{spec.nameFa}</span>
                      <span className={`text-[10px] mt-0.5 ${isSelected ? 'text-white/80' : 'text-slate-400 dark:text-slate-400'}`}>
                        {spec.nameEn}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Search, Type Filter & Resource List */}
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4 dark:border-slate-800 dark:bg-slate-900">
              {/* Search Bar */}
              <div className="relative w-full md:w-80">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="جستجو در بیماری‌ها، داروها و مهارت‌ها..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-10 pl-4 text-xs text-navy placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-950"
                />
              </div>

              {/* Resource Type Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
                <button
                  type="button"
                  onClick={() => setSelectedType('all')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    selectedType === 'all'
                      ? 'bg-navy text-white dark:bg-primary dark:text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  همه منابع ({resources.length})
                </button>
                {RESOURCE_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedType(selectedType === t.id ? 'all' : t.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      selectedType === t.id
                        ? 'bg-primary text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {t.labelFa}
                  </button>
                ))}
              </div>
            </div>

            {/* Resources List */}
            {resources.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
                <BookOpen className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600 mb-3" />
                <h3 className="text-base font-bold text-navy dark:text-white">موردی برای نمایش یافت نشد</h3>
                <p className="mt-1 text-xs text-muted-foreground dark:text-slate-400">
                  فیلترهای انتخابی یا عبارت جستجو را تغییر دهید، یا همه دستگاه‌ها را انتخاب فرمایید.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSystem('all')
                    setSelectedType('all')
                    setSearchQuery('')
                  }}
                  className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark transition"
                >
                  پاک‌کردن فیلترها
                </button>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {resources.map((item) => {
                  const typeMeta = RESOURCE_TYPES.find((t) => t.id === item.resourceType)
                  const sysMeta = NURSING_BODY_SYSTEMS.find((s) => s.id === item.bodySystem)

                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs hover:border-primary/60 hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary/60"
                    >
                      <div>
                        {/* Clean Metadata */}
                        <div className="flex flex-wrap items-center gap-2 mb-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span className="text-primary">{getSystemNameFa(item.bodySystem)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getResourceTypeNameFa(item.resourceType)}</span>
                          {item.reviewStatus === 'reviewed' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                داوری‌شده
                              </span>
                            </>
                          )}
                        </div>

                        {/* Title */}
                        <h3 className="text-base font-extrabold text-navy group-hover:text-primary transition line-clamp-2 dark:text-white dark:group-hover:text-primary">
                          {item.title}
                        </h3>

                        {/* Subtitle / Summary */}
                        <p className="mt-2 text-xs leading-6 text-slate-600 line-clamp-3 dark:text-slate-300">
                          {item.subtitle || item.summary}
                        </p>
                      </div>

                      {/* Footer */}
                      <div className="mt-5 border-t border-slate-100 pt-4 flex items-center justify-between text-xs dark:border-slate-800">
                        <span className="flex items-center gap-1 text-slate-400 dark:text-slate-400 tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {calculateDepartmentResourceReadTime(item).toLocaleString('fa-IR')} دقیقه مطالعه
                        </span>
                        <Link
                          to={`/departments/${slug}/resources/${item.slug || item.id}`}
                          className="inline-flex items-center gap-1.5 font-bold text-primary group-hover:underline mr-auto"
                        >
                          <span>مشاهده راهنما</span>
                          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
                        </Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    )
  }

  // Overarching Hub: /departments
  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950">
      <PageHeader
        no="02"
        titleEn="Healthcare Professional Education"
        title="آموزش تخصصی کادر درمان و علوم بالینی"
        description="سامانه یکپارچه آموزش ارگان‌محور دپارتمان‌های پرستاری، پزشکی، داروسازی و علوم پیراپزشکی؛ منطبق بر کتاب‌های مرجع و استانداردهای بالینی بین‌المللی."
      />

      <div className="container-x py-10 space-y-12">
        <QuestionAtlasSection />
        {/* Banner with 3 Quick Entry Points */}
        <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-slate-50/80 to-blue-50/40 p-6 md:p-10 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/95 dark:to-blue-950/30">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100/70 px-3 py-1 text-xs font-bold text-blue-900 mb-3 dark:bg-blue-900/40 dark:text-blue-200">
              <GraduationCap className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              آموزش تخصصی کادر درمان و دانشجویان علوم پزشکی
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-navy tracking-tight leading-snug dark:text-white">
              مرجع یادگیری بالینی بر پایه دستگاه‌های فیزیولوژیک انسان
            </h2>
            <p className="mt-3 text-sm md:text-base text-slate-600 dark:text-slate-300 leading-8">
              برنامه‌های آموزشی بایونوا در این شاخه با هدف ارتقای دانش بالینی دانشجویان و کادر درمان طراحی شده‌اند. محتوای دپارتمان پرستاری بر پایه ۱۲ دستگاه کتاب برونر و سودارث تدوین گشته و سوالات چهارگزینه‌ای شبیه‌سازی‌شده هر مبحث برای سنجش در دسترس است.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/departments/nursing"
                className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-dark transition shadow-xs"
              >
                ورود به دپارتمان پرستاری (۱۲ دستگاه برونر)
              </Link>
              <Link
                to="/departments/medicine"
                className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 transition shadow-xs"
              >
                ورود به دپارتمان پزشکی (۱۰ تخصص بالینی)
              </Link>
              <Link
                to="/departments/exams"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                آزمون‌های تخصصی دپارتمان‌ها
              </Link>
            </div>
          </div>
        </section>

        {/* Departments Cards Grid */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl md:text-2xl font-extrabold text-navy dark:text-white">دپارتمان‌های آموزشی</h2>
              <p className="text-xs text-muted-foreground mt-0.5 dark:text-slate-400">مسیر تخصصی خود را برای ورود به منابع بالینی انتخاب فرمایید</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {departmentList.map((dept) => {
              const isNursing = dept.slug === 'nursing'
              const isMedicine = dept.slug === 'medicine'

              return (
                <article
                  key={dept.id}
                  className="group flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xs hover:border-primary hover:shadow-lg transition-all dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition dark:bg-primary/20 dark:text-primary-foreground">
                        <BookOpen className="h-6 w-6" />
                      </div>
                      {isNursing && (
                        <span className="text-xs font-extrabold text-primary tabular-nums">
                          ۱۲ دستگاه برونر
                        </span>
                      )}
                      {isMedicine && (
                        <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          ۱۰ تخصص ماژور
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-navy group-hover:text-primary transition dark:text-white dark:group-hover:text-primary">
                      {dept.title}
                    </h3>

                    <p className="mt-3 text-xs md:text-sm leading-7 text-slate-600 dark:text-slate-300">
                      {dept.description}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4 flex items-center justify-between dark:border-slate-800">
                    <Link
                      to={`/departments/${dept.slug}`}
                      className="inline-flex items-center gap-2 text-xs font-bold text-primary group-hover:underline"
                    >
                      <span>مشاهده دستگاه‌ها و منابع</span>
                      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                    </Link>
                    <Link
                      to={`/departments/${dept.slug}/questions`}
                      className="text-[11px] font-semibold text-slate-500 hover:text-navy dark:text-slate-400 dark:hover:text-white"
                    >
                      بانک سوالات
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <ClinicalLibrary compact />
        <EducationalMaterials/>
      </div>
    </div>
  )
}
