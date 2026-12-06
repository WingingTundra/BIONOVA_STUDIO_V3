import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSearch,
  Filter,
  FolderKanban,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import {
  ETHICAL_CHARTER_POINTS,
  PRICING_MODEL_LABELS,
  RESEARCH_DEGREES,
  RESEARCH_DISCIPLINES,
  SERVICE_CAPACITY_LABELS,
  formatDeliveryWindow,
  formatServicePriceDisplay,
  type PricingModel,
  type ServiceCatalogItem,
  type ServiceCategory
} from '@/lib/servicesCenter'

interface PublicCatalogResponse {
  tariffValidUntil: string
  tariffPolicyNote: string
  ethicalCharter: string[]
  researchDisciplines: ReadonlyArray<{ id: string; label: string }>
  researchDegrees: ReadonlyArray<{ id: string; label: string }>
  categories: ServiceCategory[]
  services: ServiceCatalogItem[]
}

export default function ServicesCenter() {
  const { user } = useAuth()
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [pricingFilter, setPricingFilter] = useState<'all' | 'priced' | 'quote_required'>('all')
  const [speedFilter, setSpeedFilter] = useState<'all' | 'fast' | 'standard' | 'rush'>('all')
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('')
  const [selectedDegree, setSelectedDegree] = useState<string>('')
  const [showCharter, setShowCharter] = useState(false)
  const [verifiedReviews, setVerifiedReviews] = useState<any[]>([])

  useEffect(() => {
    let active = true
    apiFetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (!active || !Array.isArray(list)) return
        setVerifiedReviews(
          list
            .filter(
              (r: any) =>
                r.status === 'approved' &&
                String(r.comment || r.additionalFeedback || '').trim().length >= 8
            )
            .slice(0, 3)
        )
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    apiFetch('/api/services-center/catalog')
      .then(async (res) => {
        if (!res.ok) throw new Error('دریافت فهرست خدمات و تعرفه‌ها ناموفق بود.')
        return res.json()
      })
      .then((data: PublicCatalogResponse) => {
        if (!active) return
        setCatalog(data)
        setError('')
      })
      .catch((err: any) => {
        if (!active) return
        setError(err?.message || 'امکان بارگذاری مرکز خدمات وجود ندارد.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const categories = catalog?.categories || []
  const allServices = catalog?.services || []
  const disciplines = catalog?.researchDisciplines || RESEARCH_DISCIPLINES
  const degrees = catalog?.researchDegrees || RESEARCH_DEGREES
  const charter = catalog?.ethicalCharter || ETHICAL_CHARTER_POINTS

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allServices.filter((s) => {
      if (activeCategory !== 'all' && s.categoryId !== activeCategory) return false
      if (pricingFilter === 'priced' && s.pricingModel === 'quote_required') return false
      if (pricingFilter === 'quote_required' && s.pricingModel !== 'quote_required') return false
      if (speedFilter === 'fast' && s.estimatedDaysMax > 4) return false
      if (speedFilter === 'standard' && (s.estimatedDaysMax < 5 || s.estimatedDaysMax > 14)) return false
      if (speedFilter === 'rush' && !s.rushAvailable) return false
      if (q) {
        const hay = [
          s.title,
          s.shortScope,
          s.overview,
          s.unitLabel,
          ...(s.deliverables || []),
          ...(s.outputFormats || [])
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allServices, activeCategory, search, pricingFilter, speedFilter])

  const groupedByCategory = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: filteredServices.filter((s) => s.categoryId === cat.id)
      }))
      .filter((g) => g.items.length > 0)
  }, [categories, filteredServices])

  const buildRequestLink = (serviceId: string) => {
    const params = new URLSearchParams()
    if (selectedDiscipline) params.set('discipline', selectedDiscipline)
    if (selectedDegree) params.set('degree', selectedDegree)
    const qs = params.toString()
    return `/services/request/${serviceId}${qs ? `?${qs}` : ''}`
  }

  const capacityTone = (status: ServiceCatalogItem['capacityStatus']) => {
    if (status === 'open')
      return 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
    if (status === 'limited')
      return 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
    return 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
  }

  const selectedDisciplineLabel = disciplines.find((d) => d.id === selectedDiscipline)?.label || selectedDiscipline
  const selectedDegreeLabel = degrees.find((d) => d.id === selectedDegree)?.label || selectedDegree

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950" dir="rtl">
      <PageHeader
        no="04"
        titleEn="BioNOVA Scientific, Research & Digital Services Center"
        title="مرکز خدمات علمی، پژوهشی و دیجیتال بایونوا"
        description="معرفی شفاف خدمات، جدول تعرفه‌های پایه به تومان، برآورد اولیه هوشمند، ثبت سفارش اختصاصی و پیگیری گام‌به‌گام تحویل در چارچوب اخلاق پژوهش."
      />

      {/* Quick Utility Bar */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="container-x py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            جدول تعرفه‌ها، برآورد هوشمند هزینه و ثبت سفارش تخصصی
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/services/track">
              <Button variant="outline" size="sm" className="h-9 gap-2 text-xs font-bold">
                <FolderKanban className="h-4 w-4 text-primary" />
                <span>{user ? 'پیگیری درخواست‌های من' : 'ورود و پیگیری سفارش‌ها'}</span>
              </Button>
            </Link>
            <Link to="/services/request">
              <Button size="sm" className="h-9 gap-2 text-xs font-bold bg-navy hover:bg-navy/90 text-white dark:bg-primary dark:hover:bg-primary/90">
                <Briefcase className="h-4 w-4" />
                <span>ثبت درخواست و برآورد اولیه</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="container-x py-8 space-y-8">
        {/* Process Steps & Tariff Validity Notice */}
        <section className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 md:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base md:text-lg font-extrabold text-navy dark:text-white">
                فرآیند شفاف ثبت درخواست تا تحویل نهایی
              </h2>
              {catalog?.tariffValidUntil && (
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  اعتبار جدول تعرفه: تا {catalog.tariffValidUntil}
                </span>
              )}
            </div>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-4 text-xs">
              {[
                { step: '۱', title: 'انتخاب خدمت و برآورد', desc: 'مشاهده دامنه دقیق، انتخاب ویژگی‌ها و دریافت برآورد اولیه' },
                { step: '۲', title: 'بررسی کارشناسی و پیشنهاد', desc: 'بررسی فایل‌ها و ارسال پیشنهاد قیمت و زمان‌بندی قطعی' },
                { step: '۳', title: 'تأیید و پرداخت مرحله‌ای', desc: 'قفل‌شدن مبلغ توافقی و ثبت رسید در سیستم مالی بایونوا' },
                { step: '۴', title: 'اجرا، کنترل کیفیت و تحویل', desc: 'کنترل کیفیت داخلی، تحویل نسخه و اصلاحات در چارچوب توافق' }
              ].map((item) => (
                <li
                  key={item.step}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-navy text-white text-xs font-extrabold dark:bg-primary">
                      {item.step}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">{item.title}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-5">{item.desc}</p>
                </li>
              ))}
            </ol>
            {catalog?.tariffPolicyNote && (
              <p className="mt-4 text-xs text-slate-600 dark:text-slate-400 leading-6 bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-3">
                {catalog.tariffPolicyNote}
              </p>
            )}
          </div>

          {/* Ethical Charter Card */}
          <aside className="lg:col-span-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5 md:p-6 dark:border-emerald-900/60 dark:bg-emerald-950/20 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-extrabold text-sm">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                <span>منشور اخلاق پژوهش و امنیت داده</span>
              </div>
              <p className="mt-2.5 text-xs text-slate-700 dark:text-slate-300 leading-6">
                تمامی خدمات پژوهشی بایونوا صرفاً در قالب مشاوره تخصصی، همراهی علمی، آموزش، تحلیل داده‌های واقعی و ویراستاری استاندارد ارائه می‌شود. خرید و فروش مقاله، نگارش نیابتی بدون مشارکت، جعل داده یا ارسال اطلاعات هویتی بیماران اکیداً ممنوع است.
              </p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setShowCharter((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:underline"
              >
                <span>{showCharter ? 'بستن جزئیات منشور اخلاقی' : 'مطالعه کامل اصول اخلاقی و فنی'}</span>
                {showCharter ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showCharter && (
                <ul className="mt-3 space-y-2 border-t border-emerald-200/70 dark:border-emerald-900 pt-3 text-xs text-slate-700 dark:text-slate-300">
                  {charter.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </section>

        {/* Category Navigation + Search & Filters */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          {/* Category Tabs */}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="دسته‌بندی خدمات">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              onClick={() => setActiveCategory('all')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition ${
                activeCategory === 'all'
                  ? 'bg-navy text-white border-navy dark:bg-primary dark:border-primary'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800'
              }`}
            >
              همه دسته‌ها ({allServices.length.toLocaleString('fa-IR')})
            </button>
            {categories.map((cat) => {
              const count = allServices.filter((s) => s.categoryId === cat.id).length
              const selected = activeCategory === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition ${
                    selected
                      ? 'bg-navy text-white border-navy dark:bg-primary dark:border-primary'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800'
                  }`}
                >
                  {cat.shortTitle || cat.title} ({count.toLocaleString('fa-IR')})
                </button>
              )
            })}
          </div>

          {/* Search & Structured Filters */}
          <div className="grid gap-3 md:grid-cols-12 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="md:col-span-4 relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در عنوان خدمت، نرم‌افزار یا خروجی (مثلاً SPSS، Prism، سایت)..."
                aria-label="جستجوی خدمات"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <label className="sr-only" htmlFor="filter-pricing">نوع قیمت‌گذاری</label>
              <select
                id="filter-pricing"
                value={pricingFilter}
                onChange={(e) => setPricingFilter(e.target.value as any)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">همه مدل‌های تعرفه</option>
                <option value="priced">دارای تعرفه پایه مشخص</option>
                <option value="quote_required">نیازمند برآورد کارشناسی</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="sr-only" htmlFor="filter-speed">زمان تحویل</label>
              <select
                id="filter-speed"
                value={speedFilter}
                onChange={(e) => setSpeedFilter(e.target.value as any)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">همه بازه‌های زمانی</option>
                <option value="fast">تحویل سریع (تا ۴ روز کاری)</option>
                <option value="standard">زمان استاندارد (۵ تا ۱۴ روز)</option>
                <option value="rush">دارای امکان تحویل فوری</option>
              </select>
            </div>

            {/* Discipline & Degree Selector */}
            <div className="md:col-span-2">
              <label className="sr-only" htmlFor="select-discipline">رشته تحصیلی / حوزه علمی</label>
              <select
                id="select-discipline"
                value={selectedDiscipline}
                onChange={(e) => setSelectedDiscipline(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">رشته علمی (اختیاری)</option>
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="sr-only" htmlFor="select-degree">مقطع تحصیلی</label>
              <select
                id="select-degree"
                value={selectedDegree}
                onChange={(e) => setSelectedDegree(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">مقطع (اختیاری)</option>
                {degrees.map((deg) => (
                  <option key={deg.id} value={deg.id}>{deg.label}</option>
                ))}
              </select>
            </div>
          </div>

          {(selectedDiscipline || selectedDegree) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/5 border border-primary/20 px-3.5 py-2 text-xs text-navy dark:text-slate-200">
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
                انتخاب فعلی شما به‌صورت خودکار به فرم ثبت درخواست منتقل می‌شود:
                {selectedDiscipline && <strong className="font-bold"> رشته «{selectedDisciplineLabel}»</strong>}
                {selectedDegree && <strong className="font-bold"> · مقطع «{selectedDegreeLabel}»</strong>}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDiscipline('')
                  setSelectedDegree('')
                }}
                className="text-primary font-bold hover:underline"
              >
                پاک‌کردن
              </button>
            </div>
          )}
        </section>

        {/* Loading / Error / Empty */}
        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            در حال بارگذاری کاتالوگ و جدول تعرفه‌های مرکز خدمات...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        {!loading && !error && groupedByCategory.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <FileSearch className="h-8 w-8 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              خدمتی با فیلترهای انتخاب‌شده یافت نشد.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveCategory('all')
                setSearch('')
                setPricingFilter('all')
                setSpeedFilter('all')
              }}
            >
              نمایش همه خدمات منتشرشده
            </Button>
          </div>
        )}

        {/* Dedicated Tariff Tables per Category (Desktop Table + Mobile Cards) */}
        {!loading &&
          !error &&
          groupedByCategory.map(({ category, items }) => (
            <section
              key={category.id}
              id={`cat-${category.id}`}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-3xl">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base md:text-lg font-extrabold text-navy dark:text-white">
                      {category.title}
                    </h2>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      ({items.length.toLocaleString('fa-IR')} خدمت)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-6">
                    {category.description}
                  </p>
                  {category.subtitle && (
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {category.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {/* Desktop Tariff Table (lg+) */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900">
                      <th className="py-3.5 px-4 font-bold w-[22%]">خدمت</th>
                      <th className="py-3.5 px-4 font-bold w-[28%]">دامنه و خروجی</th>
                      <th className="py-3.5 px-4 font-bold w-[13%]">واحد محاسبه</th>
                      <th className="py-3.5 px-4 font-bold w-[15%]">قیمت یا بازهٔ برآورد</th>
                      <th className="py-3.5 px-4 font-bold w-[10%]">زمان تقریبی</th>
                      <th className="py-3.5 px-4 font-bold w-[12%] text-left">جزئیات و ثبت درخواست</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {items.map((service) => (
                      <tr
                        key={service.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
                      >
                        <td className="py-4 px-4">
                          <Link
                            to={`/services/${service.id}`}
                            className="font-extrabold text-sm text-navy hover:text-primary dark:text-white dark:hover:text-sky-400 transition block leading-snug"
                          >
                            {service.title}
                          </Link>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold ${capacityTone(service.capacityStatus)}`}
                            >
                              {SERVICE_CAPACITY_LABELS[service.capacityStatus]}
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">
                              {PRICING_MODEL_LABELS[service.pricingModel as PricingModel]}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-600 dark:text-slate-300 leading-6">
                          <p>{service.shortScope}</p>
                          {service.deliverables.length > 0 && (
                            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              خروجی کلیدی: {service.deliverables.slice(0, 2).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-4 text-slate-700 dark:text-slate-300 font-medium">
                          {service.unitLabel}
                        </td>
                        <td className="py-4 px-4">
                          <div className="font-extrabold text-navy dark:text-white tabular-nums text-[13px]">
                            {formatServicePriceDisplay(service)}
                          </div>
                          {service.pricingModel !== 'quote_required' && (
                            <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                              برآورد اولیه (قطعی پس از بررسی)
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-slate-700 dark:text-slate-300 tabular-nums">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span>{formatDeliveryWindow(service.estimatedDaysMin, service.estimatedDaysMax)}</span>
                          </div>
                          {service.rushAvailable && (
                            <span className="mt-1 inline-block text-[10px] text-amber-700 dark:text-amber-400 font-semibold">
                              امکان فوری
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-left">
                          <div className="flex flex-col items-end gap-2">
                            <Link to={buildRequestLink(service.id)} className="w-full">
                              <Button
                                size="sm"
                                disabled={service.capacityStatus === 'paused'}
                                className="w-full h-8 text-xs font-bold bg-navy hover:bg-navy/90 text-white dark:bg-primary dark:hover:bg-primary/90"
                              >
                                ثبت درخواست
                              </Button>
                            </Link>
                            <Link
                              to={`/services/${service.id}`}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                            >
                              <span>مشاهده جزئیات</span>
                              <ArrowLeft className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Responsive Cards (< lg) — zero horizontal overflow */}
              <div className="lg:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {items.map((service) => (
                  <article key={service.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/services/${service.id}`}
                        className="font-extrabold text-sm text-navy dark:text-white leading-snug"
                      >
                        {service.title}
                      </Link>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${capacityTone(service.capacityStatus)}`}
                      >
                        {SERVICE_CAPACITY_LABELS[service.capacityStatus]}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-6">
                      {service.shortScope}
                    </p>

                    <dl className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 p-3 text-xs">
                      <div>
                        <dt className="text-[11px] text-slate-500 dark:text-slate-400">تعرفه / برآورد</dt>
                        <dd className="mt-0.5 font-extrabold text-navy dark:text-white tabular-nums">
                          {formatServicePriceDisplay(service)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-slate-500 dark:text-slate-400">زمان تقریبی</dt>
                        <dd className="mt-0.5 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                          {formatDeliveryWindow(service.estimatedDaysMin, service.estimatedDaysMax)}
                        </dd>
                      </div>
                      <div className="col-span-2 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                        <dt className="text-[11px] text-slate-500 dark:text-slate-400">واحد محاسبه</dt>
                        <dd className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">
                          {service.unitLabel}
                        </dd>
                      </div>
                    </dl>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Link to={`/services/${service.id}`}>
                        <Button variant="outline" size="sm" className="w-full h-10 text-xs font-bold gap-1.5">
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>جزئیات خدمت</span>
                        </Button>
                      </Link>
                      <Link to={buildRequestLink(service.id)}>
                        <Button
                          size="sm"
                          disabled={service.capacityStatus === 'paused'}
                          className="w-full h-10 text-xs font-bold bg-navy hover:bg-navy/90 text-white dark:bg-primary dark:hover:bg-primary/90"
                        >
                          ثبت درخواست
                        </Button>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}

        {/* Verified Participant Reviews (Strictly Real Data) */}
        {verifiedReviews.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-7 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span>دیدگاه‌های ثبت‌شده پژوهشگران</span>
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">بازخوردهای تأییدشده واقعی</span>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {verifiedReviews.map((rev: any) => (
                <article
                  key={rev.id}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2"
                >
                  <p className="text-xs leading-6 text-slate-700 dark:text-slate-200">
                    «{rev.comment || rev.additionalFeedback}»
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span className="font-bold text-navy dark:text-slate-300">
                      {rev.userName || 'پژوهشگر'}
                    </span>
                    <span className="tabular-nums">
                      امتیاز {Number(rev.rating || rev.professorRating || 5).toLocaleString('fa-IR')} / ۵
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Custom / Unlisted Need CTA */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1.5 max-w-2xl">
            <h3 className="text-base md:text-lg font-extrabold text-navy dark:text-white">
              نیاز شما ترکیبی از چند خدمت است یا در جدول بالا قرار ندارد؟
            </h3>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-400 leading-6">
              در فرم ثبت درخواست هوشمند می‌توانید خدمات مکمل را انتخاب کنید، از هم‌پوشانی هزینه‌ها جلوگیری کنید و پس از بررسی کارشناسی، پیشنهاد قیمت و زمان‌بندی یکپارچه دریافت نمایید.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link to="/services/request">
              <Button className="h-11 px-5 text-xs font-bold bg-navy hover:bg-navy/90 text-white dark:bg-primary">
                شروع ثبت درخواست اختصاصی
              </Button>
            </Link>
            <Link to="/contact">
              <Button variant="outline" className="h-11 px-4 text-xs font-bold gap-1.5">
                <Filter className="h-4 w-4" />
                <span>مشاوره پیش از سفارش</span>
              </Button>
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
