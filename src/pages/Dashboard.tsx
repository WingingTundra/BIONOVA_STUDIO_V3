import { apiFetch } from '@/lib/api'
import { useState, useEffect, useRef } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  LogOut,
  PlayCircle,
  ShieldCheck,
  CreditCard,
  FileCheck2,
  Clock,
  AlertCircle,
  BookOpen,
  Download,
  Radio,
  Link as LinkIcon,
  MessageSquare,
  Ticket,
  CalendarCheck2,
  GraduationCap,
  User as UserIcon,
  Camera,
  Plus,
  Send,
  ExternalLink,
  ChevronLeft,
  FileText,
  HelpCircle,
  Video,
  MapPin,
  Eye,
  RefreshCw,
  XCircle,
  ShoppingBag,
  Briefcase,
  Layers,
  Copy,
} from 'lucide-react'
import { toast } from 'sonner'
import { BionovaLoader } from '@/components/BionovaLoader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ExternalMediaModal } from '@/components/ExternalMediaModal'
import { useAuth } from '@/context/AuthContext'
import { useContent } from '@/context/ContentContext'
import { toPersianDigits, formatToPersianDate } from '@/lib/persianDate'
import { persianDateLabel } from '@/lib/mediaPresentation'
import { deliveryFormatLabelFa, normalizeDeliveryFormat } from '@/lib/eventsV5'
import { CircularProgress } from '@/components/CircularProgress'
import { extractOrderTaxBreakdown } from '@/lib/tax'

type DashboardTab =
  | 'courses'
  | 'subscriptions'
  | 'downloads'
  | 'services'
  | 'attendance'
  | 'certificates'
  | 'tickets'
  | 'profile'
  | 'orders'

const FULFILLMENT_LABELS: Record<string, string> = {
  awaiting_payment: 'در انتظار تأیید پرداخت',
  printing: 'در حال چاپ و آماده‌سازی',
  ready: 'آماده تحویل / ارسال',
  dispatched: 'ارسال‌شده با پست',
  delivered: 'تحویل‌شده به گیرنده',
}

const TICKET_STATUS_LABELS: Record<string, string> = {
  open: 'در صف بررسی',
  in_progress: 'در حال پیگیری',
  answered: 'پاسخ داده شد',
  resolved: 'حل‌شده',
  closed: 'بسته‌شده'
}

const TICKET_CATEGORY_LABELS: Record<string, string> = {
  courses: 'آموزش و دوره‌ها',
  finance: 'مالی و فیش بانکی',
  financial: 'مالی و فیش بانکی',
  technical: 'پشتیبانی فنی و سرور',
  research: 'مشاوره پژوهشی',
  certificates: 'مدارک و گواهی‌نامه',
  general: 'عمومی'
}

