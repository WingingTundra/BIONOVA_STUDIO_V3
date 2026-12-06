import { useMemo, useState } from 'react'
import { Download, RefreshCw, Search, ShoppingBag } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { downloadPersianCsv } from '@/lib/csvExport'
import { extractOrderTaxBreakdown } from '@/lib/tax'
import { toast } from 'sonner'

const ORDER_STATUSES = [
  'در انتظار پرداخت',
  'در انتظار تأیید رسید',
  'در حال بررسی',
  'تأیید و پرداخت شد',
  'تکمیل شده',
  'نیازمند اصلاح یا رد شده',
  'لغو شده',
]

function orderTypeLabel(order: any): string {
  if (order.serviceType === 'service_center') return 'مرکز خدمات'
  if (order.serviceType === 'question_subscription') return 'اشتراک بانک سؤال'
  if (order.serviceType === 'educational_product') return order.deliveryMode === 'print' ? 'فروشگاه (چاپی)' : 'فروشگاه (دیجیتال)'
  if (Number(order.amount || 0) === 0) return 'ثبت‌نام رایگان'
  return 'دوره / رویداد'
}

const PAGE_SIZE = 30

function orderToman(o: any): number {
  if (typeof o?.amountToman === 'number' && Number.isFinite(o.amountToman)) {
    return Math.round(o.amountToman)
  }
  return Math.round((Number(o?.amount) || 0) / 10)
}

