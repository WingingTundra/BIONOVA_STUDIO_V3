import { useEffect, useState } from 'react'
import {
  Ban,
  BookOpen,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileQuestion,
  LifeBuoy,
  Loader2,
  Mail,
  Phone,
  Shield,
  User
} from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { apiFetch } from '@/lib/api'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'

interface CustomerSummaryResponse {
  profile: {
    id: string
    name: string
    email?: string
    phone?: string
    role?: string
    major?: string
    educationLevel?: string
    university?: string
    title?: string
    disabled?: boolean
    accessLimit?: string
    limitReason?: string
    createdAt?: string | null
    lastLoginAt?: string | null
    lastLoginIp?: string
  }
  permissions: {
    canViewFinance: boolean
    canViewSupport: boolean
    canViewEvents: boolean
  }
  totalSpentToman: number | null
  orders: {
    id: string
    serviceTitle?: string
    serviceType?: string
    amountToman: number
    status: string
    trackingCode?: string
    createdAt?: string
  }[]
  enrollments: { id: string; title: string; startsAt?: string; status?: string }[]
  subscriptions: { id: string; title?: string; status?: string; expiresAt?: string | null }[]
  tickets: { id: string; ticketNumber?: string; subject: string; status: string; createdAt?: string }[]
  serviceRequests: {
    id: string
    trackingCode?: string
    title: string
    status: string
    agreedAmountToman?: number | null
    createdAt?: string
  }[]
}

const fmtToman = (n: number | null | undefined) => `${Number(n || 0).toLocaleString('fa-IR')} تومان`

export function Customer360Drawer() {
  const { customerTarget, closeCustomer360 } = useAdminWorkspace()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<CustomerSummaryResponse | null>(null)

  const open = Boolean(customerTarget)

  useEffect(() => {
    if (!customerTarget) {
      setData(null)
      setError(null)
      return
    }
    const identifier = customerTarget.id || customerTarget.email || customerTarget.phone || customerTarget.name
    if (!identifier) return

    let cancelled = false
    setLoading(true)
    setError(null)
    apiFetch(`/api/admin/customers/${encodeURIComponent(identifier)}/summary`)
      .then(async (res) => {
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}))
          throw new Error(payload.error || 'خطا در دریافت پرونده کاربر')
        }
        return res.json()
      })
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'پرونده کاربر یافت نشد')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [customerTarget])

  return (
    <Sheet open={open} onOpenChange={(next) => (!next ? closeCustomer360() : undefined)}>
      <SheetContent
        side="left"
        dir="rtl"
        className="w-[92vw] sm:max-w-xl p-0 flex flex-col bg-white dark:bg-slate-950"
      >
        <SheetHeader className="text-right px-6 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800 pe-14">
          <SheetTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <User className="h-5 w-5 text-primary" />
            <span>پرونده جامع کاربر (۳۶۰ درجه)</span>
          </SheetTitle>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {data?.profile?.name || customerTarget?.name || 'در حال بارگذاری اطلاعات...'}
          </p>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span>در حال گردآوری سوابق کاربر...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          ) : data ? (
            <>
              {/* Profile Card */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {data.profile.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {data.profile.major || data.profile.title || 'رشته ثبت‌نشده'}
                      {data.profile.university ? ` · ${data.profile.university}` : ''}
                      {' · '}کد: <span className="font-mono">{data.profile.id}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 justify-end">
                    {data.profile.disabled || data.profile.accessLimit === 'suspended' ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        <Ban className="h-3 w-3" /> مسدود / معلق
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> حساب فعال
                      </span>
                    )}
                    {data.profile.role && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        <Shield className="h-3 w-3" /> {data.profile.role}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  {data.profile.email && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate font-mono" dir="ltr">{data.profile.email}</span>
                    </div>
                  )}
                  {data.profile.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-mono" dir="ltr">{data.profile.phone}</span>
                    </div>
                  )}
                </div>

                {data.profile.lastLoginIp && (
                  <p className="text-[11px] text-slate-500 font-mono">
                    آخرین IP ورود: {data.profile.lastLoginIp}
                  </p>
                )}
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {data.permissions?.canViewFinance && data.totalSpentToman !== null && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">جمع خرید موفق</p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {fmtToman(data.totalSpentToman)}
                    </p>
                  </div>
                )}
                {data.permissions?.canViewEvents && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">دوره‌های ثبت‌نامی</p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {(data.enrollments?.length || 0).toLocaleString('fa-IR')} دوره
                    </p>
                  </div>
                )}
                {data.permissions?.canViewSupport && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">تیکت‌های پشتیبانی</p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {(data.tickets?.length || 0).toLocaleString('fa-IR')} تیکت
                    </p>
                  </div>
                )}
              </div>

              {/* Enrollments */}
              {Array.isArray(data.enrollments) && data.enrollments.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <BookOpen className="h-4 w-4 text-primary" /> دوره‌های فعال کاربر
                  </h4>
                  <div className="space-y-1.5">
                    {data.enrollments.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white truncate">{c.title}</span>
                        {c.startsAt && (
                          <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                            {new Date(c.startsAt).toLocaleDateString('fa-IR')}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Question Bank Subscriptions */}
              {Array.isArray(data.subscriptions) && data.subscriptions.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <FileQuestion className="h-4 w-4 text-indigo-500" /> اشتراک‌های بانک سؤال
                  </h4>
                  <div className="space-y-1.5">
                    {data.subscriptions.map((sub, idx) => (
                      <div
                        key={sub.id || idx}
                        className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {sub.title || 'اشتراک بانک سؤال'}
                        </span>
                        <span className="text-[11px] text-slate-500">{sub.status || 'فعال'}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent Orders (Finance/Superadmin only) */}
              {Array.isArray(data.orders) && data.orders.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <CreditCard className="h-4 w-4 text-emerald-500" /> سفارش‌های اخیر
                  </h4>
                  <div className="space-y-1.5">
                    {data.orders.slice(0, 8).map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {o.serviceTitle || `سفارش #${o.trackingCode || o.id}`}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            وضعیت: {o.status}
                            {o.trackingCode ? ` · پیگیری: ${o.trackingCode}` : ''}
                          </p>
                        </div>
                        <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300 shrink-0">
                          {fmtToman(o.amountToman)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Tickets */}
              {Array.isArray(data.tickets) && data.tickets.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <LifeBuoy className="h-4 w-4 text-amber-500" /> تیکت‌های ثبت‌شده
                  </h4>
                  <div className="space-y-1.5">
                    {data.tickets.slice(0, 8).map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {t.ticketNumber ? `[${t.ticketNumber}] ` : ''}{t.subject}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">{t.status}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Services */}
              {Array.isArray(data.serviceRequests) && data.serviceRequests.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <Briefcase className="h-4 w-4 text-teal-500" /> درخواست‌های مرکز خدمات
                  </h4>
                  <div className="space-y-1.5">
                    {data.serviceRequests.slice(0, 8).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {s.trackingCode ? `[${s.trackingCode}] ` : ''}{s.title}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">{s.status}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
