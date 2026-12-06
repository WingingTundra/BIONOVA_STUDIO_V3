import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'
import { downloadCsv, downloadSingleSheetExcel } from '@/lib/excelExport'

export interface AuditLogEntry {
  id: string
  action: string
  performedBy: string
  actorId?: string | null
  actorRole?: string | null
  category?: string
  target: string
  ip?: string
  timestamp: string
}

interface AuditLogCounts {
  total: number
  password: number
  config: number
  users: number
  security: number
  content?: number
  superadmin: number
}

interface AdminActivityLogProps {
  compact?: boolean
  initialLogs?: AuditLogEntry[]
  superadminOnlyDefault?: boolean
  limit?: number
  onViewAll?: () => void
}

type AuditCategory = 'all' | 'password' | 'config' | 'users' | 'security' | 'content'

interface ActionMeta {
  label: string
  category: Exclude<AuditCategory, 'all'> | 'other'
  tone: string
}

const ACTION_META: Record<string, ActionMeta> = {
  PASSWORD_OVERRIDE: {
    label: 'تغییر دستی رمز عبور (Override)',
    category: 'password',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  RESET_USER_PASSWORD: {
    label: 'بازنشانی اضطراری رمز عبور',
    category: 'password',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  CHANGE_PASSWORD: {
    label: 'تغییر رمز عبور حساب',
    category: 'password',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  UPDATE_SMS_INTEGRATION: {
    label: 'تغییر تنظیمات پیامک (SMS API)',
    category: 'config',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  UPDATE_EMAIL_INTEGRATION: {
    label: 'تغییر تنظیمات ایمیل و SMTP',
    category: 'config',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  SEND_OFFICIAL_EMAIL: {
    label: 'ارسال ایمیل رسمی دامنه',
    category: 'config',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  UPDATE_SITE_SETTINGS: {
    label: 'تغییر تنظیمات عمومی سایت',
    category: 'config',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  UPDATE_SITE_CONTENT: {
    label: 'ویرایش محتوای متمرکز سایت',
    category: 'config',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  UPDATE_BANK_DETAILS: {
    label: 'تغییر مشخصات حساب بانکی',
    category: 'config',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  CREATE_API_KEY: {
    label: 'صدور کلید API جدید',
    category: 'config',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
  REVOKE_API_KEY: {
    label: 'ابطال کلید API',
    category: 'security',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  CREATE_USER: {
    label: 'ایجاد حساب عضو / ادمین',
    category: 'users',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  EDIT_USER_PROFILE: {
    label: 'ویرایش مشخصات کاربر',
    category: 'users',
    tone: 'text-slate-700 dark:text-slate-300',
  },
  CHANGE_ROLE: {
    label: 'تغییر نقش کاربری',
    category: 'users',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
  UPDATE_PERMISSIONS: {
    label: 'به‌روزرسانی دسترسی‌های ادمین',
    category: 'users',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
  TOGGLE_USER_STATUS: {
    label: 'تغییر وضعیت فعال/غیرفعال کاربر',
    category: 'users',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  USER_LIMIT: {
    label: 'تنظیم محدودیت دسترسی کاربر',
    category: 'users',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  GENERATE_ELEVATION_CODE: {
    label: 'تولید کد ارتقای نقش',
    category: 'users',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
  BAN_IP: {
    label: 'مسدودسازی آدرس IP',
    category: 'security',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  UNBAN_IP: {
    label: 'رفع مسدودیت آدرس IP',
    category: 'security',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  REVOKE_SESSION: {
    label: 'قطع نشست فعال کاربر',
    category: 'security',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  REVOKE_ALL_OTHER_SESSIONS: {
    label: 'قطع تمام نشست‌های فعال دیگر',
    category: 'security',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  PURGE_RECYCLE_BIN: {
    label: 'پاک‌سازی دائمی سطل بازیابی',
    category: 'security',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  PURGE_QUESTION_TRASH: {
    label: 'پاک‌سازی دائمی سؤالات حذف‌شده',
    category: 'security',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  DEPARTMENT_CREATE: {
    label: 'ایجاد رشته یا عنوان تخصصی',
    category: 'content',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  DEPARTMENT_UPDATE: {
    label: 'ویرایش رشته یا عنوان تخصصی',
    category: 'content',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  DEPARTMENT_REORDER: {
    label: 'تغییر ترتیب رشته‌های تخصصی',
    category: 'content',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
  DEPARTMENT_ARCHIVE: {
    label: 'بایگانی / بازیابی عنوان تخصصی',
    category: 'content',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  DEPARTMENT_DELETE: {
    label: 'حذف عنوان تخصصی',
    category: 'content',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  DEPARTMENT_BULK_STATUS: {
    label: 'تغییر وضعیت دسته‌ای رشته‌ها',
    category: 'content',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
  DEPARTMENT_BULK_DELETE: {
    label: 'حذف دسته‌ای رشته‌های تخصصی',
    category: 'content',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  CREATE_RESOURCE: {
    label: 'ایجاد منبع آموزشی',
    category: 'content',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  UPDATE_RESOURCE: {
    label: 'ویرایش منبع آموزشی',
    category: 'content',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  DELETE_RESOURCE: {
    label: 'حذف منبع آموزشی',
    category: 'content',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  UPDATE_RESEARCH_ARTICLE: {
    label: 'ویرایش مقاله پژوهشی',
    category: 'content',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  DELETE_RESEARCH_ARTICLE: {
    label: 'حذف مقاله پژوهشی',
    category: 'content',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  ADMIN_ACTION: {
    label: 'عملیات مدیریتی سامانه',
    category: 'other',
    tone: 'text-slate-700 dark:text-slate-300',
  },
}

function getActionMeta(action: string): ActionMeta {
  if (ACTION_META[action]) return ACTION_META[action]
  const upper = String(action || '').toUpperCase()
  if (upper.includes('PASSWORD')) {
    return { label: 'عملیات رمز عبور', category: 'password', tone: 'text-amber-700 dark:text-amber-400' }
  }
  if (upper.includes('DEPARTMENT') || upper.includes('RESOURCE') || upper.includes('CMS') || upper.includes('ARTICLE')) {
    return { label: 'مدیریت محتوا و رشته‌ها', category: 'content', tone: 'text-sky-700 dark:text-sky-400' }
  }
  if (upper.includes('INTEGRATION') || upper.includes('EMAIL') || upper.includes('SMS') || upper.includes('SETTING')) {
    return { label: 'تغییر پیکربندی سامانه', category: 'config', tone: 'text-sky-700 dark:text-sky-400' }
  }
  if (upper.includes('BAN') || upper.includes('SESSION') || upper.includes('PURGE')) {
    return { label: 'رویداد امنیتی', category: 'security', tone: 'text-rose-700 dark:text-rose-400' }
  }
  if (upper.includes('USER') || upper.includes('ROLE') || upper.includes('PERMISSION')) {
    return { label: 'مدیریت کاربر / نقش', category: 'users', tone: 'text-indigo-700 dark:text-indigo-400' }
  }
  return { label: action || 'رویداد سامانه', category: 'other', tone: 'text-slate-700 dark:text-slate-300' }
}

function CategoryIcon({ category, className }: { category: string; className?: string }) {
  switch (category) {
    case 'password':
      return <KeyRound className={className} aria-hidden="true" />
    case 'config':
      return <Settings2 className={className} aria-hidden="true" />
    case 'users':
      return <Users className={className} aria-hidden="true" />
    case 'security':
      return <ShieldAlert className={className} aria-hidden="true" />
    default:
      return <Activity className={className} aria-hidden="true" />
  }
}

function formatRoleLabel(role?: string | null) {
  if (role === 'superadmin') return 'مدیر کل'
  if (role === 'admin') return 'ادمین'
  if (role === 'student') return 'کاربر'
  return ''
}

function formatTimestamp(ts?: string, compact?: boolean) {
  if (!ts) return '—'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '—'
  if (compact) {
    return date.toLocaleDateString('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }
  return date.toLocaleString('fa-IR')
}

export function AdminActivityLog({
  compact = false,
  initialLogs,
  superadminOnlyDefault = false,
  limit,
  onViewAll,
}: AdminActivityLogProps) {
  const [logs, setLogs] = useState<AuditLogEntry[]>(() =>
    Array.isArray(initialLogs) ? initialLogs.slice(0, limit || 10) : []
  )
  const [counts, setCounts] = useState<AuditLogCounts>({
    total: Array.isArray(initialLogs) ? initialLogs.length : 0,
    password: 0,
    config: 0,
    users: 0,
    security: 0,
    content: 0,
    superadmin: 0,
  })
  const [actionTypes, setActionTypes] = useState<string[]>([])
  const [actionFilter, setActionFilter] = useState<string>('all')
  const [filteredCount, setFilteredCount] = useState<number>(
    Array.isArray(initialLogs) ? initialLogs.length : 0
  )
  const [loading, setLoading] = useState<boolean>(!Array.isArray(initialLogs))
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [category, setCategory] = useState<AuditCategory>('all')
  const [superadminOnly, setSuperadminOnly] = useState<boolean>(superadminOnlyDefault)
  const reqSeqRef = useRef(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim())
    }, 220)
    return () => window.clearTimeout(timer)
  }, [query])

  const fetchLogs = useCallback(async () => {
    const seq = ++reqSeqRef.current
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('includeMeta', 'true')
      if (debouncedQuery) params.set('q', debouncedQuery)
      if (category !== 'all') params.set('category', category)
      if (actionFilter !== 'all') params.set('action', actionFilter)
      if (superadminOnly) params.set('superadminOnly', 'true')
      const effectiveLimit = limit || (compact ? 10 : 250)
      params.set('limit', String(effectiveLimit))

      const res = await apiJson(`/api/admin/audit-logs?${params.toString()}`)
      if (seq !== reqSeqRef.current) return

      if (Array.isArray(res)) {
        setLogs(res)
        setFilteredCount(res.length)
      } else if (res && Array.isArray(res.items)) {
        setLogs(res.items)
        setFilteredCount(Number(res.filteredCount ?? res.items.length))
        if (res.counts) setCounts(res.counts)
        if (Array.isArray(res.actionTypes)) setActionTypes(res.actionTypes)
      }
    } catch (err: any) {
      if (seq === reqSeqRef.current && !compact) {
        toast.error(err?.message || 'بارگذاری گزارش فعالیت‌های مدیریتی ناموفق بود.')
      }
    } finally {
      if (seq === reqSeqRef.current) setLoading(false)
    }
  }, [debouncedQuery, category, actionFilter, superadminOnly, limit, compact])

  useEffect(() => {
    void fetchLogs()
  }, [fetchLogs])

  const hasActiveFilters = Boolean(
    debouncedQuery ||
      category !== 'all' ||
      actionFilter !== 'all' ||
      superadminOnly !== superadminOnlyDefault
  )

  const categoryTabs = useMemo(
    () =>
      [
        { id: 'all' as const, label: 'همه', count: counts.total },
        { id: 'content' as const, label: 'محتوا و رشته‌ها', count: counts.content || 0 },
        { id: 'users' as const, label: 'اعضا و نقش‌ها', count: counts.users },
        { id: 'config' as const, label: 'تنظیمات و API', count: counts.config },
        { id: 'password' as const, label: 'بازنشانی رمز', count: counts.password },
        { id: 'security' as const, label: 'امنیت و IP', count: counts.security },
      ],
    [counts]
  )

  const handleExportExcel = () => {
    downloadSingleSheetExcel(
      `bionova-admin-activity-${new Date().toISOString().slice(0, 10)}.xls`,
      'گزارش فعالیت مدیران',
      [
        { key: 'label', header: 'عنوان عملیات', width: 190, value: (l) => getActionMeta(l.action).label },
        { key: 'action', header: 'کد فنی', width: 165 },
        { key: 'performedBy', header: 'انجام‌دهنده', width: 150 },
        { key: 'actorRole', header: 'نقش', width: 95, value: (l) => formatRoleLabel(l.actorRole) || '—' },
        { key: 'target', header: 'جزئیات / هدف', width: 280 },
        { key: 'ip', header: 'آدرس IP', width: 120 },
        { key: 'timestamp', header: 'زمان ثبت', width: 155, value: (l) => formatTimestamp(l.timestamp) },
      ],
      logs
    )
    toast.success(`فایل اکسل ${logs.length.toLocaleString('fa-IR')} رویداد امنیتی دانلود شد.`)
  }

  const handleExportCsv = () => {
    downloadCsv(
      `bionova-admin-activity-${new Date().toISOString().slice(0, 10)}.csv`,
      logs.map((l) => ({
        label: getActionMeta(l.action).label,
        action: l.action,
        performedBy: l.performedBy || '',
        actorRole: formatRoleLabel(l.actorRole),
        target: l.target || '',
        ip: l.ip || '',
        timestamp: formatTimestamp(l.timestamp),
      })),
      [
        { key: 'label', label: 'عنوان عملیات' },
        { key: 'action', label: 'کد فنی' },
        { key: 'performedBy', label: 'انجام‌دهنده' },
        { key: 'actorRole', label: 'نقش' },
        { key: 'target', label: 'جزئیات / هدف' },
        { key: 'ip', label: 'آدرس IP' },
        { key: 'timestamp', label: 'زمان ثبت' },
      ]
    )
    toast.success('فایل CSV گزارش فعالیت مدیران دانلود شد.')
  }

  return (
    <section
      aria-label="گزارش فعالیت‌های مدیر کل و ممیزی امنیتی"
      className="space-y-4"
      dir="rtl"
    >
      {/* Full-mode KPI summary strip */}
      {!compact && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'کل وقایع ممیزی',
              value: counts.total,
              tone: 'text-slate-900 dark:text-white',
            },
            {
              label: 'بازنشانی و تغییر دستی رمز',
              value: counts.password,
              tone: 'text-amber-700 dark:text-amber-400',
            },
            {
              label: 'تغییرات تنظیمات و API',
              value: counts.config,
              tone: 'text-sky-700 dark:text-sky-400',
            },
            {
              label: 'عملیات امنیتی و IP',
              value: counts.security,
              tone: 'text-rose-700 dark:text-rose-400',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3"
            >
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {kpi.label}
              </div>
              <div className={`mt-0.5 text-xl font-black tabular-nums ${kpi.tone}`}>
                {kpi.value.toLocaleString('fa-IR')}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <span>
                {compact
                  ? 'فعالیت‌های اخیر مدیر کل و تغییرات حساس'
                  : `گزارش ممیزی و فعالیت‌های مدیران (${filteredCount.toLocaleString('fa-IR')})`}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {compact
                ? 'ثبت شفاف بازنشانی‌های دستی رمز عبور، تغییرات تنظیمات پیامک/ایمیل، نقش‌ها و مسدودسازی‌های IP.'
                : 'ردیابی کامل تمام اقدامات حساس مدیریتی با نام انجام‌دهنده، نقش، آدرس IP و زمان دقیق برای شفافیت امنیتی.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {compact && onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs font-semibold text-primary hover:underline whitespace-nowrap"
              >
                مشاهده گزارش کامل
              </button>
            )}

            {!compact && (
              <>
                <button
                  type="button"
                  disabled={logs.length === 0}
                  onClick={handleExportExcel}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>خروجی اکسل</span>
                </button>
                <button
                  type="button"
                  disabled={logs.length === 0}
                  onClick={handleExportCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  CSV
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void fetchLogs()}
              disabled={loading}
              aria-label="بروزرسانی گزارش فعالیت‌ها"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {!compact && <span>بروزرسانی</span>}
            </button>
          </div>
        </div>

        {/* Controls Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
            {categoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`rounded-md px-2.5 py-1.5 font-semibold transition-colors whitespace-nowrap ${
                  category === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
                {!compact && tab.count > 0 && (
                  <span className="ms-1 text-[11px] tabular-nums opacity-75">
                    ({tab.count.toLocaleString('fa-IR')})
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!compact && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="جستجو در نام کاربر، عملیات، منبع یا IP..."
                    aria-label="جستجو در گزارش فعالیت‌های مدیران"
                    className="h-9 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 ps-8 pe-3 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>

                {actionTypes.length > 0 && (
                  <select
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value)}
                    aria-label="فیلتر بر اساس نوع عملیات"
                    className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="all">همه نوع عملیات‌ها</option>
                    {actionTypes.map((code) => (
                      <option key={code} value={code}>
                        {getActionMeta(code).label} ({code})
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}

            <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={superadminOnly}
                onChange={(e) => setSuperadminOnly(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>فقط اقدامات مدیر کل / حساس</span>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setDebouncedQuery('')
                  setCategory('all')
                  setActionFilter('all')
                  setSuperadminOnly(superadminOnlyDefault)
                }}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>پاک‌سازی</span>
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        {loading && logs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            در حال دریافت گزارش فعالیت‌های مدیریتی...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            هیچ رویدادی مطابق با فیلتر انتخاب‌شده ثبت نشده است.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 font-semibold">نوع عملیات</th>
                  <th className="py-2.5 px-3 font-semibold">کاربر (انجام‌دهنده)</th>
                  <th className="py-2.5 px-3 font-semibold">منبع هدف / جزئیات</th>
                  {!compact && <th className="py-2.5 px-3 font-semibold">آدرس IP</th>}
                  <th className="py-2.5 px-3 font-semibold text-left">زمان دقیق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((log) => {
                  const meta = getActionMeta(log.action)
                  const roleText = formatRoleLabel(log.actorRole)
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className={`inline-flex items-center gap-1.5 font-bold ${meta.tone}`}>
                          <CategoryIcon category={meta.category} className="h-3.5 w-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5" dir="ltr">
                          {log.action}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {log.performedBy || 'سیستم'}
                        </div>
                        {roleText && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {roleText}
                          </div>
                        )}
                      </td>
                      <td
                        className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-md truncate"
                        title={log.target || ''}
                      >
                        {log.target || '—'}
                      </td>
                      {!compact && (
                        <td
                          className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap"
                          dir="ltr"
                        >
                          {log.ip || '—'}
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-left tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatTimestamp(log.timestamp, compact)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