export function AllOrdersManager({
  orders,
  onRefresh,
  onJumpToPayments,
}: {
  orders: any[]
  onRefresh: () => void
  onJumpToPayments: () => void
}) {
  const { openCustomer360 } = useAdminWorkspace()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkStatus, setBulkStatus] = useState<string>(ORDER_STATUSES[3])
  const [bulkBusy, setBulkBusy] = useState(false)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter((o) => {
      if (typeFilter !== 'all') {
        if (typeFilter === 'free' && orderToman(o) !== 0) return false
        if (typeFilter === 'course' && (o.serviceType === 'service_center' || o.serviceType === 'question_subscription' || o.serviceType === 'educational_product')) return false
        if (typeFilter === 'service_center' && o.serviceType !== 'service_center') return false
        if (typeFilter === 'question_subscription' && o.serviceType !== 'question_subscription') return false
        if (typeFilter === 'educational_product' && o.serviceType !== 'educational_product') return false
      }
      if (statusFilter !== 'all' && o.status !== statusFilter) return false
      if (!q) return true
      return [o.id, o.serviceTitle, o.userName, o.userEmail, o.userPhone, o.receipt?.trackingCode, o.trackingCode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [orders, search, typeFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  )

  const totalToman = useMemo(
    () =>
      filtered
        .filter((o) => ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status))
        .reduce((sum, o) => sum + orderToman(o), 0),
    [filtered]
  )

  const handleStatusUpdate = async (orderId: string, status: string) => {
    setUpdatingId(orderId)
    try {
      const res = await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'به‌روزرسانی وضعیت سفارش انجام نشد.')
      toast.success(`وضعیت سفارش به «${status}» تغییر یافت.`)
      onRefresh()
    } catch (e: any) {
      toast.error(e.message || 'خطا در تغییر وضعیت سفارش')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleExportCsv = () => {
    downloadPersianCsv(
      `bionova-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'شناسه',
        'نوع',
        'عنوان',
        'کاربر',
        'ایمیل',
        'تلفن',
        'مبلغ پایه (تومان)',
        'نرخ مالیات (٪)',
        'مبلغ مالیات (تومان)',
        'مبلغ نهایی (تومان)',
        'کد پیگیری',
        'وضعیت',
        'تاریخ',
      ],
      filtered.map((o) => {
        const tax = extractOrderTaxBreakdown(o)
        return [
          o.id,
          orderTypeLabel(o),
          o.serviceTitle || '',
          o.userName || '',
          o.userEmail || '',
          o.userPhone || '',
          tax.baseToman,
          tax.taxRatePercent,
          tax.taxAmountToman,
          tax.totalToman,
          o.receipt?.trackingCode || o.trackingCode || '',
          o.status || '',
          o.createdAt ? new Date(o.createdAt).toLocaleString('fa-IR') : '',
        ]
      })
    )
  }

  return (
    <section
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span>دفتر جامع همه سفارش‌ها و ثبت‌نام‌ها ({filtered.length.toLocaleString('fa-IR')})</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            شامل ثبت‌نام‌های رایگان، دوره‌ها، اشتراک بانک سؤال، فروشگاه آموزشی و سفارش‌های مرکز خدمات · جمع تأییدشده:{' '}
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {totalToman.toLocaleString('fa-IR')} تومان
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onJumpToPayments} className="text-xs font-semibold">
            بررسی رسیدهای کارت‌به‌کارت
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleExportCsv} className="gap-1.5 text-xs">
            <Download className="h-3.5 w-3.5" />
            <span>خروجی CSV</span>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onRefresh} className="gap-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>بروزرسانی</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="جستجو نام، ایمیل، عنوان یا کد پیگیری..."
            className="h-9 ps-8 text-xs bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value)
            setPage(1)
          }}
          aria-label="فیلتر نوع سفارش"
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
        >
          <option value="all">همه نوع‌ها</option>
          <option value="course">دوره‌ها و رویدادها</option>
          <option value="free">ثبت‌نام‌های رایگان</option>
          <option value="question_subscription">اشتراک بانک سؤال</option>
          <option value="educational_product">فروشگاه آموزشی</option>
          <option value="service_center">مرکز خدمات</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          aria-label="فیلتر وضعیت سفارش"
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
        >
          <option value="all">همه وضعیت‌ها</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs">
          <span className="font-bold text-slate-900 dark:text-white">
            {selectedIds.length.toLocaleString('fa-IR')} سفارش انتخاب شده است
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              aria-label="وضعیت گروهی سفارش‌ها"
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-semibold"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              disabled={bulkBusy}
              onClick={async () => {
                const ok = await confirmAction(
                  `آیا وضعیت ${selectedIds.length.toLocaleString('fa-IR')} سفارش به «${bulkStatus}» تغییر یابد؟`,
                  { title: 'به‌روزرسانی گروهی سفارش‌ها', confirmLabel: 'اعمال تغییر', destructive: false }
                )
                if (!ok) return
                setBulkBusy(true)
                try {
                  const res = await apiFetch('/api/admin/bulk/orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids: selectedIds, action: 'set_status', status: bulkStatus }),
                  })
                  const data = await res.json().catch(() => ({}))
                  if (!res.ok) throw new Error(data.error || 'به‌روزرسانی گروهی انجام نشد.')
                  toast.success(`${Number(data.updatedCount || 0).toLocaleString('fa-IR')} سفارش به‌روزرسانی شد.`)
                  setSelectedIds([])
                  onRefresh()
                } catch (e: any) {
                  toast.error(e?.message || 'خطا در عملیات گروهی سفارش‌ها')
                } finally {
                  setBulkBusy(false)
                }
              }}
              className="h-8 text-xs font-bold bg-navy dark:bg-primary text-white"
            >
              اعمال روی انتخاب‌شده‌ها
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedIds([])} className="h-8 text-xs">
              لغو انتخاب
            </Button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          سفارشی مطابق با فیلتر انتخابی یافت نشد.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="p-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="انتخاب همه سفارش‌های این صفحه"
                    checked={
                      pageItems.length > 0 &&
                      pageItems.every((o) => selectedIds.includes(o.id))
                    }
                    onChange={(e) => {
                      const pageIds = pageItems.map((o) => o.id)
                      if (e.target.checked) {
                        setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
                      } else {
                        const pageSet = new Set(pageIds)
                        setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)))
                      }
                    }}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                </th>
                <th className="p-3 font-semibold">سفارش / نوع</th>
                <th className="p-3 font-semibold">کاربر</th>
                <th className="p-3 font-semibold">مبلغ</th>
                <th className="p-3 font-semibold">کد پیگیری</th>
                <th className="p-3 font-semibold">تاریخ</th>
                <th className="p-3 font-semibold">تغییر وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pageItems.map((order) => {
                const toman = orderToman(order)
                return (
                  <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(order.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, order.id] : prev.filter((id) => id !== order.id)
                          )
                        }
                        aria-label={`انتخاب سفارش ${order.id}`}
                        className="h-3.5 w-3.5 accent-primary"
                      />
                    </td>
                    <td className="p-3 max-w-xs">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {order.serviceTitle || 'سفارش سامانه'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {orderTypeLabel(order)}
                        {order.discountCode ? ` · کد تخفیف: ${order.discountCode}` : ''}
                      </p>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          openCustomer360({
                            id: order.userId,
                            name: order.userName,
                            email: order.userEmail,
                            phone: order.userPhone,
                          })
                        }
                        className="font-semibold text-slate-800 dark:text-slate-200 hover:text-primary hover:underline text-right"
                        title="مشاهده پرونده ۳۶۰ درجه کاربر"
                      >
                        {order.userName || '—'}
                      </button>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                        {order.userPhone || order.userEmail || '—'}
                      </p>
                    </td>
                    <td className="p-3 font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                      {(() => {
                        const tax = extractOrderTaxBreakdown(order)
                        if (toman <= 0) return 'رایگان'
                        return (
                          <div>
                            <div>{tax.totalToman.toLocaleString('fa-IR')} تومان</div>
                            {tax.hasStoredTax && (
                              <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                                پایه {tax.baseToman.toLocaleString('fa-IR')} + مالیات{' '}
                                {tax.taxRatePercent.toLocaleString('fa-IR')}٪ ({tax.taxAmountToman.toLocaleString('fa-IR')})
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap" dir="ltr">
                      {order.receipt?.trackingCode || order.trackingCode || '—'}
                    </td>
                    <td className="p-3 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString('fa-IR') : '—'}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <select
                        value={order.status}
                        disabled={updatingId === order.id}
                        aria-label={`تغییر وضعیت سفارش ${order.serviceTitle}`}
                        onChange={(e) => void handleStatusUpdate(order.id, e.target.value)}
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-[11px] font-semibold"
                      >
                        {!ORDER_STATUSES.includes(order.status) && (
                          <option value={order.status}>{order.status}</option>
                        )}
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="tabular-nums">
                صفحه {safePage.toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')} ({filtered.length.toLocaleString('fa-IR')} سفارش)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 text-xs"
                >
                  صفحه قبل
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 text-xs"
                >
                  صفحه بعد
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
