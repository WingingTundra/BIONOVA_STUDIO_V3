import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Bell,
  Bug,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  FileSpreadsheet,
  HardDrive,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Send,
  Server,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react'
import { apiJson } from '@/lib/api'
import { downloadSingleSheetExcel } from '@/lib/excelExport'
import { Button } from '@/components/ui/button'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { SystemLogsExplorer } from '@/components/admin/SystemLogsExplorer'
import { toast } from 'sonner'

interface MonitorData {
  uptime: number
  nodeVersion?: string
  platform?: string
  cpuCores?: number
  load: number[]
  memory: {
    total: number
    free: number
    process: number
    heapUsed?: number
    heapTotal?: number
  }
  disk: { total: number; free: number; used: number }
  dataDisk: { total: number; free: number }
  storage?: {
    dbBytes: number
    questionsSqliteBytes: number
    serviceVaultFiles: number
    serviceVaultBytes: number
    uploadsFiles: number
    uploadsBytes: number
    backupsCount: number
    backupsBytes: number
    latestBackupName: string | null
    latestBackupAt: string | null
  }
  health?: {
    vaultEncrypted: boolean
    smtpConfigured: boolean
    smsEnabled: boolean
    smsConfigured: boolean
    smsMode: string
    activeSessions: number
    ipBansCount: number
    recycleBinCount: number
    usersCount: number
    staffCount: number
    ordersCount: number
    coursesCount: number
    questionCount: number
    questionTrashCount: number
    openTicketsCount: number
    unreadContactsCount: number
    pendingReceiptsCount: number
    pendingReviewsCount: number
    pendingServiceRequestsCount: number
  }
  scale?: {
    indexedSessions: number
    indexedUsers: number
    indexedIpBans: number
    rateLimitBuckets: number
    sqliteJournalMode?: string
  }
  systemLogs?: {
    totalStored: number
    last24hTotal: number
    authFailures24h: number
    securityBlocks24h: number
    serverErrors24h: number
    clientErrors24h: number
    slowRequests24h: number
    avgDurationMs24h: number
  }
  note?: string
}

interface ActiveSessionItem {
  sessionId: string
  userId: string
  userName: string
  userEmail: string
  role: string
  ip?: string | null
  userAgent?: string | null
  expiresAt: string
  isCurrent: boolean
}

