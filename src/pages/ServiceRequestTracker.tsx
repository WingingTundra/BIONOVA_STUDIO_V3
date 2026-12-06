import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  FileUp,
  FolderKanban,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
  Zap
} from 'lucide-react'
import { toast } from 'sonner'
import { BionovaLoader } from '@/components/BionovaLoader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { apiFetch, apiJson } from '@/lib/api'
import {
  FINANCIAL_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
  formatToman,
  type ServiceRequest
} from '@/lib/servicesCenter'
import {
  DEFAULT_TAX_RATE_PERCENT,
  calculateTaxBreakdown,
  extractOrderTaxBreakdown,
  normalizeTaxRatePercent,
} from '@/lib/tax'

interface LinkedOrderSummary {
  id: string
  status: string
  amountRial: number
  amountToman: number
  subtotalBeforeTaxToman?: number
  taxRatePercent?: number
  taxAmountToman?: number
  quoteVersion: number
  milestoneIndex: number
  trackingCode: string
  createdAt: string
  verifiedAt?: string | null
  rejectionReason?: string | null
}

interface BankDetails {
  cardNumber?: string
  cardHolder?: string
  bankName?: string
  sheba?: string
}

const STEPPER_ORDER: Array<{ key: string; label: string }> = [
  { key: 'submitted', label: 'ثبت درخواست' },
  { key: 'review', label: 'بررسی کارشناسی' },
  { key: 'quote', label: 'پیشنهاد قیمت' },
  { key: 'in_progress', label: 'در حال اجرا' },
  { key: 'delivered', label: 'تحویل و اصلاحات' },
  { key: 'completed', label: 'تکمیل‌شده' }
]

function stepIndexForStatus(status: ServiceRequest['status']): number {
  if (status === 'draft' || status === 'submitted') return 0
  if (['initial_review', 'needs_info', 'expert_review'].includes(status)) return 1
  if (['quote_sent', 'quote_accepted'].includes(status)) return 2
  if (['in_progress', 'internal_qa', 'paused'].includes(status)) return 3
  if (['delivered', 'revision_requested'].includes(status)) return 4
  if (status === 'completed') return 5
  return 0
}

