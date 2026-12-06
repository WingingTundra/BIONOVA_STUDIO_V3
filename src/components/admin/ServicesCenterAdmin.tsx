import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileCheck2,
  FileUp,
  FolderKanban,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  X,
  XCircle
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { CannedReplyPicker } from './CannedReplyPicker'
import { ServicesCenterModerationModule } from './ServicesCenterModerationModule'
import {
  ALLOWED_STATUS_TRANSITIONS,
  FINANCIAL_STATUS_LABELS,
  PRICING_MODEL_LABELS,
  REQUEST_STATUS_LABELS,
  SERVICE_CAPACITY_LABELS,
  SERVICE_PUBLISH_LABELS,
  formatDeliveryWindow,
  formatServicePriceDisplay,
  formatToman,
  type PricingModel,
  type ServiceCatalogItem,
  type ServiceCategory,
  type ServiceFormProfile,
  type ServicePublishStatus,
  type ServiceRequest,
  type ServiceRequestStatus
} from '@/lib/servicesCenter'

interface StaffMember {
  id: string
  name: string
  email: string
  role: string
}

interface AdminOverviewResponse {
  isManager: boolean
  canEditCatalog: boolean
  tariffValidUntil: string
  tariffPolicyNote: string
  categories: ServiceCategory[]
  services: ServiceCatalogItem[]
  requests: ServiceRequest[]
  staffList: StaffMember[]
  metrics: {
    totalRequests: number
    activeRequests: number
    overdueCount: number
    avgResponseHours: number | null
    collectedToman: number | null
    remainingToman: number | null
    publishedServices: number
    draftServices: number
    pausedServices: number
  }
  integrationsStatus: {
    inAppNotifications: boolean
    emailConfigured: boolean
    smsEnabled: boolean
    cardTransferActive: boolean
    onlineGatewayConfigured: boolean
  }
}

