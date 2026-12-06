import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart,
  Search,
  AlertTriangle,
  HeartPulse,
  Activity,
  CheckCircle2,
  Clock,
  ArrowLeft,
  PhoneCall,
  Sparkles,
  ShieldAlert,
  Info
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { useContent } from '@/context/ContentContext'
import type { DepartmentResource } from '@/lib/departmentResources'
import { calculateDepartmentResourceReadTime } from '@/lib/readTime'

const TOPIC_CATEGORIES = [
  { id: 'all', label: 'همه موضوعات سلامت' },
  { id: 'cardiovascular', label: 'قلب و عروق و فشار خون' },
  { id: 'endocrine', label: 'دیابت و غدد درون‌ریز' },
  { id: 'respiratory', label: 'ریه و سلامت تنفس' },
  { id: 'pediatric', label: 'نوزادان و کودکان' },
  { id: 'home_care', label: 'مراقبت در منزل و سالمندان' }
]

export default function PatientEducation() {
  const { content } = useContent()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')

  // Filter patient-directed resources
  const patientResources = useMemo(() => {
    let list: DepartmentResource[] = (content.departmentResources || []).filter(
      (r) => r.intendedAudience === 'patient' && r.publicationStatus === 'published'
    )

    if (selectedCategory !== 'all') {
      list = list.filter(
        (r) =>
          r.bodySystem === selectedCategory ||
          r.tags?.some((t) => t.toLowerCase().includes(selectedCategory.toLowerCase()))
      )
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
  }, [content.departmentResources, selectedCategory, searchQuery])

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950">
      <PageHeader
        no="01"
        titleEn="Patient & Family Education"
        title="آموزش به بیمار و خانواده"
        description="راهنماهای سلامت به زبان ساده و قابل درک برای بیماران، همراهان و خانواده‌ها؛ پاسخ به پرسش‌های متداول و آموزش مراقبت‌های خانگی."
      />

      <div className="container-x py-8 space-y-10">
        {/* Prominent Medical Disclaimer Banner */}
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-5 md:p-6 shadow-sm dark:border-amber-600/60 dark:bg-amber-950/40">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="space-y-1.5 text-xs md:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
              <h3 className="font-extrabold text-amber-900 dark:text-amber-300 text-sm md:text-base">
                سلب مسئولیت مهم پزشکی و توصیه‌های سلامت
              </h3>
              <p>
                اطلاعات و راهنماهای ارائه‌شده در این بخش، صرفاً جنبه آموزشی و آگاهی‌بخشی دارد و به هیچ عنوان جایگزین تشخیص، تجویز و توصیه‌های مستقیم پزشک معالج شما محسوب نمی‌شود. هیچ‌گاه بدون مشورت با پزشک، داروی خود را تغییر ندهید یا درمان را متوقف نکنید.
              </p>
              <div className="flex items-center gap-2 pt-1 font-bold text-amber-900 dark:text-amber-300 text-xs">
                <PhoneCall className="h-4 w-4 text-red-600 dark:text-rose-400 shrink-0" />
                <span>در صورت بروز هرگونه علائم حاد، درد شدید قفسه سینه یا تنگی نفس، فوراً با اورژانس (۱۱۵) تماس بگیرید.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Hero Search and Welcoming Box */}
        <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-emerald-50/30 p-6 md:p-10 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/95 dark:to-emerald-950/20">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Heart className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              دانش پزشکی برای همه؛ ساده، موثق و بدون اصطلاحات پیچیده
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white tracking-tight">
              در جستجوی راهنمای چه بیماری یا مراقبتی هستید؟
            </h2>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-7">
              با جستجوی نام بیماری یا علائم خود، به نکات مراقبت در منزل، علائم هشداردهنده و دستورالعمل‌های ساده دسترسی پیدا کنید.
            </p>

            {/* Big Search Input */}
            <div className="relative pt-2">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="مثال: کوآرکتاسیون آئورت، مراقبت از پای دیابتی، فشار خون، نارسایی قلبی..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pr-12 pl-4 text-sm text-navy placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/10 shadow-xs outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400 dark:focus:ring-primary/20"
              />
            </div>

            {/* Quick Category Filters */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {TOPIC_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    selectedCategory === cat.id
                      ? 'bg-emerald-700 text-white shadow-xs dark:bg-emerald-600'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Resources Grid */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl md:text-2xl font-extrabold text-navy dark:text-white">راهنماهای سلامت و بیماری‌ها</h2>
              <p className="text-xs text-muted-foreground mt-0.5 dark:text-slate-400">
                تأییدشده توسط تیم پرستاری و آموزش سلامت بایونوا
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {patientResources.length} راهنما موجود است
            </span>
          </div>

          {patientResources.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <Info className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600 mb-3" />
              <h3 className="text-base font-bold text-navy dark:text-white">راهنمایی با این مشخصات یافت نشد</h3>
              <p className="mt-1 text-xs text-muted-foreground dark:text-slate-400">
                عبارت جستجو را تغییر دهید یا همه دسته‌ها را مشاهده فرمایید.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all')
                  setSearchQuery('')
                }}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark transition"
              >
                نمایش همه راهنماها
              </button>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {patientResources.map((res) => (
                <article
                  key={res.id}
                  className="group flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs hover:border-emerald-600/70 hover:shadow-lg transition-all dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/70"
                >
                  <div>
                    {/* Header Badges */}
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                        آموزش به بیمار
                      </span>
                      {res.bodySystem && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {res.bodySystem === 'cardiovascular'
                            ? 'قلب و عروق'
                            : res.bodySystem === 'endocrine'
                            ? 'غدد و متابولیسم'
                            : res.bodySystem}
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="text-lg font-extrabold text-navy group-hover:text-emerald-700 transition line-clamp-2 dark:text-white dark:group-hover:text-emerald-400">
                      {res.title}
                    </h3>

                    {/* Subtitle / Summary */}
                    <p className="mt-2.5 text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {res.subtitle || res.summary}
                    </p>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-6 border-t border-slate-100 pt-4 flex items-center justify-between text-xs dark:border-slate-800">
                    <span className="flex items-center gap-1 text-slate-400 dark:text-slate-400 tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      {calculateDepartmentResourceReadTime(res).toLocaleString('fa-IR')} دقیقه زمان خواندن
                    </span>
                    <Link
                      to={`/patient-education/${res.slug || res.id}`}
                      className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline mr-auto"
                    >
                      <span>مطالعه راهنمای کامل</span>
                      <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Home Care & Family Support Note */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1.5">
            <h3 className="font-extrabold text-navy dark:text-white text-base">همراهی گام‌به‌گام با خانواده‌ها</h3>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              آموزش صحیح به بیمار و خانواده موجب کاهش بستری مجدد، ارتقای کیفیت زندگی و مصرف به‌موقع داروها می‌شود. در صورت نیاز به راهنما برای بیماری خاص، از طریق فرم ارتباط با ما اطلاع دهید.
            </p>
          </div>
          <Link
            to="/contact"
            className="rounded-xl border border-slate-300 bg-slate-50 px-5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 transition shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            پیشنهاد موضوع آموزشی
          </Link>
        </section>
      </div>
    </div>
  )
}
