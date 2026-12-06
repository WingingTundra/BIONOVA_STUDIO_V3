import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  Command,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Server,
  Terminal,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ADMIN_SCOPES,
  canAdmin,
  canOpenAdminTab,
  normalizeAdminTab,
  type AdminScope,
} from '@/lib/adminPermissions'
import { findAdminTabMeta, type AdminTab } from '@/lib/adminNavigation'
import { normalizeBankDetails } from '@/lib/bankDetails'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useContent } from '@/context/ContentContext'
import { AdminWorkspaceProvider, useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AdminMobileNav, AdminSidebar } from '@/components/admin/AdminNavigation'
import { OnlineAdminsPopover } from '@/components/admin/OnlineAdminsPopover'
import { AdminNotificationBell } from '@/components/admin/AdminNotificationBell'
import { AdminCommandPalette } from '@/components/admin/AdminCommandPalette'
import { Customer360Drawer } from '@/components/admin/Customer360Drawer'
import { BionovaLoader } from '@/components/BionovaLoader'
import {
  AdminDashboardOverview,
  type CommandCenterGroup,
} from '@/components/admin/AdminDashboardOverview'
import type { EventStudioSubTab } from '@/components/admin/EventCourseStudio'
import type { SiteCmsSubTab } from '@/components/admin/SiteContentManager'

const AnalyticsDashboard = lazy(() => import('@/components/admin/AnalyticsDashboard').then((m) => ({ default: m.AnalyticsDashboard })))
const EventCourseStudio = lazy(() => import('@/components/admin/EventCourseStudio').then((m) => ({ default: m.EventCourseStudio })))
const SiteContentManager = lazy(() => import('@/components/admin/SiteContentManager').then((m) => ({ default: m.SiteContentManager })))
const FinancialDepartment = lazy(() => import('@/components/admin/FinancialDepartment').then((m) => ({ default: m.FinancialDepartment })))
const AdminDepartmentsManager = lazy(() => import('@/components/admin/AdminDepartmentsManager').then((m) => ({ default: m.AdminDepartmentsManager })))
const SpecializedMajorsManager = lazy(() => import('@/components/admin/SpecializedMajorsManager').then((m) => ({ default: m.SpecializedMajorsManager })))
const NotificationManager = lazy(() => import('@/components/admin/ArchiveControls').then((m) => ({ default: m.NotificationManager })))
const RecycleBin = lazy(() => import('@/components/admin/ArchiveControls').then((m) => ({ default: m.RecycleBin })))
const ServicesCenterAdmin = lazy(() => import('@/components/admin/ServicesCenterAdmin').then((m) => ({ default: m.ServicesCenterAdmin })))
const EducationalProductsManager = lazy(() => import('@/components/admin/EducationalProductsManager').then((m) => ({ default: m.EducationalProductsManager })))
const AccountingPanel = lazy(() => import('@/components/admin/AccountingPanel').then((m) => ({ default: m.AccountingPanel })))
const NotesLibrary = lazy(() => import('@/components/admin/NotesLibrary').then((m) => ({ default: m.NotesLibrary })))
const ContactInbox = lazy(() => import('@/components/admin/ContactInbox').then((m) => ({ default: m.ContactInbox })))
const StorageManager = lazy(() => import('@/components/admin/StorageManager').then((m) => ({ default: m.StorageManager })))
const PodcastManager = lazy(() => import('@/components/admin/ContentLibraries').then((m) => ({ default: m.PodcastManager })))
const ResearchAlertManager = lazy(() => import('@/components/admin/ContentLibraries').then((m) => ({ default: m.ResearchAlertManager })))
const PaymentManagement = lazy(() => import('@/components/admin/PaymentManagement').then((m) => ({ default: m.PaymentManagement })))
const ReviewsManager = lazy(() => import('@/components/admin/ReviewsManager').then((m) => ({ default: m.ReviewsManager })))
const SocialLinksManager = lazy(() => import('@/components/admin/SocialLinksManager').then((m) => ({ default: m.SocialLinksManager })))
const AbandonedCheckoutsManager = lazy(() => import('@/components/admin/AbandonedCheckoutsManager').then((m) => ({ default: m.AbandonedCheckoutsManager })))
const AttendanceManager = lazy(() => import('@/components/admin/AttendanceManager').then((m) => ({ default: m.AttendanceManager })))
const CertificatesManager = lazy(() => import('@/components/admin/CertificatesManager').then((m) => ({ default: m.CertificatesManager })))
const TicketsManager = lazy(() => import('@/components/admin/TicketsManager').then((m) => ({ default: m.TicketsManager })))
const SmsMessagingManager = lazy(() => import('@/components/admin/SmsMessagingManager').then((m) => ({ default: m.SmsMessagingManager })))
const AdminChatWidget = lazy(() => import('@/components/admin/AdminChatWidget').then((m) => ({ default: m.AdminChatWidget })))
const UsersManager = lazy(() => import('@/components/admin/UsersManager').then((m) => ({ default: m.UsersManager })))
const PermissionsMatrixManager = lazy(() => import('@/components/admin/PermissionsMatrixManager').then((m) => ({ default: m.PermissionsMatrixManager })))
const DepartmentResourcesManager = lazy(() => import('@/components/admin/DepartmentResourcesManager').then((m) => ({ default: m.DepartmentResourcesManager })))
const AllOrdersManager = lazy(() => import('@/components/admin/AllOrdersManager').then((m) => ({ default: m.AllOrdersManager })))
const DiscountCodesManager = lazy(() => import('@/components/admin/DiscountCodesManager').then((m) => ({ default: m.DiscountCodesManager })))
const ServerControlPanel = lazy(() => import('@/components/admin/ServerControlPanel').then((m) => ({ default: m.ServerControlPanel })))
const EmailStatusCard = lazy(() => import('@/components/admin/EmailStatusCard').then((m) => ({ default: m.EmailStatusCard })))
const AdminSettings = lazy(() => import('@/components/admin/AdminSettings').then((m) => ({ default: m.AdminSettings })))
const AdminActivityLog = lazy(() => import('@/components/admin/AdminActivityLog').then((m) => ({ default: m.AdminActivityLog })))
const DataExportCenter = lazy(() => import('@/components/admin/DataExportCenter').then((m) => ({ default: m.DataExportCenter })))
const AdminQuestions = lazy(() => import('@/pages/AdminQuestions'))