export function ServicesCenterAdmin() {
  const { openCustomer360 } = useAdminWorkspace()
  const [data, setData] = useState<AdminOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [subTab, setSubTab] = useState<'requests' | 'moderation' | 'catalog' | 'metrics'>('requests')

  // Request filters & selection
  const [reqSearch, setReqSearch] = useState('')
  const [reqStatusFilter, setReqStatusFilter] = useState<string>('all')
  const [selectedReqId, setSelectedReqId] = useState<string>('')

  // Request actions state
  const [statusNext, setStatusNext] = useState<ServiceRequestStatus | ''>('')
  const [statusNote, setStatusNote] = useState('')
  const [altServiceId, setAltServiceId] = useState('')
  const [clientDelayDays, setClientDelayDays] = useState('')
  const [assignSpecialistId, setAssignSpecialistId] = useState('')

  // Quote builder state
  const [showQuoteForm, setShowQuoteForm] = useState(false)
  const [quoteScope, setQuoteScope] = useState('')
  const [quoteBaseToman, setQuoteBaseToman] = useState('')
  const [quoteDiscountToman, setQuoteDiscountToman] = useState('0')
  const [quoteTimelineDays, setQuoteTimelineDays] = useState('5')
  const [quoteRevisions, setQuoteRevisions] = useState('2')
  const [quoteValidDays, setQuoteValidDays] = useState('7')
  const [quoteSplit, setQuoteSplit] = useState(false)
  const [quoteFirstPercent, setQuoteFirstPercent] = useState('50')
  const [quoteSupplemental, setQuoteSupplemental] = useState(false)
  const [quoteCancelTerms, setQuoteCancelTerms] = useState('')

  // Delivery & QA state
  const [deliverySummary, setDeliverySummary] = useState('')
  const [deliveryFileIds, setDeliveryFileIds] = useState<string[]>([])
  const [deliveryReleaseNow, setDeliveryReleaseNow] = useState(false)
  const [qaNotes, setQaNotes] = useState('')

  // Messaging state
  const [msgText, setMsgText] = useState('')
  const [msgVisibility, setMsgVisibility] = useState<'public' | 'internal'>('public')
  const [busy, setBusy] = useState(false)

  // Catalog settings & editor state
  const [tariffValidUntil, setTariffValidUntil] = useState('')
  const [tariffPolicyNote, setTariffPolicyNote] = useState('')
  const [catFilter, setCatFilter] = useState('all')
  const [serviceStatusFilter, setServiceStatusFilter] = useState<'all' | ServicePublishStatus>('all')
  const [editingService, setEditingService] = useState<Partial<ServiceCatalogItem> | null>(null)
  const [newCategoryTitle, setNewCategoryTitle] = useState('')
  const [newCategoryDesc, setNewCategoryDesc] = useState('')

  const loadOverview = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await apiFetch('/api/admin/services-center/overview')
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'دریافت اطلاعات مرکز خدمات ناموفق بود.')
      setData(body)
      setTariffValidUntil(body.tariffValidUntil || '')
      setTariffPolicyNote(body.tariffPolicyNote || '')
      if (!selectedReqId && body.requests?.length > 0) {
        setSelectedReqId(body.requests[0].id)
      }
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری مرکز خدمات.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void loadOverview()
  }, [])

  const requests = data?.requests || []
  const services = data?.services || []
  const categories = data?.categories || []

  const pendingModerationCount = useMemo(() => {
    let total = 0
    for (const r of requests) {
      const reqMod =
        r.moderationStatus ||
        (r.status === 'rejected'
          ? 'rejected'
          : r.status === 'needs_info' || r.status === 'revision_requested'
            ? 'revision_requested'
            : ['submitted', 'initial_review'].includes(r.status)
              ? 'pending'
              : 'approved')
      if (reqMod === 'pending') total += 1
      for (const f of r.files || []) {
        if (f.uploadedByRole === 'owner' && (!f.moderationStatus || f.moderationStatus === 'pending')) total += 1
      }
      for (const m of r.messages || []) {
        if (m.senderRole === 'client' && m.visibility === 'public' && (!m.moderationStatus || m.moderationStatus === 'pending')) {
          total += 1
        }
      }
    }
    return total
  }, [requests])

  const filteredRequests = useMemo(() => {
    const q = reqSearch.trim().toLowerCase()
    return requests.filter((r) => {
      if (reqStatusFilter !== 'all' && r.status !== reqStatusFilter) return false
      if (q) {
        const hay = [r.trackingCode, r.title, r.userName, r.userEmail, r.serviceTitleSnapshot]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [requests, reqSearch, reqStatusFilter])

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedReqId) || filteredRequests[0] || null,
    [requests, filteredRequests, selectedReqId]
  )

  useEffect(() => {
    if (selectedRequest) {
      setAssignSpecialistId(selectedRequest.assignedSpecialistId || '')
      setStatusNext('')
      setStatusNote('')
      setAltServiceId('')
      setDeliveryFileIds([])
    }
  }, [selectedRequest?.id])

  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      if (catFilter !== 'all' && s.categoryId !== catFilter) return false
      if (serviceStatusFilter !== 'all' && s.status !== serviceStatusFilter) return false
      return true
    })
  }, [services, catFilter, serviceStatusFilter])

  // --- Request Actions ---
  const handleAssignSpecialist = async () => {
    if (!selectedRequest) return
    setBusy(true)
    try {
      const res = await apiFetch(
        `/api/admin/services-center/requests/${encodeURIComponent(selectedRequest.id)}/assign`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ specialistId: assignSpecialistId || null })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'تخصیص کارشناس ناموفق بود.')
      toast.success('تخصیص کارشناس ذخیره شد.')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در تخصیص کارشناس.')
    } finally {
      setBusy(false)
    }
  }

  const handleStatusUpdate = async () => {
    if (!selectedRequest) return
    if (!statusNext && !clientDelayDays) {
      toast.error('وضعیت جدید یا روزهای تأخیر مشتری را مشخص کنید.')
      return
    }
    setBusy(true)
    try {
      const res = await apiFetch(
        `/api/admin/services-center/requests/${encodeURIComponent(selectedRequest.id)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: statusNext || undefined,
            note: statusNote.trim() || undefined,
            suggestedAlternativeServiceId: statusNext === 'rejected' && altServiceId ? altServiceId : undefined,
            addClientDelayDays: Number(clientDelayDays) > 0 ? Number(clientDelayDays) : undefined
          })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'تغییر وضعیت ناموفق بود.')
      toast.success('وضعیت پرونده به‌روزرسانی شد.')
      setStatusNext('')
      setStatusNote('')
      setClientDelayDays('')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در تغییر وضعیت.')
    } finally {
      setBusy(false)
    }
  }

  const handleSendQuote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRequest) return
    if (quoteScope.trim().length < 10) {
      toast.error('شرح دقیق دامنه پیشنهاد (حداقل ۱۰ کاراکتر) الزامی است.')
      return
    }
    setBusy(true)
    try {
      const res = await apiFetch(
        `/api/admin/services-center/requests/${encodeURIComponent(selectedRequest.id)}/quotes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scope: quoteScope.trim(),
            baseAmountToman: Number(quoteBaseToman) || 0,
            discountToman: Number(quoteDiscountToman) || 0,
            timelineDays: Number(quoteTimelineDays) || 5,
            revisionCount: Number(quoteRevisions) || 2,
            validDays: Number(quoteValidDays) || 7,
            splitPayment: quoteSplit,
            firstStagePercent: Number(quoteFirstPercent) || 50,
            isSupplementalScope: quoteSupplemental,
            cancellationTerms: quoteCancelTerms.trim() || undefined
          })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت پیشنهاد قیمت ناموفق بود.')
      toast.success('پیشنهاد قیمت رسمی برای مشتری ارسال شد.')
      setShowQuoteForm(false)
      setQuoteScope('')
      setQuoteBaseToman('')
      setQuoteDiscountToman('0')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در صدور پیشنهاد.')
    } finally {
      setBusy(false)
    }
  }

  const handleUploadDeliverableFile = async (file: File) => {
    if (!selectedRequest) return
    setBusy(true)
    try {
      const buf = await file.arrayBuffer()
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selectedRequest.id)}/files`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-file-name': encodeURIComponent(file.name),
            'x-file-purpose': 'deliverable'
          },
          body: buf
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'بارگذاری فایل ناموفق بود.')
      if (body.file?.id) {
        setDeliveryFileIds((prev) => [...prev, body.file.id])
      }
      toast.success(`فایل تحویلی «${file.name}» در مخزن خصوصی ثبت شد.`)
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری فایل.')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmitDelivery = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRequest || deliverySummary.trim().length < 5) {
      toast.error('شرح نسخه تحویلی الزامی است.')
      return
    }
    setBusy(true)
    try {
      const res = await apiFetch(
        `/api/admin/services-center/requests/${encodeURIComponent(selectedRequest.id)}/deliveries`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            summary: deliverySummary.trim(),
            fileIds: deliveryFileIds,
            releaseToClient: data?.isManager && deliveryReleaseNow
          })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت نسخه تحویلی ناموفق بود.')
      toast.success(
        deliveryReleaseNow
          ? 'نسخه تحویلی تأیید و برای مشتری منتشر شد.'
          : 'نسخه تحویلی برای بازبینی داخلی (QA) ثبت شد.'
      )
      setDeliverySummary('')
      setDeliveryFileIds([])
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت تحویل.')
    } finally {
      setBusy(false)
    }
  }

  const handleQaDecision = async (version: number, decision: 'approved' | 'needs_fix') => {
    if (!selectedRequest) return
    setBusy(true)
    try {
      const res = await apiFetch(
        `/api/admin/services-center/requests/${encodeURIComponent(selectedRequest.id)}/deliveries/${version}/qa`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision, qaNotes: qaNotes.trim() })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت نتیجه کنترل کیفیت ناموفق بود.')
      toast.success(
        decision === 'approved'
          ? 'کنترل کیفیت تأیید و خروجی برای مشتری آزاد شد.'
          : 'پرونده جهت اصلاح داخلی به کارشناس بازگردانده شد.'
      )
      setQaNotes('')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت نتیجه کنترل کیفیت.')
    } finally {
      setBusy(false)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRequest || !msgText.trim()) return
    setBusy(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selectedRequest.id)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: msgText.trim(), visibility: msgVisibility })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ارسال پیام ناموفق بود.')
      setMsgText('')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ارسال پیام.')
    } finally {
      setBusy(false)
    }
  }

  const handleDownloadFile = async (reqId: string, fileId: string, name: string) => {
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(reqId)}/files/${encodeURIComponent(fileId)}/download`
      )
      if (!res.ok) throw new Error('دریافت فایل مجاز نیست.')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در دانلود فایل.')
    }
  }

  // --- Catalog Management ---
  const handleSaveSettings = async () => {
    setBusy(true)
    try {
      const res = await apiFetch('/api/admin/services-center/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tariffValidUntil, tariffPolicyNote })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ذخیره تنظیمات تعرفه ناموفق بود.')
      toast.success('تنظیمات اعتبار جدول تعرفه ذخیره شد.')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ذخیره تنظیمات.')
    } finally {
      setBusy(false)
    }
  }

  const handleQuickServicePatch = async (service: ServiceCatalogItem, patch: Partial<ServiceCatalogItem>) => {
    setBusy(true)
    try {
      const res = await apiFetch('/api/admin/services-center/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...service, ...patch })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'به‌روزرسانی خدمت ناموفق بود.')
      toast.success(`وضعیت «${service.title}» ذخیره شد.`)
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در به‌روزرسانی خدمت.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveEditedService = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingService) return
    setBusy(true)
    try {
      const res = await apiFetch('/api/admin/services-center/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingService)
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ذخیره خدمت ناموفق بود.')
      toast.success('خدمت در کاتالوگ ذخیره شد.')
      setEditingService(null)
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ذخیره خدمت.')
    } finally {
      setBusy(false)
    }
  }

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newCategoryTitle.trim().length < 2) return
    setBusy(true)
    try {
      const res = await apiFetch('/api/admin/services-center/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newCategoryTitle.trim(),
          shortTitle: newCategoryTitle.trim().slice(0, 32),
          description: newCategoryDesc.trim(),
          published: true
        })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ایجاد دسته‌بندی ناموفق بود.')
      toast.success('دسته‌بندی جدید اضافه شد.')
      setNewCategoryTitle('')
      setNewCategoryDesc('')
      await loadOverview(true)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ایجاد دسته‌بندی.')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        در حال بارگذاری مدیریت مرکز خدمات بایونوا...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-700">
        دسترسی به اطلاعات مرکز خدمات برقرار نشد.
      </div>
    )
  }

  const allowedTransitions = selectedRequest
    ? ALLOWED_STATUS_TRANSITIONS[selectedRequest.status] || []
    : []

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header & Sub-Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-primary" />
            <span>
              {data.isManager
                ? 'مدیریت مرکز خدمات علمی، پژوهشی و دیجیتال'
                : 'میز کار کارشناس خدمات (پروژه‌های تخصیص‌یافته)'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {data.isManager
              ? 'بررسی پرونده‌ها، صدور پیشنهاد قیمت، تخصیص کارشناس، کنترل کیفیت داخلی و مدیریت جدول تعرفه‌ها'
              : 'مشاهده پروژه‌های تخصیص‌یافته به شما، فایل‌ها، یادداشت‌های داخلی و ثبت نسخه‌های تحویلی'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-1 bg-slate-50 dark:bg-slate-950 text-xs">
            <button
              type="button"
              onClick={() => setSubTab('requests')}
              className={`rounded-md px-3 py-1.5 font-bold whitespace-nowrap transition ${
                subTab === 'requests'
                  ? 'bg-navy text-white dark:bg-primary'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              پرونده‌ها ({requests.length.toLocaleString('fa-IR')})
            </button>
            {data.isManager && (
              <button
                type="button"
                onClick={() => setSubTab('moderation')}
                className={`rounded-md px-3 py-1.5 font-bold whitespace-nowrap transition ${
                  subTab === 'moderation'
                    ? 'bg-navy text-white dark:bg-primary'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                نظارت محتوا ({pendingModerationCount.toLocaleString('fa-IR')})
              </button>
            )}
            {data.canEditCatalog && (
              <button
                type="button"
                onClick={() => setSubTab('catalog')}
                className={`rounded-md px-3 py-1.5 font-bold whitespace-nowrap transition ${
                  subTab === 'catalog'
                    ? 'bg-navy text-white dark:bg-primary'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                کاتالوگ و تعرفه‌ها ({services.length.toLocaleString('fa-IR')})
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubTab('metrics')}
              className={`rounded-md px-3 py-1.5 font-bold whitespace-nowrap transition ${
                subTab === 'metrics'
                  ? 'bg-navy text-white dark:bg-primary'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              آمار و وضعیت سرویس‌ها
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={() => void loadOverview(false)} className="h-8 text-xs gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>بروزرسانی</span>
          </Button>
        </div>
      </div>

      {/* ADMIN-ONLY CONTENT MODERATION MODULE */}
      {subTab === 'moderation' && data.isManager && (
        <ServicesCenterModerationModule
          onOpenRequest={(reqId) => {
            setSelectedReqId(reqId)
            setSubTab('requests')
          }}
          onAfterModeration={() => void loadOverview(true)}
        />
      )}

      {/* SUB-TAB 1: REQUESTS & SPECIALIST WORKBENCH */}
      {subTab === 'requests' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Request Queue */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="p-3 border-b border-slate-100 dark:border-slate-800 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="search"
                  value={reqSearch}
                  onChange={(e) => setReqSearch(e.target.value)}
                  placeholder="کد رهگیری، نام مشتری یا عنوان..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 ps-8 pe-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <select
                value={reqStatusFilter}
                onChange={(e) => setReqStatusFilter(e.target.value)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">همه وضعیت‌ها ({requests.length.toLocaleString('fa-IR')})</option>
                {(Object.keys(REQUEST_STATUS_LABELS) as ServiceRequestStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {REQUEST_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            {filteredRequests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">پرونده‌ای با این فیلتر یافت نشد.</div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[75vh] overflow-y-auto">
                {filteredRequests.map((r) => {
                  const active = selectedRequest?.id === r.id
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedReqId(r.id)}
                        className={`w-full text-right p-3.5 transition ${
                          active
                            ? 'bg-primary/5 dark:bg-primary/10 border-r-2 border-primary'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-primary tabular-nums" dir="ltr">
                            {r.trackingCode}
                          </span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {REQUEST_STATUS_LABELS[r.status]}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-extrabold text-navy dark:text-white line-clamp-1">
                          {r.title}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{r.userName}</span>
                          <span className="truncate">
                            {r.assignedSpecialistName ? `کارشناس: ${r.assignedSpecialistName}` : 'تخصیص‌نشده'}
                          </span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Selected Request Detail */}
          <div className="lg:col-span-8 space-y-4">
            {!selectedRequest ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                یک پرونده را از ستون سمت راست انتخاب کنید.
              </div>
            ) : (
              <>
                {/* Header & Summary */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-primary tabular-nums" dir="ltr">
                          {selectedRequest.trackingCode}
                        </span>
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-bold">
                          {REQUEST_STATUS_LABELS[selectedRequest.status]}
                        </span>
                        <span className="rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-2 py-0.5 font-semibold">
                          مالی: {FINANCIAL_STATUS_LABELS[selectedRequest.financialStatus]}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-extrabold text-navy dark:text-white">
                        {selectedRequest.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1">
                        <span>خدمت: {selectedRequest.serviceTitleSnapshot} · مشتری:</span>
                        <button
                          type="button"
                          title="مشاهده پرونده ۳۶۰° مشتری"
                          onClick={() =>
                            openCustomer360({
                              id: selectedRequest.userId,
                              name: selectedRequest.userName,
                              email: selectedRequest.userEmail,
                              phone: selectedRequest.userPhone
                            })
                          }
                          className="font-bold text-primary hover:underline"
                        >
                          {selectedRequest.userName}
                        </button>
                        <span>({selectedRequest.userPhone || selectedRequest.userEmail})</span>
                      </p>
                    </div>
                    {selectedRequest.agreedAmountToman ? (
                      <div className="text-left">
                        <div className="text-[11px] text-slate-500">مبلغ توافقی قفل‌شده</div>
                        <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {formatToman(selectedRequest.agreedAmountToman)}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3.5 text-xs text-slate-700 dark:text-slate-300 leading-6 whitespace-pre-wrap">
                    {selectedRequest.description}
                  </div>

                  {/* Manager Controls: Assign Specialist + Status Transitions */}
                  <div className="grid gap-4 md:grid-cols-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    {data.isManager && (
                      <div className="space-y-2">
                        <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-primary" />
                          <span>تخصیص کارشناس مسئول</span>
                        </label>
                        <div className="flex gap-2">
                          <select
                            value={assignSpecialistId}
                            onChange={(e) => setAssignSpecialistId(e.target.value)}
                            className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="">تخصیص‌نشده</option>
                            {data.staffList.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.name} ({st.role === 'superadmin' ? 'مدیر کل' : 'کارشناس / ادمین'})
                              </option>
                            ))}
                          </select>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleAssignSpecialist()}
                            className="h-9 text-xs font-bold"
                          >
                            ثبت
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <label className="font-bold text-slate-700 dark:text-slate-300">تغییر وضعیت پرونده</label>
                      <div className="flex gap-2">
                        <select
                          value={statusNext}
                          onChange={(e) => setStatusNext(e.target.value as ServiceRequestStatus | '')}
                          className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="">انتخاب وضعیت جدید...</option>
                          {allowedTransitions
                            .filter((st) => data.isManager || ['in_progress', 'internal_qa'].includes(st))
                            .map((st) => (
                              <option key={st} value={st}>
                                {REQUEST_STATUS_LABELS[st]}
                              </option>
                            ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleStatusUpdate()}
                          className="h-9 text-xs font-bold bg-navy text-white dark:bg-primary"
                        >
                          اعمال
                        </Button>
                      </div>
                      <input
                        type="text"
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="توضیح تغییر وضعیت یا دلیل رد/توقف..."
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      {statusNext === 'rejected' && (
                        <select
                          value={altServiceId}
                          onChange={(e) => setAltServiceId(e.target.value)}
                          className="h-8 w-full rounded-lg border border-amber-300 bg-amber-50/50 px-2.5 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                        >
                          <option value="">پیشنهاد خدمت جایگزین اخلاقی (اختیاری)...</option>
                          {services
                            .filter((s) => s.status === 'published')
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.title}
                              </option>
                            ))}
                        </select>
                      )}
                      {data.isManager && (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={clientDelayDays}
                            onChange={(e) => setClientDelayDays(e.target.value)}
                            placeholder="ثبت روز تأخیر مشتری (تمدید موعد)"
                            className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Formal Quote Builder (Manager Only) */}
                {data.isManager && (
                  <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-extrabold text-navy dark:text-white">
                        پیشنهادهای قیمت ({(selectedRequest.quotes || []).length.toLocaleString('fa-IR')})
                      </h4>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setShowQuoteForm((v) => !v)
                          if (!quoteScope) {
                            setQuoteScope(
                              `اجرای «${selectedRequest.serviceTitleSnapshot}» مطابق شرح و فایل‌های پرونده ${selectedRequest.trackingCode}`
                            )
                          }
                          if (!quoteBaseToman && selectedRequest.initialEstimate?.estimatedMinToman) {
                            setQuoteBaseToman(String(selectedRequest.initialEstimate.estimatedMinToman))
                          }
                        }}
                        className="h-8 text-xs gap-1.5 font-bold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{showQuoteForm ? 'بستن فرم پیشنهاد' : 'صدور پیشنهاد جدید / تکمیلی'}</span>
                      </Button>
                    </div>

                    {showQuoteForm && (
                      <form
                        onSubmit={handleSendQuote}
                        className="grid gap-3 sm:grid-cols-3 rounded-xl bg-slate-50 dark:bg-slate-950 p-4 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <div className="sm:col-span-3">
                          <label className="block font-bold mb-1">شرح دقیق دامنه و خروجی‌های تعهدشده *</label>
                          <textarea
                            rows={2}
                            value={quoteScope}
                            onChange={(e) => setQuoteScope(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">مبلغ پایه (تومان) *</label>
                          <input
                            type="number"
                            min={0}
                            value={quoteBaseToman}
                            onChange={(e) => setQuoteBaseToman(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">تخفیف (تومان)</label>
                          <input
                            type="number"
                            min={0}
                            value={quoteDiscountToman}
                            onChange={(e) => setQuoteDiscountToman(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">مدت اجرا (روز کاری)</label>
                          <input
                            type="number"
                            min={1}
                            value={quoteTimelineDays}
                            onChange={(e) => setQuoteTimelineDays(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">تعداد اصلاحات مجاز</label>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={quoteRevisions}
                            onChange={(e) => setQuoteRevisions(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">اعتبار پیشنهاد (روز)</label>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={quoteValidDays}
                            onChange={(e) => setQuoteValidDays(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <div className="flex flex-col justify-center gap-1.5">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={quoteSplit}
                              onChange={(e) => setQuoteSplit(e.target.checked)}
                            />
                            <span className="font-bold">پرداخت دومرحله‌ای</span>
                          </label>
                          {quoteSplit && (
                            <input
                              type="number"
                              min={20}
                              max={80}
                              value={quoteFirstPercent}
                              onChange={(e) => setQuoteFirstPercent(e.target.value)}
                              placeholder="درصد پیش‌پرداخت (مثلاً 50)"
                              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                            />
                          )}
                        </div>
                        <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={quoteSupplemental}
                              onChange={(e) => setQuoteSupplemental(e.target.checked)}
                            />
                            <span>این پیشنهاد برای «افزایش دامنه تکمیلی» است</span>
                          </label>
                          <Button type="submit" size="sm" disabled={busy} className="h-9 px-5 font-bold bg-navy text-white dark:bg-primary">
                            ارسال رسمی پیشنهاد به مشتری
                          </Button>
                        </div>
                      </form>
                    )}

                    {(selectedRequest.quotes || []).length > 0 && (
                      <div className="space-y-2 text-xs">
                        {[...selectedRequest.quotes].reverse().map((q) => (
                          <div
                            key={q.version}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-extrabold text-navy dark:text-white">
                                نسخه {q.version.toLocaleString('fa-IR')} — {formatToman(q.netAmountToman)}
                              </span>
                              <span className="text-slate-500 ms-2">
                                ({q.timelineDays} روز کاری · وضعیت: {q.status})
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              {new Date(q.createdAt).toLocaleDateString('fa-IR')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Deliveries & Internal QA */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-emerald-600" />
                    <span>فایل‌ها، ثبت تحویل و کنترل کیفیت داخلی (QA)</span>
                  </h4>

                  {/* Existing Files */}
                  {(selectedRequest.files || []).length > 0 && (
                    <div className="space-y-1.5 text-xs">
                      <div className="font-bold text-slate-600 dark:text-slate-400">فایل‌های مخزن خصوصی پرونده:</div>
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {selectedRequest.files.map((f) => (
                          <li key={f.id} className="py-1.5 flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className="font-semibold">{f.originalName}</strong>{' '}
                              <span className="text-[11px] text-slate-400">({f.purpose})</span>
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleDownloadFile(selectedRequest.id, f.id, f.originalName)}
                              className="h-7 text-[11px] gap-1"
                            >
                              <Download className="h-3 w-3" />
                              <span>دانلود</span>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Existing Deliveries + QA Approval */}
                  {(selectedRequest.deliveries || []).map((del) => (
                    <div
                      key={del.version}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-navy dark:text-white">
                          نسخه تحویلی {del.version.toLocaleString('fa-IR')} ({del.qaStatus})
                        </span>
                        <span className="text-[11px] text-slate-500">توسط {del.deliveredByName}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{del.summary}</p>
                      {data.isManager && del.qaStatus === 'pending_qa' && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                          <input
                            type="text"
                            value={qaNotes}
                            onChange={(e) => setQaNotes(e.target.value)}
                            placeholder="یادداشت کنترل کیفیت (در صورت نیاز به اصلاح داخلی یا تأیید)..."
                            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleQaDecision(del.version, 'approved')}
                              className="h-8 gap-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>تأیید کیفیت و آزادسازی برای مشتری</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void handleQaDecision(del.version, 'needs_fix')}
                              className="h-8 gap-1 text-xs font-bold text-rose-600 border-rose-200"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>بازگشت برای اصلاح داخلی</span>
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Submit New Delivery */}
                  <form onSubmit={handleSubmitDelivery} className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-700 dark:text-slate-300">ثبت نسخه تحویلی جدید</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-primary font-bold hover:underline">
                        <FileUp className="h-3.5 w-3.5" />
                        <span>بارگذاری فایل خروجی</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (f) void handleUploadDeliverableFile(f)
                            e.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      value={deliverySummary}
                      onChange={(e) => setDeliverySummary(e.target.value)}
                      placeholder="شرح خروجی آماده‌شده در این نسخه..."
                      className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {data.isManager ? (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={deliveryReleaseNow}
                            onChange={(e) => setDeliveryReleaseNow(e.target.checked)}
                          />
                          <span>تأیید و تحویل مستقیم به مشتری (بدون توقف در QA)</span>
                        </label>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          نسخه پس از ثبت ابتدا به مرحله کنترل کیفیت داخلی (QA) ارسال می‌شود.
                        </span>
                      )}
                      <Button type="submit" size="sm" disabled={busy} className="h-8 px-4 text-xs font-bold bg-navy text-white dark:bg-primary">
                        ثبت نسخه تحویلی
                      </Button>
                    </div>
                  </form>
                </section>

                {/* Conversation & Internal Notes */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <span>گفت‌وگو با مشتری و یادداشت‌های داخلی تیم</span>
                  </h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {(selectedRequest.messages || []).map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-3 text-xs space-y-1 ${
                          m.visibility === 'internal'
                            ? 'bg-amber-50 border border-amber-200 text-amber-950 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-200'
                            : m.senderRole === 'client'
                              ? 'bg-slate-100 dark:bg-slate-800'
                              : 'bg-sky-50 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] opacity-80">
                          <span className="font-bold flex items-center gap-1">
                            {m.visibility === 'internal' && <Lock className="h-3 w-3" />}
                            {m.senderName} {m.visibility === 'internal' ? '(یادداشت محرمانه تیم)' : ''}
                          </span>
                          <span className="tabular-nums">
                            {new Date(m.createdAt).toLocaleString('fa-IR', {
                              dateStyle: 'short',
                              timeStyle: 'short'
                            })}
                          </span>
                        </div>
                        <p className="leading-5 whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendMessage} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CannedReplyPicker
                        category="service_center"
                        label="پاسخ آماده"
                        onInsert={(txt) => setMsgText((prev) => (prev ? `${prev} ${txt}` : txt))}
                      />
                      <span className="text-[11px] text-slate-400">قالب‌های پیام برای پاسخ سریع‌تر به متقاضیان</span>
                    </div>
                    <div className="flex gap-2">
                      <select
                        value={msgVisibility}
                        onChange={(e) => setMsgVisibility(e.target.value as 'public' | 'internal')}
                        className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="public">پاسخ قابل مشاهده برای مشتری</option>
                        <option value="internal">یادداشت داخلی (محرمانه پرسنل)</option>
                      </select>
                      <input
                        type="text"
                        value={msgText}
                        onChange={(e) => setMsgText(e.target.value)}
                        placeholder={msgVisibility === 'internal' ? 'یادداشت داخلی برای کارشناس/مدیر...' : 'پیام به مشتری...'}
                        className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <Button type="submit" size="sm" disabled={busy || !msgText.trim()} className="h-9 px-4 gap-1 text-xs font-bold">
                        <Send className="h-3.5 w-3.5" />
                        <span>ارسال</span>
                      </Button>
                    </div>
                  </form>
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CATALOG, CATEGORIES & TARIFF MANAGER */}
      {subTab === 'catalog' && data.canEditCatalog && (
        <div className="space-y-5">
          {/* Global Tariff Validity */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900 text-xs">
            <h3 className="text-sm font-extrabold text-navy dark:text-white">تنظیمات اعتبار جدول تعرفه‌ها</h3>
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-3">
                <label className="block font-bold mb-1">تاریخ اعتبار تعرفه</label>
                <input
                  type="text"
                  value={tariffValidUntil}
                  onChange={(e) => setTariffValidUntil(e.target.value)}
                  placeholder="مثلاً: 1405/06/31"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-7">
                <label className="block font-bold mb-1">توضیح شفاف سیاست قیمت‌گذاری در بالای جدول</label>
                <input
                  type="text"
                  value={tariffPolicyNote}
                  onChange={(e) => setTariffPolicyNote(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleSaveSettings()}
                  className="h-9 w-full gap-1.5 font-bold bg-navy text-white dark:bg-primary"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>ذخیره</span>
                </Button>
              </div>
            </div>
          </section>

          {/* Add New Category */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900 text-xs">
            <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <span>دسته‌بندی‌های خدمات ({categories.length.toLocaleString('fa-IR')})</span>
            </h3>
            <form onSubmit={handleAddCategory} className="grid gap-2 md:grid-cols-12">
              <input
                type="text"
                value={newCategoryTitle}
                onChange={(e) => setNewCategoryTitle(e.target.value)}
                placeholder="عنوان دسته جدید..."
                className="md:col-span-4 h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={newCategoryDesc}
                onChange={(e) => setNewCategoryDesc(e.target.value)}
                placeholder="توضیح کوتاه دسته..."
                className="md:col-span-6 h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
              <Button type="submit" size="sm" disabled={busy} className="md:col-span-2 h-9 font-bold">
                افزودن دسته
              </Button>
            </form>
          </section>

          {/* Services Table + Editor */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">همه دسته‌ها</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
                <select
                  value={serviceStatusFilter}
                  onChange={(e) => setServiceStatusFilter(e.target.value as any)}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">همه وضعیت‌های انتشار</option>
                  <option value="published">منتشرشده</option>
                  <option value="draft">پیش‌نویس (منتظر تأیید مدیر)</option>
                  <option value="paused">متوقف موقت</option>
                </select>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setEditingService({
                    categoryId: categories[0]?.id || 'research_advisory',
                    title: '',
                    shortScope: '',
                    formProfile: 'research',
                    status: 'draft',
                    capacityStatus: 'open',
                    pricingModel: 'quote_required',
                    unitLabel: 'پروژه',
                    estimatedDaysMin: 3,
                    estimatedDaysMax: 7,
                    revisionCount: 2,
                    rushAvailable: true,
                    publishHourlyRate: false
                  })
                }
                className="h-9 gap-1.5 text-xs font-bold bg-navy text-white dark:bg-primary"
              >
                <Plus className="h-4 w-4" />
                <span>افزودن خدمت جدید</span>
              </Button>
            </div>

            {editingService && (
              <form
                onSubmit={handleSaveEditedService}
                className="p-5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-navy dark:text-white">
                    {editingService.id ? `ویرایش خدمت (${editingService.id})` : 'تعریف خدمت جدید در کاتالوگ'}
                  </span>
                  <button type="button" onClick={() => setEditingService(null)} aria-label="بستن">
                    <X className="h-4 w-4 text-slate-400" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">عنوان خدمت *</label>
                    <input
                      type="text"
                      required
                      value={editingService.title || ''}
                      onChange={(e) => setEditingService((p) => ({ ...p, title: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">دسته‌بندی *</label>
                    <select
                      value={editingService.categoryId || ''}
                      onChange={(e) => setEditingService((p) => ({ ...p, categoryId: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">پروفایل فرم سفارش</label>
                    <select
                      value={editingService.formProfile || 'research'}
                      onChange={(e) =>
                        setEditingService((p) => ({ ...p, formProfile: e.target.value as ServiceFormProfile }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="research">پژوهش و مشاوره</option>
                      <option value="statistics">آمار و تحلیل داده</option>
                      <option value="translation">ترجمه و زبان</option>
                      <option value="design">طراحی علمی و گرافیک</option>
                      <option value="web">وب‌سایت و نرم‌افزار</option>
                      <option value="automation">Python و اتوماسیون</option>
                      <option value="education">آموزش و سازمانی</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">مدل قیمت‌گذاری</label>
                    <select
                      value={editingService.pricingModel || 'quote_required'}
                      onChange={(e) =>
                        setEditingService((p) => ({ ...p, pricingModel: e.target.value as PricingModel }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    >
                      {(Object.keys(PRICING_MODEL_LABELS) as PricingModel[]).map((m) => (
                        <option key={m} value={m}>{PRICING_MODEL_LABELS[m]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">وضعیت انتشار</label>
                    <select
                      value={editingService.status || 'draft'}
                      onChange={(e) =>
                        setEditingService((p) => ({ ...p, status: e.target.value as ServicePublishStatus }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="published">منتشرشده (عمومی)</option>
                      <option value="draft">پیش‌نویس (مخفی از عموم)</option>
                      <option value="paused">متوقف موقت</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">تعرفه پایه (تومان)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingService.basePriceToman ?? ''}
                      onChange={(e) =>
                        setEditingService((p) => ({
                          ...p,
                          basePriceToman: e.target.value === '' ? null : Number(e.target.value)
                        }))
                      }
                      placeholder="خالی = نیازمند برآورد"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">سقف بازه (فقط مدل بازه‌ای)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingService.maxPriceToman ?? ''}
                      onChange={(e) =>
                        setEditingService((p) => ({
                          ...p,
                          maxPriceToman: e.target.value === '' ? null : Number(e.target.value)
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">نرخ ساعتی داخلی (محرمانه، تومان)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingService.internalHourlyRateToman ?? ''}
                      onChange={(e) =>
                        setEditingService((p) => ({
                          ...p,
                          internalHourlyRateToman: e.target.value === '' ? undefined : Number(e.target.value)
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">واحد محاسبه</label>
                    <input
                      type="text"
                      value={editingService.unitLabel || ''}
                      onChange={(e) => setEditingService((p) => ({ ...p, unitLabel: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">حداقل روز کاری</label>
                    <input
                      type="number"
                      min={1}
                      value={editingService.estimatedDaysMin ?? 3}
                      onChange={(e) =>
                        setEditingService((p) => ({ ...p, estimatedDaysMin: Number(e.target.value) || 1 }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">حداکثر روز کاری</label>
                    <input
                      type="number"
                      min={1}
                      value={editingService.estimatedDaysMax ?? 7}
                      onChange={(e) =>
                        setEditingService((p) => ({ ...p, estimatedDaysMax: Number(e.target.value) || 1 }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-bold mb-1">توضیح کوتاه دامنه و خروجی</label>
                    <input
                      type="text"
                      value={editingService.shortScope || ''}
                      onChange={(e) => setEditingService((p) => ({ ...p, shortScope: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500">
                    تغییر تعرفه عمومی نسخه قیمت را افزایش می‌دهد و هیچ تغییری در مبلغ سفارش‌های قبلاً تأییدشده ایجاد نمی‌کند.
                  </span>
                  <Button type="submit" size="sm" disabled={busy} className="h-9 px-5 font-bold bg-navy text-white dark:bg-primary">
                    ذخیره خدمت در کاتالوگ
                  </Button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-3 px-4 font-bold">خدمت</th>
                    <th className="py-3 px-4 font-bold">تعرفه عمومی</th>
                    <th className="py-3 px-4 font-bold">ساعتی داخلی</th>
                    <th className="py-3 px-4 font-bold">زمان تحویل</th>
                    <th className="py-3 px-4 font-bold">وضعیت / ظرفیت</th>
                    <th className="py-3 px-4 font-bold text-left">اقدام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredServices.map((srv) => (
                    <tr key={srv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-bold text-navy dark:text-white">{srv.title}</div>
                        <div className="text-[11px] text-slate-500">
                          نسخه تعرفه {srv.priceVersion.toLocaleString('fa-IR')}
                          {srv.fromInitialTariffSheet ? ' · جدول تعرفه اولیه' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums">{formatServicePriceDisplay(srv)}</td>
                      <td className="py-3 px-4 tabular-nums text-slate-500">
                        {srv.internalHourlyRateToman ? formatToman(srv.internalHourlyRateToman) : '—'}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        {formatDeliveryWindow(srv.estimatedDaysMin, srv.estimatedDaysMax)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          <select
                            aria-label="وضعیت انتشار"
                            value={srv.status}
                            onChange={(e) =>
                              void handleQuickServicePatch(srv, {
                                status: e.target.value as ServicePublishStatus
                              })
                            }
                            className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="published">{SERVICE_PUBLISH_LABELS.published}</option>
                            <option value="draft">پیش‌نویس</option>
                            <option value="paused">{SERVICE_PUBLISH_LABELS.paused}</option>
                          </select>
                          <select
                            aria-label="ظرفیت پذیرش"
                            value={srv.capacityStatus}
                            onChange={(e) =>
                              void handleQuickServicePatch(srv, {
                                capacityStatus: e.target.value as ServiceCatalogItem['capacityStatus']
                              })
                            }
                            className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="open">{SERVICE_CAPACITY_LABELS.open}</option>
                            <option value="limited">{SERVICE_CAPACITY_LABELS.limited}</option>
                            <option value="paused">{SERVICE_CAPACITY_LABELS.paused}</option>
                          </select>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-left">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingService(srv)}
                          className="h-7 text-[11px] gap-1"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>ویرایش</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 3: REAL METRICS & INTEGRATION READINESS */}
      {subTab === 'metrics' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'کل پرونده‌ها',
                value: data.metrics.totalRequests.toLocaleString('fa-IR'),
                sub: `${data.metrics.activeRequests.toLocaleString('fa-IR')} پرونده فعال`
              },
              {
                label: 'پروژه‌های دارای تأخیر',
                value: data.metrics.overdueCount.toLocaleString('fa-IR'),
                sub: 'نیازمند پیگیری زمان‌بندی'
              },
              {
                label: 'میانگین زمان اولین پاسخ',
                value:
                  data.metrics.avgResponseHours !== null
                    ? `${data.metrics.avgResponseHours.toLocaleString('fa-IR')} ساعت`
                    : 'داده کافی نیست',
                sub: 'محاسبه واقعی از رویدادها'
              },
              {
                label: 'وضعیت کاتالوگ خدمات',
                value: `${data.metrics.publishedServices.toLocaleString('fa-IR')} منتشرشده`,
                sub: `${data.metrics.draftServices.toLocaleString('fa-IR')} پیش‌نویس · ${data.metrics.pausedServices.toLocaleString('fa-IR')} متوقف`
              }
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="text-xs text-slate-500">{card.label}</div>
                <div className="mt-1.5 text-xl font-extrabold text-navy dark:text-white tabular-nums">
                  {card.value}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">{card.sub}</div>
              </div>
            ))}
          </div>

          {data.metrics.collectedToman !== null && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  درآمد وصول‌شده تاییدشده (تومان)
                </div>
                <div className="mt-1 text-xl font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums">
                  {formatToman(data.metrics.collectedToman)}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900 dark:bg-amber-950/20">
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  مانده مراحل پرداخت پرونده‌های تأییدشده
                </div>
                <div className="mt-1 text-xl font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
                  {formatToman(data.metrics.remainingToman)}
                </div>
              </div>
            </div>
          )}

          {/* Honest Integration Status Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <span>وضعیت واقعی سرویس‌های یکپارچه (بدون ادعای نمایشی)</span>
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {[
                {
                  name: 'اعلان‌های درون‌برنامه‌ای بایونوا',
                  active: data.integrationsStatus.inAppNotifications,
                  detail: 'فعال — ثبت خودکار اعلان برای مشتری، کارشناس و مدیران'
                },
                {
                  name: 'پرداخت کارت‌به‌کارت و تأیید رسید در پنل مالی',
                  active: data.integrationsStatus.cardTransferActive,
                  detail: 'فعال — همگام‌سازی خودکار با بخش پرداخت‌ها و سفارش‌ها (db.orders)'
                },
                {
                  name: 'ارسال ایمیل تراکنشی (SMTP / API)',
                  active: data.integrationsStatus.emailConfigured,
                  detail: data.integrationsStatus.emailConfigured
                    ? 'پیکربندی شده در متغیرهای محیطی'
                    : 'غیرفعال — نیازمند تنظیم SMTP_HOST/SMTP_USER/SMTP_PASSWORD یا EMAIL_API_URL در .env سرور'
                },
                {
                  name: 'ارسال پیامک ملی‌پیامک (MeliPayamak)',
                  active: data.integrationsStatus.smsEnabled,
                  detail: data.integrationsStatus.smsEnabled
                    ? 'فعال در متغیرهای محیطی'
                    : 'غیرفعال — نیازمند SMS_ENABLED=true و کلید MELIPAYAMAK_API_KEY در .env سرور'
                },
                {
                  name: 'درگاه پرداخت آنلاین (PSP)',
                  active: data.integrationsStatus.onlineGatewayConfigured,
                  detail: data.integrationsStatus.onlineGatewayConfigured
                    ? 'شناسه پذیرنده تنظیم شده است'
                    : 'غیرفعال — تا زمان دریافت پذیرندگی شاپرک، پرداخت از مسیر کارت‌به‌کارت انجام می‌شود'
                }
              ].map((item) => (
                <div key={item.name} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{item.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{item.detail}</div>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                      item.active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {item.active ? 'فعال' : 'نیازمند پیکربندی'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