const fmtBytes = (bytes?: number) => {
  const n = Number(bytes || 0)
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${n} B`
}

const fmtUptime = (seconds?: number) => {
  const s = Math.max(0, Math.floor(Number(seconds || 0)))
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const mins = Math.floor((s % 3600) / 60)
  if (days > 0) return `${days.toLocaleString('fa-IR')} روز و ${hours.toLocaleString('fa-IR')} ساعت`
  if (hours > 0) return `${hours.toLocaleString('fa-IR')} ساعت و ${mins.toLocaleString('fa-IR')} دقیقه`
  return `${mins.toLocaleString('fa-IR')} دقیقه`
}

const roleLabel = (role: string) =>
  role === 'superadmin' ? 'مدیر کل' : role === 'admin' ? 'ادمین' : 'کاربر'

export function ServerControlPanel({
  showDangerControls = true,
  onAfterMutation,
}: {
  showDangerControls?: boolean
  onAfterMutation?: () => void
}) {
  const [monitor, setMonitor] = useState<MonitorData | null>(null)
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([])
  const [clientErrors, setClientErrors] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyAction, setBusyAction] = useState('')
  const [confirmPurgeBin, setConfirmPurgeBin] = useState(false)
  const [confirmPurgeQuestions, setConfirmPurgeQuestions] = useState(false)

  // Maintenance Mode & Alerts Config (Superadmin)
  const [maint, setMaint] = useState<{
    enabled: boolean
    scope: 'all' | 'checkout' | 'exams'
    message: string
    updatedAt?: string
    updatedBy?: string
  }>({
    enabled: false,
    scope: 'all',
    message: 'سامانه در حال به‌روزرسانی و ارتقای فنی است. لطفاً دقایقی دیگر مراجعه فرمایید.',
  })
  const [savingMaint, setSavingMaint] = useState(false)

  const [alertsCfg, setAlertsCfg] = useState({
    diskPercentThreshold: 85,
    ramPercentThreshold: 88,
    clientErrors24hThreshold: 25,
    pendingReceiptsHoursThreshold: 24,
    openTicketsHoursThreshold: 48,
    digestEmail: '',
  })
  const [savingAlerts, setSavingAlerts] = useState(false)
  const [digestPreview, setDigestPreview] = useState<any>(null)
  const [loadingDigest, setLoadingDigest] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [monData, sessData, errData] = await Promise.all([
        apiJson('/api/admin/monitor'),
        apiJson('/api/admin/security/sessions'),
        apiJson('/api/admin/client-errors').catch(() => ({ items: [] })),
      ])
      setMonitor(monData)
      setSessions(Array.isArray(sessData?.items) ? sessData.items : [])
      setClientErrors(Array.isArray(errData?.items) ? errData.items : [])
    } catch (e: any) {
      setError(e.message || 'دریافت وضعیت سرور انجام نشد.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    const timer = setInterval(() => void load(), 30000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    apiJson('/api/site/maintenance')
      .then((m) => {
        if (!active || !m) return
        setMaint({
          enabled: Boolean(m.enabled),
          scope: ['all', 'checkout', 'exams'].includes(m.scope) ? m.scope : 'all',
          message: String(m.message || 'سامانه در حال به‌روزرسانی و ارتقای فنی است.'),
          updatedAt: m.updatedAt,
          updatedBy: m.updatedBy,
        })
      })
      .catch(() => {})

    if (showDangerControls) {
      apiJson('/api/admin/security/alerts-config')
        .then((cfg) => {
          if (!active || !cfg) return
          setAlertsCfg({
            diskPercentThreshold: Number(cfg.diskPercentThreshold || 85),
            ramPercentThreshold: Number(cfg.ramPercentThreshold || 88),
            clientErrors24hThreshold: Number(cfg.clientErrors24hThreshold || 25),
            pendingReceiptsHoursThreshold: Number(cfg.pendingReceiptsHoursThreshold || 24),
            openTicketsHoursThreshold: Number(cfg.openTicketsHoursThreshold || 48),
            digestEmail: String(cfg.digestEmail || ''),
          })
        })
        .catch(() => {})
    }
    return () => {
      active = false
    }
  }, [showDangerControls])

  const handleSaveMaintenance = async (e: React.FormEvent) => {
    e.preventDefault()
    if (maint.enabled && maint.scope === 'all') {
      const ok = await confirmAction(
        'با فعال‌سازی حالت نگهداری کل سامانه، دسترسی کاربران عادی به تمام بخش‌های عمومی سایت تا زمان غیرفعال‌سازی مسدود می‌شود. ادامه می‌دهید؟',
        { title: 'فعال‌سازی حالت نگهداری کل سامانه', confirmLabel: 'تأیید و اعمال', destructive: true }
      )
      if (!ok) return
    }
    setSavingMaint(true)
    try {
      const res = await apiJson('/api/admin/security/maintenance', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: maint.enabled,
          scope: maint.scope,
          message: maint.message,
        }),
      })
      if (res?.maintenance) setMaint(res.maintenance)
      toast.success(maint.enabled ? 'حالت نگهداری سامانه فعال شد.' : 'حالت نگهداری غیرفعال شد.')
      onAfterMutation?.()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات حالت نگهداری انجام نشد.')
    } finally {
      setSavingMaint(false)
    }
  }

  const handleSaveAlertsConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingAlerts(true)
    try {
      const res = await apiJson('/api/admin/security/alerts-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alertsCfg),
      })
      if (res?.config) {
        setAlertsCfg((prev) => ({ ...prev, ...res.config }))
      }
      toast.success('آستانه‌های هشدار و ایمیل گزارش ذخیره شد.')
      onAfterMutation?.()
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات هشدار ناموفق بود.')
    } finally {
      setSavingAlerts(false)
    }
  }

  const handleRunDigest = async (sendEmail: boolean) => {
    setLoadingDigest(true)
    try {
      const data = await apiJson('/api/admin/security/digest/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sendEmail, email: alertsCfg.digestEmail || undefined }),
      })
      setDigestPreview(data)
      if (sendEmail) {
        if (data?.emailSent) toast.success(data.emailNote || 'ایمیل گزارش روزانه ارسال شد.')
        else toast.warning(data?.emailNote || 'ارسال ایمیل انجام نشد.')
      } else {
        toast.success('پیش‌نمایش گزارش و هشدارهای سامانه آماده شد.')
      }
    } catch (e: any) {
      toast.error(e.message || 'دریافت گزارش وضعیت ناموفق بود.')
    } finally {
      setLoadingDigest(false)
    }
  }

  const handleRevokeSession = async (session: ActiveSessionItem) => {
    const ok = await confirmAction(
      `نشست فعال کاربر «${session.userName}» قطع شود؟ کاربر مجبور به ورود مجدد خواهد شد.`,
      { title: 'قطع نشست فعال', confirmLabel: 'قطع نشست' }
    )
    if (!ok) return
    setBusyAction(session.sessionId)
    try {
      await apiJson(`/api/admin/security/sessions/${session.sessionId}`, { method: 'DELETE' })
      toast.success(`نشست ${session.userName} با موفقیت قطع شد.`)
      await load()
      onAfterMutation?.()
    } catch (e: any) {
      toast.error(e.message || 'قطع نشست ناموفق بود.')
    } finally {
      setBusyAction('')
    }
  }

  const handleRevokeAllOthers = async () => {
    const ok = await confirmAction(
      'همه نشست‌های فعال سایر کاربران و مدیران قطع شوند؟ تنها نشست فعلی شما باز می‌ماند.',
      { title: 'قطع همه نشست‌های دیگر', confirmLabel: 'بله، همه قطع شوند' }
    )
    if (!ok) return
    setBusyAction('revoke-all')
    try {
      const res = await apiJson('/api/admin/security/sessions/revoke-others', { method: 'POST' })
      toast.success(`${Number(res.revoked || 0).toLocaleString('fa-IR')} نشست فعال دیگر قطع شد.`)
      await load()
      onAfterMutation?.()
    } catch (e: any) {
      toast.error(e.message || 'خطا در قطع نشست‌ها')
    } finally {
      setBusyAction('')
    }
  }

  const handlePurgeRecycleBin = async () => {
    setBusyAction('purge-bin')
    try {
      const v = await apiJson('/api/admin/recycle-bin/purge', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'PURGE' }),
      })
      toast.success(`${Number(v.count || 0).toLocaleString('fa-IR')} مورد برای همیشه پاک شد.`)
      setConfirmPurgeBin(false)
      await load()
      onAfterMutation?.()
    } catch (e: any) {
      toast.error(e.message || 'تخلیه سطل بازیافت انجام نشد.')
    } finally {
      setBusyAction('')
    }
  }

  const handlePurgeQuestionTrash = async () => {
    setBusyAction('purge-questions')
    try {
      const v = await apiJson('/api/admin/questions/purge-trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'PURGE' }),
      })
      toast.success(
        `${Number(v.count || 0).toLocaleString('fa-IR')} سؤال حذف‌شده برای همیشه پاک‌سازی و پایگاه سؤال فشرده‌سازی شد.`
      )
      setConfirmPurgeQuestions(false)
      await load()
      onAfterMutation?.()
    } catch (e: any) {
      toast.error(e.message || 'پاک‌سازی سطل زباله بانک سؤال انجام نشد.')
    } finally {
      setBusyAction('')
    }
  }

  const diskPct = monitor?.disk?.total
    ? Math.min(100, Math.round((monitor.disk.used / monitor.disk.total) * 100))
    : 0
  const ramUsed = monitor?.memory ? Math.max(0, monitor.memory.total - monitor.memory.free) : 0
  const ramPct = monitor?.memory?.total ? Math.min(100, Math.round((ramUsed / monitor.memory.total) * 100)) : 0
  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length

  return (
    <div className="space-y-6" dir="rtl">
      {/* Live Server Hardware & Runtime Diagnostics */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <span>پایش لحظه‌ای سرور، منابع و سلامت زیرسیستم‌ها</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              وضعیت واقعی سخت‌افزار، پایگاه داده، فضای ذخیره‌سازی، پشتیبان‌گیری و سرویس‌های ارسال
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
            className="gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی زنده</span>
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        {!monitor && loading ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        ) : monitor ? (
          <>
            {/* 4-column telemetry grid */}
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {/* Disk */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-primary" />
                    دیسک سیستم
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {diskPct.toLocaleString('fa-IR')}٪
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      diskPct > 85 ? 'bg-rose-600' : diskPct > 70 ? 'bg-amber-500' : 'bg-primary'
                    }`}
                    style={{ width: `${diskPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums" dir="ltr">
                  {fmtBytes(monitor.disk.used)} / {fmtBytes(monitor.disk.total)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  آزاد داده: <span dir="ltr" className="font-mono">{fmtBytes(monitor.dataDisk.free)}</span>
                </p>
              </div>

              {/* Memory */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-primary" />
                    حافظه RAM و فرایند
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {ramPct.toLocaleString('fa-IR')}٪
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      ramPct > 85 ? 'bg-rose-600' : ramPct > 70 ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${ramPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums" dir="ltr">
                  RSS: {fmtBytes(monitor.memory.process)}
                  {monitor.memory.heapUsed ? ` · Heap: ${fmtBytes(monitor.memory.heapUsed)}` : ''}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums" dir="ltr">
                  Host: {fmtBytes(ramUsed)} / {fmtBytes(monitor.memory.total)}
                </p>
              </div>

              {/* Runtime & Load */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  زمان اجرا و بار پردازنده
                </p>
                <p className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {fmtUptime(monitor.uptime)}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums" dir="ltr">
                  Load: {monitor.load.map((v) => v.toFixed(2)).join(' / ')} ({monitor.cpuCores || 1} cores)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                  Node {monitor.nodeVersion || '—'} · {monitor.platform || ''}
                </p>
              </div>

              {/* Storage & Backups */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-primary" />
                  پایگاه داده و پشتیبان‌ها
                </p>
                <p className="text-[11px] text-slate-700 dark:text-slate-200 font-mono tabular-nums" dir="ltr">
                  db.json: {fmtBytes(monitor.storage?.dbBytes)} · SQLite: {fmtBytes(monitor.storage?.questionsSqliteBytes)}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  مخزن خصوصی خدمات:{' '}
                  <span className="font-mono tabular-nums" dir="ltr">
                    {monitor.storage?.serviceVaultFiles || 0} files ({fmtBytes(monitor.storage?.serviceVaultBytes)})
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  بکاپ کامل: {(monitor.storage?.backupsCount || 0).toLocaleString('fa-IR')} نسخه
                  {monitor.storage?.latestBackupAt
                    ? ` · آخرین: ${new Date(monitor.storage.latestBackupAt).toLocaleDateString('fa-IR')}`
                    : ''}
                </p>
              </div>
            </div>

            {/* Subsystems Readiness Strip */}
            {monitor.health && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">رمزنگاری پایگاه داده (AES-256)</span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      monitor.health.vaultEncrypted ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                    }`}
                  >
                    {monitor.health.vaultEncrypted ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                    {monitor.health.vaultEncrypted ? 'فعال' : 'غیرفعال'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">سرویس ایمیل (SMTP / API)</span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      monitor.health.smtpConfigured
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {monitor.health.smtpConfigured ? 'پیکربندی‌شده' : 'نیازمند تنظیم'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">پیامک (ملی‌پیامک)</span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      monitor.health.smsEnabled && monitor.health.smsConfigured
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {monitor.health.smsEnabled && monitor.health.smsConfigured
                      ? `فعال (${monitor.health.smsMode})`
                      : 'غیرفعال / نیازمند کلید'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">آمار امنیتی و داده</span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {monitor.health.activeSessions.toLocaleString('fa-IR')} نشست ·{' '}
                    {monitor.health.ipBansCount.toLocaleString('fa-IR')} IP مسدود
                  </span>
                </div>
              </div>
            )}

            {/* Quick Data Integrity Counters */}
            {monitor.health && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span>
                  کاربران: <strong className="text-slate-900 dark:text-white tabular-nums">{monitor.health.usersCount.toLocaleString('fa-IR')}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  سؤال‌های فعال بانک: <strong className="text-slate-900 dark:text-white tabular-nums">{monitor.health.questionCount.toLocaleString('fa-IR')}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  سطل زباله بانک سؤال: <strong className="text-slate-900 dark:text-white tabular-nums">{monitor.health.questionTrashCount.toLocaleString('fa-IR')}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  سطل بازیافت سامانه: <strong className="text-slate-900 dark:text-white tabular-nums">{monitor.health.recycleBinCount.toLocaleString('fa-IR')}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  آپلودهای عمومی: <strong className="text-slate-900 dark:text-white tabular-nums">{(monitor.storage?.uploadsFiles || 0).toLocaleString('fa-IR')}</strong> ({fmtBytes(monitor.storage?.uploadsBytes)})
                </span>
              </div>
            )}

            {/* Maintenance / Danger Controls */}
            {showDangerControls && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
                {!confirmPurgeBin ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmPurgeBin(true)}
                    className="gap-1.5 text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>تخلیه دائمی سطل بازیافت ({(monitor.health?.recycleBinCount || 0).toLocaleString('fa-IR')})</span>
                  </Button>
                ) : (
                  <div className="w-full rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                      <span>تخلیه سطل بازیافت همه رکوردهای حذف‌شده را برای همیشه پاک می‌کند و قابل بازگردانی نیست.</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyAction === 'purge-bin'}
                        onClick={handlePurgeRecycleBin}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        {busyAction === 'purge-bin' ? 'در حال پاک‌سازی...' : 'تأیید تخلیه دائمی'}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setConfirmPurgeBin(false)} className="text-xs">
                        انصراف
                      </Button>
                    </div>
                  </div>
                )}

                {!confirmPurgeQuestions ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmPurgeQuestions(true)}
                    className="gap-1.5 text-xs font-bold border-amber-200 text-amber-800 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300 dark:hover:bg-amber-950/30"
                  >
                    <Database className="h-3.5 w-3.5" />
                    <span>پاک‌سازی و فشرده‌سازی سطل زباله بانک سؤال ({(monitor.health?.questionTrashCount || 0).toLocaleString('fa-IR')})</span>
                  </Button>
                ) : (
                  <div className="w-full rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>سؤال‌های حذف‌شده در سطل زباله SQLite برای همیشه پاک و فایل پایگاه داده VACUUM می‌شود.</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyAction === 'purge-questions'}
                        onClick={handlePurgeQuestionTrash}
                        className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        {busyAction === 'purge-questions' ? 'در حال پاک‌سازی...' : 'تأیید پاک‌سازی SQLite'}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setConfirmPurgeQuestions(false)} className="text-xs">
                        انصراف
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* Active Sessions Monitor & Revocation */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>نشست‌های فعال سامانه ({sessions.length.toLocaleString('fa-IR')})</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              مشاهده کاربران و مدیران واردشده به سامانه و قطع فوری نشست‌های مشکوک
            </p>
          </div>
          {otherSessionsCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyAction === 'revoke-all'}
              onClick={handleRevokeAllOthers}
              className="gap-1.5 text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>قطع همه نشست‌های دیگر ({otherSessionsCount.toLocaleString('fa-IR')})</span>
            </Button>
          )}
        </div>

        {sessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            نشست فعالی ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="p-3 font-semibold">کاربر</th>
                  <th className="p-3 font-semibold">نقش</th>
                  <th className="p-3 font-semibold">نشانی IP</th>
                  <th className="p-3 font-semibold">شناسه نشست</th>
                  <th className="p-3 font-semibold">انقضا</th>
                  <th className="p-3 font-semibold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessions.map((s) => (
                  <tr key={s.sessionId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3">
                      <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{s.userName}</span>
                        {s.isCurrent && (
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            (نشست فعلی شما)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                        {s.userEmail}
                      </p>
                    </td>
                    <td className="p-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {roleLabel(s.role)}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap" dir="ltr">
                      {s.ip || '—'}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap" dir="ltr">
                      {s.sessionId}
                    </td>
                    <td className="p-3 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {new Date(s.expiresAt).toLocaleString('fa-IR')}
                    </td>
                    <td className="p-3 text-left whitespace-nowrap">
                      {s.isCurrent ? (
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Activity className="h-3 w-3 text-emerald-500" />
                          متصل
                        </span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyAction === s.sessionId}
                          onClick={() => void handleRevokeSession(s)}
                          className="h-8 text-[11px] font-bold border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                        >
                          قطع نشست
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showDangerControls && (
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          {/* Maintenance Mode Panel */}
          <form
            onSubmit={handleSaveMaintenance}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-amber-500" />
                  <span>حالت نگهداری سامانه (Maintenance Mode)</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  محدودسازی موقت دسترسی عمومی در زمان ارتقا، انتقال سرور یا تعمیرات اضطراری
                </p>
              </div>
              <span
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                  maint.enabled
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {maint.enabled ? 'حالت نگهداری فعال' : 'سرویس عادی فعال'}
              </span>
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={maint.enabled}
                onChange={(e) => setMaint((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="h-4 w-4 accent-amber-600"
              />
              <span>فعال‌سازی حالت نگهداری برای کاربران غیرمدیر</span>
            </label>

            <div className="space-y-1.5 text-xs">
              <label className="block font-bold text-slate-700 dark:text-slate-200">محدوده مسدودسازی</label>
              <select
                value={maint.scope}
                onChange={(e) =>
                  setMaint((prev) => ({
                    ...prev,
                    scope: e.target.value as 'all' | 'checkout' | 'exams',
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
              >
                <option value="all">کل وب‌سایت و مسیرهای کاربری (به‌جز ورود مدیران)</option>
                <option value="checkout">فقط پرداخت، ثبت‌نام دوره و درخواست خدمات</option>
                <option value="exams">فقط بخش آزمون‌ها و بانک سؤال</option>
              </select>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                پیام نمایشی به کاربران (حداقل ۱۰ کاراکتر)
              </label>
              <textarea
                rows={2}
                value={maint.message}
                onChange={(e) => setMaint((prev) => ({ ...prev, message: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs leading-5"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400">
                {maint.updatedAt
                  ? `آخرین تغییر: ${new Date(maint.updatedAt).toLocaleString('fa-IR')} (${maint.updatedBy || 'مدیر کل'})`
                  : 'مدیران کل و ادمین‌ها همواره دسترسی دارند.'}
              </span>
              <Button type="submit" size="sm" disabled={savingMaint} className="gap-1.5 text-xs font-bold">
                <Save className="h-3.5 w-3.5" />
                <span>{savingMaint ? 'در حال اعمال...' : 'ذخیره حالت نگهداری'}</span>
              </Button>
            </div>
          </form>

          {/* Alert Thresholds & Daily Digest */}
          <form
            onSubmit={handleSaveAlertsConfig}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <span>آستانه‌های هشدار و گزارش روزانه (Daily Digest)</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                تعریف مرز هشدار منابع سرور و صف‌های تأخیری با پیش‌نمایش و ارسال ایمیل مدیریتی
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="block font-semibold text-slate-600 dark:text-slate-300">آستانه دیسک (٪)</span>
                <input
                  type="number"
                  min={50}
                  max={99}
                  value={alertsCfg.diskPercentThreshold}
                  onChange={(e) =>
                    setAlertsCfg((prev) => ({ ...prev, diskPercentThreshold: Number(e.target.value) || 85 }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-semibold text-slate-600 dark:text-slate-300">آستانه رم (٪)</span>
                <input
                  type="number"
                  min={50}
                  max={99}
                  value={alertsCfg.ramPercentThreshold}
                  onChange={(e) =>
                    setAlertsCfg((prev) => ({ ...prev, ramPercentThreshold: Number(e.target.value) || 88 }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-semibold text-slate-600 dark:text-slate-300">خطای کلاینت / ۲۴س</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={alertsCfg.clientErrors24hThreshold}
                  onChange={(e) =>
                    setAlertsCfg((prev) => ({ ...prev, clientErrors24hThreshold: Number(e.target.value) || 25 }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-semibold text-slate-600 dark:text-slate-300">مهلت تأیید فیش (ساعت)</span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={alertsCfg.pendingReceiptsHoursThreshold}
                  onChange={(e) =>
                    setAlertsCfg((prev) => ({
                      ...prev,
                      pendingReceiptsHoursThreshold: Number(e.target.value) || 24,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-semibold text-slate-600 dark:text-slate-300">مهلت پاسخ تیکت (ساعت)</span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={alertsCfg.openTicketsHoursThreshold}
                  onChange={(e) =>
                    setAlertsCfg((prev) => ({
                      ...prev,
                      openTicketsHoursThreshold: Number(e.target.value) || 48,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="block font-semibold text-slate-600 dark:text-slate-300">ایمیل گزارش روزانه</span>
                <input
                  type="email"
                  dir="ltr"
                  placeholder="admin@bionovaac.ir"
                  value={alertsCfg.digestEmail}
                  onChange={(e) => setAlertsCfg((prev) => ({ ...prev, digestEmail: e.target.value }))}
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" size="sm" disabled={savingAlerts} className="gap-1.5 text-xs font-bold">
                <Save className="h-3.5 w-3.5" />
                <span>{savingAlerts ? 'در حال ذخیره...' : 'ذخیره آستانه‌ها'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingDigest}
                onClick={() => void handleRunDigest(false)}
                className="gap-1.5 text-xs font-semibold"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>پیش‌نمایش وضعیت و هشدارها</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingDigest}
                onClick={() => void handleRunDigest(true)}
                className="gap-1.5 text-xs font-semibold"
              >
                <Send className="h-3.5 w-3.5" />
                <span>ارسال آزمایشی ایمیل گزارش روزانه</span>
              </Button>
            </div>

            {digestPreview && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-800 dark:text-slate-100">
                  <span>خلاصه ۲۴ ساعت گذشته</span>
                  <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                    {new Date(digestPreview.generatedAt).toLocaleString('fa-IR')}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    درآمد ۲۴س:{' '}
                    <strong className="tabular-nums text-emerald-600 dark:text-emerald-400">
                      {Number(digestPreview.metrics?.revenue24hToman || 0).toLocaleString('fa-IR')} ت
                    </strong>
                  </div>
                  <div>
                    ثبت‌نام جدید:{' '}
                    <strong className="tabular-nums">
                      {Number(digestPreview.metrics?.newUsers24h || 0).toLocaleString('fa-IR')}
                    </strong>
                  </div>
                  <div>
                    فیش معوق:{' '}
                    <strong className="tabular-nums">
                      {Number(digestPreview.metrics?.overdueReceipts || 0).toLocaleString('fa-IR')}
                    </strong>
                  </div>
                  <div>
                    تیکت معوق:{' '}
                    <strong className="tabular-nums">
                      {Number(digestPreview.metrics?.overdueTickets || 0).toLocaleString('fa-IR')}
                    </strong>
                  </div>
                </div>
                {Array.isArray(digestPreview.alerts) && digestPreview.alerts.length > 0 ? (
                  <ul className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-800">
                    {digestPreview.alerts.map((al: any, i: number) => (
                      <li
                        key={i}
                        className={`text-[11px] font-semibold ${
                          al.level === 'critical'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        • {al.title}: {al.detail}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    هیچ هشداری بالای آستانه‌های تعریف‌شده مشاهده نشد.
                  </p>
                )}
                {digestPreview.emailNote && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{digestPreview.emailNote}</span>
                  </p>
                )}
              </div>
            )}
          </form>
        </div>
      )}

      {/* Client Runtime Errors Monitor */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Bug className="h-4 w-4 text-rose-500" />
              <span>خطاهای ثبت‌شده مرورگر کاربران ({clientErrors.length.toLocaleString('fa-IR')})</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              گزارش‌های خودکار ارسال‌شده از ErrorBoundary و خطاهای زمان اجرا جهت عیب‌یابی سریع
            </p>
          </div>
          <div className="flex items-center gap-2">
            {clientErrors.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  downloadSingleSheetExcel(
                    `bionova-client-errors-${new Date().toISOString().slice(0, 10)}.xls`,
                    'خطاهای کلاینت',
                    [
                      { key: 'lastSeenAt', header: 'آخرین رخداد', width: 150 },
                      { key: 'source', header: 'منبع', width: 120 },
                      { key: 'route', header: 'مسیر', width: 160 },
                      { key: 'occurrences', header: 'تکرار', width: 85, type: 'Number' },
                      { key: 'message', header: 'پیام خطا', width: 280 },
                    ],
                    clientErrors
                  )
                  toast.success('فایل اکسل خطاهای کلاینت دانلود شد.')
                }}
                className="gap-1.5 text-xs font-bold"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                خروجی اکسل
              </Button>
            )}
            {showDangerControls && clientErrors.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyAction === 'clear-errors'}
                onClick={async () => {
                  const ok = await confirmAction('تمام گزارش‌های خطای کلاینت پاک شوند؟', {
                    title: 'پاک‌سازی خطاهای کلاینت',
                    confirmLabel: 'پاک‌سازی',
                  })
                  if (!ok) return
                  setBusyAction('clear-errors')
                  try {
                    await apiJson('/api/admin/client-errors', { method: 'DELETE' })
                    toast.success('گزارش‌های خطای کلاینت پاک شدند.')
                    await load()
                  } catch (e: any) {
                    toast.error(e.message || 'پاک‌سازی ناموفق بود.')
                  } finally {
                    setBusyAction('')
                  }
                }}
                className="gap-1.5 text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                پاک‌سازی گزارش‌ها
              </Button>
            )}
          </div>
        </div>

        {clientErrors.length === 0 ? (
          <p className="py-5 text-center text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
            هیچ خطای زمان اجرا در سمت کاربران ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="p-3 font-semibold">پیام خطا</th>
                  <th className="p-3 font-semibold">مسیر</th>
                  <th className="p-3 font-semibold">منبع</th>
                  <th className="p-3 font-semibold">تکرار</th>
                  <th className="p-3 font-semibold">آخرین رخداد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {clientErrors.slice(0, 25).map((item: any) => (
                  <tr key={item.id || `${item.route}-${item.message}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 max-w-sm">
                      <p className="font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300 break-words" dir="ltr">
                        {item.message || 'Unknown error'}
                      </p>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap" dir="ltr">
                      {item.route || '/'}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono text-[11px]">
                      {item.source || 'runtime'}
                    </td>
                    <td className="p-3 font-bold tabular-nums text-slate-900 dark:text-white">
                      {Number(item.occurrences || 1).toLocaleString('fa-IR')}
                    </td>
                    <td className="p-3 tabular-nums text-slate-500 whitespace-nowrap">
                      {item.lastSeenAt ? new Date(item.lastSeenAt).toLocaleString('fa-IR') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Full Structured System & Security Logs Explorer */}
      <SystemLogsExplorer showDangerControls={showDangerControls} />
    </div>
  )
}
