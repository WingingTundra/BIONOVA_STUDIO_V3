import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter'
import {
  Search,
  UserPlus,
  FileSpreadsheet,
  KeyRound,
  ShieldBan,
  Copy,
  Check,
  LayoutGrid,
  Table2,
  Edit3,
  Power,
  AlertTriangle,
  ShieldCheck,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  Wand2,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'
import {
  ADMIN_ROLE_PRESETS,
  ADMIN_SCOPES,
  DEFAULT_ADMIN_SCOPES,
  type AdminScope,
} from '@/lib/adminPermissions'
import { downloadSingleSheetExcel, downloadCsv } from '@/lib/excelExport'
import { AssetUpload } from '@/components/AssetUpload'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { useAuth } from '@/context/AuthContext'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { AdminPermissionEditor } from './AdminPermissionEditor'
import { UserLimitsV5 } from './UserLimitsV5'

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
const btnCls =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors'

const ROLES = [
  ['student', 'کاربر / دانشجو'],
  ['admin', 'ادمین'],
  ['superadmin', 'مدیر کل'],
] as const

const QUICK_RESET_REASONS = [
  'قطعی سرویس پیامک/ایمیل — احراز هویت تلفنی کاربر',
  'فراموشی رمز عبور و عدم دسترسی به ایمیل ثبت‌شده',
  'درخواست پشتیبانی اضطراری پیش از شروع رویداد',
]

const roleLabel = (role: string) =>
  role === 'superadmin' ? 'مدیر کل' : role === 'admin' ? 'ادمین' : 'کاربر / دانشجو'

function checkPasswordRules(pw: string) {
  return {
    len: pw.length >= 8 && pw.length <= 128,
    upper: /[A-Z]/.test(pw),
    digit: /[0-9]/.test(pw),
    symbol: /[!-/:-@\[-`{-~]/.test(pw),
  }
}

export function UsersManager() {
  const { user: currentUser } = useAuth()
  const { openCustomer360 } = useAdminWorkspace()
  const [users, setUsers] = useState<any[]>([])
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [counts, setCounts] = useState({
    total: 0,
    superadmin: 0,
    admin: 0,
    standard: 0,
    disabled: 0,
    mustChange: 0,
  })
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'superadmin' | 'admin' | 'standard'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled' | 'mustChange'>('all')
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')
  const reqSeqRef = useRef(0)

  // Create / Edit modal state
  const [edit, setEdit] = useState<any>(null)
  const [isNew, setNew] = useState(false)
  const [busy, setBusy] = useState(false)
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null)

  // One-time revealed credential
  const [credential, setCredential] = useState<{
    name?: string
    email: string
    password: string
    expiresAt?: string | null
    expiresHours?: number | null
    mustChangePassword?: boolean
    isReset?: boolean
  } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Manual Password Override modal state (bypasses Email/SMS channels)
  const [resetTarget, setResetTarget] = useState<any>(null)
  const [resetMode, setResetMode] = useState<'auto' | 'custom'>('custom')
  const [customTempPassword, setCustomTempPassword] = useState('')
  const [showCustomPw, setShowCustomPw] = useState(true)
  const [forceChangeOnNextLogin, setForceChangeOnNextLogin] = useState(true)
  const [resetReason, setResetReason] = useState(QUICK_RESET_REASONS[0])
  const [resetExpiresHours, setResetExpiresHours] = useState(24)
  const [superAdminPassword, setSuperAdminPassword] = useState('')
  const [resetting, setResetting] = useState(false)

  // IP Bans state
  const [bans, setBans] = useState<any[]>([])
  const [ip, setIp] = useState('')
  const [banReason, setBanReason] = useState('')
  const [banSearch, setBanSearch] = useState('')
  const [currentIp, setCurrentIp] = useState('')
  const [mode, setMode] = useState('')

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setDebouncedQuery('')
      return
    }
    const timer = window.setTimeout(() => setDebouncedQuery(trimmed), 240)
    return () => window.clearTimeout(timer)
  }, [query])

  const loadUsers = useCallback(async () => {
    const seq = ++reqSeqRef.current
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('includeMeta', 'true')
      if (debouncedQuery) params.set('q', debouncedQuery)
      if (roleFilter !== 'all') params.set('role', roleFilter)
      if (statusFilter !== 'all') params.set('status', statusFilter)

      const res = await apiJson(`/api/admin/users?${params.toString()}`)
      if (seq !== reqSeqRef.current) return

      if (Array.isArray(res)) {
        setUsers(res)
      } else if (res && Array.isArray(res.items)) {
        setUsers(res.items)
        if (res.counts) {
          setCounts({
            total: Number(res.counts.total || 0),
            superadmin: Number(res.counts.superadmin || 0),
            admin: Number(res.counts.admin || 0),
            standard: Number(res.counts.standard || 0),
            disabled: Number(res.counts.disabled || 0),
            mustChange: Number(res.counts.mustChange || 0),
          })
        }
      }
    } catch (e: any) {
      if (seq === reqSeqRef.current) {
        toast.error(e.message || 'خطا در بارگذاری کاربران')
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false)
      }
    }
  }, [debouncedQuery, roleFilter, statusFilter])

  const loadBans = useCallback(async () => {
    try {
      const b = await apiJson('/api/admin/security/ip-bans')
      setBans(Array.isArray(b?.items) ? b.items : [])
      setCurrentIp(b?.currentIp || '')
      setMode(b?.mode || '')
    } catch {
      // non-blocking
    }
  }, [])

  const load = useCallback(async () => {
    await Promise.all([loadUsers(), loadBans()])
  }, [loadUsers, loadBans])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  useEffect(() => {
    void loadBans()
  }, [loadBans])

  const stats = useMemo(
    () => ({
      total: counts.total,
      superadmins: counts.superadmin,
      admins: counts.admin,
      students: counts.standard,
      disabled: counts.disabled,
      mustChange: counts.mustChange,
    }),
    [counts]
  )

  const filteredUsers = users
  const hasActiveFilters = Boolean(debouncedQuery || roleFilter !== 'all' || statusFilter !== 'all')

  const selectableUserIds = useMemo(
    () =>
      filteredUsers
        .filter((u) => u.id !== currentUser?.id && u.role !== 'superadmin')
        .map((u) => u.id),
    [filteredUsers, currentUser?.id]
  )

  const toggleSelectUser = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  const toggleSelectAllUsers = () => {
    const allSelected =
      selectableUserIds.length > 0 && selectableUserIds.every((id) => selectedUserIds.includes(id))
    setSelectedUserIds(allSelected ? [] : selectableUserIds)
  }

  const handleBulkUserStatus = async (action: 'enable' | 'disable') => {
    if (selectedUserIds.length === 0) return
    const ok = await confirmAction(
      `${action === 'disable' ? 'غیرفعال‌سازی' : 'فعال‌سازی'} گروهی ${selectedUserIds.length.toLocaleString('fa-IR')} حساب کاربری انجام شود؟`,
      {
        title: action === 'disable' ? 'غیرفعال‌سازی گروهی کاربران' : 'فعال‌سازی گروهی کاربران',
        confirmLabel: action === 'disable' ? 'بله، غیرفعال شود' : 'بله، فعال شود',
        destructive: action === 'disable',
      }
    )
    if (!ok) return
    setBulkBusy(true)
    try {
      const res = await apiJson('/api/admin/bulk/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedUserIds, action }),
      })
      toast.success(
        `${Number(res.updatedCount || selectedUserIds.length).toLocaleString('fa-IR')} حساب به‌روزرسانی شد.`
      )
      setSelectedUserIds([])
      await load()
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت گروهی انجام نشد.')
    } finally {
      setBulkBusy(false)
    }
  }

  const filteredBans = useMemo(() => {
    const q = banSearch.trim().toLowerCase()
    if (!q) return bans
    return bans.filter((b) => `${b.ip} ${b.reason || ''}`.toLowerCase().includes(q))
  }, [bans, banSearch])

  const copyToClipboard = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      toast.success(`${label} کپی شد.`)
      setTimeout(() => setCopiedKey(null), 2000)
    } catch {
      toast.error('کپی انجام نشد.')
    }
  }

  const changeStatus = async (u: any) => {
    try {
      await apiJson(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled: !u.disabled }),
      })
      await load()
      toast.success(u.disabled ? 'حساب فعال شد.' : 'حساب غیرفعال شد؛ سوابق حفظ شدند.')
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const changeRole = async (u: any, nextRole: string) => {
    try {
      await apiJson(`/api/admin/users/${u.id}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      })
      await load()
      toast.success(`نقش «${u.name}» به ${roleLabel(nextRole)} تغییر کرد.`)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const quickBanIp = async (targetIp: string, defaultReason: string) => {
    if (!targetIp) return
    try {
      await apiJson('/api/admin/security/ip-bans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: targetIp, reason: defaultReason }),
      })
      await load()
      toast.success(`آدرس IP (${targetIp}) مسدود شد.`)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const handleExportExcel = () => {
    downloadSingleSheetExcel(
      `bionova-users-${new Date().toISOString().slice(0, 10)}.xls`,
      'اعضا و پرسنل',
      [
        { key: 'name', header: 'نام و نام خانوادگی', width: 170 },
        { key: 'email', header: 'ایمیل', width: 200 },
        { key: 'phone', header: 'شماره تماس', width: 125 },
        { key: 'role', header: 'نقش', width: 110, value: (u) => roleLabel(u.role) },
        { key: 'title', header: 'سمت / عنوان', width: 140 },
        {
          key: 'status',
          header: 'وضعیت حساب',
          width: 115,
          value: (u) =>
            u.disabled ? 'غیرفعال' : u.accessLimit === 'suspended' ? 'معلق' : u.mustChangePassword ? 'نیاز به تغییر رمز' : 'فعال',
        },
        { key: 'lastLoginIp', header: 'آخرین IP ورود', width: 130 },
        { key: 'lastLoginAt', header: 'آخرین ورود', width: 145 },
        { key: 'createdAt', header: 'تاریخ عضویت', width: 145 },
      ],
      filteredUsers
    )
    toast.success(`فایل اکسل ${filteredUsers.length.toLocaleString('fa-IR')} حساب دانلود شد.`)
  }

  const handleExportCsv = () => {
    downloadCsv(
      `bionova-users-${new Date().toISOString().slice(0, 10)}.csv`,
      filteredUsers.map((u) => ({
        name: u.name,
        email: u.email,
        phone: u.phone || '',
        role: roleLabel(u.role),
        status: u.disabled ? 'غیرفعال' : 'فعال',
        lastLoginIp: u.lastLoginIp || '',
        createdAt: u.createdAt || '',
      })),
      [
        { key: 'name', label: 'نام' },
        { key: 'email', label: 'ایمیل' },
        { key: 'phone', label: 'موبایل' },
        { key: 'role', label: 'نقش' },
        { key: 'status', label: 'وضعیت' },
        { key: 'lastLoginIp', label: 'آخرین IP' },
        { key: 'createdAt', label: 'تاریخ عضویت' },
      ]
    )
    toast.success('فایل CSV لیست اعضا دانلود شد.')
  }

  const generateStrongDraft = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
    const lower = 'abcdefghijkmnopqrstuvwxyz'
    const digits = '23456789'
    const symbols = '!@#$%^&*'
    const all = upper + lower + digits + symbols
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    const chars = [
      upper[bytes[0] % upper.length],
      lower[bytes[1] % lower.length],
      digits[bytes[2] % digits.length],
      symbols[bytes[3] % symbols.length],
      ...Array.from(bytes.slice(4), (b) => all[b % all.length]),
    ]
    for (let i = chars.length - 1; i > 0; i--) {
      const j = bytes[i % bytes.length] % (i + 1)
      ;[chars[i], chars[j]] = [chars[j], chars[i]]
    }
    setCustomTempPassword(chars.join(''))
    setShowCustomPw(true)
  }

  const openResetModal = (u: any) => {
    setResetTarget(u)
    setResetMode('custom')
    setCustomTempPassword('')
    setShowCustomPw(true)
    setForceChangeOnNextLogin(true)
    setResetReason(QUICK_RESET_REASONS[0])
    setResetExpiresHours(24)
    setSuperAdminPassword('')
  }

  const submitEmergencyReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetTarget) return
    if (!superAdminPassword.trim()) {
      return toast.error('برای تأیید امنیتی، رمز فعلی حساب مدیر کل را وارد کنید.')
    }
    if (!resetReason.trim()) {
      return toast.error('ثبت علت تغییر دستی رمز برای گزارش ممیزی الزامی است.')
    }
    if (resetMode === 'custom') {
      const rules = checkPasswordRules(customTempPassword)
      if (!rules.len || !rules.upper || !rules.digit || !rules.symbol) {
        return toast.error('رمز عبور جدید باید تمام شروط امنیتی (۱۲ کاراکتر، حرف بزرگ، عدد و نشانه ویژه) را داشته باشد.')
      }
    }
    setResetting(true)
    try {
      const res = await apiJson(`/api/admin/users/${resetTarget.id}/password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: superAdminPassword,
          mode: resetMode,
          customPassword: resetMode === 'custom' ? customTempPassword : undefined,
          forceChangeOnNextLogin: resetMode === 'auto' ? true : forceChangeOnNextLogin,
          reason: resetReason.trim(),
          expiresHours: resetExpiresHours,
        }),
      })
      setCredential({
        name: resetTarget.name,
        email: resetTarget.email,
        password: res.password,
        expiresAt: res.expiresAt,
        expiresHours: res.expiresHours,
        mustChangePassword: res.mustChangePassword,
        isReset: true,
      })
      setResetTarget(null)
      setSuperAdminPassword('')
      setCustomTempPassword('')
      await load()
      toast.success('تغییر دستی رمز عبور انجام و تمام نشست‌های قبلی کاربر باطل شد.')
    } catch (err: any) {
      toast.error(err.message || 'تغییر دستی رمز عبور ناموفق بود.')
    } finally {
      setResetting(false)
    }
  }

  const customPwRules = checkPasswordRules(customTempPassword)

  return (
    <section className="space-y-6" dir="rtl">
      {/* Compact SuperAdmin KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'کل اعضا', value: stats.total, tone: 'text-slate-900 dark:text-white' },
          { label: 'مدیران کل', value: stats.superadmins, tone: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'ادمین‌ها', value: stats.admins, tone: 'text-primary' },
          { label: 'کاربران و دانشجویان', value: stats.students, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'غیرفعال / معلق', value: stats.disabled, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'IPهای مسدود', value: bans.length, tone: 'text-amber-600 dark:text-amber-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className={`text-xl font-black tabular-nums mt-0.5 ${kpi.tone}`}>
              {kpi.value.toLocaleString('fa-IR')}
            </div>
          </div>
        ))}
      </div>

      {/* Header + Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              مدیریت اعضا، افزودن ادمین و بازیابی اضطراری رمز عبور
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ایجاد ادمین با تعیین دسترسی‌ها، کنترل نقش و محدودیت‌ها، بازنشانی اضطراری رمز کاربران هنگام قطعی ایمیل/پیامک و مسدودسازی IP.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20"
            >
              <FileSpreadsheet className="h-4 w-4" />
              خروجی اکسل ({filteredUsers.length.toLocaleString('fa-IR')})
            </button>
            <button type="button" onClick={handleExportCsv} className={btnCls}>
              CSV
            </button>
            <button
              type="button"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy dark:bg-primary px-4 text-xs font-bold text-white hover:opacity-90"
              onClick={() => {
                setNew(true)
                setEdit({
                  name: '',
                  email: '',
                  phone: '',
                  role: 'admin',
                  title: '',
                  bio: '',
                  avatarUrl: '',
                  adminPermissions: [...DEFAULT_ADMIN_SCOPES] as AdminScope[],
                })
              }}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              افزودن ادمین / حساب جدید
            </button>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[210px] max-w-sm">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                className={`${inputCls} ps-9`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجوی نام، ایمیل، موبایل، سمت یا IP..."
                aria-label="جستجوی کاربران"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-700 dark:text-slate-200"
              aria-label="فیلتر وضعیت"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فقط فعال‌ها</option>
              <option value="disabled">غیرفعال / معلق ({stats.disabled})</option>
              <option value="mustChange">در انتظار تغییر رمز ({stats.mustChange})</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="فیلتر بر اساس نقش کاربری"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs"
            >
              {(
                [
                  ['all', `همه (${stats.total.toLocaleString('fa-IR')})`],
                  ['superadmin', `مدیر کل (${stats.superadmins.toLocaleString('fa-IR')})`],
                  ['admin', `ادمین (${stats.admins.toLocaleString('fa-IR')})`],
                  ['standard', `کاربر عادی (${stats.students.toLocaleString('fa-IR')})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoleFilter(key)}
                  aria-pressed={roleFilter === key}
                  className={`rounded-md px-2.5 py-1.5 font-semibold transition-colors whitespace-nowrap ${
                    roleFilter === key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md ${viewMode === 'table' ? 'bg-primary text-white' : 'text-slate-500'}`}
                title="نمای جدولی سریع"
              >
                <Table2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-md ${viewMode === 'cards' ? 'bg-primary text-white' : 'text-slate-500'}`}
                title="نمای کارتی با جزئیات کامل"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className={btnCls}
              title="بروزرسانی لیست"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="tabular-nums">
              نتایج جستجو و فیلتر سمت سرور:{' '}
              <strong className="text-slate-900 dark:text-white">
                {filteredUsers.length.toLocaleString('fa-IR')}
              </strong>{' '}
              از {stats.total.toLocaleString('fa-IR')} حساب
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setDebouncedQuery('')
                setRoleFilter('all')
                setStatusFilter('all')
              }}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              <span>پاک‌سازی همه فیلترها</span>
            </button>
          </div>
        )}
      </div>

      {/* One-time Revealed Credential Card (Create or Emergency Reset) */}
      {credential && (
        <div
          role="status"
          className="rounded-xl border border-amber-400/50 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-black text-sm flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                {credential.isReset
                  ? 'رمز موقت اضطراری صادر شد — فقط همین یک‌بار نمایش داده می‌شود'
                  : 'حساب ایجاد شد — رمز اولیه فقط همین یک‌بار نمایش داده می‌شود'}
              </h3>
              <p className="text-xs opacity-90 mt-1">
                این رمز را از کانال خصوصی (تلفن / پیام‌رسان امن) به کاربر تحویل دهید. تمام نشست‌های قبلی کاربر باطل شده‌اند.
                {credential.mustChangePassword !== false
                  ? ` کاربر در اولین ورود ملزم به تغییر رمز خواهد بود${credential.expiresHours ? ` (اعتبار: ${credential.expiresHours.toLocaleString('fa-IR')} ساعت)` : ''}.`
                  : ' این رمز به‌صورت مستقیم و بدون نیاز به کانال ایمیل/پیامک فعال شده است.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCredential(null)}
              className="p-1.5 rounded-lg hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
              aria-label="بستن"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            dir="ltr"
            className="break-all select-all font-mono text-xs bg-white/90 dark:bg-slate-900 rounded-lg p-3.5 border border-amber-200 dark:border-amber-800 space-y-1"
          >
            <div>
              <span className="text-slate-500">Email: </span>
              <strong className="text-slate-900 dark:text-white">{credential.email}</strong>
            </div>
            <div>
              <span className="text-slate-500">Password: </span>
              <strong className="text-slate-900 dark:text-white">{credential.password}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void copyToClipboard(
                  `اطلاعات ورود به سامانه بایونوا (bionovaac.ir):\nایمیل: ${credential.email}\nرمز عبور جدید: ${credential.password}${credential.mustChangePassword !== false ? '\nلطفاً پس از ورود بلافاصله رمز عبور خود را تغییر دهید.' : ''}`,
                  'full',
                  'پیام کامل ورود'
                )
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3.5 text-xs font-bold"
            >
              {copiedKey === 'full' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              کپی پیام آماده برای ارسال به کاربر
            </button>
            <button
              type="button"
              onClick={() => void copyToClipboard(credential.password, 'pass', 'رمز عبور جدید')}
              className={btnCls}
            >
              {copiedKey === 'pass' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              کپی فقط رمز
            </button>
            <button type="button" className={btnCls} onClick={() => setCredential(null)}>
              مشخصات را ذخیره کردم؛ بستن
            </button>
          </div>
        </div>
      )}

      {/* Manual Password Override Modal Dialog (SuperAdmin Fallback — bypasses Email/SMS) */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => !resetting && setResetTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="password-override-title"
        >
          <form
            onSubmit={submitEmergencyReset}
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-bold mb-1">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>تغییر دستی رمز عبور (Password Override · بدون نیاز به ایمیل و پیامک)</span>
                </div>
                <h3 id="password-override-title" className="text-base font-black text-slate-900 dark:text-white">
                  کاربر هدف: {resetTarget.name}{' '}
                  <span className="font-mono font-normal text-xs text-slate-500" dir="ltr">
                    ({resetTarget.email})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setResetTarget(null)}
                aria-label="بستن پنجره تغییر دستی رمز"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                مسیر جایگزین اضطراری (بای‌پس تأیید ایمیل/پیامک) با کنترل‌های امنیتی:
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] opacity-90">
                <li>تمام نشست‌های فعال کاربر فوراً باطل شده و رمز جدید با الگوریتم امن scrypt هش می‌گردد.</li>
                <li>عملیات با نام مدیر کل و علت ثبت‌شده در Audit Log ذخیره می‌شود (خود رمز هرگز لاگ نمی‌شود).</li>
              </ul>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">روش تغییر دستی رمز عبور</span>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setResetMode('custom')}
                  className={`p-3 rounded-lg border text-xs font-bold text-right transition-colors ${
                    resetMode === 'custom'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  تعیین مستقیم رمز عبور جدید
                  <div className="text-[10px] font-normal opacity-80 mt-0.5">وارد کردن دستی یا تولید سریع رمز قوی</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode('auto')
                    setForceChangeOnNextLogin(true)
                  }}
                  className={`p-3 rounded-lg border text-xs font-bold text-right transition-colors ${
                    resetMode === 'auto'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  صدور خودکار رمز موقت تصادفی
                  <div className="text-[10px] font-normal opacity-80 mt-0.5">تولید سمت سرور با انقضای زمانی</div>
                </button>
              </div>
            </div>

            {resetMode === 'custom' && (
              <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="override-new-pw" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    رمز عبور جدید کاربر (حداقل ۱۲ کاراکتر انگلیسی) *
                  </label>
                  <button
                    type="button"
                    onClick={generateStrongDraft}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    تولید رمز قوی پیشنهادی
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="override-new-pw"
                    type={showCustomPw ? 'text' : 'password'}
                    dir="ltr"
                    required
                    value={customTempPassword}
                    onChange={(e) => setCustomTempPassword(e.target.value)}
                    placeholder="مثلاً Bionova#2026Safe!"
                    className={`${inputCls} font-mono pe-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomPw((v) => !v)}
                    aria-label={showCustomPw ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showCustomPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <PasswordStrengthMeter password={customTempPassword} compact />

                <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      الزام کاربر به تغییر رمز در اولین ورود (پیشنهادی)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      در صورت برداشتن تیک، رمز واردشده به‌عنوان رمز مستقیم حساب ثبت می‌شود و انقضای موقت نخواهد داشت.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={forceChangeOnNextLogin}
                    onChange={(e) => setForceChangeOnNextLogin(e.target.checked)}
                    className="h-4 w-4 accent-primary shrink-0"
                  />
                </label>
              </div>
            )}

            {(resetMode === 'auto' || forceChangeOnNextLogin) && (
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">مدت اعتبار رمز موقت</span>
                <select
                  value={resetExpiresHours}
                  onChange={(e) => setResetExpiresHours(Number(e.target.value))}
                  className={inputCls}
                >
                  <option value={6}>۶ ساعت (حداکثر امنیت)</option>
                  <option value={24}>۲۴ ساعت (پیش‌فرض پیشنهادی)</option>
                  <option value={48}>۴۸ ساعت</option>
                  <option value={72}>۷۲ ساعت</option>
                </select>
              </label>
            )}

            <div className="space-y-2">
              <label htmlFor="override-reason" className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                علت تغییر دستی رمز (ثبت در گزارش ممیزی) *
              </label>
              <input
                id="override-reason"
                type="text"
                required
                value={resetReason}
                onChange={(e) => setResetReason(e.target.value)}
                placeholder="توضیح احراز هویت کاربر و دلیل تغییر دستی رمز..."
                className={inputCls}
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_RESET_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setResetReason(r)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                تأیید هویت مدیر کل — رمز فعلی حساب خودتان *
              </span>
              <input
                type="password"
                required
                className={inputCls}
                value={superAdminPassword}
                onChange={(e) => setSuperAdminPassword(e.target.value)}
                placeholder="رمز عبور فعلی حساب مدیر کل را وارد کنید"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={resetting}
                className={btnCls}
                onClick={() => setResetTarget(null)}
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={resetting}
                className="h-9 rounded-lg bg-amber-600 hover:bg-amber-700 px-4 text-xs font-bold text-white disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {resetting ? 'در حال ثبت...' : 'اعمال تغییر دستی رمز و قطع نشست‌های قبلی'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Account Form */}
      {edit && (
        <form
          className="rounded-xl border border-primary/40 bg-white dark:bg-slate-900 p-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            try {
              if (isNew) {
                const r = await apiJson('/api/admin/users', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(edit),
                })
                setCredential({
                  name: r.user.name,
                  email: r.user.email,
                  password: r.password,
                  isReset: false,
                })
                if (edit.bio || edit.avatarUrl) {
                  await apiJson(`/api/admin/users/${r.user.id}/profile`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(edit),
                  })
                }
              } else {
                await apiJson(`/api/admin/users/${edit.id}/profile`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(edit),
                })
              }
              setEdit(null)
              await load()
              toast.success(isNew ? 'حساب جدید با موفقیت ایجاد شد.' : 'مشخصات حساب ذخیره شد.')
            } catch (err: any) {
              toast.error(err.message)
            } finally {
              setBusy(false)
            }
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {isNew ? 'ایجاد حساب ادمین یا کاربر جدید (با رمز اولیه امن)' : `ویرایش مشخصات: ${edit.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEdit(null)}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              ['name', 'نام و نام خانوادگی *'],
              ['email', 'ایمیل / نام کاربری *'],
              ['phone', 'شماره تماس'],
              ['title', 'سمت / عنوان شغلی'],
              ['bio', 'معرفی کوتاه'],
            ].map(([key, label]) => (
              <label key={key} className="text-xs space-y-1.5 block">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{label}</span>
                <input
                  required={['name', 'email'].includes(key)}
                  type={key === 'email' ? 'email' : 'text'}
                  dir={key === 'email' || key === 'phone' ? 'ltr' : 'rtl'}
                  className={inputCls}
                  value={edit[key] || ''}
                  onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                />
              </label>
            ))}
            {isNew && (
              <label className="text-xs space-y-1.5 block">
                <span className="font-semibold text-slate-700 dark:text-slate-300">نقش کاربری</span>
                <select
                  className={inputCls}
                  value={edit.role}
                  onChange={(e) => setEdit({ ...edit, role: e.target.value })}
                >
                  {ROLES.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {isNew && edit.role === 'admin' && (
            <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
              <legend className="text-xs font-bold px-2 text-slate-700 dark:text-slate-200">
                دسترسی‌های اولیه ادمین جدید (الگوهای آماده یا انتخاب دستی)
              </legend>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  اعمال سریع با بسته‌های نقش پیشنهادی:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ADMIN_ROLE_PRESETS.map((preset) => {
                    const currentScopes: string[] = Array.isArray(edit.adminPermissions)
                      ? edit.adminPermissions
                      : []
                    const isMatch =
                      preset.scopes.length === currentScopes.length &&
                      preset.scopes.every((s) => currentScopes.includes(s))
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.description}
                        onClick={() => setEdit({ ...edit, adminPermissions: [...preset.scopes] })}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                          isMatch
                            ? 'border-primary bg-primary text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/40'
                        }`}
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                {Object.entries(ADMIN_SCOPES).map(([scopeId, scopeLabel]) => {
                  const checked = Array.isArray(edit.adminPermissions) && edit.adminPermissions.includes(scopeId)
                  return (
                    <label key={scopeId} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const prev: string[] = Array.isArray(edit.adminPermissions) ? edit.adminPermissions : []
                          const next = e.target.checked
                            ? [...prev, scopeId]
                            : prev.filter((s) => s !== scopeId)
                          setEdit({ ...edit, adminPermissions: next })
                        }}
                        className="accent-primary"
                      />
                      <span>{scopeLabel}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">تصویر پروفایل (اختیاری)</p>
            <div className="flex items-center gap-4">
              <AssetUpload
                accept=".png,.jpg,.jpeg,.webp"
                onUploaded={(f) => setEdit({ ...edit, avatarUrl: f.url })}
              />
              {edit.avatarUrl && (
                <img src={edit.avatarUrl} alt="پروفایل" className="h-12 w-12 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              disabled={busy}
              className="h-9 rounded-lg bg-navy dark:bg-primary px-5 text-xs font-bold text-white disabled:opacity-50"
            >
              {busy ? 'در حال ذخیره...' : isNew ? 'ایجاد حساب و تولید رمز اولیه' : 'ذخیره تغییرات'}
            </button>
            <button type="button" className={btnCls} onClick={() => setEdit(null)}>
              انصراف
            </button>
          </div>
        </form>
      )}

      {/* Bulk Actions Bar */}
      {selectedUserIds.length > 0 && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 dark:bg-primary/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {selectedUserIds.length.toLocaleString('fa-IR')} حساب کاربری انتخاب شده است
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkUserStatus('enable')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              فعال‌سازی گروهی
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkUserStatus('disable')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              غیرفعال‌سازی گروهی
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setSelectedUserIds([])}
              className="inline-flex h-8 items-center rounded-lg border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900"
            >
              لغو انتخاب
            </button>
          </div>
        </div>
      )}

      {/* Users Listing (Table View or Card View) */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500">
          در حال بارگذاری فهرست اعضا و مدیران...
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500">
          هیچ حسابی با فیلترهای انتخاب‌شده یافت نشد.
        </div>
      ) : viewMode === 'table' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 ps-4 pe-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="انتخاب همه کاربران مجاز"
                      disabled={selectableUserIds.length === 0}
                      checked={
                        selectableUserIds.length > 0 &&
                        selectableUserIds.every((id) => selectedUserIds.includes(id))
                      }
                      onChange={toggleSelectAllUsers}
                      className="h-4 w-4 rounded accent-primary"
                    />
                  </th>
                  <th className="py-3 px-4 font-bold">کاربر / عضو</th>
                  <th className="py-3 px-3 font-bold">نقش</th>
                  <th className="py-3 px-3 font-bold">وضعیت</th>
                  <th className="py-3 px-3 font-bold">آخرین IP و ورود</th>
                  <th className="py-3 px-4 font-bold text-left">عملیات سریع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id
                  const isSelectable = !isSelf && u.role !== 'superadmin'
                  const isExpanded = expandedUserId === u.id
                  const ipAlreadyBanned = Boolean(u.lastLoginIp && bans.some((b) => b.ip === u.lastLoginIp))
                  return (
                    <Fragment key={u.id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3 ps-4 pe-2">
                          <input
                            type="checkbox"
                            disabled={!isSelectable}
                            aria-label={`انتخاب ${u.name}`}
                            checked={selectedUserIds.includes(u.id)}
                            onChange={() => toggleSelectUser(u.id)}
                            className="h-4 w-4 rounded accent-primary disabled:opacity-30"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt=""
                                className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                {u.name?.[0] || 'ک'}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title="مشاهده پرونده ۳۶۰° کاربر"
                                  onClick={() =>
                                    openCustomer360({
                                      id: u.id,
                                      name: u.name,
                                      email: u.email,
                                      phone: u.phone,
                                    })
                                  }
                                  className="truncate text-right hover:text-primary hover:underline"
                                >
                                  {u.name}
                                </button>
                                {isSelf && (
                                  <span className="text-[10px] font-bold text-primary">(شما)</span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                                {u.email}
                                {u.phone ? ` · ${u.phone}` : ''}
                              </div>
                              {u.title && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">{u.title}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSelf ? (
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">{roleLabel(u.role)}</span>
                          ) : (
                            <select
                              aria-label={`نقش ${u.name}`}
                              value={u.role}
                              onChange={(e) => void changeRole(u, e.target.value)}
                              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                            >
                              {ROLES.map(([id, label]) => (
                                <option key={id} value={id}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="space-y-0.5">
                            <span
                              className={`font-bold ${
                                u.disabled
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : u.accessLimit === 'suspended'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {u.disabled ? 'غیرفعال' : u.accessLimit === 'suspended' ? 'معلق موقت' : 'فعال'}
                            </span>
                            {u.mustChangePassword && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                نیاز به تغییر رمز
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300" dir="ltr">
                            {u.lastLoginIp || '—'}
                          </div>
                          {u.lastLoginAt && (
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              {new Date(u.lastLoginAt).toLocaleDateString('fa-IR')}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setNew(false)
                                setEdit(u)
                              }}
                              className={btnCls}
                              title="ویرایش مشخصات"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              ویرایش
                            </button>

                            {!isSelf && u.role !== 'superadmin' && (
                              <button
                                type="button"
                                onClick={() => openResetModal(u)}
                                className="inline-flex h-9 items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                                title="تغییر دستی رمز عبور (Password Override — بدون نیاز به ایمیل و پیامک)"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                تغییر دستی رمز
                              </button>
                            )}

                            {!isSelf && u.lastLoginIp && u.lastLoginIp !== currentIp && !ipAlreadyBanned && (
                              <button
                                type="button"
                                onClick={() => void quickBanIp(u.lastLoginIp, `مسدودسازی از حساب ${u.email}`)}
                                className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                                title={`مسدود کردن IP (${u.lastLoginIp})`}
                              >
                                <ShieldBan className="h-3.5 w-3.5" />
                                بن IP
                              </button>
                            )}

                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => void changeStatus(u)}
                                className={btnCls}
                                title={u.disabled ? 'فعال‌سازی حساب' : 'غیرفعال کردن حساب'}
                              >
                                <Power className="h-3.5 w-3.5" />
                                {u.disabled ? 'فعال' : 'مسدود'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setExpandedUserId(isExpanded ? null : u.id)}
                              className="inline-flex h-9 items-center px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-primary hover:bg-primary/5"
                            >
                              {isExpanded ? 'بستن جزئیات' : 'دسترسی و محدودیت'}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${u.id}-detail`} className="bg-slate-50/70 dark:bg-slate-950/60">
                          <td colSpan={6} className="p-4 space-y-3">
                            {u.lastPasswordResetAt && (
                              <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                                آخرین بازنشانی دستی رمز: {new Date(u.lastPasswordResetAt).toLocaleString('fa-IR')} توسط{' '}
                                <strong>{u.lastPasswordResetBy || 'مدیر کل'}</strong>
                                {u.lastPasswordResetReason ? ` — علت: ${u.lastPasswordResetReason}` : ''}
                              </div>
                            )}
                            <AdminPermissionEditor account={u} onSaved={() => void load()} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((u) => {
            const isSelf = u.id === currentUser?.id
            return (
              <article
                key={u.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt="" className="h-11 w-11 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300">
                        {u.name?.[0] || 'ک'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          title="مشاهده پرونده ۳۶۰° کاربر"
                          onClick={() =>
                            openCustomer360({
                              id: u.id,
                              name: u.name,
                              email: u.email,
                              phone: u.phone,
                            })
                          }
                          className="hover:text-primary hover:underline text-right"
                        >
                          {u.name}
                        </button>
                        <span className="text-xs font-medium text-primary">{roleLabel(u.role)}</span>
                        {u.disabled && <span className="text-xs font-bold text-rose-600 dark:text-rose-400">غیرفعال</span>}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate" dir="ltr">
                        {u.email} {u.phone ? `· ${u.phone}` : ''} {u.lastLoginIp ? `· IP: ${u.lastLoginIp}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => {
                        setNew(false)
                        setEdit(u)
                      }}
                    >
                      ویرایش
                    </button>
                    {!isSelf && u.role !== 'superadmin' && (
                      <button
                        type="button"
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                        onClick={() => openResetModal(u)}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        تغییر دستی رمز
                      </button>
                    )}
                    {!isSelf && (
                      <button type="button" className={btnCls} onClick={() => void changeStatus(u)}>
                        {u.disabled ? 'فعال‌سازی' : 'مسدود'}
                      </button>
                    )}
                  </div>
                </div>
                <AdminPermissionEditor account={u} onSaved={() => void load()} />
              </article>
            )
          })}
        </div>
      )}

      {/* Temporary Access Limits Section */}
      <UserLimitsV5 />

      {/* IP Ban Management */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldBan className="h-4 w-4 text-rose-500" />
              مدیریت مسدودسازی IP ({bans.length.toLocaleString('fa-IR')})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              آدرس IP فعلی شما:{' '}
              <span dir="ltr" className="font-mono font-bold text-slate-700 dark:text-slate-200">
                {currentIp || 'نامشخص'}
              </span>{' '}
              (محافظت‌شده؛ امکان مسدودسازی IP خودتان یا آدرس محلی وجود ندارد) · حالت تشخیص IP: <span dir="ltr" className="font-mono">{mode || 'direct'}</span>
            </p>
          </div>
          {bans.length > 3 && (
            <input
              type="search"
              value={banSearch}
              onChange={(e) => setBanSearch(e.target.value)}
              placeholder="فیلتر IP یا دلیل..."
              className="h-9 w-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            />
          )}
        </header>

        <form
          className="grid sm:grid-cols-3 gap-2.5"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await apiJson('/api/admin/security/ip-bans', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ip: ip.trim(), reason: banReason.trim() }),
              })
              setIp('')
              setBanReason('')
              await load()
              toast.success('آدرس IP با موفقیت مسدود شد.')
            } catch (err: any) {
              toast.error(err.message)
            }
          }}
        >
          <input
            required
            dir="ltr"
            className={`${inputCls} font-mono`}
            placeholder="مثلاً 203.0.113.10"
            value={ip}
            onChange={(e) => setIp(e.target.value)}
          />
          <input
            className={inputCls}
            placeholder="علت مسدودسازی (مثلاً تلاش ورود مکرر یا اسپم)"
            value={banReason}
            onChange={(e) => setBanReason(e.target.value)}
          />
          <button className="h-10 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white">
            مسدود کردن IP
          </button>
        </form>

        {filteredBans.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            هیچ آدرس IP مسدودشده‌ای ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 font-bold">آدرس IP</th>
                  <th className="py-2.5 px-3 font-bold">علت</th>
                  <th className="py-2.5 px-3 font-bold">زمان ثبت</th>
                  <th className="py-2.5 px-3 font-bold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBans.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                      {b.ip}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{b.reason || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums">
                      {b.createdAt ? new Date(b.createdAt).toLocaleString('fa-IR') : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-left">
                      <button
                        type="button"
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        onClick={async () => {
                          await apiJson(`/api/admin/security/ip-bans/${b.id}`, { method: 'DELETE' })
                          await load()
                          toast.success(`مسدودیت IP (${b.ip}) برداشته شد.`)
                        }}
                      >
                        رفع مسدودیت
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