export default function Dashboard() {
  const { user, authReady, logout, login, promoteToAdmin, elevate, refreshUser } = useAuth()
  const { content } = useContent()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialTabParam = searchParams.get('tab') as DashboardTab | null
  const validTabs: DashboardTab[] = [
    'courses',
    'subscriptions',
    'downloads',
    'services',
    'attendance',
    'certificates',
    'tickets',
    'orders',
    'profile',
  ]
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    initialTabParam && validTabs.includes(initialTabParam) ? initialTabParam : 'courses'
  )

  useEffect(() => {
    const t = searchParams.get('tab') as DashboardTab | null
    if (t && validTabs.includes(t)) {
      setActiveTab(t)
    }
  }, [searchParams])

  // Live Orders
  const [orders, setOrders] = useState<any[]>([])
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [ordersError, setOrdersError] = useState('')

  // Live Attendance
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([])
  const [attendanceStats, setAttendanceStats] = useState({ total: 0, present: 0, rate: 0 })

  // Live Certificates & Documents
  const [certificates, setCertificates] = useState<any[]>([])

  // Live Support Tickets
  const [tickets, setTickets] = useState<any[]>([])
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null)
  const [isCreatingTicket, setIsCreatingTicket] = useState(false)
  const [ticketSubject, setTicketSubject] = useState('')
  const [ticketCategory, setTicketCategory] = useState('courses')
  const [ticketPriority, setTicketPriority] = useState('medium')
  const [ticketMessage, setTicketMessage] = useState('')
  const [ticketReplyText, setTicketReplyText] = useState('')
  const [submittingTicket, setSubmittingTicket] = useState(false)

  // Live Timed Exams & Research Service Requests (for real progress rings + tabs)
  const [examAttempts, setExamAttempts] = useState<any[]>([])
  const [researchRequests, setResearchRequests] = useState<any[]>([])
  const [purchasedProducts, setPurchasedProducts] = useState<any[]>([])
  const [subscriptionData, setSubscriptionData] = useState<any>(null)
  const [togglingProgressId, setTogglingProgressId] = useState('')

  // Profile Avatar Upload
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Receipt modal & In-platform external media modal state
  const [viewingReceiptModal, setViewingReceiptModal] = useState<string | null>(null)
  const [mediaModal, setMediaModal] = useState<{ title: string; url: string; subtitle?: string } | null>(null)

  // Fetch all user dashboard data
  const fetchDashboardData = () => {
    if (!user) return

    // 1. Orders
    setLoadingOrders(true)
    setOrdersError('')
    apiFetch(`/api/orders?userId=${user.id}`)
      .then((res) => {
        if (!res.ok) throw new Error('دریافت فهرست سفارش‌ها ناموفق بود.')
        return res.json()
      })
      .then((data) => {
        if (Array.isArray(data)) setOrders(data)
      })
      .catch(() => {
        setOrdersError('امکان دریافت وضعیت سفارش‌ها و فیش‌ها برقرار نشد.')
      })
      .finally(() => setLoadingOrders(false))

    // 2. Attendance
    apiFetch(`/api/user/attendance?userId=${user.id}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('bionova_auth_token_v1') || ''}` }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.records) {
          setAttendanceRecords(data.records)
          setAttendanceStats({
            total: data.totalRecords || 0,
            present: data.presentCount || 0,
            rate: data.attendanceRate || 0
          })
        }
      })
      .catch(() => {})

    // 3. Certificates
    apiFetch(`/api/user/certificates?userId=${user.id}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('bionova_auth_token_v1') || ''}` }
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCertificates(data)
      })
      .catch(() => {})

    // 4. Support Tickets
    apiFetch(`/api/tickets?userId=${user.id}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('bionova_auth_token_v1') || ''}` }
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setTickets(data)
      })
      .catch(() => {})

    // 5. Timed Exam Attempts
    apiFetch('/api/user/exams')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setExamAttempts(data)
      })
      .catch(() => {})

    // 6. Research & Academic Service Requests
    apiFetch('/api/services-center/requests')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []
        setResearchRequests(list)
      })
      .catch(() => {})

    // 7. Purchased Educational Shop Products (PDF / Pamphlets / Print tracking)
    apiFetch('/api/user/products')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setPurchasedProducts(data)
      })
      .catch(() => {})

    // 8. Question Bank Subscriptions
    apiFetch('/api/question-subscriptions')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSubscriptionData(data)
      })
      .catch(() => {})
  }

  useEffect(() => {
    fetchDashboardData()
  }, [user?.id])

  if (!authReady && !user) return <BionovaLoader />
  if (!user) return <Navigate to="/login" replace />

  // Filter approved enrolled courses
  const enrolledCourseIds = new Set(
    orders
      .filter((o) => o.status === 'تأیید و پرداخت شد' && o.serviceId)
      .map((o) => o.serviceId)
  )

  const enrolledCourses = content.courses.filter((c) => enrolledCourseIds.has(c.id))

  // Real course completion percentage helper (interactive checklist + attendance + certificate)
  const getCourseProgress = (course: any) => {
    const hasCert = certificates.some(
      (cert) =>
        cert.courseId === course.id ||
        (cert.courseTitle && course.title && cert.courseTitle.trim() === course.title.trim())
    )
    if (hasCert) {
      return { percent: 100, detail: 'گواهی پایان دوره صادر شد' }
    }
    const items: string[] = (course.sessionFiles || []).length
      ? (course.sessionFiles || []).map((f: any, idx: number) => String(f.id || f.title || `session-${idx}`))
      : (course.recordings || []).length
      ? (course.recordings || []).map((r: any, idx: number) => String(r.id || r.title || `rec-${idx}`))
      : []
    const completedIds: string[] = Array.isArray((user as any)?.progressDetails?.[course.id])
      ? (user as any).progressDetails[course.id]
      : []
    if (items.length > 0 && completedIds.length > 0) {
      const doneCount = items.filter((id) => completedIds.includes(id)).length
      const pct = Math.min(100, Math.round((doneCount / items.length) * 100))
      return {
        percent: pct,
        detail: `تکمیل ${toPersianDigits(doneCount)} از ${toPersianDigits(items.length)} بخش دوره`,
      }
    }
    const storedPct = Number((user as any)?.progress?.[course.id] || 0)
    if (storedPct > 0) {
      return { percent: storedPct, detail: `${toPersianDigits(storedPct)}٪ دوره مطالعه شده` }
    }
    const courseAttendance = attendanceRecords.filter(
      (att) =>
        att.eventId === course.id ||
        att.courseId === course.id ||
        (att.eventTitle && course.title && att.eventTitle.trim() === course.title.trim())
    )
    const presentCount = courseAttendance.filter(
      (att) => att.status === 'present' || att.status === 'excused'
    ).length
    if (courseAttendance.length > 0) {
      const percent = Math.round((presentCount / courseAttendance.length) * 100)
      return {
        percent,
        detail: `حضور در ${toPersianDigits(presentCount)} از ${toPersianDigits(courseAttendance.length)} جلسه`,
      }
    }
    return { percent: 15, detail: 'ثبت‌نام تأیید شده · آماده شروع مطالعه' }
  }

  const toggleCourseProgressItem = async (courseId: string, itemId: string, completed: boolean) => {
    setTogglingProgressId(`${courseId}:${itemId}`)
    try {
      const res = await apiFetch('/api/user/course-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, itemId, completed }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d?.error || 'ثبت پیشرفت ناموفق بود.')
      }
      await refreshUser()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در به‌روزرسانی پیشرفت دوره')
    } finally {
      setTogglingProgressId('')
    }
  }

  // Real overall progress rings
  const coursesAverageProgress =
    enrolledCourses.length > 0
      ? Math.round(
          enrolledCourses.reduce((sum, c) => sum + getCourseProgress(c).percent, 0) /
            enrolledCourses.length
        )
      : 0

  const completedExams = examAttempts.filter((e) => e?.result && typeof e.result.percent === 'number')
  const examAverageScore =
    completedExams.length > 0
      ? Math.round(
          completedExams.reduce((sum, e) => sum + Number(e.result.percent || 0), 0) /
            completedExams.length
        )
      : 0

  const researchProgressMeta = (() => {
    if (!researchRequests.length) return { percent: 0, completed: 0, total: 0 }
    const stageScore: Record<string, number> = {
      submitted: 15,
      under_review: 30,
      quoted: 40,
      awaiting_deposit: 45,
      in_progress: 65,
      milestone_review: 80,
      awaiting_final_payment: 90,
      delivered: 100,
      completed: 100,
      cancelled: 0,
      rejected: 0,
    }
    const activeReqs = researchRequests.filter(
      (r) => !['cancelled', 'rejected'].includes(String(r.status || ''))
    )
    if (!activeReqs.length) return { percent: 0, completed: 0, total: researchRequests.length }
    const completed = activeReqs.filter((r) => ['delivered', 'completed'].includes(String(r.status || ''))).length
    const avg = Math.round(
      activeReqs.reduce((sum, r) => sum + (stageScore[String(r.status || '')] ?? 25), 0) /
        activeReqs.length
    )
    return { percent: avg, completed, total: activeReqs.length }
  })()

  // Profile image upload handler with client-side canvas downscale/compression
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('لطفاً یک فایل تصویری (PNG یا JPEG) انتخاب فرمایید.')
      return
    }

    if (file.size > 1 * 1024 * 1024) {
      toast.error('حجم فایل تصویر نباید بیشتر از ۱ مگابایت باشد.')
      return
    }

    setUploadingAvatar(true)
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = async () => {
        // Downscale image to max 256x256 for fast loading & small size
        const canvas = document.createElement('canvas')
        const MAX_DIM = 256
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width)
            width = MAX_DIM
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height)
            height = MAX_DIM
          }
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          setUploadingAvatar(false)
          return
        }

        ctx.drawImage(img, 0, 0, width, height)
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85)

        try {
          const res = await apiFetch('/api/user/profile-photo', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${localStorage.getItem('bionova_auth_token_v1') || ''}`,
              'x-user-email': user.email
            },
            body: JSON.stringify({ photoDataUrl: compressedDataUrl })
          })

          const data = await res.json()
          if (res.ok) {
            toast.success('تصویر پروفایل شما با موفقیت به‌روزرسانی شد.')
            const savedUser = JSON.parse(localStorage.getItem('bionova_user') || '{}')
            savedUser.avatarUrl = data.avatarUrl || compressedDataUrl
            localStorage.setItem('bionova_user', JSON.stringify(savedUser))
            await refreshUser()
          } else {
            toast.error(data.error || 'خطا در بارگذاری تصویر')
          }
        } catch {
          toast.error('خطای شبکه در ذخیره تصویر')
        } finally {
          setUploadingAvatar(false)
        }
      }
      img.src = event.target?.result as string
    }
    reader.readAsDataURL(file)
  }

  // Create Support Ticket
  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      toast.error('لطفاً موضوع و پیام تیکت را کامل فرمایید.')
      return
    }

    setSubmittingTicket(true)
    try {
      const res = await apiFetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          userPhone: user.phone,
          subject: ticketSubject.trim(),
          category: ticketCategory,
          priority: ticketPriority,
          message: ticketMessage.trim()
        })
      })

      const data = await res.json()
      if (res.ok) {
        toast.success(`تیکت شما با شماره پیگیری ${data.ticket.ticketNumber} ثبت شد.`)
        setIsCreatingTicket(false)
        setTicketSubject('')
        setTicketMessage('')
        setTickets((prev) => [data.ticket, ...prev])
      } else {
        toast.error(data.error || 'خطا در ثبت تیکت')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setSubmittingTicket(false)
    }
  }

  // Reply to active ticket
  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTicket || !ticketReplyText.trim()) return

    try {
      const res = await apiFetch(`/api/tickets/${selectedTicket.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: ticketReplyText.trim(),
          senderType: 'user',
          senderName: user.name
        })
      })

      const data = await res.json()
      if (res.ok) {
        toast.success('پاسخ شما با موفقیت ارسال شد.')
        setTicketReplyText('')
        setSelectedTicket(data.ticket)
        setTickets((prev) => prev.map((t) => (t.id === data.ticket.id ? data.ticket : t)))
      }
    } catch {
      toast.error('خطای شبکه در ارسال پاسخ')
    }
  }

  const isStaff = user.role === 'admin' || user.role === 'superadmin' || user.isStaff

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 py-8 sm:py-10 dark:bg-slate-950 transition-colors">
      <div className="container-x space-y-6">
        {/* Consistent Quick-Access Shortcuts */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            to="/departments/questions?mode=reviews"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition-all hover:border-primary hover:shadow-sm"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-navy dark:text-white group-hover:text-primary transition-colors">
                مرورهای شخصی من
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                بازگشت به سؤال‌های نیازمند تمرین
              </p>
            </div>
            <ChevronLeft className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-primary transition-transform group-hover:-translate-x-0.5" />
          </Link>

          <Link
            to="/services/track"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition-all hover:border-primary hover:shadow-sm"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-navy dark:text-white group-hover:text-primary transition-colors">
                درخواست‌های مرکز خدمات من
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                وضعیت، پیشنهاد قیمت، پرداخت و تحویل
              </p>
            </div>
            <ChevronLeft className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-primary transition-transform group-hover:-translate-x-0.5" />
          </Link>

          <Link
            to="/archives"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition-all hover:border-primary hover:shadow-sm"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-navy dark:text-white group-hover:text-primary transition-colors">
                آرشیو رویدادها و گالری
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                تصاویر و ویدیوهای رویدادهای برگزارشده
              </p>
            </div>
            <ChevronLeft className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-primary transition-transform group-hover:-translate-x-0.5" />
          </Link>
        </div>

        {/* User Profile Header Card */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {/* Avatar with Upload Hover Button */}
              <div className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-primary bg-navy text-white shadow">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-violet-300">
                    {user.name.charAt(0) || 'ک'}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  title="تغییر تصویر پروفایل"
                >
                  <Camera className="h-5 w-5" />
                  <span className="text-[9px] mt-0.5">ویرایش</span>
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageFileChange}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-navy dark:text-white">{user.name}</h1>
                  <span className="text-xs font-semibold text-primary dark:text-violet-300">
                    ·{' '}
                    {user.role === 'superadmin'
                      ? 'مدیر کل'
                      : user.role === 'admin'
                      ? 'ادمین'
                      : 'دانش‌پژوه بایونوا'}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span dir="ltr" className="font-mono">
                    {user.email}
                  </span>
                  {user.phone && <span>· {user.phone}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm" className="text-xs font-bold gap-1.5 whitespace-nowrap">
                <Link to="/account">
                  <UserIcon className="h-3.5 w-3.5" />
                  <span>تنظیمات حساب و رمز عبور</span>
                </Link>
              </Button>

              {isStaff && (
                <Button asChild size="sm" className="bg-navy hover:bg-navy/90 text-white text-xs font-bold shadow dark:bg-primary whitespace-nowrap">
                  <Link to={user.role === 'superadmin' ? '/superadmin' : '/admin'}>
                    {user.role === 'superadmin' ? 'ورود به پنل مدیر کل' : 'ورود به پنل ادمین'}
                  </Link>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  logout()
                  navigate('/login')
                }}
                className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 gap-1 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج از حساب</span>
              </Button>
            </div>
          </div>

          {/* Animated Circular Progress Indicators for Courses & Research Modules */}
          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-xs font-extrabold text-navy dark:text-slate-100">
                نمای کلی پیشرفت دوره‌ها و ماژول‌های پژوهشی
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                به‌روزرسانی زنده بر اساس حضور در جلسات، آزمون‌ها و پرونده‌های پژوهشی
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/35">
                <CircularProgress
                  value={coursesAverageProgress}
                  size={78}
                  strokeWidth={6.5}
                  tone="primary"
                  label="پیشرفت دوره‌ها"
                  sublabel={
                    enrolledCourses.length > 0
                      ? `${toPersianDigits(enrolledCourses.length)} دوره فعال · ${toPersianDigits(certificates.length)} گواهی`
                      : 'هنوز دوره‌ای ثبت‌نام نشده'
                  }
                />
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/35">
                <CircularProgress
                  value={attendanceStats.rate}
                  size={78}
                  strokeWidth={6.5}
                  tone="emerald"
                  label="نرخ حضور در جلسات"
                  sublabel={
                    attendanceStats.total > 0
                      ? `${toPersianDigits(attendanceStats.present)} از ${toPersianDigits(attendanceStats.total)} جلسه`
                      : 'در انتظار اولین جلسه'
                  }
                />
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/35">
                <CircularProgress
                  value={researchProgressMeta.percent}
                  size={78}
                  strokeWidth={6.5}
                  tone="sky"
                  label="ماژول‌های پژوهشی"
                  sublabel={
                    researchProgressMeta.total > 0
                      ? `${toPersianDigits(researchProgressMeta.completed)} از ${toPersianDigits(researchProgressMeta.total)} پروژه تکمیل‌شده`
                      : 'بدون پرونده پژوهشی فعال'
                  }
                />
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/35">
                <CircularProgress
                  value={examAverageScore}
                  size={78}
                  strokeWidth={6.5}
                  tone="amber"
                  label="میانگین آزمون‌ها"
                  sublabel={
                    completedExams.length > 0
                      ? `${toPersianDigits(completedExams.length)} آزمون ثبت‌شده`
                      : 'هنوز آزمونی تکمیل نشده'
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Dashboard Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('courses')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'courses'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>دوره‌ها و فایل‌های جلسات</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('subscriptions')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'subscriptions'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>اشتراک‌ها و آزمون‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('downloads')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'downloads'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>فایل‌ها و فروشگاه من</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('services')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'services'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>پرونده‌های مرکز خدمات</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'attendance'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <CalendarCheck2 className="h-3.5 w-3.5" />
            <span>سوابق حضور و غیاب من</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('certificates')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'certificates'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>مدارک و گواهی‌نامه‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'tickets'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Ticket className="h-3.5 w-3.5" />
            <span>تیکت‌ها و پشتیبانی</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'orders'
                ? 'bg-navy text-white shadow dark:bg-primary'
                : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>تراکنش‌ها و فیش‌ها</span>
          </button>
        </div>

        {/* Tab 1: Enrolled Courses, Recordings & Materials */}
        {activeTab === 'courses' && (
          <div className="mt-6 space-y-6">
            {enrolledCourses.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2">
                {enrolledCourses.map((course: any) => {
                  const delivery = normalizeDeliveryFormat(course)
                  const courseProgress = getCourseProgress(course)
                  return (
                  <div
                    key={course.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                          <span className="text-emerald-700 dark:text-emerald-400">ثبت‌نام تأیید شده</span>
                          <span>·</span>
                          <span className="text-indigo-700 dark:text-indigo-300">{deliveryFormatLabelFa(delivery)}</span>
                          {course.duration && (
                            <>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{course.duration}</span>
                            </>
                          )}
                        </div>

                        <h3 className="text-lg font-bold text-navy dark:text-white leading-7">
                          <Link to={`/courses/${course.id}`} className="hover:text-primary transition-colors">
                            {course.title}
                          </Link>
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {course.description}
                        </p>
                        <p className="mt-2 text-[11px] font-semibold text-primary dark:text-violet-300">
                          {courseProgress.detail}
                        </p>
                      </div>

                      <div className="shrink-0">
                        <CircularProgress
                          value={courseProgress.percent}
                          size={66}
                          strokeWidth={5.5}
                          tone={courseProgress.percent >= 100 ? 'emerald' : 'primary'}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      {course.startsAt && (
                        <span className="inline-flex items-center gap-1 font-bold text-primary">
                          <Clock className="h-3.5 w-3.5" />
                          {persianDateLabel(course.startsAt, true)}
                        </span>
                      )}
                      {(delivery === 'physical' || delivery === 'hybrid') && course.physicalAddress && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                          {course.physicalAddress}
                        </span>
                      )}
                    </div>

                    {/* Online Platform Access Link */}
                    {(delivery === 'online' || delivery === 'hybrid' || course.onlineAccessUrl) && (
                      <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs dark:border-blue-900/40 dark:bg-blue-950/30">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                            <Radio className="h-3.5 w-3.5 text-blue-600" />
                            <span>محیط آنلاین: {course.onlinePlatform || 'پلتفرم وبینار'}</span>
                          </span>
                          {course.onlineLinkReleased && course.onlineAccessUrl ? (
                            <a
                              href={course.onlineAccessUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-blue-700 hover:underline flex items-center gap-1"
                            >
                              ورود مستقیم به جلسه
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-slate-500 text-[11px]">
                              {course.releaseTimingNotes || 'لینک ورود پس از فعال‌سازی توسط برگزارکننده نمایش داده می‌شود'}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Recorded Course Videos (Protected In-Platform Playback + Progress Checklist) */}
                    {course.recordings && course.recordings.length > 0 && (
                      <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                        <div className="flex items-center gap-1.5 font-bold text-navy dark:text-white">
                          <Video className="h-4 w-4 text-primary" />
                          <span>ویدیوهای ضبط‌شده و آرشیو جلسات:</span>
                        </div>
                        <div className="space-y-1.5 mt-2">
                          {course.recordings.map((rec: any, recIdx: number) => {
                            const itemId = String(rec.id || rec.title || `rec-${recIdx}`)
                            const usesFilesForProgress = (course.sessionFiles || []).length > 0
                            const completedIds: string[] = Array.isArray((user as any)?.progressDetails?.[course.id])
                              ? (user as any).progressDetails[course.id]
                              : []
                            const isDone = completedIds.includes(itemId)
                            return (
                            <div
                              key={rec.id || recIdx}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white p-2.5 border border-slate-200 dark:bg-slate-900 dark:border-slate-800"
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                {!usesFilesForProgress && (
                                  <input
                                    type="checkbox"
                                    aria-label={`تکمیل ${rec.title}`}
                                    checked={isDone}
                                    disabled={togglingProgressId === `${course.id}:${itemId}`}
                                    onChange={(e) => void toggleCourseProgressItem(course.id, itemId, e.target.checked)}
                                    className="mt-1 h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                                  />
                                )}
                                <div className="space-y-0.5 min-w-0">
                                  <p className={`font-semibold truncate ${isDone ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                                    {rec.title}
                                  </p>
                                  {rec.notes && (
                                    <p className="text-[10px] text-slate-400">{rec.notes}</p>
                                  )}
                                </div>
                              </div>
                                {rec.url ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMediaModal({
                                        title: `${course.title} · ${rec.title}`,
                                        url: rec.url,
                                        subtitle: rec.platform ? `پخش محافظت‌شده · ${rec.platform}` : 'پخش محافظت‌شده در پلتفرم',
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0 mr-2"
                                  >
                                    <PlayCircle className="h-3.5 w-3.5" />
                                    پخش در سایت
                                  </button>
                                ) : (
                                  <span className="text-xs text-amber-700">لینک یا فایل هنوز ثبت نشده</span>
                                )}
                            </div>
                          )})}
                        </div>
                      </div>
                    )}

                    {/* Supplementary Session Files (Protected In-Platform Reader + Progress Checklist) */}
                    {course.sessionFiles && course.sessionFiles.length > 0 && (
                      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                          کتابچه‌ها و فایل‌های تکمیلی ({toPersianDigits(course.sessionFiles.length)} فایل · مطالعه محافظت‌شده در سایت):
                        </p>
                        <div className="space-y-1.5">
                          {course.sessionFiles.map((sf: any, sfIdx: number) => {
                            const itemId = String(sf.id || sf.title || `session-${sfIdx}`)
                            const completedIds: string[] = Array.isArray((user as any)?.progressDetails?.[course.id])
                              ? (user as any).progressDetails[course.id]
                              : []
                            const isDone = completedIds.includes(itemId)
                            return (
                            <div
                              key={sf.id || sfIdx}
                              className="flex items-center justify-between gap-2 text-xs rounded-lg bg-slate-50 p-2 dark:bg-slate-800/50"
                            >
                              <label className="inline-flex items-center gap-2 truncate max-w-[240px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isDone}
                                  disabled={togglingProgressId === `${course.id}:${itemId}`}
                                  onChange={(e) => void toggleCourseProgressItem(course.id, itemId, e.target.checked)}
                                  className="h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary shrink-0"
                                />
                                <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                                <span className={`truncate ${isDone ? 'line-through text-slate-400' : ''}`}>
                                  {sf.title} ({sf.fileSize || 'فایل'})
                                </span>
                              </label>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMediaModal({
                                      title: sf.title,
                                      url: sf.fileUrl,
                                      subtitle: `${course.title} · مطالعه محافظت‌شده در پلتفرم`,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-xs text-primary font-bold hover:bg-primary/15"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  مطالعه در پلتفرم
                                </button>
                              </div>
                            </div>
                          )})}
                        </div>
                      </div>
                    )}
                  </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <BookOpen className="h-12 w-12 text-slate-300 dark:text-slate-700" />
                <h3 className="mt-4 text-base font-bold text-navy dark:text-white">
                  هنوز در دوره‌ای ثبت‌نام نکرده‌اید
                </h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  برای شروع یادگیری و دسترسی به فایل‌های آموزشی، از کاتالوگ دوره‌های تخصصی دیدن فرمایید.
                </p>
                <Button asChild size="sm" className="mt-5 text-xs font-bold bg-navy text-white dark:bg-primary">
                  <Link to="/courses">مشاهده دوره‌ها و کارگاه‌های علمی</Link>
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Tab: Subscriptions & Exam Attempts */}
        {activeTab === 'subscriptions' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-navy dark:text-white">
                    اشتراک‌های فعال بانک سؤال و دسترسی‌های آکادمی
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    مشاهده مجموعه‌های فعال و مرور تاریخچه آزمون‌های زمان‌دار شما
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline" className="text-xs font-bold">
                    <Link to="/departments/questions">ورود به بانک سؤال</Link>
                  </Button>
                  <Button asChild size="sm" className="bg-navy text-white dark:bg-primary text-xs font-bold">
                    <Link to="/departments/subscriptions">خرید یا تمدید اشتراک</Link>
                  </Button>
                </div>
              </div>

              {(subscriptionData?.access?.systems || []).length > 0 ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(subscriptionData.access.systems as string[]).map((sys) => {
                    const matchedPlan = (subscriptionData?.plans || []).find((p: any) => p.system === sys)
                    const exp = subscriptionData?.access?.expires?.[sys]
                    return (
                      <div
                        key={sys}
                        className="rounded-xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">اشتراک فعال</span>
                          {exp && (
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              اعتبار تا {formatToPersianDate(exp)}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-extrabold text-navy dark:text-white">
                          {matchedPlan?.title || sys}
                        </h4>
                        <div className="pt-2 flex items-center gap-3 text-xs font-bold">
                          <Link to="/departments/questions" className="text-primary hover:underline">
                            شروع تمرین
                          </Link>
                          <Link to="/departments/timed-exam" className="text-slate-600 dark:text-slate-300 hover:text-primary">
                            ساخت آزمون
                          </Link>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    در حال حاضر اشتراک فعالی ندارید (بخش رایگان بانک سؤال همواره در دسترس شماست).
                  </p>
                  <Button asChild size="sm" className="text-xs font-bold">
                    <Link to="/departments/subscriptions">مشاهده بسته‌های اشتراک</Link>
                  </Button>
                </div>
              )}

              {examAttempts.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-bold text-navy dark:text-white">
                    آخرین آزمون‌های زمان‌دار ({toPersianDigits(examAttempts.length)} آزمون)
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {examAttempts.slice(0, 6).map((ex) => (
                      <Link
                        key={ex.id}
                        to={`/departments/timed-exam?attempt=${encodeURIComponent(ex.id)}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-primary transition-colors text-xs"
                      >
                        <div>
                          <div className="font-bold text-navy dark:text-white">
                            آزمون {toPersianDigits(ex.count || ex.questionIds?.length || 0)} سؤالی
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {formatToPersianDate(ex.createdAt || ex.deadline)}
                            {ex.result ? ` · ${toPersianDigits(ex.result.correct)} درست / ${toPersianDigits(ex.result.wrong)} غلط` : ''}
                          </div>
                        </div>
                        <span className="font-mono text-sm font-black text-primary tabular-nums">
                          {ex.result ? `${toPersianDigits(ex.result.percent)}٪` : 'مشاهده'}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab: Purchased Educational Products & Print Tracking */}
        {activeTab === 'downloads' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-navy dark:text-white">
                    پمفلت‌ها، کتابچه‌ها و سفارش‌های فروشگاه آموزشی
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    مطالعه مستقیم فایل‌های خریداری‌شده در محیط پلتفرم یا پیگیری وضعیت چاپ و ارسال فیزیکی
                  </p>
                </div>
                <Button asChild size="sm" className="bg-navy text-white dark:bg-primary text-xs font-bold">
                  <Link to="/departments/shop">مشاهده فروشگاه آموزشی</Link>
                </Button>
              </div>

              {purchasedProducts.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {purchasedProducts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-4 space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-primary">
                            {item.deliveryMode === 'print' ? 'نسخه چاپی و فیزیکی' : 'فایل دیجیتال'}
                          </span>
                          <h4 className="text-sm font-extrabold text-navy dark:text-white mt-0.5">{item.title}</h4>
                        </div>
                        <span className="font-mono font-bold tabular-nums text-navy dark:text-white">
                          {Number(item.amountToman || 0).toLocaleString('fa-IR')} تومان
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                        <span>
                          وضعیت پرداخت:{' '}
                          <strong className={item.paid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                            {item.status}
                          </strong>
                        </span>
                        {item.fulfillmentStatus && (
                          <span className="rounded bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                            ارسال: {FULFILLMENT_LABELS[item.fulfillmentStatus] || item.fulfillmentStatus}
                          </span>
                        )}
                        {item.deliveryTracking && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(String(item.deliveryTracking))
                              toast.success('کد رهگیری پستی کپی شد.')
                            }}
                            className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                            title="کپی کد رهگیری"
                          >
                            <span>کد رهگیری: {item.deliveryTracking}</span>
                            <Copy className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {item.paid && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                if (item.isExternal) {
                                  const res = await apiFetch(`/api/user/products/${item.productId}/download?format=json`)
                                  if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
                                    const d = await res.json()
                                    setMediaModal({
                                      title: d.title || item.title,
                                      url: d.externalUrl,
                                      subtitle: 'مطالعه محافظت‌شده در پلتفرم',
                                    })
                                    return
                                  }
                                }
                                setMediaModal({
                                  title: item.title,
                                  url: `/api/user/products/${item.productId}/download?inline=1`,
                                  subtitle: 'مطالعه محافظت‌شده در پلتفرم',
                                })
                              } catch {
                                toast.error('خطا در باز کردن فایل')
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-white px-3.5 py-1.5 font-bold hover:opacity-95"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>مطالعه محافظت‌شده در پلتفرم</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    هنوز محصولی از فروشگاه پمفلت و بنرهای آموزشی تهیه نکرده‌اید.
                  </p>
                  <Button asChild size="sm" variant="outline" className="text-xs font-bold">
                    <Link to="/departments/shop">ورود به فروشگاه آموزشی</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab: Research & Academic Services Center Requests */}
        {activeTab === 'services' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-navy dark:text-white">
                    پرونده‌های ثبت‌شده در مرکز خدمات علمی و پژوهشی
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    مشاهده پیشرفت، دریافت فایل‌های نهایی و پرداخت آنی اقساط خدمات
                  </p>
                </div>
                <Button asChild size="sm" className="bg-navy text-white dark:bg-primary text-xs font-bold">
                  <Link to="/services">ثبت درخواست خدمت جدید</Link>
                </Button>
              </div>

              {researchRequests.length > 0 ? (
                <div className="space-y-3">
                  {researchRequests.map((req) => (
                    <Link
                      key={req.id}
                      to={`/services/track/${encodeURIComponent(req.id)}`}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-primary transition-colors text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-primary">{req.trackingCode || req.id}</span>
                          <span className="text-slate-500">·</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{req.statusLabel || req.status}</span>
                        </div>
                        <h4 className="text-sm font-extrabold text-navy dark:text-white">
                          {req.title || req.serviceTitle}
                        </h4>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {Number(req.quotedAmountToman || req.finalAmountToman || 0) > 0 && (
                          <span className="font-mono font-bold tabular-nums text-navy dark:text-white">
                            {Number(req.finalAmountToman || req.quotedAmountToman).toLocaleString('fa-IR')} تومان
                          </span>
                        )}
                        <ChevronLeft className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    هنوز درخواستی در مرکز خدمات علمی، آماری یا پژوهشی ثبت نکرده‌اید.
                  </p>
                  <Button asChild size="sm" variant="outline" className="text-xs font-bold">
                    <Link to="/services">مشاهده تعرفه‌ها و ثبت سفارش</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Attendance Records (Critical Requirement 6) */}
        {activeTab === 'attendance' && (
          <div className="mt-6 space-y-6">
            {/* Participation Metrics Banner */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CalendarCheck2 className="h-3.5 w-3.5" />
                    <span>سیستم نظارت و کنترل کیفی آکادمیک</span>
                  </div>
                  <h3 className="text-xl font-black text-navy dark:text-white">
                    کارنامه و سوابق حضور و غیاب
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    حضور در جلسات جهت صدور مدارک معتبر و دسترسی به فایل‌های ضبط‌شده بررسی و احراز می‌گردد.
                  </p>
                </div>

                <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-800/60 px-5 py-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shrink-0">
                  <CircularProgress
                    value={attendanceStats.rate}
                    size={70}
                    strokeWidth={6}
                    tone="emerald"
                  />
                  <div className="text-right space-y-0.5">
                    <span className="text-xs font-extrabold text-navy dark:text-white block">نرخ مشارکت شما</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {toPersianDigits(attendanceStats.present)} جلسه حاضر از {toPersianDigits(attendanceStats.total)} جلسه
                    </span>
                  </div>
                </div>
              </div>

              {/* 4 Quick Stat Counters */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 p-3.5 border border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">کل جلسات ارزیابی‌شده</span>
                  <span className="mt-1 font-mono text-xl font-black text-navy dark:text-white">
                    {toPersianDigits(attendanceStats.total)}
                  </span>
                </div>

                <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 border border-emerald-200 dark:border-emerald-800">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 block">جلسات حاضر (تأییدشده)</span>
                  <span className="mt-1 font-mono text-xl font-black text-emerald-600 dark:text-emerald-400">
                    {toPersianDigits(attendanceStats.present)}
                  </span>
                </div>

                <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 p-3.5 border border-amber-200 dark:border-amber-800">
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 block">مرخصی موجه</span>
                  <span className="mt-1 font-mono text-xl font-black text-amber-600 dark:text-amber-400">
                    {toPersianDigits(attendanceRecords.filter((a) => a.status === 'excused').length)}
                  </span>
                </div>

                <div className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 p-3.5 border border-rose-200 dark:border-rose-800">
                  <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 block">غیبت غیرموجه</span>
                  <span className="mt-1 font-mono text-xl font-black text-rose-600 dark:text-rose-400">
                    {toPersianDigits(attendanceRecords.filter((a) => a.status === 'absent').length)}
                  </span>
                </div>
              </div>
            </div>

            {/* Attendance Records List */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h4 className="text-sm font-bold text-navy dark:text-white mb-4 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>ریز گزارش جلسات و کارنامه مستند</span>
              </h4>

              {attendanceRecords.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 pb-3 text-slate-400 dark:border-slate-800">
                        <th className="py-3 font-bold">عنوان رویداد / وبینار</th>
                        <th className="py-3 font-bold">جلسه</th>
                        <th className="py-3 font-bold">وضعیت حضور</th>
                        <th className="py-3 font-bold">توضیحات و مرجع ثبت</th>
                        <th className="py-3 font-bold">تاریخ و ساعت ثبت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {attendanceRecords.map((att) => (
                        <tr key={att.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 font-bold text-navy dark:text-white">
                            {att.eventTitle}
                          </td>
                          <td className="py-3.5 font-mono text-slate-600 dark:text-slate-300">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold dark:bg-slate-800">
                              جلسه {toPersianDigits(att.sessionNumber)}
                            </span>
                          </td>
                          <td className="py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                att.status === 'present'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : att.status === 'excused'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              }`}
                            >
                              {att.status === 'present' ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>حاضر در جلسه</span>
                                </>
                              ) : att.status === 'excused' ? (
                                <>
                                  <Clock className="h-3 w-3" />
                                  <span>مرخصی موجه</span>
                                </>
                              ) : (
                                <>
                                  <AlertCircle className="h-3 w-3" />
                                  <span>غیبت</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3.5 text-slate-600 dark:text-slate-400 max-w-xs">
                            <span className="truncate block">
                              {att.notes || 'حضور تأیید شد'} ({att.markedBy || 'آموزش'})
                            </span>
                          </td>
                          <td className="py-3.5 font-mono text-slate-400 text-[11px]">
                            {formatToPersianDate(att.markedAt, { showTime: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">
                  <CalendarCheck2 className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="font-semibold text-slate-500 dark:text-slate-400">
                    هنوز جلسه حضور و غیابی برای حساب کاربری شما ثبت نشده است.
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    با شروع دوره‌ها و وبینارهای ثبت‌نام شده، گزارش هفتگی حضور در این بخش به‌روزرسانی خواهد شد.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Certificates & Course Documents (Requirement 6) */}
        {activeTab === 'certificates' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-bold text-navy dark:text-white mb-2">
                مدارک رسمی، گواهی‌نامه‌ها و کارنامه‌ها
              </h3>
              <p className="text-xs text-slate-500 mb-6">
                مدارک صادر شده با شماره استعلام رسمی، بارکد اصالت و امضای هیئت مؤسس بایونوا قابل دانلود و پرینت است.
              </p>

              {certificates.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {certificates.map((cert) => {
                    const verifyCode = cert.certificateNo || cert.verificationCode || cert.id
                    return (
                      <div
                        key={cert.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-800/40 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span className="text-primary font-bold flex items-center gap-1.5">
                              <span>
                                {cert.role === 'instructor'
                                  ? 'گواهی تقدیر مدرس (Appreciation)'
                                  : cert.docType === 'certificate'
                                    ? 'گواهی رسمی پایان دوره'
                                    : 'کارنامه علمی'}
                              </span>
                            </span>
                            <span className="font-mono tabular-nums">
                              {cert.fileUrl ? cert.fileSize || 'PDF' : 'ثبت‌شده'}
                            </span>
                          </div>

                          <h4 className="text-sm font-extrabold text-navy dark:text-white leading-6">
                            {cert.title}
                          </h4>
                          {cert.englishName && (
                            <p className="mt-0.5 text-[11px] font-mono text-amber-700 dark:text-amber-300" dir="ltr">
                              {cert.englishName}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            دوره: {cert.courseTitle}
                            {cert.courseNameEn ? ` (${cert.courseNameEn})` : ''}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            صادرکننده: {cert.issuedBy}
                          </p>
                          {cert.expiresAt && (
                            <p className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                              مهلت نگهداری فایل در سامانه: تا {formatToPersianDate(cert.expiresAt)} (پیشنهاد می‌شود PDF را ذخیره کنید)
                            </p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/70 px-3 py-1.5 text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">شماره گواهی / کد استعلام:</span>
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/verify-certificate/${encodeURIComponent(verifyCode)}`}
                                dir="ltr"
                                className="font-mono font-bold text-primary hover:underline inline-flex items-center gap-1"
                              >
                                <span>{verifyCode}</span>
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(
                                    `${window.location.origin}/verify-certificate/${encodeURIComponent(verifyCode)}`
                                  )
                                  toast.success('لینک استعلام گواهی‌نامه کپی شد.')
                                }}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                                title="کپی لینک استعلام گواهی‌نامه"
                                aria-label="کپی لینک استعلام گواهی‌نامه"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatToPersianDate(cert.issuedAt)}
                          </span>

                          {cert.fileUrl ? (
                            <a
                              href={`/api/certificates/download/${encodeURIComponent(verifyCode)}?token=${encodeURIComponent(cert.downloadToken || '')}`}
                              download={cert.fileName}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3.5 py-1.5 text-xs font-bold text-white hover:bg-navy/90 dark:bg-primary transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>دانلود فایل PDF</span>
                            </a>
                          ) : cert.pdfStatus === 'purged_for_storage' ? (
                            <Link
                              to={`/verify-certificate/${encodeURIComponent(verifyCode)}`}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                            >
                              <span>فایل آرشیو شده · مشاهده استعلام رسمی</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              کد استعلام فعال · فایل PDF در حال آماده‌سازی
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">
                  تاکنون مدرک یا گواهی جدیدی برای شما صادر نشده است. پس از پایان دوره‌ها و تأیید حضور، مدارک در این بخش قرار می‌گیرند.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Support Tickets (Requirement 8) */}
        {activeTab === 'tickets' && (
          <div className="mt-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-navy dark:text-white">
                  سیستم تیکت‌های پشتیبانی
                </h3>
                <p className="text-xs text-slate-500">
                  ارتباط مستقیم با کارشناسان آموزشی، مالی و فنی بایونوا.
                </p>
              </div>

              <Button
                size="sm"
                onClick={() => setIsCreatingTicket(true)}
                className="text-xs font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ثبت تیکت جدید</span>
              </Button>
            </div>

            {tickets.length > 0 ? (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          {t.ticketNumber}
                        </span>
                        <h4 className="text-xs font-bold text-navy dark:text-white">
                          {t.subject}
                        </h4>
                      </div>

                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                          t.status === 'open'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                            : t.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : t.status === 'closed'
                            ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {TICKET_STATUS_LABELS[t.status] || 'در حال بررسی'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>دسته: {TICKET_CATEGORY_LABELS[t.category] || t.category} · پیام‌ها: {toPersianDigits(t.messages?.length || 1)}</span>
                      <span className="font-mono tabular-nums">{formatToPersianDate(t.updatedAt, { showTime: true })}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                شما تاکنون تیکت پشتیبانی ثبت نکرده‌اید.
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Orders & Financial Transactions */}
        {activeTab === 'orders' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-navy dark:text-white">
                    پیگیری سفارش‌ها، فیش‌های واریزی و وضعیت ثبت‌نام
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    مراحل بررسی هر سفارش و اقدام بعدی مورد نیاز شما به‌صورت شفاف نمایش داده می‌شود.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={fetchDashboardData}
                  disabled={loadingOrders}
                  className="text-xs font-bold gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                  به‌روزرسانی وضعیت
                </Button>
              </div>

              {ordersError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between gap-3 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                  <span>{ordersError}</span>
                  <Button type="button" size="sm" variant="outline" onClick={fetchDashboardData} className="text-xs">
                    تلاش مجدد
                  </Button>
                </div>
              )}

              {loadingOrders && orders.length === 0 ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                  ))}
                </div>
              ) : orders.length > 0 ? (
                <div className="space-y-4">
                  {orders.map((o) => {
                    const isApproved = o.status === 'تأیید و پرداخت شد' || o.status === 'تکمیل شده'
                    const isRejected = o.status === 'نیازمند اصلاح یا رد شده'
                    const isCancelled = o.status === 'لغو شده'
                    const isPending = !isApproved && !isRejected && !isCancelled
                    const hasReceipt = Boolean(o.receipt?.trackingCode || o.trackingCode || o.receipt?.receiptImageUrl)
                    const linkedCourse = content.courses.find((c) => c.id === o.serviceId)
                    const delivery = linkedCourse ? normalizeDeliveryFormat(linkedCourse) : null

                    const steps = [
                      { label: 'ثبت سفارش', state: 'done' as const },
                      { label: 'دریافت رسید', state: hasReceipt ? ('done' as const) : ('active' as const) },
                      {
                        label: 'بررسی مالی',
                        state: isApproved || isRejected || isCancelled
                          ? ('done' as const)
                          : hasReceipt
                          ? ('active' as const)
                          : ('todo' as const),
                      },
                      {
                        label: isRejected ? 'نیازمند اصلاح / رد شده' : isCancelled ? 'لغو شده' : 'تأیید و فعال‌سازی',
                        state: isApproved
                          ? ('done' as const)
                          : isRejected || isCancelled
                          ? ('error' as const)
                          : ('todo' as const),
                      },
                    ]

                    const nextActionText = isApproved
                      ? 'ثبت‌نام شما نهایی شده است. از تب «دوره‌ها و فایل‌های جلسات» به لینک کلاس آنلاین، فایل‌ها و ضبط‌ها دسترسی دارید.'
                      : isRejected
                      ? 'فیش شما نیازمند بررسی مجدد است. لطفاً علت اعلام‌شده را بررسی کرده و در صورت نیاز مجدداً فیش صحیح را ثبت یا از طریق تیکت با بخش مالی هماهنگ کنید.'
                      : isCancelled
                      ? 'این سفارش لغو شده است. برای ثبت‌نام مجدد می‌توانید به صفحه رویداد مراجعه فرمایید.'
                      : hasReceipt
                      ? 'فیش و کد پیگیری شما دریافت شده و در صف بررسی کارشناسان مالی بایونوا قرار دارد. نیازی به ارسال مجدد نیست.'
                      : 'لطفاً انتقال وجه را انجام داده و کد پیگیری رسید را برای بررسی مالی ارسال نمایید.'

                    return (
                      <div
                        key={o.id}
                        className={`rounded-2xl border p-5 text-xs space-y-4 ${
                          isApproved
                            ? 'border-emerald-200 bg-emerald-50/20 dark:border-emerald-900/50 dark:bg-emerald-950/10'
                            : isRejected
                            ? 'border-rose-200 bg-rose-50/20 dark:border-rose-900/50 dark:bg-rose-950/10'
                            : 'border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/20'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-extrabold text-navy dark:text-white">{o.serviceTitle}</span>
                              <span
                                className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                                  isApproved
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : isRejected
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                    : isPending
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {o.status}
                              </span>
                              {delivery && (
                                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                  {deliveryFormatLabelFa(delivery)}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                              <span>شماره سفارش: {o.id}</span>
                              {(o.receipt?.trackingCode || o.trackingCode) && (
                                <span>کد پیگیری: {o.receipt?.trackingCode || o.trackingCode}</span>
                              )}
                              <span>ثبت: {formatToPersianDate(o.createdAt)}</span>
                              {linkedCourse?.startsAt && (
                                <span className="font-sans text-primary font-semibold">
                                  شروع رویداد: {persianDateLabel(linkedCourse.startsAt, true)}
                                </span>
                              )}
                            </div>
                          </div>

                          {(() => {
                            const orderTax = extractOrderTaxBreakdown(o)
                            return (
                              <div className="text-left shrink-0">
                                <span className="font-mono text-base font-black text-navy dark:text-white block">
                                  {toPersianDigits(orderTax.totalToman.toLocaleString('fa-IR'))} تومان
                                </span>
                                {orderTax.hasStoredTax && (
                                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                    پایه {toPersianDigits(orderTax.baseToman.toLocaleString('fa-IR'))} + مالیات{' '}
                                    {toPersianDigits(String(orderTax.taxRatePercent))}٪ ({toPersianDigits(orderTax.taxAmountToman.toLocaleString('fa-IR'))})
                                  </span>
                                )}
                                {o.discountCode && (
                                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                    کد تخفیف: {o.discountCode}
                                  </span>
                                )}
                              </div>
                            )
                          })()}
                        </div>

                        {/* 4-Step Visual Status Timeline */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                          {steps.map((st, idx) => (
                            <div
                              key={st.label}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-bold ${
                                st.state === 'done'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : st.state === 'active'
                                  ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                  : st.state === 'error'
                                  ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900'
                              }`}
                            >
                              {st.state === 'done' ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : st.state === 'error' ? (
                                <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                              ) : st.state === 'active' ? (
                                <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                              ) : (
                                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[9px]">
                                  {toPersianDigits(idx + 1)}
                                </span>
                              )}
                              <span className="truncate">{st.label}</span>
                            </div>
                          ))}
                        </div>

                        {/* Rejection Reason Callout */}
                        {isRejected && o.rejectionReason && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                            <span className="font-extrabold">علت رد یا درخواست اصلاح فیش: </span>
                            <span>{o.rejectionReason}</span>
                          </div>
                        )}

                        {/* Next Action Guidance + Quick Buttons */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3">
                          <div className="text-slate-600 dark:text-slate-300 leading-5">
                            <span className="font-extrabold text-navy dark:text-white">اقدام بعدی شما: </span>
                            <span>{nextActionText}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {o.receipt?.receiptImageUrl && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setViewingReceiptModal(o.receipt.receiptImageUrl)}
                                className="text-xs font-bold gap-1 h-8"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                مشاهده رسید
                              </Button>
                            )}
                            {isApproved && (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => setActiveTab('courses')}
                                className="text-xs font-bold bg-navy text-white dark:bg-primary h-8"
                              >
                                ورود به دوره
                              </Button>
                            )}
                            {isRejected && o.serviceId && (
                              <Button asChild size="sm" className="text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 h-8">
                                <Link to={`/checkout/${o.serviceId}`}>ارسال مجدد فیش</Link>
                              </Button>
                            )}
                            {linkedCourse && (
                              <Button asChild size="sm" variant="ghost" className="text-xs font-bold h-8">
                                <Link to={`/courses/${linkedCourse.id}`}>صفحه رویداد</Link>
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="py-10 text-center space-y-3">
                  <p className="text-xs text-slate-500">تاکنون سفارشی برای حساب شما ثبت نشده است.</p>
                  <Button asChild size="sm" className="bg-navy text-white dark:bg-primary text-xs font-bold">
                    <Link to="/courses">مشاهده رویدادها و دوره‌ها</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* New Ticket Modal */}
      <Dialog open={isCreatingTicket} onOpenChange={setIsCreatingTicket}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white">
              ثبت تیکت پشتیبانی جدید
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateTicket} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">موضوع تیکت</Label>
              <Input
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="مثال: سوال در خصوص نرم‌افزار R جلسه سوم"
                className="text-xs h-9"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">دسته‌بندی</Label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-2 text-xs dark:bg-slate-900 dark:border-slate-800"
                >
                  <option value="courses">آموزش و دوره‌ها</option>
                  <option value="finance">مالی و فیش بانکی</option>
                  <option value="technical">پشتیبانی فنی و سرور</option>
                  <option value="research">مشاوره پژوهشی</option>
                  <option value="general">عمومی</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">اولویت</Label>
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-2 text-xs dark:bg-slate-900 dark:border-slate-800"
                >
                  <option value="low">عادی</option>
                  <option value="medium">متوسط</option>
                  <option value="high">بالا</option>
                  <option value="urgent">فوری</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">شرح پیام</Label>
              <Textarea
                required
                rows={4}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="مشکل، سوال یا درخواست خود را به تفصیل بیان فرمایید..."
                className="text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreatingTicket(false)}
                className="text-xs"
              >
                انصراف
              </Button>
              <Button
                type="submit"
                disabled={submittingTicket}
                size="sm"
                className="text-xs font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary"
              >
                {submittingTicket ? 'در حال ارسال...' : 'ارسال تیکت به پشتیبانی'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Ticket Details & Thread Conversation Modal */}
      <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <DialogContent dir="rtl" className="max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white flex flex-wrap items-center justify-between gap-2">
              <span>تیکت {selectedTicket?.ticketNumber}: {selectedTicket?.subject}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                وضعیت: {TICKET_STATUS_LABELS[selectedTicket?.status || ''] || 'در حال بررسی'}
              </span>
            </DialogTitle>
          </DialogHeader>

          {/* Messages Thread */}
          <div className="flex-1 overflow-y-auto space-y-3 p-1 my-2">
            {selectedTicket?.messages?.map((msg: any) => (
              <div
                key={msg.id}
                className={`p-3 rounded-xl text-xs space-y-1 ${
                  msg.sender === 'user'
                    ? 'bg-slate-100 text-slate-800 mr-auto max-w-[85%] dark:bg-slate-800 dark:text-slate-200'
                    : 'bg-primary/10 text-primary border border-primary/20 ml-auto max-w-[85%]'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-[11px]">
                  <span>{msg.senderName}</span>
                  <span className="font-mono text-slate-400 font-normal text-[10px]">
                    {formatToPersianDate(msg.timestamp, { showTime: true })}
                  </span>
                </div>
                <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
              </div>
            ))}
          </div>

          {/* Reply Form */}
          <form onSubmit={handleReplyTicket} className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2">
            <Textarea
              rows={2}
              required
              value={ticketReplyText}
              onChange={(e) => setTicketReplyText(e.target.value)}
              placeholder="پاسخ خود را اینجا بنویسید..."
              className="text-xs"
            />
            <div className="flex justify-end">
              <Button size="sm" type="submit" className="text-xs font-bold bg-navy text-white dark:bg-primary gap-1">
                <Send className="h-3 w-3" />
                <span>ارسال پاسخ</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Receipt Image Preview Modal */}
      <Dialog open={!!viewingReceiptModal} onOpenChange={(open) => !open && setViewingReceiptModal(null)}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white">
              تصویر فیش واریزی ثبت‌شده
            </DialogTitle>
          </DialogHeader>
          {viewingReceiptModal && (
            <div className="mt-2 flex flex-col items-center gap-3">
              <img
                src={viewingReceiptModal}
                alt="تصویر رسید واریز"
                className="max-h-[70vh] w-auto rounded-xl border border-slate-200 object-contain dark:border-slate-800"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
      {/* In-platform External Media & PDF Viewer Modal */}
      <ExternalMediaModal
        target={mediaModal}
        onClose={() => setMediaModal(null)}
      />
    </div>
  )
}