function statusBadgeStyle(status: ServiceRequest['status']) {
  if (status === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
  if (['rejected', 'cancelled', 'disputed'].includes(status)) return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
  if (['quote_sent', 'needs_info', 'revision_requested', 'paused'].includes(status)) return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
  return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900'
}

export default function ServiceRequestTracker() {
  const { user, authReady } = useAuth()
  const { requestId } = useParams<{ requestId?: string }>()
  const navigate = useNavigate()

  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [selected, setSelected] = useState<ServiceRequest | null>(null)
  const [linkedOrders, setLinkedOrders] = useState<LinkedOrderSummary[]>([])
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Interactive form states
  const [quoteRejectNote, setQuoteRejectNote] = useState('')
  const [receiptMilestoneIdx, setReceiptMilestoneIdx] = useState<number>(0)
  const [receiptTrackingCode, setReceiptTrackingCode] = useState('')
  const [receiptCardEnd, setReceiptCardEnd] = useState('')
  const [receiptPayerName, setReceiptPayerName] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [submittingReceipt, setSubmittingReceipt] = useState(false)

  const [messageText, setMessageText] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [revisionDetails, setRevisionDetails] = useState('')
  const [submittingRevision, setSubmittingRevision] = useState(false)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [busyAction, setBusyAction] = useState(false)
  const [gatewayEnabled, setGatewayEnabled] = useState(false)
  const [payingOnline, setPayingOnline] = useState(false)
  const [taxRatePercent, setTaxRatePercent] = useState<number>(DEFAULT_TAX_RATE_PERCENT)

  const loadList = async () => {
    setLoadingList(true)
    try {
      const res = await apiFetch('/api/services-center/requests')
      if (!res.ok) throw new Error('دریافت فهرست درخواست‌ها ناموفق بود.')
      const data = await res.json()
      const list: ServiceRequest[] = Array.isArray(data?.requests) ? data.requests : []
      setRequests(list)
      if (!requestId && list.length > 0) {
        navigate(`/services/track/${list[0].id}`, { replace: true })
      }
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری پرونده‌ها.')
    } finally {
      setLoadingList(false)
    }
  }

  const loadDetail = async (id: string) => {
    setLoadingDetail(true)
    try {
      const res = await apiFetch(`/api/services-center/requests/${encodeURIComponent(id)}`)
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'درخواست یافت نشد.')
      setSelected(body.request)
      setLinkedOrders(Array.isArray(body.linkedOrders) ? body.linkedOrders : [])
      setRequests((prev) => {
        const exists = prev.some((r) => r.id === body.request.id)
        return exists
          ? prev.map((r) => (r.id === body.request.id ? body.request : r))
          : [body.request, ...prev]
      })
    } catch (err: any) {
      toast.error(err?.message || 'خطا در دریافت جزئیات پرونده.')
      setSelected(null)
    } finally {
      setLoadingDetail(false)
    }
  }

  useEffect(() => {
    if (!user) return
    void loadList()
    apiFetch('/api/company/bank-details')
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setBankDetails(b))
      .catch(() => {})
    apiJson('/api/payments/gateway/status')
      .then((g) => setGatewayEnabled(Boolean(g?.enabled)))
      .catch(() => {})
    apiJson('/api/tax/settings')
      .then((t) => setTaxRatePercent(normalizeTaxRatePercent(t?.ratePercent, DEFAULT_TAX_RATE_PERCENT)))
      .catch(() => {})
  }, [user?.id])

  useEffect(() => {
    if (!user || !requestId) return
    void loadDetail(requestId)
  }, [user?.id, requestId])

  const activeSentQuote = useMemo(
    () => (selected?.quotes || []).find((q) => q.status === 'sent') || null,
    [selected]
  )

  const acceptedQuote = useMemo(
    () =>
      (selected?.quotes || []).find(
        (q) => q.version === selected?.acceptedQuoteVersion && q.status === 'accepted'
      ) || null,
    [selected]
  )

  const nextUnpaidMilestone = useMemo(() => {
    if (!acceptedQuote) return null
    return acceptedQuote.paymentSchedule.find((m) => !m.paidAt) || null
  }, [acceptedQuote])

  const selectedMilestone = useMemo(() => {
    if (!acceptedQuote) return null
    return (
      acceptedQuote.paymentSchedule.find((m) => m.index === receiptMilestoneIdx) ||
      nextUnpaidMilestone ||
      null
    )
  }, [acceptedQuote, receiptMilestoneIdx, nextUnpaidMilestone])

  const milestoneTax = useMemo(
    () => calculateTaxBreakdown(selectedMilestone?.amountToman || 0, taxRatePercent),
    [selectedMilestone?.amountToman, taxRatePercent]
  )

  useEffect(() => {
    if (nextUnpaidMilestone) {
      setReceiptMilestoneIdx(nextUnpaidMilestone.index)
    }
  }, [nextUnpaidMilestone?.index, selected?.id])

  if (!authReady && !user) return <BionovaLoader />
  if (!user) {
    return <Navigate to="/login" replace />
  }

  const handleDownloadPrivateFile = async (reqId: string, fileId: string, fileName: string) => {
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(reqId)}/files/${encodeURIComponent(fileId)}/download`
      )
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body?.error || 'دریافت فایل مجاز نیست.')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در دانلود فایل.')
    }
  }

  const handleUploadFile = async (
    file: File,
    purpose: 'brief' | 'revision' | 'message' | 'receipt' = 'brief'
  ): Promise<string | null> => {
    if (!selected) return null
    if (file.size > 25 * 1024 * 1024) {
      toast.error('حداکثر حجم هر فایل ۲۵ مگابایت است.')
      return null
    }
    setUploadingFile(true)
    try {
      const buf = await file.arrayBuffer()
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}/files`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-file-name': encodeURIComponent(file.name),
            'x-file-purpose': purpose
          },
          body: buf
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'بارگذاری فایل ناموفق بود.')
      toast.success(`فایل «${file.name}» در مخزن خصوصی پرونده ذخیره شد.`)
      await loadDetail(selected.id)
      return body.file?.id || null
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری فایل.')
      return null
    } finally {
      setUploadingFile(false)
    }
  }

  const handleQuoteDecision = async (quoteVersion: number, decision: 'accept' | 'reject') => {
    if (!selected) return
    setBusyAction(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}/quote-decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quoteVersion,
            decision,
            note: decision === 'reject' ? quoteRejectNote : undefined
          })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت تصمیم ناموفق بود.')
      toast.success(
        decision === 'accept'
          ? 'پیشنهاد قیمت تأیید شد و مبلغ توافقی روی پرونده قفل گردید.'
          : 'بازخورد شما روی پیشنهاد ثبت شد و پرونده به بررسی کارشناسی بازگشت.'
      )
      setQuoteRejectNote('')
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت تصمیم.')
    } finally {
      setBusyAction(false)
    }
  }

  const handlePayMilestoneOnline = async () => {
    if (!selected) return
    setPayingOnline(true)
    try {
      const res = await apiJson('/api/payments/gateway/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              kind: 'service_center',
              id: selected.id,
              milestoneIndex: receiptMilestoneIdx,
            },
          ],
          payerName: receiptPayerName.trim() || user?.name,
        }),
      })
      if (res.settledImmediately) {
        toast.success('پرداخت مرحله خدمات با موفقیت ثبت و تأیید شد.')
        await loadDetail(selected.id)
        return
      }
      if (res.paymentUrl) {
        if (String(res.paymentUrl).startsWith('/')) {
          navigate(res.paymentUrl)
        } else {
          window.location.assign(res.paymentUrl)
        }
      }
    } catch (err: any) {
      toast.error(err?.message || 'اتصال به درگاه پرداخت آنلاین ناموفق بود.')
    } finally {
      setPayingOnline(false)
    }
  }

  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selected) return
    if (!receiptTrackingCode.trim() && !receiptFile) {
      toast.error('شماره پیگیری تراکنش یا تصویر رسید الزامی است.')
      return
    }
    setSubmittingReceipt(true)
    try {
      let uploadedReceiptFileId = ''
      if (receiptFile) {
        const fid = await handleUploadFile(receiptFile, 'receipt')
        if (fid) uploadedReceiptFileId = fid
      }
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}/payment-receipt`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            milestoneIndex: receiptMilestoneIdx,
            trackingCode: receiptTrackingCode.trim(),
            payerCardEnd: receiptCardEnd.replace(/\D/g, '').slice(0, 4),
            payerName: receiptPayerName.trim() || user.name,
            receiptFileId: uploadedReceiptFileId || undefined
          })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت رسید پرداخت ناموفق بود.')
      toast.success('رسید پرداخت ثبت شد و برای بررسی تیم مالی ارسال گردید.')
      setReceiptTrackingCode('')
      setReceiptCardEnd('')
      setReceiptFile(null)
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت رسید.')
    } finally {
      setSubmittingReceipt(false)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selected || !messageText.trim()) return
    setSendingMessage(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: messageText.trim() })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ارسال پیام ناموفق بود.')
      setMessageText('')
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ارسال پیام.')
    } finally {
      setSendingMessage(false)
    }
  }

  const handleRequestRevision = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selected || revisionDetails.trim().length < 10) {
      toast.error('لطفاً موارد دقیق اصلاح را حداقل در ۱۰ کاراکتر بنویسید.')
      return
    }
    setSubmittingRevision(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}/revisions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ details: revisionDetails.trim() })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت اصلاحیه ناموفق بود.')
      toast.success('درخواست اصلاحیه ثبت شد و به کارشناس اطلاع داده شد.')
      setRevisionDetails('')
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت اصلاحیه.')
    } finally {
      setSubmittingRevision(false)
    }
  }

  const handleCompleteProject = async () => {
    if (!selected) return
    setBusyAction(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}/complete`,
        { method: 'POST' }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ثبت تأیید نهایی ناموفق بود.')
      toast.success('تحویل نهایی تأیید و پرونده با موفقیت تکمیل شد.')
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در تکمیل پرونده.')
    } finally {
      setBusyAction(false)
    }
  }

  const handleSubmitDraft = async () => {
    if (!selected) return
    setBusyAction(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submitDraft: true,
            ethicalConfirmations: {
              ownsSourceOrAuthorized: true,
              noGhostwritingOrFraud: true,
              noPatientPiiUploaded: true,
              understandsNoAcceptanceGuarantee: true
            }
          })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'ارسال پیش‌نویس ناموفق بود.')
      toast.success('درخواست شما از پیش‌نویس به صف بررسی ارسال شد.')
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ارسال پیش‌نویس.')
    } finally {
      setBusyAction(false)
    }
  }

  const handleCancelRequest = async () => {
    if (!selected) return
    setBusyAction(true)
    try {
      const res = await apiFetch(
        `/api/services-center/requests/${encodeURIComponent(selected.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'cancel', reason: 'انصراف مشتری پیش از شروع اجرا' })
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || 'لغو درخواست ناموفق بود.')
      toast.success('درخواست لغو شد.')
      await loadDetail(selected.id)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در لغو درخواست.')
    } finally {
      setBusyAction(false)
    }
  }

  const currentStep = selected ? stepIndexForStatus(selected.status) : 0

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950" dir="rtl">
      {/* Header Bar */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="container-x py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Link to="/" className="hover:text-primary">خانه</Link>
              <ChevronLeft className="h-3.5 w-3.5" />
              <Link to="/services" className="hover:text-primary">مرکز خدمات بایونوا</Link>
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="font-bold text-navy dark:text-white">پنل پیگیری درخواست‌های من</span>
            </div>
            <h1 className="mt-1 text-lg md:text-xl font-extrabold text-navy dark:text-white">
              پیگیری درخواست‌ها، پیشنهادها و فایل‌های تحویلی
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/services/request">
              <Button size="sm" className="h-9 gap-1.5 text-xs font-bold bg-navy text-white dark:bg-primary">
                <Plus className="h-4 w-4" />
                <span>ثبت درخواست جدید</span>
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => void loadList()} className="h-9 gap-1.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              <span>بروزرسانی</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="container-x py-6 grid gap-6 lg:grid-cols-12 items-start">
        {/* Requests List Sidebar */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-extrabold text-navy dark:text-white flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-primary" />
                <span>پرونده‌های من ({requests.length.toLocaleString('fa-IR')})</span>
              </span>
            </div>

            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-500">در حال بارگذاری...</div>
            ) : requests.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-xs text-slate-500">هنوز هیچ درخواست خدمتی ثبت نکرده‌اید.</p>
                <Link to="/services">
                  <Button size="sm" variant="outline" className="text-xs font-bold">
                    مشاهده تعرفه‌ها و خدمات
                  </Button>
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[70vh] overflow-y-auto">
                {requests.map((r) => {
                  const active = selected?.id === r.id
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/services/track/${r.id}`)}
                        className={`w-full text-right p-4 transition-colors ${
                          active
                            ? 'bg-primary/5 dark:bg-primary/10 border-r-2 border-primary'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-500 tabular-nums" dir="ltr">
                            {r.trackingCode}
                          </span>
                          <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${statusBadgeStyle(r.status)}`}>
                            {REQUEST_STATUS_LABELS[r.status]}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs font-extrabold text-navy dark:text-white line-clamp-1">
                          {r.title}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{r.serviceTitleSnapshot}</span>
                          <span className="shrink-0 font-semibold">
                            {FINANCIAL_STATUS_LABELS[r.financialStatus]}
                          </span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Active Request Workspace */}
        <main className="lg:col-span-8 space-y-6">
          {loadingDetail && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              در حال بارگذاری جزئیات پرونده...
            </div>
          )}

          {!loadingDetail && !selected && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              یک پرونده را از فهرست سمت راست انتخاب کنید یا درخواست جدیدی ثبت نمایید.
            </div>
          )}

          {!loadingDetail && selected && (
            <>
              {/* Overview & Lifecycle Stepper */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-primary tabular-nums" dir="ltr">
                        {selected.trackingCode}
                      </span>
                      <span className={`rounded-md border px-2.5 py-0.5 text-xs font-bold ${statusBadgeStyle(selected.status)}`}>
                        {REQUEST_STATUS_LABELS[selected.status]}
                      </span>
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        مالی: {FINANCIAL_STATUS_LABELS[selected.financialStatus]}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-navy dark:text-white">{selected.title}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      خدمت: {selected.serviceTitleSnapshot}
                      {selected.agreedAmountToman ? ` · مبلغ توافقی قفل‌شده: ${formatToman(selected.agreedAmountToman)}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selected.status === 'draft' && (
                      <Button
                        size="sm"
                        disabled={busyAction}
                        onClick={() => void handleSubmitDraft()}
                        className="h-9 text-xs font-bold bg-navy text-white dark:bg-primary"
                      >
                        ارسال نهایی پیش‌نویس
                      </Button>
                    )}
                    {['draft', 'submitted', 'initial_review', 'needs_info', 'expert_review', 'quote_sent', 'quote_accepted'].includes(
                      selected.status
                    ) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyAction}
                        onClick={() => void handleCancelRequest()}
                        className="h-9 text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50"
                      >
                        انصراف از درخواست
                      </Button>
                    )}
                  </div>
                </div>

                {/* Progress Stepper */}
                {!['rejected', 'cancelled'].includes(selected.status) && (
                  <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {STEPPER_ORDER.map((st, idx) => {
                      const done = idx < currentStep || selected.status === 'completed'
                      const active = idx === currentStep && selected.status !== 'completed'
                      return (
                        <li
                          key={st.key}
                          className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-bold ${
                            done
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                              : active
                                ? 'bg-navy text-white border-navy dark:bg-primary dark:border-primary'
                                : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-950 dark:border-slate-800'
                          }`}
                        >
                          {st.label}
                        </li>
                      )
                    })}
                  </ol>
                )}

                {/* Rejection with ethical alternative */}
                {selected.status === 'rejected' && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30 p-4 text-xs space-y-2 text-rose-900 dark:text-rose-200">
                    <div className="font-extrabold flex items-center gap-1.5">
                      <AlertCircle className="h-4 w-4" />
                      <span>دلیل عدم پذیرش درخواست</span>
                    </div>
                    <p className="leading-6">{selected.rejectionReason || 'درخواست با چارچوب خدمات همخوانی نداشت.'}</p>
                    {selected.suggestedAlternativeServiceId && (
                      <div className="pt-1">
                        <Link
                          to={`/services/${selected.suggestedAlternativeServiceId}`}
                          className="inline-flex items-center gap-1.5 font-extrabold text-primary hover:underline"
                        >
                          <span>خدمت جایگزین مجاز پیشنهادی: {selected.suggestedAlternativeTitle}</span>
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4 text-xs text-slate-700 dark:text-slate-300 leading-6">
                  <div className="font-bold text-slate-900 dark:text-white mb-1">شرح ثبت‌شده درخواست:</div>
                  <p className="whitespace-pre-wrap">{selected.description || '—'}</p>
                  {selected.timeline?.dueAt && (
                    <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-1.5 text-slate-600 dark:text-slate-400 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      <span>موعد تحویل پیش‌بینی‌شده: {new Date(selected.timeline.dueAt).toLocaleDateString('fa-IR')}</span>
                    </div>
                  )}
                </div>
              </section>

              {/* Quotes Section */}
              {(selected.quotes || []).length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    <span>پیشنهادهای رسمی قیمت و زمان‌بندی</span>
                  </h3>

                  <div className="space-y-4">
                    {[...selected.quotes].reverse().map((q) => (
                      <div
                        key={q.version}
                        className={`rounded-xl border p-4 space-y-3 text-xs ${
                          q.status === 'sent'
                            ? 'border-amber-300 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20'
                            : q.status === 'accepted'
                              ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-extrabold text-navy dark:text-white">
                            {q.isSupplementalScope ? 'پیشنهاد تکمیلی افزایش دامنه' : 'پیشنهاد رسمی'} نسخه{' '}
                            {q.version.toLocaleString('fa-IR')}
                          </div>
                          <span className="font-bold text-xs">
                            {q.status === 'sent'
                              ? 'منتظر تأیید شما'
                              : q.status === 'accepted'
                                ? 'تأیید و قفل‌شده'
                                : q.status === 'rejected'
                                  ? 'رد / نیازمند اصلاح'
                                  : 'جایگزین‌شده'}
                          </span>
                        </div>

                        <p className="text-slate-700 dark:text-slate-300 leading-6">{q.scope}</p>

                        <dl className="grid gap-3 sm:grid-cols-3 rounded-lg bg-white/80 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                          <div>
                            <dt className="text-slate-500">مبلغ خالص قابل پرداخت</dt>
                            <dd className="font-extrabold text-sm text-navy dark:text-white tabular-nums mt-0.5">
                              {formatToman(q.netAmountToman)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">زمان اجرا</dt>
                            <dd className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                              {q.timelineDays.toLocaleString('fa-IR')} روز کاری
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">اصلاحات و اعتبار پیشنهاد</dt>
                            <dd className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                              {q.revisionCount.toLocaleString('fa-IR')} نوبت · اعتبار تا{' '}
                              {new Date(q.validUntil).toLocaleDateString('fa-IR')}
                            </dd>
                          </div>
                        </dl>

                        {/* Milestones */}
                        <div className="space-y-1.5">
                          <div className="font-bold text-slate-700 dark:text-slate-300">برنامه پرداخت مرحله‌ای:</div>
                          <ul className="space-y-1">
                            {q.paymentSchedule.map((m) => (
                              <li
                                key={m.index}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/70 dark:bg-slate-950 px-3 py-2 border border-slate-100 dark:border-slate-800"
                              >
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{m.title}</span>
                                <span className="font-extrabold text-navy dark:text-white tabular-nums">
                                  {formatToman(m.amountToman)}{' '}
                                  {m.paidAt && (
                                    <span className="text-emerald-600 font-bold">(تسویه‌شده)</span>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <p className="text-[11px] text-slate-500 leading-5">
                          شرایط لغو و اصلاحات: {q.cancellationTerms}
                        </p>

                        {q.status === 'sent' && activeSentQuote?.version === q.version && (
                          <div className="pt-3 border-t border-amber-200/80 dark:border-amber-900 space-y-3">
                            <input
                              type="text"
                              value={quoteRejectNote}
                              onChange={(e) => setQuoteRejectNote(e.target.value)}
                              placeholder="در صورت نیاز به اصلاح یا رد پیشنهاد، توضیح خود را اینجا بنویسید..."
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                disabled={busyAction}
                                onClick={() => void handleQuoteDecision(q.version, 'accept')}
                                className="h-9 gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>پذیرش رسمی پیشنهاد و قفل مبلغ</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyAction}
                                onClick={() => void handleQuoteDecision(q.version, 'reject')}
                                className="h-9 gap-1.5 text-xs font-bold text-rose-600 border-rose-200"
                              >
                                <XCircle className="h-4 w-4" />
                                <span>رد / درخواست اصلاح پیشنهاد</span>
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Payment Receipt Submission (When Quote Accepted & Milestone Pending) */}
              {acceptedQuote && nextUnpaidMilestone && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" />
                      <span>پرداخت مرحله‌ای پرونده (آنلاین یا کارت‌به‌کارت)</span>
                    </h3>
                    {gatewayEnabled && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={payingOnline}
                        onClick={() => void handlePayMilestoneOnline()}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 text-xs"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        <span>{payingOnline ? 'در حال انتقال...' : 'پرداخت آنی از درگاه بانکی'}</span>
                      </Button>
                    )}
                  </div>

                  {bankDetails?.cardNumber && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-1.5">
                      <div className="font-bold text-slate-600 dark:text-slate-400">مشخصات حساب رسمی بایونوا:</div>
                      <div className="text-base font-extrabold text-navy dark:text-white tabular-nums tracking-wider" dir="ltr">
                        {bankDetails.cardNumber.replace(/(\d{4})(?=\d)/g, '$1-')}
                      </div>
                      <div className="text-slate-700 dark:text-slate-300">
                        به نام: <strong>{bankDetails.cardHolder}</strong> ({bankDetails.bankName})
                      </div>
                      {bankDetails.sheba && (
                        <div className="text-[11px] text-slate-500 tabular-nums" dir="ltr">
                          {bankDetails.sheba}
                        </div>
                      )}
                    </div>
                  )}

                  {milestoneTax.baseToman > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-xs space-y-1.5">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>مبلغ پایه مرحله:</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatToman(milestoneTax.baseToman)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>مالیات ({milestoneTax.taxRatePercent.toLocaleString('fa-IR')}٪):</span>
                        <span className="font-mono font-semibold tabular-nums">
                          + {formatToman(milestoneTax.taxAmountToman)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-1.5 font-extrabold text-navy dark:text-white">
                        <span>مبلغ نهایی قابل پرداخت:</span>
                        <span className="font-mono text-primary tabular-nums">
                          {formatToman(milestoneTax.finalTotalToman)}
                        </span>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSubmitReceipt} className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        مرحله پرداخت
                      </label>
                      <select
                        value={receiptMilestoneIdx}
                        onChange={(e) => setReceiptMilestoneIdx(Number(e.target.value))}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        {acceptedQuote.paymentSchedule
                          .filter((m) => !m.paidAt)
                          .map((m) => (
                            <option key={m.index} value={m.index}>
                              {m.title} — {formatToman(m.amountToman)}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        شماره پیگیری تراکنش *
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={receiptTrackingCode}
                        onChange={(e) => setReceiptTrackingCode(e.target.value)}
                        placeholder="مثلاً: 1234567890"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-left tabular-nums dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        ۴ رقم آخر کارت پرداخت‌کننده
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={4}
                        value={receiptCardEnd}
                        onChange={(e) => setReceiptCardEnd(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="1234"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-left tabular-nums dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        نام پرداخت‌کننده
                      </label>
                      <input
                        type="text"
                        value={receiptPayerName}
                        onChange={(e) => setReceiptPayerName(e.target.value)}
                        placeholder={user.name || 'نام و نام خانوادگی'}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تصویر/PDF رسید (اختیاری)
                      </label>
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.pdf"
                        onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div className="sm:col-span-2 pt-1">
                      <Button
                        type="submit"
                        disabled={submittingReceipt}
                        className="h-10 px-5 text-xs font-bold bg-navy text-white dark:bg-primary"
                      >
                        {submittingReceipt ? 'در حال ثبت رسید...' : 'ارسال رسید برای تأیید مالی'}
                      </Button>
                    </div>
                  </form>

                  {linkedOrders.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                      <div className="font-bold text-slate-700 dark:text-slate-300">سوابق پرداخت ثبت‌شده در سیستم مالی:</div>
                      {linkedOrders.map((ord) => {
                        const ordTax = extractOrderTaxBreakdown(ord)
                        return (
                          <div
                            key={ord.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950 px-3 py-2"
                          >
                            <div className="space-y-0.5 tabular-nums">
                              <div>
                                {formatToman(ordTax.totalToman)} · پیگیری: {ord.trackingCode || '—'}
                              </div>
                              {ordTax.hasStoredTax && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  پایه {formatToman(ordTax.baseToman)} + مالیات {ordTax.taxRatePercent.toLocaleString('fa-IR')}٪ ({formatToman(ordTax.taxAmountToman)})
                                </div>
                              )}
                            </div>
                            <span className="font-bold text-navy dark:text-white">{ord.status}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Deliveries, Revisions & Completion */}
              {((selected.deliveries || []).length > 0 || selected.status === 'delivered') && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-emerald-600" />
                    <span>نسخه‌های تحویلی و اصلاحات</span>
                  </h3>

                  <div className="space-y-3">
                    {(selected.deliveries || []).map((del) => (
                      <div
                        key={del.version}
                        className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20 p-4 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-emerald-900 dark:text-emerald-200">
                            نسخه تحویلی {del.version.toLocaleString('fa-IR')}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {del.releasedToClientAt
                              ? new Date(del.releasedToClientAt).toLocaleDateString('fa-IR')
                              : ''}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-6">{del.summary}</p>
                        {del.fileIds.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {del.fileIds.map((fid) => {
                              const meta = (selected.files || []).find((f) => f.id === fid)
                              if (!meta) return null
                              return (
                                <Button
                                  key={fid}
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleDownloadPrivateFile(selected.id, fid, meta.originalName)}
                                  className="h-8 gap-1.5 text-xs font-bold bg-white dark:bg-slate-900"
                                >
                                  <Download className="h-3.5 w-3.5 text-primary" />
                                  <span>{meta.originalName}</span>
                                </Button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {selected.status === 'delivered' && (
                    <div className="grid gap-4 md:grid-cols-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 p-4 space-y-2.5">
                        <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                          تأیید نهایی تحویل و تکمیل پرونده
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-5">
                          در صورتی که فایل‌های تحویلی مطابق پیشنهاد توافق‌شده است، با تأیید نهایی پرونده تکمیل می‌شود.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyAction}
                          onClick={() => void handleCompleteProject()}
                          className="h-9 gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>تأیید تحویل و تکمیل پروژه</span>
                        </Button>
                      </div>

                      <form
                        onSubmit={handleRequestRevision}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                      >
                        <div className="text-xs font-extrabold text-navy dark:text-white">
                          ثبت درخواست اصلاحیه (نوبت {(selected.revisions || []).length.toLocaleString('fa-IR')} از{' '}
                          {(acceptedQuote?.revisionCount ?? 2).toLocaleString('fa-IR')})
                        </div>
                        <textarea
                          rows={2}
                          value={revisionDetails}
                          onChange={(e) => setRevisionDetails(e.target.value)}
                          placeholder="موارد دقیق اصلاح منطبق بر دامنه پیشنهاد را بنویسید..."
                          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          disabled={submittingRevision}
                          className="h-8 text-xs font-bold"
                        >
                          {submittingRevision ? 'در حال ثبت...' : 'ارسال درخواست اصلاحیه'}
                        </Button>
                      </form>
                    </div>
                  )}
                </section>
              )}

              {/* Private Files Section */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span>فایل‌های خصوصی پرونده ({(selected.files || []).length.toLocaleString('fa-IR')})</span>
                  </h3>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-primary hover:bg-slate-50 dark:hover:bg-slate-800">
                    <FileUp className="h-3.5 w-3.5" />
                    <span>{uploadingFile ? 'در حال بارگذاری...' : 'افزودن فایل جدید'}</span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploadingFile}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) void handleUploadFile(file, 'brief')
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>

                {(selected.files || []).length === 0 ? (
                  <p className="text-xs text-slate-500">هنوز فایلی برای این پرونده بارگذاری نشده است.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {selected.files.map((f) => (
                      <li key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 dark:text-slate-200 truncate">{f.originalName}</div>
                          <div className="text-[11px] text-slate-500">
                            {Math.max(1, Math.round(f.sizeBytes / 1024)).toLocaleString('fa-IR')} KB · ارسال توسط{' '}
                            {f.uploadedByName}
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDownloadPrivateFile(selected.id, f.id, f.originalName)}
                          className="h-8 gap-1.5 text-xs shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>دانلود</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Conversation Thread */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  <span>گفت‌وگو با تیم خدمات بایونوا</span>
                </h3>

                <div className="space-y-3 max-h-80 overflow-y-auto pe-1">
                  {(selected.messages || []).length === 0 ? (
                    <p className="text-xs text-slate-500">پیامی ثبت نشده است. پرسش یا توضیح تکمیلی خود را ارسال کنید.</p>
                  ) : (
                    selected.messages.map((m) => {
                      const isClient = m.senderRole === 'client'
                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl p-3.5 text-xs space-y-1 max-w-[88%] ${
                            isClient
                              ? 'ms-auto bg-navy text-white dark:bg-primary'
                              : 'me-auto bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                            <span className="font-bold">{m.senderName}</span>
                            <span className="tabular-nums">
                              {new Date(m.createdAt).toLocaleString('fa-IR', {
                                dateStyle: 'short',
                                timeStyle: 'short'
                              })}
                            </span>
                          </div>
                          <p className="leading-6 whitespace-pre-wrap">{m.body}</p>
                        </div>
                      )
                    })
                  )}
                </div>

                <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="پیام خود را برای تیم کارشناسی بنویسید..."
                    className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <Button type="submit" size="sm" disabled={sendingMessage || !messageText.trim()} className="h-10 px-4 gap-1.5 text-xs font-bold bg-navy text-white dark:bg-primary">
                    <Send className="h-3.5 w-3.5" />
                    <span>ارسال</span>
                  </Button>
                </form>
              </section>

              {/* Immutable Event Timeline */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-extrabold text-slate-600 dark:text-slate-400">تاریخچه رویدادهای پرونده</h3>
                <ol className="space-y-2 text-xs">
                  {[...(selected.events || [])].reverse().map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="text-slate-700 dark:text-slate-300">
                        <strong className="font-bold text-navy dark:text-white">{ev.actorName}:</strong> {ev.note}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {new Date(ev.createdAt).toLocaleString('fa-IR', {
                          dateStyle: 'short',
                          timeStyle: 'short'
                        })}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