const panelCard =
  'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6'

export default function Admin() {
  return (
    <AdminWorkspaceProvider>
      <AdminContent />
    </AdminWorkspaceProvider>
  )
}

function AdminContent() {
  const { user, authReady, refreshUser } = useAuth()
  const { content, reloadCms } = useContent()
  const { hasDirty, clearAllDirty } = useAdminWorkspace()
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    const visible = () => {
      if (!document.hidden) void refreshUser()
    }
    document.addEventListener('visibilitychange', visible)
    return () => document.removeEventListener('visibilitychange', visible)
  }, [user?.id, refreshUser])

  // Read-only UI simulator for Superadmin ("مشاهده در نقش ادمین")
  const [previewScope, setPreviewScope] = useState<'none' | AdminScope>('none')
  const effectiveUser = useMemo(() => {
    if (user?.role === 'superadmin' && previewScope !== 'none') {
      return {
        ...user,
        role: 'admin',
        adminPermissions: [previewScope],
      }
    }
    return user
  }, [user, previewScope])

  const rawTab = searchParams.get('tab')
  const normalizedTabState = useMemo(() => normalizeAdminTab(rawTab), [rawTab])
  const tab: AdminTab = canOpenAdminTab(effectiveUser, normalizedTabState.tab)
    ? (normalizedTabState.tab as AdminTab)
    : 'overview'

  const rawSubtab = searchParams.get('subtab') || normalizedTabState.subtab || ''
  const studioSubTab: EventStudioSubTab = (
    ['events', 'create', 'files', 'recordings', 'archives', 'questions'].includes(rawSubtab)
      ? rawSubtab
      : 'events'
  ) as EventStudioSubTab
  const cmsSubTab: SiteCmsSubTab = (
    ['home', 'brand', 'general', 'legal', 'team'].includes(rawSubtab) ? rawSubtab : 'home'
  ) as SiteCmsSubTab

  const activeRole: string = effectiveUser?.role === 'superadmin' ? 'superadmin' : 'admin'
  const activeMeta = useMemo(() => findAdminTabMeta(tab), [tab])

  const [financialSubTab, setFinancialSubTab] = useState<'accounting' | 'events_finance'>('accounting')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [pendingTabSwitch, setPendingTabSwitch] = useState<{ tab: AdminTab; subtab?: string } | null>(null)

  // Real data states
  const [metrics, setMetrics] = useState<any>(null)
  const [commandGroups, setCommandGroups] = useState<CommandCenterGroup[]>([])
  const [loadingOverview, setLoadingOverview] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [serverOrders, setServerOrders] = useState<any[]>([])
  const [apiKeys, setApiKeys] = useState<any[]>([])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Bot & API states
  const [leadSearch, setLeadSearch] = useState('')
  const [confirmRevokeKeyId, setConfirmRevokeKeyId] = useState<string | null>(null)
  const [newApiKeyForm, setNewApiKeyForm] = useState({ name: 'کلید ربات تلگرام', role: 'bot_sync' })
  const [generatedRawKey, setGeneratedRawKey] = useState<string | null>(null)
  const [testSimMessage, setTestSimMessage] = useState('سلام، مایل به ثبت نام در دوره سرچ پیشرفته هستم.')
  const [testSenderName, setTestSenderName] = useState('دکتر حسینی (کاربر تلگرام)')
  const [testResult, setTestResult] = useState<any>(null)
  const [testingWebhook, setTestingWebhook] = useState(false)

  // Bank details
  const [bankSettings, setBankSettings] = useState(normalizeBankDetails())

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Warn browser tab close if any subpanel registered dirty state
  useEffect(() => {
    if (!hasDirty()) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasDirty])

  const applyTabChange = useCallback(
    (nextTab: AdminTab | string, subtab?: string) => {
      const normalized = normalizeAdminTab(nextTab)
      const targetTab = (
        canOpenAdminTab(effectiveUser, normalized.tab) ? normalized.tab : 'overview'
      ) as AdminTab
      const targetSubtab = subtab || normalized.subtab
      setPendingTabSwitch(null)
      const nextParams: Record<string, string> = {}
      if (targetTab !== 'overview') nextParams.tab = targetTab
      if (targetSubtab) nextParams.subtab = targetSubtab
      setSearchParams(nextParams)
    },
    [setSearchParams, effectiveUser]
  )

  const handleSelectTab = useCallback(
    (nextTab: AdminTab, subtab?: string) => {
      const normalized = normalizeAdminTab(nextTab)
      const resolvedSub = subtab || normalized.subtab
      if (normalized.tab === tab && (!resolvedSub || resolvedSub === rawSubtab)) return
      if (hasDirty()) {
        setPendingTabSwitch({ tab: normalized.tab as AdminTab, subtab: resolvedSub })
        return
      }
      applyTabChange(normalized.tab as AdminTab, resolvedSub)
    },
    [tab, rawSubtab, hasDirty, applyTabChange]
  )

  // API fetchers
  const fetchOverview = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/overview')
      if (res.ok) setMetrics(await res.json())
    } catch {
      // handled gracefully by UI fallback
    }
  }, [])

  const fetchCommandCenter = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/command-center')
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) setCommandGroups(data)
      }
    } catch {
      // keep existing groups
    }
  }, [])

  const fetchOrders = useCallback(async () => {
    try {
      const res = await apiFetch('/api/orders')
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) setServerOrders(data)
      }
    } catch {
      // ignore
    }
  }, [])

  const fetchBankDetails = useCallback(async () => {
    try {
      const res = await apiFetch('/api/company/bank-details')
      if (res.ok) {
        const data = await res.json()
        if (data && data.cardNumber) setBankSettings(normalizeBankDetails(data))
      }
    } catch {
      // ignore
    }
  }, [])

  const fetchAudit = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/audit-logs')
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) setAuditLogs(data)
      }
    } catch {
      // ignore
    }
  }, [])

  const fetchKeys = useCallback(async () => {
    try {
      const res = await apiFetch('/api/bot/api-keys')
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) setApiKeys(data)
      }
    } catch {
      // ignore
    }
  }, [])

  const refreshWorkspace = useCallback(
    async (showToast = false) => {
      setRefreshing(true)
      try {
        const tasks: Promise<unknown>[] = [fetchOverview(), fetchCommandCenter(), fetchBankDetails(), fetchAudit()]
        if (canAdmin(user, 'finance')) tasks.push(fetchOrders())
        if (user?.role === 'superadmin') tasks.push(fetchKeys())
        if (showToast) tasks.push(refreshUser())
        await Promise.all(tasks)
        if (showToast) toast.success('اطلاعات پنل مدیریت به‌روزرسانی شد.')
      } finally {
        setLoadingOverview(false)
        setRefreshing(false)
      }
    },
    [fetchOverview, fetchCommandCenter, fetchBankDetails, fetchAudit, fetchOrders, fetchKeys, refreshUser, user]
  )

  useEffect(() => {
    if (!user || !['superadmin', 'admin'].includes(user.role)) return
    setLoadingOverview(true)
    void refreshWorkspace(false)
  }, [user?.id, JSON.stringify(user?.adminPermissions)])

  // Real pending counts for sidebar & mobile drawer badges
  const navBadges = useMemo<Partial<Record<AdminTab, number>>>(() => {
    const badges: Partial<Record<AdminTab, number>> = {}
    for (const group of commandGroups) {
      if (group.count > 0) {
        const mappedTab = normalizeAdminTab(group.tab).tab as AdminTab
        badges[mappedTab] = (badges[mappedTab] || 0) + group.count
      }
    }
    if (canAdmin(effectiveUser, 'finance')) {
      const pendingPayments = serverOrders.filter(
        (o) =>
          (o.receipt || o.trackingCode) &&
          (o.status === 'در انتظار تأیید رسید' || o.status === 'در حال بررسی')
      ).length
      if (pendingPayments > 0) badges.payments = pendingPayments

      const pendingOrders = serverOrders.filter((o) =>
        ['در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status)
      ).length
      if (pendingOrders > 0) badges.orders = pendingOrders
    }
    return badges
  }, [commandGroups, serverOrders, effectiveUser])

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase()
    if (!q) return content.telegramLeads
    return content.telegramLeads.filter((lead) =>
      [lead.name, lead.telegramUserId, lead.field, lead.phone, lead.email]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }, [content.telegramLeads, leadSearch])

  if (!authReady && !user) return <BionovaLoader />
  if (!user || !['superadmin', 'admin'].includes(user.role) || !effectiveUser) {
    return <Navigate to="/login" replace />
  }

  const handleVerifyReceipt = async (orderId: string, decision: 'approved' | 'rejected', reason?: string) => {
    try {
      const res = await apiFetch(`/api/orders/${orderId}/verify-receipt`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, rejectionReason: reason }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(
          decision === 'approved'
            ? 'فیش واریزی با موفقیت تأیید شد و اعلان به کاربر ارسال گردید.'
            : 'فیش واریزی رد شد و دلیل آن به کاربر ابلاغ گردید.'
        )
        void fetchOrders()
        void fetchOverview()
        void fetchCommandCenter()
        void fetchAudit()
      } else {
        toast.error(data.error || 'خطایی در تغییر وضعیت فیش رخ داد.')
      }
    } catch {
      toast.error('خطای شبکه در ارتباط با سرور')
    }
  }

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedKey(id)
    toast.success('در کلیپ‌بورد کپی شد.')
    setTimeout(() => setCopiedKey(null), 2500)
  }

  const handlePingWebhook = async () => {
    setTestingWebhook(true)
    try {
      const res = await apiFetch('/api/bot/ping', { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        toast.success(`پینگ موفقیت‌آمیز وب‌هوک (${data.latencyMs}ms) — بدون ایجاد داده تستی`)
      } else {
        toast.error('پاسخ ناموفق از سرور وب‌هوک')
      }
    } catch {
      toast.error('خطا در برقراری ارتباط با سرور وب‌هوک')
    } finally {
      setTestingWebhook(false)
    }
  }

  const handleDeleteLead = async (leadId: string) => {
    try {
      const res = await apiFetch(`/api/bot/leads/${leadId}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('سرنخ تلگرام حذف شد.')
        void fetchOverview()
        void reloadCms()
      } else {
        toast.error('خطا در حذف سرنخ')
      }
    } catch {
      toast.error('خطا در برقراری ارتباط با سرور')
    }
  }

  const handleTestWebhook = async () => {
    setTestingWebhook(true)
    try {
      const res = await apiFetch('/api/bot/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          simulatedMessage: testSimMessage,
          senderName: testSenderName,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setTestResult(data)
        toast.success(`وب‌هوک پاسخ داد (${data.latencyMs}ms)`)
        void fetchOverview()
        void reloadCms()
      }
    } catch {
      toast.error('خطا در اجرای تست وب‌هوک')
    } finally {
      setTestingWebhook(false)
    }
  }

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newApiKeyForm.name.trim()) return toast.error('عنوان کلید API را وارد کنید.')
    try {
      const res = await apiFetch('/api/bot/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newApiKeyForm),
      })
      if (res.ok) {
        const data = await res.json()
        setGeneratedRawKey(data.rawSecretKey)
        toast.success('کلید امنیتی جدید ایجاد شد.')
        void fetchKeys()
      } else {
        toast.error('ایجاد کلید انجام نشد.')
      }
    } catch {
      toast.error('خطا در تولید کلید')
    }
  }

  const handleRevokeApiKey = async (id: string) => {
    try {
      const res = await apiFetch(`/api/bot/api-keys/${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('کلید API ابطال شد.')
        setConfirmRevokeKeyId(null)
        void fetchKeys()
      } else {
        toast.error('ابطال کلید انجام نشد.')
      }
    } catch {
      toast.error('خطا در ابطال کلید')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-6 sm:py-8 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="container-x" dir="rtl">
        {/* Clean SaaS Workspace Top Bar (two clean stacked rows prevent H1 title squeeze on superadmin toolbar) */}
        <header className="mb-6 flex flex-col gap-3.5 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="min-w-0">
            <nav
              aria-label="مسیر فعلی"
              className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
            >
              <span>پنل مدیریت بایونوا</span>
              <span aria-hidden="true">/</span>
              <span>{activeMeta?.group.title || 'پیشخوان'}</span>
              {tab !== 'overview' && activeMeta?.item.label && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {activeMeta.item.label}
                  </span>
                </>
              )}
            </nav>

            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-navy dark:text-white truncate">
              {tab === 'overview'
                ? activeRole === 'superadmin'
                  ? 'پیشخوان مدیر کل'
                  : 'پیشخوان مدیریت'
                : activeMeta?.item.label || 'پنل مدیریت'}
            </h1>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{activeMeta?.item.description || 'مدیریت یکپارچه عملیات سامانه'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {user.name} ({activeRole === 'superadmin' ? 'مدیر کل' : 'ادمین'})
              </span>
              <span aria-hidden="true">·</span>
              <span>آینده‌سازان زیست‌پژوه</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPaletteOpen(true)}
              className="h-9 gap-1.5 text-xs font-semibold rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap shrink-0"
              title="جستجوی سراسری (Ctrl+K)"
            >
              <Command className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">جستجوی سریع</span>
              <kbd className="rounded bg-slate-100 dark:bg-slate-800 px-1 py-0.5 text-[10px] font-mono text-slate-500">
                Ctrl+K
              </kbd>
            </Button>

            <AdminNotificationBell
              user={effectiveUser}
              commandGroups={commandGroups}
              onSelectTab={handleSelectTab}
            />

            <OnlineAdminsPopover
              onOpenChat={
                canOpenAdminTab(effectiveUser, 'admin_chat')
                  ? () => handleSelectTab('admin_chat')
                  : undefined
              }
            />

            {user.role === 'superadmin' && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 h-9">
                <Eye className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <select
                  aria-label="مشاهده در نقش ادمین"
                  value={previewScope}
                  onChange={(e) => setPreviewScope(e.target.value as 'none' | AdminScope)}
                  className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="none">دید کامل مدیر کل</option>
                  {Object.entries(ADMIN_SCOPES).map(([scopeKey, scopeLabel]) => (
                    <option key={scopeKey} value={scopeKey}>
                      شبیه‌ساز: {scopeLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {canOpenAdminTab(effectiveUser, 'admin_chat') && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSelectTab('admin_chat')}
                className={`h-9 gap-1.5 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'admin_chat'
                    ? 'bg-sky-600 text-white hover:bg-sky-700'
                    : 'bg-primary text-white hover:bg-primary/90 shadow-xs'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>چت پرسنل</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void refreshWorkspace(true)}
              className="h-9 gap-1.5 text-xs font-semibold rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>تازه‌سازی</span>
            </Button>

            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 text-xs font-semibold rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <Link to="/dashboard">پنل کاربری</Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 text-xs font-semibold rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <Link to="/">مشاهده سایت</Link>
            </Button>
          </div>
        </header>

        {/* Read-only Role Simulator Banner for Superadmin */}
        {user.role === 'superadmin' && previewScope !== 'none' && (
          <div className="mb-5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200 font-bold">
              <Eye className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                حالت شبیه‌ساز رابط کاربری فعال است: پنل اکنون مطابق دسترسی‌های یک ادمین با حوزه «
                {ADMIN_SCOPES[previewScope]}» نمایش داده می‌شود.
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setPreviewScope('none')}
              className="h-8 bg-amber-600 text-white hover:bg-amber-700 text-xs font-bold"
            >
              بازگشت به دید مدیر کل
            </Button>
          </div>
        )}

        {/* Mobile / Tablet Navigation Bar + Drawer (< lg) */}
        <AdminMobileNav
          user={effectiveUser}
          activeTab={tab}
          onSelectTab={handleSelectTab}
          badges={navBadges}
          onOpenCommandPalette={() => setPaletteOpen(true)}
        />

        {/* Workspace Layout: Desktop Sticky Sidebar + Active Content Area */}
        <div className="grid gap-6 lg:grid-cols-[272px_1fr] items-start">
          <AdminSidebar
            user={effectiveUser}
            activeTab={tab}
            onSelectTab={handleSelectTab}
            badges={navBadges}
            onOpenCommandPalette={() => setPaletteOpen(true)}
          />

          <main className="min-w-0 space-y-6">
            {/* Unsaved-Change Protection Bar */}
            {pendingTabSwitch && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs"
              >
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    تغییرات ذخیره‌نشده‌ای در این فرم دارید. آیا می‌خواهید بدون ذخیره به بخش جدید بروید؟
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPendingTabSwitch(null)}
                    className="h-8 text-xs"
                  >
                    ماندن و ذخیره
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      clearAllDirty()
                      applyTabChange(pendingTabSwitch.tab, pendingTabSwitch.subtab)
                    }}
                    className="h-8 bg-amber-600 text-white hover:bg-amber-700 text-xs font-bold"
                  >
                    ترک بدون ذخیره
                  </Button>
                </div>
              </div>
            )}

            {/* 1. پیشخوان و تحلیل */}
            {tab === 'overview' && (
              <AdminDashboardOverview
                user={effectiveUser}
                metrics={metrics}
                commandGroups={commandGroups}
                loadingOverview={loadingOverview}
                courses={content.courses}
                orders={serverOrders}
                auditLogs={auditLogs}
                onSelectTab={handleSelectTab}
              />
            )}

            <Suspense
              fallback={
                <BionovaLoader
                  variant="panel"
                  label="در حال بارگذاری بخش مدیریت…"
                />
              }
            >
              {tab === 'analytics' && <AnalyticsDashboard />}
              {tab === 'audit_logs' && (
                <AdminActivityLog
                  initialLogs={auditLogs}
                  superadminOnlyDefault={false}
                />
              )}
              {tab === 'exports' && <DataExportCenter currentUser={effectiveUser} />}
              {tab === 'recycle_bin' && <RecycleBin />}

              {/* 2. رویدادها و خدمات */}
              {tab === 'events_mgmt' && (
                <EventCourseStudio
                  initialSubTab={studioSubTab}
                  courses={content.courses}
                  onRefresh={() => void refreshWorkspace(false)}
                />
              )}
              {tab === 'attendance' && <AttendanceManager />}
              {tab === 'certificates' && <CertificatesManager />}
              {tab === 'reviews' && <ReviewsManager />}
              {tab === 'services_center' && <ServicesCenterAdmin />}

              {/* 3. محتوا، دپارتمان‌ها و بانک سؤال */}
              {tab === 'dept_questions' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="flex items-center gap-2.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <BookOpen className="h-4 w-4 text-primary shrink-0" />
                      <span>بانک سؤالات تخصصی، بالینی و آزمون‌های دپارتمان‌های پزشکی و پرستاری</span>
                    </div>
                    <Button asChild size="sm" variant="outline" className="text-xs font-semibold gap-1.5 shrink-0">
                      <Link to="/admin/questions">
                        <span>نمای تمام‌صفحه بانک سؤال</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                  <AdminQuestions embedded={true} />
                </div>
              )}
              {tab === 'specialized_majors' && <SpecializedMajorsManager />}
              {tab === 'departments' && <AdminDepartmentsManager />}
              {tab === 'resources_mgmt' && <DepartmentResourcesManager />}
              {tab === 'notes' && <NotesLibrary />}
              {tab === 'products' && <EducationalProductsManager />}
              {tab === 'podcasts' && <PodcastManager />}
              {tab === 'media' && <ResearchAlertManager />}
              {tab === 'social' && <SocialLinksManager />}

              {/* 4. مالی و فروش */}
              {tab === 'payments' && canAdmin(effectiveUser, 'finance') && (
                <PaymentManagement
                  orders={serverOrders}
                  onRefresh={() => {
                    void fetchOrders()
                    void fetchOverview()
                    void fetchCommandCenter()
                    void fetchAudit()
                  }}
                  bankSettings={bankSettings}
                  canEditBank={effectiveUser.role === 'superadmin'}
                  onSaveBankSettings={async (newSettings) => {
                    if (activeRole !== 'superadmin') {
                      toast.error('تنها مدیر کل مجاز به ویرایش شماره کارت است.')
                      return
                    }
                    const res = await apiFetch('/api/company/bank-details', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(newSettings),
                    })
                    const data = await res.json()
                    if (!res.ok) throw new Error(data.error || 'ذخیره مشخصات کارت بانکی انجام نشد.')
                    setBankSettings(normalizeBankDetails(data.bankDetails))
                  }}
                  onVerifyReceipt={handleVerifyReceipt}
                />
              )}

              {tab === 'orders' && canAdmin(effectiveUser, 'finance') && (
                <div className="space-y-6">
                  <AllOrdersManager
                    orders={serverOrders}
                    onRefresh={() => {
                      void fetchOrders()
                      void fetchOverview()
                      void fetchCommandCenter()
                      void fetchAudit()
                    }}
                    onJumpToPayments={() => handleSelectTab('payments')}
                  />
                  <DiscountCodesManager />
                </div>
              )}

              {tab === 'financial' && canAdmin(effectiveUser, 'finance') && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFinancialSubTab('accounting')}
                        className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                          financialSubTab === 'accounting'
                            ? 'bg-navy text-white dark:bg-primary'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        دفتر اسناد و حسابداری
                      </button>
                      <button
                        type="button"
                        onClick={() => setFinancialSubTab('events_finance')}
                        className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                          financialSubTab === 'events_finance'
                            ? 'bg-navy text-white dark:bg-primary'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        مالی رویدادها و درآمد تفکیکی
                      </button>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSelectTab('payments')}
                      className="text-xs font-semibold"
                    >
                      بررسی رسیدها و تطبیق درگاه
                    </Button>
                  </div>

                  {financialSubTab === 'accounting' ? (
                    <AccountingPanel />
                  ) : (
                    <FinancialDepartment
                      onNavigateToPayments={() => handleSelectTab('payments')}
                      userRole={effectiveUser.role}
                    />
                  )}
                </div>
              )}

              {tab === 'abandoned' && canAdmin(effectiveUser, 'finance') && <AbandonedCheckoutsManager />}

              {/* 5. کاربران، پشتیبانی و ارتباطات */}
              {tab === 'users_mgmt' && effectiveUser.role === 'superadmin' && <UsersManager />}
              {tab === 'tickets' && (
                <div className="space-y-6">
                  <ContactInbox />
                  <TicketsManager />
                </div>
              )}
              {tab === 'sms_messaging' && (
                <div className="space-y-6">
                  <SmsMessagingManager
                    onOpenIntegrations={
                      effectiveUser.role === 'superadmin'
                        ? () => handleSelectTab('integrations')
                        : undefined
                    }
                  />
                  <NotificationManager />
                </div>
              )}
              {tab === 'admin_chat' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="flex items-center gap-2.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <MessageSquare className="h-4 w-4 text-primary shrink-0" />
                      <span>تالار گفت‌وگوی آنلاین و تبادل فایل پرسنل و کادر علمی بایونوا</span>
                    </div>
                    <Button asChild size="sm" variant="outline" className="text-xs font-semibold gap-1.5 shrink-0">
                      <Link to="/admin/chat">
                        <span>صفحه کامل گفت‌وگو</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                  <AdminChatWidget />
                </div>
              )}
              {tab === 'permissions_matrix' && <PermissionsMatrixManager />}

              {/* 6. کنترل‌پنل مدیر کل */}
              {tab === 'site_cms' && effectiveUser.role === 'superadmin' && (
                <SiteContentManager
                  initialSubTab={cmsSubTab}
                  onOpenTickets={() => handleSelectTab('tickets')}
                />
              )}

              {tab === 'integrations' && effectiveUser.role === 'superadmin' && (
                <AdminSettings onJumpToSmsCenter={() => handleSelectTab('sms_messaging')} />
              )}

              {tab === 'storage' && effectiveUser.role === 'superadmin' && <StorageManager />}

              {tab === 'security' && effectiveUser.role === 'superadmin' && (
                <div className="space-y-6">
                  <ServerControlPanel
                    showDangerControls={true}
                    onAfterMutation={() => {
                      void fetchOverview()
                      void fetchCommandCenter()
                      void fetchAudit()
                    }}
                  />

                  <div className="space-y-3">
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSelectTab('integrations')}
                        className="gap-1.5 text-xs font-bold bg-primary text-primary-foreground"
                      >
                        <span>پیکربندی درگاه پرداخت، API پیامک، SMTP و info@bionovaac.ir</span>
                      </Button>
                    </div>
                    <EmailStatusCard />
                  </div>

                  {/* Database Backup & SQL Export */}
                  <div className={panelCard}>
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                      <div>
                        <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                          <Download className="h-4 w-4 text-primary" />
                          <span>خروجی‌های پایگاه داده و نسخه پشتیبان</span>
                        </h2>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-5">
                          دانلود فایل اسکریپت ساختار SQL یا نسخه پشتیبان کامل JSON از پایگاه داده فعلی.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs font-semibold">
                          <a href="/api/admin/security/export-sql" download="bionova_schema_dump.sql">
                            <Download className="h-3.5 w-3.5" />
                            <span>دانلود اسکریپت SQL</span>
                          </a>
                        </Button>

                        <Button
                          asChild
                          size="sm"
                          className="gap-1.5 text-xs font-bold bg-navy dark:bg-primary text-white hover:bg-navy/90"
                        >
                          <a href="/api/admin/security/backup" download="bionova_database_backup.json">
                            <Download className="h-3.5 w-3.5" />
                            <span>دانلود پشتیبان JSON</span>
                          </a>
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Deployment Docs Accordion */}
                  <details className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-slate-900 dark:text-white">
                      <span className="flex items-center gap-2">
                        <Server className="h-4 w-4 text-primary" />
                        <span>مستندات استقرار سرور، Cloudflare WAF و کانفیگ Nginx</span>
                      </span>
                      <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
                    </summary>

                    <div className="mt-5 space-y-6 border-t border-slate-100 dark:border-slate-800 pt-5">
                      <div>
                        <h3 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                          <Globe className="h-4 w-4 text-primary" />
                          <span>راهنمای استقرار پشت کلودفلر (WAF و DNS)</span>
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-6">
                          تنظیمات پیشنهادی برای اتصال دامنه اختصاصی (<code className="font-mono text-primary">bionovaac.ir</code>) و محافظت از پنل مدیریت:
                        </p>

                        <div className="mt-4 grid gap-3 md:grid-cols-3 text-xs">
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                            <h4 className="font-bold text-slate-900 dark:text-white">۱. رکوردهای DNS</h4>
                            <p className="mt-1 text-slate-600 dark:text-slate-400 leading-5">
                              رکورد A به آی‌پی سرور و CNAME برای www با حالت Proxied روشن.
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                            <h4 className="font-bold text-slate-900 dark:text-white">۲. رمزنگاری SSL/TLS</h4>
                            <p className="mt-1 text-slate-600 dark:text-slate-400 leading-5">
                              قرار دادن حالت SSL/TLS روی <strong>Full (strict)</strong> برای امنیت کامل ترافیک.
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                            <h4 className="font-bold text-slate-900 dark:text-white">۳. محافظت مسیر مدیریت</h4>
                            <p className="mt-1 text-slate-600 dark:text-slate-400 leading-5">
                              تعریف Custom WAF Rule برای <code className="font-mono text-primary">/admin*</code> و اتصال به Zero Trust.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                              <Server className="h-4 w-4 text-primary" />
                              <span>کانفیگ Nginx اختصاصی (Real-IP و هدرهای امنیتی)</span>
                            </h3>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              مسیر پیشنهادی: <code className="font-mono">/etc/nginx/sites-available/bionova</code>
                            </p>
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              copyToClipboard(
                                `server {
    server_name bionovaac.ir www.bionovaac.ir;
    set_real_ip_from 173.245.48.0/20;
    set_real_ip_from 103.21.244.0/22;
    real_ip_header CF-Connecting-IP;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
}`,
                                'nginx-config'
                              )
                            }
                            className="gap-1.5 text-xs"
                          >
                            {copiedKey === 'nginx-config' ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>کپی کانفیگ Nginx</span>
                          </Button>
                        </div>

                        <div
                          className="mt-4 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-slate-200 overflow-x-auto"
                          dir="ltr"
                        >
                          <pre>{`server {
    server_name bionovaac.ir www.bionovaac.ir;

    # Cloudflare Real-IP Restoration
    set_real_ip_from 173.245.48.0/20;
    set_real_ip_from 103.21.244.0/22;
    set_real_ip_from 104.16.0.0/13;
    real_ip_header CF-Connecting-IP;

    # Hardening Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}`}</pre>
                        </div>
                      </div>
                    </div>
                  </details>

                  {/* Dedicated Superadmin & Security Audit Activity Log */}
                  <AdminActivityLog
                    initialLogs={auditLogs}
                    superadminOnlyDefault={false}
                  />
                </div>
              )}

              {tab === 'bot' && effectiveUser.role === 'superadmin' && (
                <div className="space-y-6">
                  {/* Bot Sync Status */}
                  <div className={panelCard}>
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                      <div>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          Endpoint: /api/bot/webhook
                        </p>
                        <h2 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                          یکپارچه‌سازی ربات تلگرام و API
                        </h2>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          دریافت خودکار سرنخ‌های ثبت‌نامی از ربات تلگرام و مدیریت کلیدهای احراز هویت وب‌سرویس.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handlePingWebhook}
                        disabled={testingWebhook}
                        className="gap-2 text-xs font-semibold shrink-0"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${testingWebhook ? 'animate-spin' : ''}`} />
                        <span>{testingWebhook ? 'در حال ارسال...' : 'تست پینگ وب‌هوک'}</span>
                      </Button>
                    </div>
                  </div>

                  {/* Webhook Simulator */}
                  <div className={panelCard}>
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-primary" />
                      <span>شبیه‌ساز پیام و تست وب‌هوک تلگرام</span>
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      یک پیام نمونه ارسال کنید تا پردازش و ثبت سرنخ در سرور را بررسی نمایید.
                    </p>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label className="text-xs">نام کاربر در تلگرام</Label>
                        <Input
                          className="mt-1.5 text-xs"
                          value={testSenderName}
                          onChange={(e) => setTestSenderName(e.target.value)}
                          placeholder="نام مخاطب"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">پیام یا درخواست ثبت‌نام</Label>
                        <Input
                          className="mt-1.5 text-xs"
                          value={testSimMessage}
                          onChange={(e) => setTestSimMessage(e.target.value)}
                          placeholder="متن پیام دریافتی از ربات"
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={handleTestWebhook}
                      disabled={testingWebhook}
                      className="mt-4 bg-navy dark:bg-primary text-white font-bold text-xs gap-1.5"
                    >
                      <span>شبیه‌سازی دریافت وب‌هوک</span>
                    </Button>

                    {testResult && (
                      <div
                        className="mt-4 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-emerald-400"
                        dir="ltr"
                      >
                        <div className="text-slate-400 mb-1">
                          // HTTP 200 OK — Latency: {testResult.latencyMs}ms
                        </div>
                        <pre className="overflow-x-auto">
                          {JSON.stringify(testResult.responsePayload, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>

                  {/* Telegram Inbound Leads Table */}
                  <div className={panelCard}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                      <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                        سرنخ‌های ورودی از ربات تلگرام ({filteredLeads.length.toLocaleString('fa-IR')})
                      </h3>
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="search"
                          value={leadSearch}
                          onChange={(e) => setLeadSearch(e.target.value)}
                          placeholder="جستجو در نام، شناسه یا تماس..."
                          className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-8 pe-3 text-xs"
                        />
                      </div>
                    </div>

                    {filteredLeads.length === 0 ? (
                      <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        {content.telegramLeads.length === 0
                          ? 'هنوز سرنخی از ربات تلگرام ثبت نشده است.'
                          : 'سرنخی مطابق با جستجو یافت نشد.'}
                      </p>
                    ) : (
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-right text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                              <th className="p-3 font-semibold">شناسه تلگرام</th>
                              <th className="p-3 font-semibold">نام و مشخصات</th>
                              <th className="p-3 font-semibold">رشته و مقطع</th>
                              <th className="p-3 font-semibold">ترم</th>
                              <th className="p-3 font-semibold">تماس</th>
                              <th className="p-3 font-semibold">زمان ثبت</th>
                              <th className="p-3 text-center font-semibold">عملیات</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredLeads.map((lead) => (
                              <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                <td className="p-3 font-mono text-primary font-semibold whitespace-nowrap">
                                  {lead.telegramUserId || lead.id}
                                </td>
                                <td className="p-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                  {lead.name}
                                </td>
                                <td className="p-3 text-slate-700 dark:text-slate-300">
                                  {lead.field} ({lead.education})
                                </td>
                                <td className="p-3 tabular-nums">{lead.semester}</td>
                                <td className="p-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap" dir="ltr">
                                  {lead.phone || lead.email}
                                </td>
                                <td className="p-3 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                  {new Date(lead.createdAt).toLocaleDateString('fa-IR')}
                                </td>
                                <td className="p-3 text-center">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDeleteLead(lead.id)}
                                    className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                    aria-label={`حذف سرنخ ${lead.name}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* API Keys Manager */}
                  <div className={panelCard}>
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                      کلیدهای API سرویس‌های خارجی و ربات
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      کلید تولیدشده را در هدر{' '}
                      <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">
                        Authorization: Bearer &lt;TOKEN&gt;
                      </code>{' '}
                      قرار دهید.
                    </p>

                    <form onSubmit={handleCreateApiKey} className="mt-4 flex flex-wrap gap-2">
                      <Input
                        placeholder="عنوان کلید (مثلاً: سرور ربات تلگرام)"
                        className="w-64 text-xs"
                        value={newApiKeyForm.name}
                        onChange={(e) => setNewApiKeyForm({ ...newApiKeyForm, name: e.target.value })}
                      />
                      <Button type="submit" className="bg-navy dark:bg-primary text-white font-bold text-xs gap-1.5">
                        <Plus className="h-4 w-4" />
                        <span>تولید کلید جدید</span>
                      </Button>
                    </form>

                    {generatedRawKey && (
                      <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs">
                        <p className="font-bold text-amber-900 dark:text-amber-200">
                          کلید تولیدشده (فقط یک‌بار نمایش داده می‌شود — آن را ذخیره کنید):
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 p-2.5 font-mono text-xs border border-slate-200 dark:border-slate-700">
                          <span className="truncate" dir="ltr">
                            {generatedRawKey}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => copyToClipboard(generatedRawKey, 'raw-key')}
                            className="h-7 gap-1 shrink-0"
                          >
                            <Copy className="h-3 w-3" />
                            <span>کپی</span>
                          </Button>
                        </div>
                      </div>
                    )}

                    {apiKeys.length === 0 ? (
                      <p className="mt-5 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        هنوز کلید API فعالی ثبت نشده است.
                      </p>
                    ) : (
                      <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                        {apiKeys.map((key) => (
                          <div
                            key={key.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                          >
                            <div>
                              <p className="font-bold text-slate-900 dark:text-white">{key.name}</p>
                              <p className="font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                                Prefix: {key.prefix}••••••••
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                آخرین استفاده: {key.lastUsedAt || '—'}
                              </span>
                              {confirmRevokeKeyId === key.id ? (
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => handleRevokeApiKey(key.id)}
                                    className="h-7 bg-rose-600 text-white hover:bg-rose-700 text-[11px] px-2.5"
                                  >
                                    تأیید ابطال
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setConfirmRevokeKeyId(null)}
                                    className="h-7 text-[11px] px-2"
                                  >
                                    انصراف
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setConfirmRevokeKeyId(key.id)}
                                  className="h-8 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                >
                                  ابطال
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Suspense>
          </main>
        </div>
      </div>

      {/* Global Search Command Palette (Ctrl+K) */}
      <AdminCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        user={effectiveUser}
        onSelectTab={handleSelectTab}
      />

      {/* Unified Customer 360° Drawer */}
      <Customer360Drawer />
    </div>
  )
}
