import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  RefreshCw
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { canAdmin, canOpenAdminTab } from '@/lib/adminPermissions'
import { getVisibleQuickActions, type AdminTab } from '@/lib/adminNavigation'
import { persianDateLabel } from '@/lib/mediaPresentation'
import type { ManagedCourse } from '@/lib/content'
import { AdminNavIcon } from './AdminNavigation'
import { PlatformStats } from './PlatformStats'
import { AdminActivityLog } from './AdminActivityLog'

export interface CommandCenterGroup {
  title: string
  tab: AdminTab
  count: number
  items: { id: string; title: string; at?: string }[]
}

interface AdminDashboardOverviewProps {
  user: any
  metrics: any
  commandGroups: CommandCenterGroup[]
  loadingOverview: boolean
  courses: ManagedCourse[]
  orders: any[]
  auditLogs: any[]
  onSelectTab: (tab: AdminTab) => void
}

const fmt = (n: number | undefined | null) => Number(n || 0).toLocaleString('fa-IR')

function formatShortDate(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function AdminDashboardOverview({
  user,
  metrics,
  commandGroups,
  loadingOverview,
  courses,
  orders,
  auditLogs,
  onSelectTab
}: AdminDashboardOverviewProps) {
  const canFinance = canAdmin(user, 'finance')
  const canAnalytics = canAdmin(user, 'analytics')
  const canEvents = canOpenAdminTab(user, 'events_mgmt') || canOpenAdminTab(user, 'courses')
  const quickActions = getVisibleQuickActions(user)

  const canChat = canOpenAdminTab(user, 'admin_chat')
  const [chatSummary, setChatSummary] = useState<{
    count: number
    lastSender?: string
    lastText?: string
    lastAt?: string
  } | null>(null)

  const [healthState, setHealthState] = useState<'loading' | 'ok' | 'error'>('loading')
  const checkHealth = () => {
    setHealthState('loading')
    apiFetch('/api/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('health_error'))))
      .then((data) => setHealthState(data?.ok ? 'ok' : 'error'))
      .catch(() => setHealthState('error'))
  }
  useEffect(() => {
    checkHealth()
    if (!canChat) return
    apiFetch('/api/admin/chat')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!Array.isArray(data)) return
        const last = data[data.length - 1]
        setChatSummary({
          count: data.length,
          lastSender: last?.senderName,
          lastText: last?.message || last?.attachmentName || '',
          lastAt: last?.timestamp
        })
      })
      .catch(() => {
        // non-blocking
      })
  }, [canChat])

  const totalPendingActions = commandGroups.reduce((sum, g) => sum + (g.count || 0), 0)
  const pendingGroups = commandGroups.filter((g) => g.count > 0)

  // Sort real courses: upcoming dated events first, then active courses
  const now = Date.now()
  const sortedEvents = [...courses]
    .sort((a, b) => {
      const ta = a.startsAt ? Date.parse(a.startsAt) : Number.POSITIVE_INFINITY
      const tb = b.startsAt ? Date.parse(b.startsAt) : Number.POSITIVE_INFINITY
      const aUpcoming = Number.isFinite(ta) && ta >= now
      const bUpcoming = Number.isFinite(tb) && tb >= now
      if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1
      return ta - tb
    })
    .slice(0, 5)

  const recentOrders = canFinance ? orders.slice(0, 5) : []
  const recentLogs = auditLogs.slice(0, 6)

  // Real KPI cards — never fabricated, strictly role-scoped
  const kpiItems: { label: string; value: string; hint: string; tab?: AdminTab }[] = [
    {
      label: 'کاربران ثبت‌نام‌شده',
      value: metrics ? fmt(metrics.totalUsers) : '—',
      hint: metrics ? `${fmt(metrics.totalStaff)} نفر پرسنل و مدیر` : 'در حال دریافت...',
      tab: canOpenAdminTab(user, 'users_mgmt') ? 'users_mgmt' : undefined
    },
    {
      label: 'رویدادها و دوره‌های فعال',
      value: fmt(courses.length),
      hint: metrics ? `${fmt(metrics.publishedNews)} مقاله پژوهشی منتشرشده` : 'کاتالوگ آموزشی',
      tab: canOpenAdminTab(user, 'events_mgmt') ? 'events_mgmt' : undefined
    },
    {
      label: 'موارد نیازمند بررسی',
      value: fmt(totalPendingActions),
      hint: pendingGroups.length > 0 ? `در ${fmt(pendingGroups.length)} صف عملیاتی` : 'صف بررسی خالی است',
      tab: pendingGroups[0]?.tab
    }
  ]

  if (canFinance) {
    const pendingPayments = orders.filter(
      (o) => (o.receipt || o.trackingCode) && ['در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status)
    ).length
    kpiItems.push({
      label: 'فیش‌های در انتظار تأیید',
      value: fmt(pendingPayments),
      hint: `${fmt(metrics?.totalOrders ?? orders.length)} سفارش کل ثبت‌شده`,
      tab: 'payments'
    })
  } else {
    kpiItems.push({
      label: 'منابع و جزوات آموزشی',
      value: metrics ? fmt((metrics.publishedPodcasts || 0) + (metrics.activeNotes || 0)) : '—',
      hint: metrics ? `${fmt(metrics.publishedPodcasts)} پادکست · ${fmt(metrics.activeNotes)} نوانوت` : 'کتابخانه محتوا',
      tab: canOpenAdminTab(user, 'notes') ? 'notes' : undefined
    })
  }

  return (
    <div className="space-y-6">
      {/* 0. Immediate Staff Chat Access Banner */}
      {canChat && (
        <section
          aria-label="دسترسی سریع به گفت‌وگوی پرسنل"
          className="rounded-xl border border-sky-200 dark:border-sky-900/70 bg-gradient-to-l from-sky-50/90 via-white to-white dark:from-sky-950/40 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  گفت‌وگوی پرسنل و هماهنگی تیم مدیریت
                </h2>
                {chatSummary && (
                  <span className="text-[11px] font-bold tabular-nums text-sky-700 dark:text-sky-300">
                    ({fmt(chatSummary.count)} پیام)
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 truncate">
                {chatSummary?.lastSender ? (
                  <>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      آخرین پیام از {chatSummary.lastSender}:
                    </span>{' '}
                    <span>{chatSummary.lastText || 'فایل پیوست'}</span>
                  </>
                ) : (
                  'کانال اصلی ارتباط پرسنل بایونوا برای هماهنگی رویدادها، تصمیمات اجرایی و تبادل فایل'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('admin_chat')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <MessageSquare className="h-4 w-4" />
            <span>ورود به چت پرسنل</span>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* 1. Real KPI Strip */}
      <section aria-label="شاخص‌های کلیدی سامانه">
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {kpiItems.map((kpi) => {
            const interactive = Boolean(kpi.tab)
            const content = (
              <>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {loadingOverview && !metrics ? '…' : kpi.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">{kpi.hint}</p>
              </>
            )
            return interactive && kpi.tab ? (
              <button
                key={kpi.label}
                type="button"
                onClick={() => onSelectTab(kpi.tab!)}
                className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-primary/50 dark:hover:border-primary/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {content}
              </button>
            ) : (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
              >
                {content}
              </div>
            )
          })}
        </div>
      </section>

      {/* 2. What Needs Attention Right Now */}
      <section
        aria-label="صف اقدامات نیازمند بررسی"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              اقدامات نیازمند بررسی
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              موارد باز و منتظر پاسخ بر اساس حوزه دسترسی شما
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={checkHealth}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                healthState === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : healthState === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
              title="بررسی لحظه‌ای سلامت API سرور"
            >
              <RefreshCw className={`h-3 w-3 ${healthState === 'loading' ? 'animate-spin' : ''}`} />
              <span>
                {healthState === 'ok'
                  ? 'وضعیت API: متصل'
                  : healthState === 'error'
                  ? 'خطای ارتباط با سرور · تلاش مجدد'
                  : 'در حال بررسی سرور...'}
              </span>
            </button>
            {user?.role === 'superadmin' && (
              <button
                type="button"
                onClick={() => onSelectTab('security')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
              >
                <span>پایش سرور و نشست‌ها</span>
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            <Link
              to="/admin/operations"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline whitespace-nowrap"
            >
              <span>مرکز فرمان کامل</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {loadingOverview && commandGroups.length === 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
              />
            ))}
          </div>
        ) : commandGroups.length === 0 ? (
          <div className="mt-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            صف بررسی اختصاصی برای دسترسی فعلی شما ثبت نشده است.
          </div>
        ) : pendingGroups.length === 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 px-4 py-4 text-sm text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">در حال حاضر مورد منتظر بررسی وجود ندارد</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                همه تیکت‌ها، رسیدها و محتوای منتظر داوری در حوزه دسترسی شما بررسی شده‌اند.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {commandGroups.map((group) => {
              const hasItems = group.count > 0
              const canJump = canOpenAdminTab(user, group.tab)
              return (
                <article
                  key={group.title}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{group.title}</h3>
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          hasItems
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {fmt(group.count)}
                      </span>
                    </div>

                    {hasItems ? (
                      <ul className="mt-3 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                        {group.items.slice(0, 3).map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                          >
                            <span className="truncate">{item.title || 'بدون عنوان'}</span>
                            {item.at && (
                              <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                                {formatShortDate(item.at)}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        مورد بازی در این صف وجود ندارد.
                      </p>
                    )}
                  </div>

                  {canJump && (
                    <button
                      type="button"
                      onClick={() => onSelectTab(group.tab)}
                      className="mt-4 inline-flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span>{hasItems ? 'رسیدگی به این موارد' : 'مشاهده بخش'}</span>
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* 3. Quick Actions (Strictly Role-Filtered) */}
      {quickActions.length > 0 && (
        <section
          aria-label="دسترسی سریع به عملیات پرتکرار"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
        >
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              دسترسی سریع
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              پرتکرارترین مسیرهای کاری مجاز برای حساب کاربری شما
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => onSelectTab(action.tab)}
                className="group flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 text-right hover:border-primary/50 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:bg-primary group-hover:text-white transition-colors">
                  <AdminNavIcon name={action.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-slate-900 dark:text-white truncate">
                    {action.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {action.description}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. Two-Column Operational View: Upcoming Events + Recent Orders / Activity */}
      <div className="grid gap-6 xl:grid-cols-2 items-stretch">
        {/* Upcoming & Active Events */}
        <section
          aria-label="رویدادها و دوره‌های فعال"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                رویدادها و دوره‌های فعال
              </h2>
              {canEvents && (
                <button
                  type="button"
                  onClick={() => onSelectTab('events_mgmt')}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  مدیریت همه
                </button>
              )}
            </div>

            {sortedEvents.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  هنوز رویداد یا دوره‌ای ثبت نشده است
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  پس از ثبت دوره یا کارگاه جدید، برنامه برگزاری آن در این بخش نمایش داده می‌شود.
                </p>
                {canOpenAdminTab(user, 'events_mgmt') && (
                  <button
                    type="button"
                    onClick={() => onSelectTab('events_mgmt')}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-navy dark:bg-primary px-3.5 py-2 text-xs font-bold text-white"
                  >
                    ایجاد اولین دوره
                  </button>
                )}
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {sortedEvents.map((course) => (
                  <li key={course.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {course.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                          {course.startsAt ? persianDateLabel(course.startsAt, true) : course.duration || 'تاریخ نامشخص'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{course.status || 'درحال ثبت‌نام'}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {course.priceAmount
                        ? `${Math.round(course.priceAmount / 10).toLocaleString('fa-IR')} تومان`
                        : course.price || 'رایگان'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Recent Registrations (Finance) or Recent Activity Log */}
        <section
          aria-label={canFinance ? 'آخرین سفارش‌ها و ثبت‌نام‌ها' : 'آخرین فعالیت‌های ثبت‌شده'}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {canFinance ? 'آخرین سفارش‌ها و ثبت‌نام‌ها' : 'آخرین فعالیت‌های ثبت‌شده'}
              </h2>
              {canFinance ? (
                <button
                  type="button"
                  onClick={() => onSelectTab('payments')}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  بررسی رسیدها
                </button>
              ) : (
                canOpenAdminTab(user, 'security') && (
                  <button
                    type="button"
                    onClick={() => onSelectTab('security')}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    گزارش کامل
                  </button>
                )
              )}
            </div>

            {canFinance ? (
              recentOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  هنوز سفارش یا ثبت‌نامی ثبت نشده است.
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {recentOrders.map((order) => {
                    const isPending = ['در انتظار تأیید رسید', 'در حال بررسی'].includes(order.status)
                    const isApproved = ['تأیید و پرداخت شد', 'تکمیل شده'].includes(order.status)
                    return (
                      <li key={order.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {order.serviceTitle || 'سفارش سامانه'}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {order.userName || order.userEmail || 'کاربر'} · {formatShortDate(order.createdAt)}
                          </p>
                        </div>
                        <div className="text-left shrink-0">
                          <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                            {fmt(Math.round((Number(order.amount) || 0) / 10))} تومان
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] font-semibold ${
                              isPending
                                ? 'text-amber-700 dark:text-amber-400'
                                : isApproved
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {order.status}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )
            ) : recentLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                فعالیت اخیری در گزارش سیستم ثبت نشده است.
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {recentLogs.map((log) => (
                  <li key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {log.performedBy || 'سیستم'} — <span className="font-mono font-normal">{log.action}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {log.target}
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 text-[11px] tabular-nums text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatShortDate(log.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* 5. Superadmin & Security Activity Log */}
      {(user?.role === 'superadmin' || canFinance) && (
        <AdminActivityLog
          compact
          initialLogs={auditLogs}
          superadminOnlyDefault={user?.role === 'superadmin'}
          limit={8}
          onViewAll={canOpenAdminTab(user, 'audit_logs') ? () => onSelectTab('audit_logs') : undefined}
        />
      )}

      {/* 6. Existing Real Platform Stats (strictly analytics or finance) */}
      {(canAnalytics || canFinance) && <PlatformStats finance={canFinance} />}

      {!canAnalytics && !canFinance && commandGroups.length === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300">
          <AlertCircle className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>از منوی بخش‌ها یا دکمه‌های دسترسی سریع برای شروع کار در بخش‌های مجاز خود استفاده کنید.</span>
        </div>
      )}
    </div>
  )
}
