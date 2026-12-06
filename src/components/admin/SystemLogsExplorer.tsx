import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Search,
  ShieldAlert,
  Terminal,
  Trash2,
  User,
} from 'lucide-react'
import { apiJson } from '@/lib/api'
import { downloadSingleSheetExcel } from '@/lib/excelExport'
import { Button } from '@/components/ui/button'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { toast } from 'sonner'

interface SystemLogItem {
  id: string
  requestId: string
  level: 'info' | 'warn' | 'error' | 'critical'
  category: 'auth' | 'security' | 'api_error' | 'client_error' | 'slow_request' | 'admin' | 'payment' | 'system'
  event: string
  message: string
  userId: string | null
  userEmail: string | null
  userName: string | null
  userRole: string | null
  ip: string | null
  method: string | null
  route: string | null
  status: number | null
  durationMs: number | null
  userAgent: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

interface SystemLogStats {
  totalStored: number
  last24hTotal: number
  authFailures24h: number
  securityBlocks24h: number
  serverErrors24h: number
  clientErrors24h: number
  slowRequests24h: number
  avgDurationMs24h: number
}

const CATEGORY_LABELS: Record<string, string> = {
  '': 'همه دسته‌ها',
  security: 'امنیت و ضدحمله',
  auth: 'ورود و احراز هویت',
  api_error: 'خطاهای سرور (5xx)',
  client_error: 'خطاهای مرورگر کاربر',
  slow_request: 'درخواست‌های کند',
  admin: 'عملیات مدیریت',
  payment: 'پرداخت و اشتراک',
  system: 'سیستم',
}

const LEVEL_STYLES: Record<string, { label: string; cls: string }> = {
  critical: {
    label: 'بحرانی',
    cls: 'border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  },
  error: {
    label: 'خطا',
    cls: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300',
  },
  warn: {
    label: 'هشدار',
    cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
  },
  info: {
    label: 'اطلاعات',
    cls: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
}

const PAGE_SIZE = 30

export function SystemLogsExplorer({ showDangerControls = false }: { showDangerControls?: boolean }) {
  const [items, setItems] = useState<SystemLogItem[]>([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState<SystemLogStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyPrune, setBusyPrune] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('')
  const [category, setCategory] = useState('')
  const [level, setLevel] = useState('')
  const [page, setPage] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (appliedQ.trim()) params.set('q', appliedQ.trim())
      if (category) params.set('category', category)
      if (level) params.set('level', level)
      params.set('limit', String(PAGE_SIZE))
      params.set('offset', String(page * PAGE_SIZE))

      const res = await apiJson<{
        items: SystemLogItem[]
        total: number
        stats: SystemLogStats
      }>(`/api/admin/system-logs?${params.toString()}`)

      setItems(Array.isArray(res?.items) ? res.items : [])
      setTotal(Number(res?.total || 0))
      if (res?.stats) setStats(res.stats)
    } catch (e: any) {
      toast.error(e.message || 'دریافت لاگ‌های سیستم ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [appliedQ, category, level, page])

  useEffect(() => {
    void load()
  }, [load])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(0)
    setAppliedQ(q)
  }

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`کد پیگیری ${code} کپی شد.`)
    } catch {
      toast.error('کپی در حافظه انجام نشد.')
    }
  }

  const handlePrune = async (olderThanDays: number) => {
    const label =
      olderThanDays === 0
        ? 'تمام لاگ‌های ذخیره‌شده پاک شوند؟'
        : `لاگ‌های قدیمی‌تر از ${olderThanDays.toLocaleString('fa-IR')} روز پاک شوند؟`
    const ok = await confirmAction(label, {
      title: 'پاک‌سازی لاگ‌های سیستم',
      confirmLabel: 'تأیید پاک‌سازی',
    })
    if (!ok) return
    setBusyPrune(true)
    try {
      const res = await apiJson<{ removed: number }>('/api/admin/system-logs/prune', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ olderThanDays }),
      })
      toast.success(`${Number(res.removed || 0).toLocaleString('fa-IR')} رکورد لاگ پاک‌سازی شد.`)
      setPage(0)
      await load()
    } catch (e: any) {
      toast.error(e.message || 'پاک‌سازی لاگ‌ها ناموفق بود.')
    } finally {
      setBusyPrune(false)
    }
  }

  const handleExport = () => {
    if (!items.length) return
    downloadSingleSheetExcel(
      `bionova-system-logs-${new Date().toISOString().slice(0, 10)}.xls`,
      'لاگ‌های سیستم',
      [
        { key: 'createdAt', header: 'زمان ثبت', width: 160 },
        { key: 'requestId', header: 'کد پیگیری', width: 140 },
        { key: 'level', header: 'سطح', width: 80 },
        { key: 'category', header: 'دسته', width: 110 },
        { key: 'event', header: 'رخداد', width: 140 },
        { key: 'userEmail', header: 'ایمیل کاربر', width: 170 },
        { key: 'ip', header: 'نشانی IP', width: 120 },
        { key: 'route', header: 'مسیر', width: 180 },
        { key: 'status', header: 'کد وضعیت', width: 80, type: 'Number' },
        { key: 'durationMs', header: 'زمان پاسخ (ms)', width: 100, type: 'Number' },
        { key: 'message', header: 'پیام و جزئیات', width: 280 },
      ],
      items
    )
    toast.success('فایل اکسل لاگ‌های فیلترشده دانلود شد.')
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <section
      dir="rtl"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Terminal className="h-4 w-4 text-primary" />
            <span>مرکز ثبت رخدادها، امنیت و عیب‌یابی پشتیبانی</span>
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-6">
            ثبت دقیق رخدادهای ورود، مسدودسازی حملات، خطاهای سرور و مرورگر با کد پیگیری یکتا ({' '}
            <span className="font-mono" dir="ltr">
              REQ-... / ERR-...
            </span>{' '}
            ) جهت پاسخ‌گویی سریع به کاربران در مقیاس بالا
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void load()}
            className="gap-1.5 text-xs font-bold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </Button>
          {items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="gap-1.5 text-xs font-bold"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              خروجی اکسل
            </Button>
          )}
          {showDangerControls && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyPrune}
              onClick={() => void handlePrune(30)}
              className="gap-1.5 text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              پاک‌سازی بالای ۳۰ روز
            </Button>
          )}
        </div>
      </div>

      {/* 24h KPI Strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <p className="text-[11px] font-semibold text-slate-500">کل لاگ‌های ذخیره‌شده</p>
            <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
              {stats.totalStored.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <p className="text-[11px] font-semibold text-slate-500">خطاهای ورود (۲۴ساعت)</p>
            <p className="mt-1 text-base font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
              {stats.authFailures24h.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <p className="text-[11px] font-semibold text-slate-500">بلاک امنیتی / Brute-Force</p>
            <p className="mt-1 text-base font-extrabold text-rose-700 dark:text-rose-400 tabular-nums">
              {stats.securityBlocks24h.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <p className="text-[11px] font-semibold text-slate-500">خطاهای سرور 5xx</p>
            <p className="mt-1 text-base font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {stats.serverErrors24h.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <p className="text-[11px] font-semibold text-slate-500">خطاهای مرورگر کاربر</p>
            <p className="mt-1 text-base font-extrabold text-indigo-700 dark:text-indigo-400 tabular-nums">
              {stats.clientErrors24h.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <p className="text-[11px] font-semibold text-slate-500">درخواست‌های کند</p>
            <p className="mt-1 text-base font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
              {stats.slowRequests24h.toLocaleString('fa-IR')}
            </p>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
        <div className="md:col-span-5 relative">
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجو با کد پیگیری (REQ-...)، ایمیل کاربر، IP یا مسیر..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-9 pl-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <div className="md:col-span-3 flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              setPage(0)
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
          >
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value)
              setPage(0)
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
          >
            <option value="">همه سطوح</option>
            <option value="errors">فقط خطاها و بحرانی</option>
            <option value="critical">بحرانی</option>
            <option value="error">خطا</option>
            <option value="warn">هشدار</option>
            <option value="info">اطلاعات</option>
          </select>
        </div>

        <div className="md:col-span-2 flex gap-1.5">
          <Button type="submit" size="sm" className="flex-1 text-xs font-bold">
            جست‌وجو
          </Button>
          {(appliedQ || category || level) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQ('')
                setAppliedQ('')
                setCategory('')
                setLevel('')
                setPage(0)
              }}
              className="text-xs"
            >
              پاک
            </Button>
          )}
        </div>
      </form>

      {/* Logs Table */}
      {loading && items.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">در حال بارگذاری لاگ‌های سامانه...</div>
      ) : items.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
          رخدادی با فیلتر انتخاب‌شده یافت نشد.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="p-2.5 font-semibold w-8"></th>
                <th className="p-2.5 font-semibold">سطح / دسته</th>
                <th className="p-2.5 font-semibold">کد پیگیری</th>
                <th className="p-2.5 font-semibold">شرح رخداد</th>
                <th className="p-2.5 font-semibold">کاربر / IP</th>
                <th className="p-2.5 font-semibold">مسیر / وضعیت</th>
                <th className="p-2.5 font-semibold">زمان</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((log) => {
                const lvl = LEVEL_STYLES[log.level] || LEVEL_STYLES.info
                const isExpanded = expandedId === log.id
                return (
                  <LogRow
                    key={log.id}
                    log={log}
                    lvl={lvl}
                    isExpanded={isExpanded}
                    onToggle={() => setExpandedId(isExpanded ? null : log.id)}
                    onCopyCode={handleCopyCode}
                  />
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-500">
          <span className="tabular-nums">
            نمایش {(page * PAGE_SIZE + 1).toLocaleString('fa-IR')} تا{' '}
            {Math.min((page + 1) * PAGE_SIZE, total).toLocaleString('fa-IR')} از{' '}
            {total.toLocaleString('fa-IR')} رکورد
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="h-8 gap-1 text-xs"
            >
              <ChevronRight className="h-3.5 w-3.5" />
              قبلی
            </Button>
            <span className="px-2 font-bold tabular-nums">
              {(page + 1).toLocaleString('fa-IR')} / {totalPages.toLocaleString('fa-IR')}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-8 gap-1 text-xs"
            >
              بعدی
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}

function LogRow({
  log,
  lvl,
  isExpanded,
  onToggle,
  onCopyCode,
}: {
  log: SystemLogItem
  lvl: { label: string; cls: string }
  isExpanded: boolean
  onToggle: () => void
  onCopyCode: (code: string) => void
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
      >
        <td className="p-2.5 text-slate-400">
          {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </td>
        <td className="p-2.5 whitespace-nowrap">
          <div className="flex flex-col gap-1 items-start">
            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${lvl.cls}`}>
              {log.category === 'security' ? (
                <ShieldAlert className="h-3 w-3" />
              ) : log.level === 'error' || log.level === 'critical' ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <Activity className="h-3 w-3" />
              )}
              {lvl.label}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {CATEGORY_LABELS[log.category] || log.category}
            </span>
          </div>
        </td>
        <td className="p-2.5 whitespace-nowrap">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onCopyCode(log.requestId)
            }}
            title="کپی کد پیگیری"
            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-primary"
            dir="ltr"
          >
            <span>{log.requestId}</span>
            <Copy className="h-3 w-3 text-slate-400" />
          </button>
        </td>
        <td className="p-2.5 max-w-xs">
          <p className="font-bold text-slate-900 dark:text-white line-clamp-2">{log.message}</p>
          <p className="font-mono text-[10px] text-slate-500 mt-0.5" dir="ltr">
            {log.event}
          </p>
        </td>
        <td className="p-2.5 whitespace-nowrap">
          {log.userEmail || log.userName ? (
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                <User className="h-3 w-3 text-slate-400" />
                <span>{log.userName || 'کاربر'}</span>
              </p>
              {log.userEmail && (
                <p className="font-mono text-[10px] text-slate-500" dir="ltr">
                  {log.userEmail}
                </p>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-slate-400">مهمان / ناشناس</span>
          )}
          {log.ip && (
            <p className="font-mono text-[10px] text-slate-500 mt-0.5" dir="ltr">
              IP: {log.ip}
            </p>
          )}
        </td>
        <td className="p-2.5 whitespace-nowrap" dir="ltr">
          <div className="text-left space-y-0.5">
            {log.route ? (
              <p className="font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300 max-w-[200px] truncate">
                {log.method ? `${log.method} ` : ''}
                {log.route}
              </p>
            ) : (
              <span className="text-[10px] text-slate-400">—</span>
            )}
            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
              {log.status !== null && (
                <span
                  className={
                    log.status >= 500
                      ? 'text-rose-600 font-bold'
                      : log.status >= 400
                        ? 'text-amber-600 font-bold'
                        : 'text-emerald-600 font-bold'
                  }
                >
                  HTTP {log.status}
                </span>
              )}
              {log.durationMs !== null && <span>{log.durationMs}ms</span>}
            </div>
          </div>
        </td>
        <td className="p-2.5 whitespace-nowrap tabular-nums text-[11px] text-slate-500">
          {new Date(log.createdAt).toLocaleString('fa-IR')}
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-slate-50/90 dark:bg-slate-950/70">
          <td colSpan={7} className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <p className="font-extrabold text-slate-700 dark:text-slate-200">مشخصات درخواست و کاربر</p>
                <div className="grid grid-cols-2 gap-y-1 text-[11px]">
                  <span className="text-slate-500">شناسه کاربر:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                    {log.userId || '—'}
                  </span>
                  <span className="text-slate-500">نقش:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{log.userRole || '—'}</span>
                  <span className="text-slate-500">نشانی IP:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                    {log.ip || '—'}
                  </span>
                  <span className="text-slate-500">مرورگر / دستگاه:</span>
                  <span className="font-mono text-[10px] text-slate-600 dark:text-slate-400 break-all" dir="ltr">
                    {log.userAgent || '—'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <p className="font-extrabold text-slate-700 dark:text-slate-200">جزئیات فنی و فراداده</p>
                {log.metadata ? (
                  <pre
                    dir="ltr"
                    className="max-h-40 overflow-auto rounded bg-slate-950 p-2.5 font-mono text-[10px] text-emerald-300 leading-5"
                  >
                    {JSON.stringify(log.metadata, null, 2)}
                  </pre>
                ) : (
                  <p className="text-[11px] text-slate-400">فراداده اضافه‌ای برای این رخداد ثبت نشده است.</p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
