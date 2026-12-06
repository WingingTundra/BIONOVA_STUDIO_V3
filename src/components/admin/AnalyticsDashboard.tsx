import { useEffect, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Briefcase,
  CreditCard,
  FileQuestion,
  Loader2,
  Percent,
  RefreshCw,
  TrendingUp,
  Users
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'

interface AnalyticsResponse {
  days: number
  generatedAt: string
  summary: {
    windowRevenueToman: number
    windowPaidOrders: number
    avgOrderValueToman: number
    windowSignups: number
    conversionRate: number
  }
  dailySeries: {
    date: string
    label: string
    revenueToman: number
    ordersCount: number
    paidOrdersCount: number
    signupsCount: number
  }[]
  funnel: {
    totalCheckoutsStarted: number
    abandonedCount: number
    pendingReceiptCount: number
    paidCount: number
    failedOrCancelledCount: number
    conversionRate: number
  }
  discountRoi: {
    code: string
    percent: number
    isActive: boolean
    usesCount: number
    netRevenueToman: number
  }[]
  topEvents: {
    id: string
    title: string
    confirmedCount: number
    pendingCount: number
    capacity: number
    occupancyPercent: number
    revenueToman: number
  }[]
  questionBankStats: {
    totalQuestions: number
    publishedQuestions: number
    examAttemptsCount: number
    subscriptionOrdersPaid: number
    subscriptionRevenueToman: number
  }
  servicesCenterStats: {
    totalRequests: number
    activeRequests: number
    completedRequests: number
    overdueRequests: number
    specialistBreakdown: {
      id: string
      name: string
      activeCount: number
      completedCount: number
      overdueCount: number
      avgResponseHours: number | null
    }[]
  }
}

const fmt = (n: number | undefined | null) => Number(n || 0).toLocaleString('fa-IR')
const fmtToman = (n: number | undefined | null) => `${fmt(n)} تومان`

export function AnalyticsDashboard() {
  const [days, setDays] = useState<7 | 30 | 90>(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<AnalyticsResponse | null>(null)

  const load = async (targetDays = days) => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/admin/analytics?days=${targetDays}`)
      const payload = await res.json()
      if (!res.ok) throw new Error(payload.error || 'خطا در دریافت داده‌های تحلیلی')
      setData(payload)
    } catch (e: any) {
      setError(e?.message || 'خطا در ارتباط با سرور')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load(days)
  }, [days])

  const maxRevenue = Math.max(1, ...(data?.dailySeries || []).map((d) => d.revenueToman))
  const maxDailyActivity = Math.max(
    1,
    ...(data?.dailySeries || []).map((d) => Math.max(d.ordersCount, d.signupsCount))
  )

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header & Period Switcher */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              آمار پیشرفته و تحلیل قیف فروش
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              پایش روند درآمد روزانه (تومان)، نرخ تبدیل سبد خرید، اثربخشی تخفیف‌ها و شاخص‌های عملکرد دپارتمان‌ها
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([7, 30, 90] as const).map((d) => (
            <Button
              key={d}
              type="button"
              size="sm"
              variant={days === d ? 'default' : 'outline'}
              onClick={() => setDays(d)}
              className="text-xs font-bold"
            >
              {d.toLocaleString('fa-IR')} روز گذشته
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void load(days)}
            className="gap-1.5 text-xs font-bold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-xs text-rose-600 dark:text-rose-300">
          {error}
        </div>
      ) : loading && !data ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-xs">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span>در حال پردازش شاخص‌های تحلیلی...</span>
        </div>
      ) : data ? (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>درآمد بازه</span>
                <CreditCard className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-base font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                {fmtToman(data.summary.windowRevenueToman)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>سفارش‌های موفق</span>
                <TrendingUp className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {fmt(data.summary.windowPaidOrders)} سفارش
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>میانگین ارزش سبد</span>
                <CreditCard className="h-4 w-4 text-sky-500" />
              </div>
              <p className="mt-2 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {fmtToman(data.summary.avgOrderValueToman)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>کاربران جدید بازه</span>
                <Users className="h-4 w-4 text-indigo-500" />
              </div>
              <p className="mt-2 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {fmt(data.summary.windowSignups)} نفر
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>نرخ تبدیل خرید</span>
                <Percent className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-base font-extrabold tabular-nums text-amber-600 dark:text-amber-300">
                {fmt(data.summary.conversionRate)}٪
              </p>
            </div>
          </div>

          {/* Daily Revenue & Signups Charts (Pure Responsive SVG) */}
          <div className="grid lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    روند درآمد روزانه ({fmt(days)} روز)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    سقف روزانه: {fmtToman(maxRevenue)}
                  </p>
                </div>
              </div>
              <div className="h-44 w-full pt-2">
                <svg viewBox="0 0 600 160" className="w-full h-full overflow-visible" role="img" aria-label="نمودار درآمد روزانه">
                  <line x1="0" y1="140" x2="600" y2="140" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="1" />
                  {data.dailySeries.map((item, idx) => {
                    const count = data.dailySeries.length || 1
                    const step = 600 / count
                    const barW = Math.max(2, step * 0.68)
                    const x = idx * step + (step - barW) / 2
                    const h = Math.max(item.revenueToman > 0 ? 4 : 1, (item.revenueToman / maxRevenue) * 126)
                    const y = 140 - h
                    return (
                      <g key={item.date}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          rx={2}
                          className={item.revenueToman > 0 ? 'fill-emerald-500/85 hover:fill-emerald-400 transition-colors' : 'fill-slate-200 dark:fill-slate-800'}
                        >
                          <title>{`${item.label}: ${fmtToman(item.revenueToman)} (${fmt(item.paidOrdersCount)} سفارش)`}</title>
                        </rect>
                      </g>
                    )
                  })}
                </svg>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{data.dailySeries[0]?.label || ''}</span>
                <span>{data.dailySeries[Math.floor(data.dailySeries.length / 2)]?.label || ''}</span>
                <span>{data.dailySeries[data.dailySeries.length - 1]?.label || ''}</span>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    روند ثبت سفارش و عضویت روزانه
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-indigo-500" /> عضویت جدید
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-sky-500" /> سفارش ثبت‌شده
                    </span>
                  </p>
                </div>
              </div>
              <div className="h-44 w-full pt-2">
                <svg viewBox="0 0 600 160" className="w-full h-full overflow-visible" role="img" aria-label="نمودار سفارش و عضویت روزانه">
                  <line x1="0" y1="140" x2="600" y2="140" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="1" />
                  {data.dailySeries.map((item, idx) => {
                    const count = data.dailySeries.length || 1
                    const step = 600 / count
                    const barW = Math.max(1.5, step * 0.34)
                    const x1 = idx * step + step * 0.14
                    const x2 = x1 + barW + 1
                    const hSign = Math.max(item.signupsCount > 0 ? 4 : 1, (item.signupsCount / maxDailyActivity) * 126)
                    const hOrd = Math.max(item.ordersCount > 0 ? 4 : 1, (item.ordersCount / maxDailyActivity) * 126)
                    return (
                      <g key={item.date}>
                        <rect x={x1} y={140 - hSign} width={barW} height={hSign} rx={1.5} className="fill-indigo-500/80">
                          <title>{`${item.label}: ${fmt(item.signupsCount)} عضویت جدید`}</title>
                        </rect>
                        <rect x={x2} y={140 - hOrd} width={barW} height={hOrd} rx={1.5} className="fill-sky-500/80">
                          <title>{`${item.label}: ${fmt(item.ordersCount)} سفارش`}</title>
                        </rect>
                      </g>
                    )
                  })}
                </svg>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{data.dailySeries[0]?.label || ''}</span>
                <span>{data.dailySeries[Math.floor(data.dailySeries.length / 2)]?.label || ''}</span>
                <span>{data.dailySeries[data.dailySeries.length - 1]?.label || ''}</span>
              </div>
            </section>
          </div>

          {/* Conversion Funnel & Question Bank Snapshot */}
          <div className="grid lg:grid-cols-3 gap-4">
            <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  قیف تبدیل سبد خرید و تسویه
                </h3>
                <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-extrabold text-primary tabular-nums">
                  نرخ تبدیل: {fmt(data.funnel.conversionRate)}٪
                </span>
              </div>
              <div className="space-y-3">
                {[
                  {
                    label: 'شروع فرآیند ثبت‌نام و خرید',
                    value: data.funnel.totalCheckoutsStarted,
                    color: 'bg-slate-600 dark:bg-slate-400'
                  },
                  {
                    label: 'پرداخت موفق و قطعی‌شده',
                    value: data.funnel.paidCount,
                    color: 'bg-emerald-500'
                  },
                  {
                    label: 'در انتظار تأیید فیش بانکی',
                    value: data.funnel.pendingReceiptCount,
                    color: 'bg-amber-500'
                  },
                  {
                    label: 'سبدهای رهاشده پیش از پرداخت',
                    value: data.funnel.abandonedCount,
                    color: 'bg-sky-500'
                  },
                  {
                    label: 'ردشده یا لغوشده',
                    value: data.funnel.failedOrCancelledCount,
                    color: 'bg-rose-500'
                  }
                ].map((step) => {
                  const pct =
                    data.funnel.totalCheckoutsStarted > 0
                      ? Math.round((step.value / data.funnel.totalCheckoutsStarted) * 100)
                      : 0
                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{step.label}</span>
                        <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmt(step.value)} مورد ({fmt(pct)}٪)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${step.color}`} style={{ width: `${Math.min(100, Math.max(step.value > 0 ? 3 : 0, pct))}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FileQuestion className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  وضعیت بانک سؤال و آزمون‌ها
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
                  <p className="text-slate-500">کل سؤالات فعال</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {fmt(data.questionBankStats.totalQuestions)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
                  <p className="text-slate-500">منتشرشده</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmt(data.questionBankStats.publishedQuestions)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
                  <p className="text-slate-500">آزمون‌های ثبت‌شده</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {fmt(data.questionBankStats.examAttemptsCount)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
                  <p className="text-slate-500">فروش اشتراک</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-primary">
                    {fmt(data.questionBankStats.subscriptionOrdersPaid)}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400">درآمد کل اشتراک بانک سؤال: </span>
                <strong className="font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                  {fmtToman(data.questionBankStats.subscriptionRevenueToman)}
                </strong>
              </div>
            </section>
          </div>

          {/* Top Events & Discount ROI */}
          <div className="grid lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  پرفروش‌ترین رویدادها و تکمیل ظرفیت
                </h3>
              </div>
              {data.topEvents.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">رویدادی برای نمایش وجود ندارد.</p>
              ) : (
                <div className="space-y-3">
                  {data.topEvents.slice(0, 6).map((ev) => (
                    <div key={ev.id} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white truncate">{ev.title}</span>
                        <span className="font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                          {fmtToman(ev.revenueToman)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          ثبت‌نام قطعی: {fmt(ev.confirmedCount)} از {fmt(ev.capacity)} ({fmt(ev.occupancyPercent)}٪)
                        </span>
                        {ev.pendingCount > 0 && (
                          <span className="text-amber-600 dark:text-amber-400">
                            {fmt(ev.pendingCount)} در انتظار
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${ev.occupancyPercent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Percent className="h-4 w-4 text-emerald-500" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  بازدهی کدهای تخفیف (ROI)
                </h3>
              </div>
              {data.discountRoi.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">کد تخفیفی ثبت نشده است.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2">کد تخفیف</th>
                        <th className="py-2">درصد</th>
                        <th className="py-2">استفاده موفق</th>
                        <th className="py-2">فروش خالص</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.discountRoi.map((d) => (
                        <tr key={d.code}>
                          <td className="py-2 font-mono font-bold text-slate-900 dark:text-white">
                            {d.code}{' '}
                            {!d.isActive && (
                              <span className="text-[10px] font-sans text-slate-400">(غیرفعال)</span>
                            )}
                          </td>
                          <td className="py-2 tabular-nums">{fmt(d.percent)}٪</td>
                          <td className="py-2 tabular-nums">{fmt(d.usesCount)}</td>
                          <td className="py-2 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                            {fmtToman(d.netRevenueToman)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Services Center Specialist SLA */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-teal-500" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  عملکرد مرکز خدمات علمی و شاخص SLA کارشناسان
                </h3>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                  کل پرونده‌ها: <b>{fmt(data.servicesCenterStats.totalRequests)}</b>
                </span>
                <span className="rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-300 px-2.5 py-1">
                  در جریان: <b>{fmt(data.servicesCenterStats.activeRequests)}</b>
                </span>
                <span className="rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1">
                  تکمیل‌شده: <b>{fmt(data.servicesCenterStats.completedRequests)}</b>
                </span>
                <span className="rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-300 px-2.5 py-1">
                  دارای تأخیر (Overdue): <b>{fmt(data.servicesCenterStats.overdueRequests)}</b>
                </span>
              </div>
            </div>

            {data.servicesCenterStats.specialistBreakdown.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">درخواستی در مرکز خدمات ثبت نشده است.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2">کارشناس / مسئول</th>
                      <th className="py-2">پرونده فعال</th>
                      <th className="py-2">تکمیل‌شده</th>
                      <th className="py-2">تأخیر SLA</th>
                      <th className="py-2">میانگین پاسخ اولیه</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.servicesCenterStats.specialistBreakdown.map((sp) => (
                      <tr key={sp.id}>
                        <td className="py-2 font-bold text-slate-900 dark:text-white">{sp.name}</td>
                        <td className="py-2 tabular-nums">{fmt(sp.activeCount)}</td>
                        <td className="py-2 tabular-nums text-emerald-600 dark:text-emerald-400">
                          {fmt(sp.completedCount)}
                        </td>
                        <td className="py-2 tabular-nums">
                          {sp.overdueCount > 0 ? (
                            <span className="font-bold text-rose-600 dark:text-rose-400">{fmt(sp.overdueCount)}</span>
                          ) : (
                            '۰'
                          )}
                        </td>
                        <td className="py-2 tabular-nums text-slate-600 dark:text-slate-300">
                          {sp.avgResponseHours !== null ? `${sp.avgResponseHours.toLocaleString('fa-IR')} ساعت` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
