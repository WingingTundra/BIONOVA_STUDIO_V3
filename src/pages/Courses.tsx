import {persianDateLabel} from '@/lib/mediaPresentation'
import { apiFetch } from '@/lib/api'
import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  Layers,
  Timer,
  Monitor,
  Sparkles,
  CreditCard,
  ArrowRight,
  Radio,
  BookOpen,
  Star,
  MapPin,
  Calendar as CalendarIcon,
  LayoutGrid,
  Users,
  AlertCircle,
  HelpCircle,
  Archive,
  PlayCircle,
  Clock,
  Send,
  Video,
  Trash2,
  Image as ImageIcon,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Award,
  X,
  Upload,
  RefreshCw,
  Eye,
  User
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PersianCalendar, type CalendarEvent } from '@/components/PersianCalendar'
import { services } from '@/data/courses'
import { useContent } from '@/context/ContentContext'
import { useAuth } from '@/context/AuthContext'
import { recordBrowsingHistory } from '@/lib/history'
import { toPersianDigits, gregorianToJalali } from '@/lib/persianDate'
import {
  classifyEventLifecycle,
  sortEventsForCategory,
  normalizeDeliveryFormat,
  deliveryFormatLabelFa,
  eventLifecycleLabelFa,
} from '@/lib/eventsV5'

export default function Courses() {
  const { content, reloadCms, saveCourses } = useContent()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin' || user?.isStaff

  // View state: 'grid' or 'calendar'
  const [viewMode, setViewMode] = useState<'grid' | 'calendar'>('grid')
  // Active main tab: 'active_events' | 'archived_events' | 'services'
  const [activeTab, setActiveTab] = useState<'active_events' | 'archived_events' | 'services'>('active_events')

  // Live availability & capacity mapping: eventId -> { status, data }
  const [availability, setAvailability] = useState<
    Record<string, { status: 'loading' | 'ready' | 'error'; data?: any }>
  >({})

  // Real reviews loaded once for honest per-event rating summaries
  const [allReviews, setAllReviews] = useState<any[]>([])
  const [reviewsLoaded, setReviewsLoaded] = useState(false)

  // Inline confirmation states (no window.confirm in iframe)
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null)
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null)

  // Archived Events Pagination
  const [archivePage, setArchivePage] = useState(1)
  const ARCHIVE_ITEMS_PER_PAGE = 4

  // Interactive Archived Event Detail Modal (Gallery, Ratings & Reviews)
  const [selectedArchiveEvent, setSelectedArchiveEvent] = useState<any | null>(null)
  const [archiveReviews, setArchiveReviews] = useState<any[]>([])
  const [loadingArchiveReviews, setLoadingArchiveReviews] = useState(false)
  const [newPhotoUrl, setNewPhotoUrl] = useState('')
  const [newPhotoCaption, setNewPhotoCaption] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  // Review submission state for participant
  const [reviewForm, setReviewForm] = useState({
    professorRating: 5,
    venueRating: 5,
    organizationRating: 5,
    comment: '',
    authorName: ''
  })
  const [submittingReview, setSubmittingReview] = useState(false)

  // Waitlist Modal
  const [waitlistEvent, setWaitlistEvent] = useState<any | null>(null)
  const [waitlistName, setWaitlistName] = useState('')
  const [waitlistPhone, setWaitlistPhone] = useState('')
  const [waitlistEmail, setWaitlistEmail] = useState('')
  const [submittingWaitlist, setSubmittingWaitlist] = useState(false)

  // Questions Modal
  const [questionEvent, setQuestionEvent] = useState<any | null>(null)
  const [questionText, setQuestionText] = useState('')
  const [eventQuestionsList, setEventQuestionsList] = useState<any[]>([])
  const [submittingQuestion, setSubmittingQuestion] = useState(false)

  const loadEventAvailability = (courseId: string) => {
    setAvailability((prev) => ({ ...prev, [courseId]: { status: 'loading', data: prev[courseId]?.data } }))
    apiFetch(`/api/events/${courseId}/availability`)
      .then((res) => {
        if (!res.ok) throw new Error('availability_failed')
        return res.json()
      })
      .then((data) => {
        setAvailability((prev) => ({ ...prev, [courseId]: { status: 'ready', data } }))
      })
      .catch(() => {
        setAvailability((prev) => ({ ...prev, [courseId]: { status: 'error' } }))
      })
  }

  // Fetch live availability for all courses (never fabricates seat counts)
  useEffect(() => {
    content.courses.forEach((c) => {
      loadEventAvailability(c.id)
    })
  }, [content.courses])

  // Fetch real reviews once for honest archived event rating summaries
  useEffect(() => {
    apiFetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setAllReviews(data)
      })
      .catch(() => {})
      .finally(() => setReviewsLoaded(true))
  }, [])

  const handleTrackCourse = (id: string, title: string) => {
    recordBrowsingHistory({
      id,
      title,
      category: 'course',
      url: `/courses/${id}`
    })
  }

  // Active (ongoing, upcoming, cancelled/undated) sorted by actual start timestamp
  const activeEvents = useMemo(() => {
    const filtered = content.courses.filter((c: any) => {
      const lifecycle = classifyEventLifecycle(c)
      return lifecycle !== 'completed' && c.status !== 'archived' && c.status !== 'completed'
    })
    return sortEventsForCategory(filtered, 'upcoming')
  }, [content.courses])

  const archivedEvents = useMemo(() => {
    const filtered = content.courses.filter((c: any) => {
      const lifecycle = classifyEventLifecycle(c)
      return lifecycle === 'completed' || c.status === 'archived' || c.status === 'completed'
    })
    return sortEventsForCategory(filtered, 'completed')
  }, [content.courses])

  // Map courses to Persian calendar events
  const calendarEvents: CalendarEvent[] = useMemo(() => {
    return content.courses.filter(c => c.startsAt).map((c) => {
      const d = new Date(c.startsAt!)
      const jalali = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate())
      const avail = availability[c.id]?.data

      return {
        id: c.id,
        title: c.title,
        jy: jalali.jy,
        jm: jalali.jm,
        jd: jalali.jd,
        time: d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        format: c.format,
        deliveryFormat: c.deliveryFormat,
        level: c.level,
        price: c.price,
        remainingSeats: avail?.remainingSeats,
        url: `/courses/${c.id}`
      }
    })
  }, [content.courses, availability])

  // Open Waitlist modal
  const handleOpenWaitlist = (c: any) => {
    setWaitlistEvent(c)
    setWaitlistName(user?.name || '')
    setWaitlistPhone(user?.phone || '')
    setWaitlistEmail(user?.email || '')
  }

  // Submit Waitlist
  const handleSubmitWaitlist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!waitlistName.trim() || (!waitlistPhone.trim() && !waitlistEmail.trim())) {
      toast.error('لطفاً نام و حداقل یک راه ارتباطی (تلفن یا ایمیل) را وارد فرمایید.')
      return
    }

    setSubmittingWaitlist(true)
    try {
      const res = await apiFetch(`/api/events/${waitlistEvent.id}/waitlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || 'guest',
          userName: waitlistName.trim(),
          userPhone: waitlistPhone.trim(),
          userEmail: waitlistEmail.trim()
        })
      })

      const data = await res.json()
      if (res.ok) {
        toast.success(data.message || 'شما در لیست انتظار ثبت شدید.')
        setWaitlistEvent(null)
      } else {
        toast.error(data.error || 'خطا در ثبت لیست انتظار')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setSubmittingWaitlist(false)
    }
  }

  // Open Event Questions Modal
  const handleOpenQuestions = (c: any) => {
    setQuestionEvent(c)
    setQuestionText('')
    apiFetch(`/api/events/${c.id}/questions`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setEventQuestionsList(data)
      })
      .catch(() => {})
  }

  // Submit Question about ongoing event
  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!questionText.trim()) {
      toast.error('لطفاً متن سوال را بنویسید.')
      return
    }

    setSubmittingQuestion(true)
    try {
      const res = await apiFetch(`/api/events/${questionEvent.id}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText.trim(),
          userId: user?.id || 'guest',
          userName: user?.name || 'کاربر بایونوا',
          userEmail: user?.email || ''
        })
      })

      const data = await res.json()
      if (res.ok) {
        toast.success('سوال شما با موفقیت ثبت شد و پس از بررسی استادها پاسخ داده خواهد شد.')
        setQuestionText('')
        setEventQuestionsList((prev) => [data.question, ...prev])
      } else {
        toast.error(data.error || 'خطا در ثبت سوال')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setSubmittingQuestion(false)
    }
  }

  // Open rich interactive modal for archived event
  const handleOpenArchiveModal = async (course: any) => {
    setSelectedArchiveEvent(course)
    setReviewForm({
      professorRating: 5,
      venueRating: 5,
      organizationRating: 5,
      comment: '',
      authorName: user?.name || ''
    })
    setLoadingArchiveReviews(true)
    try {
      const res = await apiFetch('/api/reviews')
      if (res.ok) {
        const allReviews = await res.json()
        const matched = allReviews.filter((r: any) => r.eventId === course.id || r.eventTitle === course.title)
        setArchiveReviews(matched)
      }
    } catch {
      // Fallback
    } finally {
      setLoadingArchiveReviews(false)
    }
  }

  // Add photo to archive gallery (Admin)
  const handleAddPhotoToGallery = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPhotoUrl.trim() || !selectedArchiveEvent) {
      toast.error('آدرس تصویر را وارد کنید.')
      return
    }

    setUploadingPhoto(true)
    try {
      const res = await apiFetch(`/api/admin/events/${selectedArchiveEvent.id}/gallery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'photo',
          url: newPhotoUrl.trim(),
          caption: newPhotoCaption.trim()
        })
      })
      const data = await res.json()
      if (res.ok) {
        toast.success('تصویر با موفقیت به گالری رویداد اضافه شد.')
        setNewPhotoUrl('')
        setNewPhotoCaption('')
        setSelectedArchiveEvent((prev: any) => ({
          ...prev,
          archiveGallery: data.gallery
        }))
        reloadCms()
      } else {
        toast.error(data.error || 'خطا در ثبت تصویر')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setUploadingPhoto(false)
    }
  }

  // Delete photo from archive gallery (Admin, inline confirmation)
  const handleDeletePhoto = async (mediaId: string) => {
    if (confirmDeletePhotoId !== mediaId) {
      setConfirmDeletePhotoId(mediaId)
      return
    }
    setConfirmDeletePhotoId(null)
    try {
      const res = await apiFetch(`/api/admin/events/${selectedArchiveEvent.id}/gallery/${mediaId}`, {
        method: 'DELETE'
      })
      const data = await res.json()
      if (res.ok) {
        toast.success('تصویر از گالری حذف شد.')
        setSelectedArchiveEvent((prev: any) => ({
          ...prev,
          archiveGallery: data.gallery
        }))
        reloadCms()
      }
    } catch {
      toast.error('خطا در حذف تصویر')
    }
  }

  // Admin delete course / clear from database completely (inline confirmation)
  const handleDeleteArchivedEvent = async (courseId: string) => {
    if (confirmDeleteEventId !== courseId) {
      setConfirmDeleteEventId(courseId)
      return
    }
    setConfirmDeleteEventId(null)
    try {
      const res = await apiFetch(`/api/admin/courses/${courseId}`, {
        method: 'DELETE'
      })
      const data = await res.json()
      if (res.ok) {
        toast.success('رویداد با موفقیت از پایگاه داده حذف گردید.')
        setSelectedArchiveEvent(null)
        reloadCms()
      } else {
        toast.error(data.error || 'خطا در حذف رویداد')
      }
    } catch {
      toast.error('خطای شبکه در ارتباط با سرور')
    }
  }

  // Submit participant review for held event
  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewForm.comment.trim()) {
      toast.error('لطفاً نظر یا توضیحات تکمیلی خود را بنویسید.')
      return
    }

    setSubmittingReview(true)
    try {
      const res = await apiFetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: selectedArchiveEvent.id,
          eventTitle: selectedArchiveEvent.title,
          userId: user?.id || 'guest',
          userName: reviewForm.authorName.trim() || user?.name || 'شرکت‌کننده رویداد',
          userAvatar: (user as any)?.avatarUrl || '',
          rating: Math.round((reviewForm.professorRating + reviewForm.venueRating + reviewForm.organizationRating) / 3),
          professorRating: reviewForm.professorRating,
          venueRating: reviewForm.venueRating,
          organizationRating: reviewForm.organizationRating,
          comment: reviewForm.comment.trim(),
          additionalFeedback: reviewForm.comment.trim()
        })
      })
      const data = await res.json()
      if (res.ok) {
        toast.success('بازخورد و امتیاز شما با موفقیت ثبت شد. متشکریم! 🙏')
        setArchiveReviews((prev) => [data.review, ...prev])
        setReviewForm({
          professorRating: 5,
          venueRating: 5,
          organizationRating: 5,
          comment: '',
          authorName: user?.name || ''
        })
      } else {
        toast.error(data.error || 'خطا در ثبت نظر')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setSubmittingReview(false)
    }
  }

  // Archived Events Pagination Calculations
  const totalArchivePages = Math.max(1, Math.ceil(archivedEvents.length / ARCHIVE_ITEMS_PER_PAGE))
  const displayedArchivedEvents = useMemo(() => {
    const start = (archivePage - 1) * ARCHIVE_ITEMS_PER_PAGE
    return archivedEvents.slice(start, start + ARCHIVE_ITEMS_PER_PAGE)
  }, [archivedEvents, archivePage])

  // Real average ratings calculation for selected archive event (never fabricated)
  const archiveRatingStats = useMemo(() => {
    if (!archiveReviews || archiveReviews.length === 0) {
      return { prof: null, venue: null, org: null, overall: null, count: 0 }
    }
    const sumProf = archiveReviews.reduce((acc, r) => acc + (Number(r.professorRating) || Number(r.rating) || 0), 0)
    const sumVenue = archiveReviews.reduce((acc, r) => acc + (Number(r.venueRating) || Number(r.rating) || 0), 0)
    const sumOrg = archiveReviews.reduce((acc, r) => acc + (Number(r.organizationRating) || Number(r.rating) || 0), 0)
    const count = archiveReviews.length
    const prof = +(sumProf / count).toFixed(1)
    const venue = +(sumVenue / count).toFixed(1)
    const org = +(sumOrg / count).toFixed(1)
    const overall = +((prof + venue + org) / 3).toFixed(1)
    return { prof, venue, org, overall, count }
  }, [archiveReviews])

  const getEventReviewSummary = (course: any) => {
    const matched = allReviews.filter((r: any) => r.eventId === course.id || r.eventTitle === course.title)
    if (matched.length === 0) return { count: 0, overall: null as number | null }
    const sum = matched.reduce((acc, r) => {
      const p = Number(r.professorRating) || Number(r.rating) || 0
      const v = Number(r.venueRating) || Number(r.rating) || 0
      const o = Number(r.organizationRating) || Number(r.rating) || 0
      return acc + (p + v + o) / 3
    }, 0)
    return { count: matched.length, overall: +(sum / matched.length).toFixed(1) }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PageHeader
        no="03"
        titleEn="Courses, Workshops & Archive"
        title="دوره‌ها، کارگاه‌ها و آرشیو رویدادها"
        description="دوره‌های آموزشی تخصصی، مدیریت ظرفیت هوشمند، آرشیو وبینارها و تقویم رویدادهای علوم زیستی."
      />

      <div className="container-x py-10">

        {/* Top Controls: Tabs & Calendar View Switch */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Main Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              onClick={() => setActiveTab('active_events')}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'active_events'
                  ? 'bg-navy text-white shadow dark:bg-primary'
                  : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              رویدادهای جاری و پیش‌رو ({toPersianDigits(activeEvents.length)})
            </button>

            <button
              onClick={() => setActiveTab('archived_events')}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'archived_events'
                  ? 'bg-navy text-white shadow dark:bg-primary'
                  : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              آرشیو رویدادهای برگزارشده ({toPersianDigits(archivedEvents.length)})
            </button>

            <button
              onClick={() => setActiveTab('services')}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'services'
                  ? 'bg-navy text-white shadow dark:bg-primary'
                  : 'text-slate-600 hover:text-navy dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              خدمات پژوهشی و آزمایشگاهی ({toPersianDigits(services.length)})
            </button>
          </div>

          {/* Grid vs Calendar Toggle (When in active_events) */}
          {activeTab === 'active_events' && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 self-start sm:self-auto">
              <button
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                  viewMode === 'grid'
                    ? 'bg-slate-100 text-navy font-bold dark:bg-slate-800 dark:text-white'
                    : 'text-slate-500 hover:text-navy dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>نمای کارتی</span>
              </button>

              <button
                onClick={() => setViewMode('calendar')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                  viewMode === 'calendar'
                    ? 'bg-slate-100 text-navy font-bold dark:bg-slate-800 dark:text-white'
                    : 'text-slate-500 hover:text-navy dark:hover:text-white'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                <span>تقویم جلالی</span>
              </button>
            </div>
          )}
        </div>

        {/* Tab 1: Active Events */}
        {activeTab === 'active_events' && (
          <>
            {viewMode === 'calendar' ? (
              <div className="space-y-6">
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs text-primary dark:bg-primary/10 flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 shrink-0" />
                  <span>
                    تقویم بر اساس گاه‌شمار خورشیدی (جلالی) تنظیم گردیده است. با کلیک بر روی هر روز می‌توانید رویدادهای برنامه‌ریزی‌شده و وضعیت صندلی‌های باقی‌مانده را مشاهده کنید.
                  </span>
                </div>
                <PersianCalendar events={calendarEvents} />
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {activeEvents.map((c: any) => {
                  const availEntry = availability[c.id]
                  const avail = availEntry?.data
                  const availStatus = availEntry?.status ?? 'loading'
                  const remaining: number | null =
                    availStatus === 'ready' && typeof avail?.remainingSeats === 'number'
                      ? avail.remainingSeats
                      : null
                  const lifecycle = classifyEventLifecycle(c)
                  const delivery = normalizeDeliveryFormat(c)
                  const isCancelled = lifecycle === 'cancelled' || Boolean(c.cancelled) || Boolean(avail?.cancelled)
                  const isClosed =
                    isCancelled ||
                    lifecycle === 'completed' ||
                    avail?.registrationOpen === false ||
                    ['ثبت‌نام بسته', 'بسته', 'تکمیل ظرفیت'].includes(String(c.status || '').trim())
                  const isFull = Boolean(avail?.isFull) || String(c.status || '').trim() === 'تکمیل ظرفیت'

                  return (
                    <article
                      key={c.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div>
                        <div className="mb-5 flex flex-col sm:flex-row gap-4">
                          {c.imageUrl && (
                            <img src={c.imageUrl} alt={c.title} className="w-full sm:w-36 aspect-square object-cover rounded-xl" />
                          )}
                          <p className="text-sm text-primary font-bold flex items-center gap-2">
                            <CalendarIcon className="w-4 h-4" />
                            {c.startsAt ? persianDateLabel(c.startsAt, true) : 'زمان برگزاری متعاقباً اعلام می‌شود'}
                          </p>
                        </div>
                        {/* Header Badge Row */}
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-2.5 py-0.5 text-xs font-bold ${
                                lifecycle === 'ongoing'
                                  ? 'bg-emerald-600 text-white'
                                  : lifecycle === 'cancelled'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                  : lifecycle === 'upcoming'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {eventLifecycleLabelFa(lifecycle)}
                            </span>
                            {c.level && (
                              <span className="rounded bg-navy px-2.5 py-0.5 text-xs font-bold text-white dark:bg-slate-800">
                                {c.level}
                              </span>
                            )}
                            <span
                              className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                                delivery === 'online'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                  : delivery === 'physical'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                              }`}
                            >
                              {deliveryFormatLabelFa(delivery)}
                            </span>
                          </div>

                          {/* Live Capacity / Availability Indicator (never fabricated) */}
                          <div className="flex items-center gap-1.5">
                            {isCancelled ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
                                <AlertCircle className="h-3 w-3" />
                                <span>رویداد لغو شده</span>
                              </span>
                            ) : availStatus === 'loading' ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                در حال استعلام ظرفیت...
                              </span>
                            ) : availStatus === 'error' ? (
                              <button
                                type="button"
                                onClick={() => loadEventAvailability(c.id)}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300"
                              >
                                <RefreshCw className="h-3 w-3" />
                                <span>خطای استعلام · تلاش مجدد</span>
                              </button>
                            ) : isFull ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
                                <AlertCircle className="h-3 w-3" />
                                <span>ظرفیت تکمیل شد</span>
                              </span>
                            ) : remaining !== null && remaining <= 5 ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300">
                                <span>تنها {toPersianDigits(remaining)} صندلی باقی‌مانده</span>
                              </span>
                            ) : remaining !== null ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300">
                                <span>{toPersianDigits(remaining)} صندلی باقی‌مانده</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <span>ظرفیت نامشخص</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <h2 className="text-xl font-bold text-navy dark:text-white leading-8">
                          <Link
                            to={`/courses/${c.id}`}
                            onClick={() => handleTrackCourse(c.id, c.title)}
                            className="hover:text-primary transition-colors"
                          >
                            {c.title}
                          </Link>
                        </h2>

                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {c.description}
                        </p>

                        {/* Standout Bold Pricing Box */}
                        <div className="mt-4 rounded-xl bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-emerald-50/90 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800/80 p-3.5 flex items-center justify-between">
                          <div>
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-0.5">شهریه سرمایه‌گذاری:</span>
                            <span className="font-mono text-xl font-black text-emerald-700 dark:text-emerald-400 tracking-tight">
                              {c.priceAmount
                                ? `${(c.priceAmount / 10).toLocaleString('fa-IR')} تومان`
                                : c.price}
                            </span>
                          </div>
                          <Link
                            to={`/courses/${c.id}`}
                            onClick={() => handleTrackCourse(c.id, c.title)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 text-navy dark:text-white hover:text-primary px-2.5 py-1.5 text-xs font-bold border border-emerald-200 dark:border-emerald-800 shadow-2xs transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>جزئیات کامل</span>
                          </Link>
                        </div>

                        {/* Meta Specs */}
                        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                          <li className="flex items-center gap-1.5">
                            <Timer className="h-3.5 w-3.5 text-primary" />
                            مدت دوره: {c.duration}
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Monitor className="h-3.5 w-3.5 text-primary" />
                            بستر: {c.format}
                          </li>
                          {((c as any).instructor || (c as any).teacher || (c as any).lecturer) && (() => {
                            const inst = String((c as any).instructor || (c as any).teacher || (c as any).lecturer)
                            return (
                              <li className="flex items-center gap-1.5">
                                <User className="h-3.5 w-3.5 text-primary" />
                                <Link
                                  to={`/about?member=${encodeURIComponent(inst)}#team-directory`}
                                  className="font-semibold text-navy dark:text-slate-200 hover:text-primary transition-colors"
                                >
                                  مدرس: {inst}
                                </Link>
                              </li>
                            )
                          })()}
                        </ul>

                        {/* Session Files & Platform Notes */}
                        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                          {c.sessionFiles && c.sessionFiles.length > 0 ? (
                            <div className="flex items-center gap-1.5 font-bold text-indigo-700 dark:text-indigo-300">
                              <BookOpen className="h-3.5 w-3.5 text-primary" />
                              <span>{toPersianDigits(c.sessionFiles.length)} کتابچه، اسلاید و فایل تکمیلی</span>
                            </div>
                          ) : null}

                          {(delivery === 'physical' || delivery === 'hybrid') && c.physicalAddress ? (
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate">{c.physicalAddress}</span>
                            </div>
                          ) : null}

                          {(delivery === 'online' || delivery === 'hybrid') && (
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <Radio className="h-3.5 w-3.5 text-primary shrink-0" />
                              <span>
                                {c.onlinePlatform || 'بستر آنلاین'} · {c.onlineLinkReleased ? 'لینک برای ثبت‌نام‌کنندگان فعال شد' : 'انتشار لینک پیش از شروع رویداد در پنل کاربری'}
                              </span>
                            </div>
                          )}
                        </div>

                        {c.seasons && c.seasons.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {c.seasons.slice(0, 3).map((s: string, idx: number) => (
                              <span
                                key={idx}
                                className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Card Action Footer */}
                      <div className="mt-7 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenQuestions(c)}
                          className="text-xs text-slate-600 hover:text-primary dark:text-slate-400 gap-1.5"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          <span>پرسش درباره رویداد</span>
                        </Button>

                        <div className="flex items-center gap-2">
                          <Button asChild variant="outline" size="sm" className="text-xs font-bold">
                            <Link to={`/courses/${c.id}`} onClick={() => handleTrackCourse(c.id, c.title)}>
                              مشاهده جزئیات
                            </Link>
                          </Button>
                          {isCancelled ? (
                            <span className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300">
                              ثبت‌نام متوقف شده
                            </span>
                          ) : isFull ? (
                            <Button
                              onClick={() => handleOpenWaitlist(c)}
                              className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow"
                            >
                              <Users className="h-3.5 w-3.5" />
                              <span>پیوستن به لیست انتظار</span>
                            </Button>
                          ) : isClosed ? (
                            <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              ثبت‌نام بسته است
                            </span>
                          ) : (
                            <Button
                              asChild
                              onClick={() => handleTrackCourse(c.id, c.title)}
                              className="gap-2 bg-navy px-5 font-bold text-white hover:bg-navy/90 dark:bg-primary dark:hover:bg-primary/90 shadow text-xs"
                            >
                              <Link to={`/checkout/${c.id}`}>
                                ثبت‌نام و پرداخت
                                <ArrowRight className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* Tab 2: Archived Events & Participant Access */}
        {activeTab === 'archived_events' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5 font-bold text-navy dark:text-white text-base">
                  <Archive className="h-5 w-5 text-primary" />
                  <span>آرشیو رویدادهای برگزارشده، گالری تصاویر و نظرسنجی شرکت‌کنندگان</span>
                </div>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1 text-xs font-mono font-bold">
                  {toPersianDigits(archivedEvents.length)} رویداد ثبت‌شده
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                روی هر رویداد کلیک فرمایید تا عکس‌های برگزاری، امتیازات استاد، ارزیابی فضا، کیفیت میزبانی و نظرات شرکت‌کنندگان را مشاهده یا نظر خود را ثبت کنید.
              </p>
            </div>

            {/* Tabbed / Paginated Grid to prevent mile-long page */}
            {archivedEvents.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                <Archive className="mx-auto h-10 w-10 text-slate-300 mb-2" />
                <p className="text-sm font-semibold">هیچ رویداد پایان‌یافته‌ای در آرشیو ثبت نشده است.</p>
              </div>
            ) : (
              <>
                <div className="grid gap-6 md:grid-cols-2">
                  {displayedArchivedEvents.map((c: any) => {
                    const photosCount = (c.archiveGallery || []).length
                    const recordingsCount = (c.recordings || []).length
                    const reviewSummary = getEventReviewSummary(c)

                    return (
                      <article
                        key={c.id}
                        onClick={() => handleOpenArchiveModal(c)}
                        className="group relative cursor-pointer rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-primary hover:shadow-md dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {c.level || 'تخصصی'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {photosCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-300">
                                  <ImageIcon className="h-3 w-3" />
                                  <span>{toPersianDigits(photosCount)} تصویر</span>
                                </span>
                              )}
                              <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                برگزار شد
                              </span>
                            </div>
                          </div>

                          <h3 className="text-lg font-bold text-navy dark:text-white leading-7 group-hover:text-primary transition-colors">
                            {c.title}
                          </h3>
                          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                            {c.description}
                          </p>

                          {/* Honest Highlights: Real Reviews, Photos, Recordings */}
                          <div className="mt-4 flex flex-wrap gap-2 text-xs">
                            <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-800">
                              <Star className={`h-3.5 w-3.5 ${reviewSummary.count > 0 ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                              {!reviewsLoaded ? (
                                <span className="text-slate-400">در حال بارگذاری دیدگاه‌ها...</span>
                              ) : reviewSummary.count > 0 && reviewSummary.overall !== null ? (
                                <>
                                  <span className="font-bold">میانگین واقعی:</span>
                                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                                    {toPersianDigits(reviewSummary.overall)} / ۵
                                  </span>
                                  <span className="text-[11px] text-slate-400">({toPersianDigits(reviewSummary.count)} دیدگاه)</span>
                                </>
                              ) : (
                                <span className="text-slate-500 dark:text-slate-400">هنوز دیدگاهی ثبت نشده</span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-800">
                              <PlayCircle className="h-3.5 w-3.5 text-primary" />
                              <span>{recordingsCount > 0 ? `${toPersianDigits(recordingsCount)} ضبط ویدیویی` : 'بدون ضبط ثبت‌شده'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-primary font-bold flex items-center gap-1 group-hover:underline">
                              <span>مشاهده گالری و نظرسنجی</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                            <Link
                              to={`/courses/${c.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs font-bold text-slate-500 hover:text-navy dark:hover:text-white underline-offset-2 hover:underline"
                            >
                              صفحه رویداد
                            </Link>
                          </div>

                          {isAdmin && (
                            confirmDeleteEventId === c.id ? (
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteArchivedEvent(c.id)}
                                  className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                                >
                                  تأیید حذف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteEventId(null)}
                                  className="rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
                                >
                                  انصراف
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDeleteArchivedEvent(c.id)
                                }}
                                className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors dark:hover:bg-rose-950/40"
                                title="پاک‌سازی رویداد از پایگاه داده"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>

                {/* Pagination Tabs Bar (Tab 1, Tab 2, Tab 3...) */}
                {totalArchivePages > 1 && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white p-4 rounded-xl shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      نمایش صفحه {toPersianDigits(archivePage)} از {toPersianDigits(totalArchivePages)} ({toPersianDigits(archivedEvents.length)} رویداد برگزار شده)
                    </span>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={archivePage === 1}
                        onClick={() => setArchivePage((p) => Math.max(1, p - 1))}
                        className="text-xs font-bold gap-1"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        قبلی
                      </Button>

                      {Array.from({ length: totalArchivePages }).map((_, idx) => {
                        const pageNum = idx + 1
                        const isActive = archivePage === pageNum
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setArchivePage(pageNum)}
                            className={`h-8 min-w-[32px] px-2.5 rounded-lg text-xs font-bold font-mono transition-all ${
                              isActive
                                ? 'bg-primary text-white shadow-xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            برگه {toPersianDigits(pageNum)}
                          </button>
                        )
                      })}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={archivePage === totalArchivePages}
                        onClick={() => setArchivePage((p) => Math.min(totalArchivePages, p + 1))}
                        className="text-xs font-bold gap-1"
                      >
                        بعدی
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Tab 3: Research Services */}
        {activeTab === 'services' && (
          <div className="space-y-8">
            <div className="grid gap-6 md:grid-cols-2">
              {services.map((s, i) => (
                <article
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition-all hover:border-primary"
                >
                  <span className="font-mono text-sm font-bold text-primary">
                    {(i + 1).toString().padStart(2, '0')}
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-navy dark:text-white">{s.title}</h2>
                  {s.price && (
                    <span className="mt-3 inline-flex rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold dark:bg-primary/20">
                      {s.price}
                    </span>
                  )}
                  <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {s.description}
                  </p>
                  <ul className="mt-5 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {s.items.map((it) => (
                      <li key={it} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="mt-6 w-full font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary text-xs">
                    <Link to={`/service-order/${s.id}`}>مشاوره تخصصی و ثبت درخواست</Link>
                  </Button>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Waitlist Modal */}
      <Dialog open={!!waitlistEvent} onOpenChange={(open) => !open && setWaitlistEvent(null)}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-500" />
              <span>پیوستن به لیست انتظار: {waitlistEvent?.title}</span>
            </DialogTitle>
          </DialogHeader>

          <p className="text-xs text-slate-500 leading-relaxed dark:text-slate-400">
            ظرفیت ثبت‌نام این رویداد در حال حاضر تکمیل است. با ثبت اطلاعات، در صورت انصراف یا افزایش ظرفیت سالن/سرور، نوبت شما رزرو شده و پیامک اطلاع‌رسانی ارسال می‌گردد.
          </p>

          <form onSubmit={handleSubmitWaitlist} className="space-y-4 mt-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">نام و نام خانوادگی</Label>
              <Input
                required
                value={waitlistName}
                onChange={(e) => setWaitlistName(e.target.value)}
                placeholder="مثال: پرهام نادری"
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">شماره تلفن همراه (پیامک نوبت)</Label>
              <Input
                required
                dir="ltr"
                value={waitlistPhone}
                onChange={(e) => setWaitlistPhone(e.target.value)}
                placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                className="text-xs h-9 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">ایمیل (اختیاری)</Label>
              <Input
                type="email"
                dir="ltr"
                value={waitlistEmail}
                onChange={(e) => setWaitlistEmail(e.target.value)}
                placeholder="name@example.com"
                className="text-xs h-9"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWaitlistEvent(null)}
                className="text-xs"
              >
                انصراف
              </Button>
              <Button
                type="submit"
                disabled={submittingWaitlist}
                size="sm"
                className="text-xs font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary"
              >
                {submittingWaitlist ? 'در حال ثبت...' : 'تأیید و ثبت در لیست انتظار'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Questions Modal */}
      <Dialog open={!!questionEvent} onOpenChange={(open) => !open && setQuestionEvent(null)}>
        <DialogContent dir="rtl" className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>پرسش درباره «{questionEvent?.title}»</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <form onSubmit={handleSubmitQuestion} className="space-y-3">
              <Label className="text-xs font-bold">سوال یا ابهام خود را درباره این دوره مطرح فرمایید:</Label>
              <Textarea
                rows={3}
                required
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="مثال: پیش‌نیازهای کارگاه چیست؟ آیا گواهی‌نامه بین‌المللی اعطا می‌گردد؟"
                className="text-xs"
              />
              <Button
                type="submit"
                disabled={submittingQuestion}
                size="sm"
                className="text-xs font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary gap-1"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submittingQuestion ? 'در حال ارسال...' : 'ارسال سوال به استادها'}</span>
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 mb-2">پرسش‌های متداول و پاسخ استادها:</h4>
              {eventQuestionsList.length > 0 ? (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {eventQuestionsList.map((q: any) => (
                    <div key={q.id} className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/50 space-y-1">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        ❓ {q.question}
                      </p>
                      {q.answer ? (
                        <p className="text-emerald-700 dark:text-emerald-300 bg-emerald-50/60 p-2 rounded border border-emerald-100 dark:bg-emerald-950/30 dark:border-emerald-900">
                          💡 <b>پاسخ {q.answeredBy || 'مدرس دوره'}:</b> {q.answer}
                        </p>
                      ) : (
                        <p className="text-slate-400 text-[11px]">در صف بررسی و پاسخ‌گویی استادها...</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">تاکنون سوالی ثبت نشده است. اولین سوال را شما بپرسید.</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Held Archived Event Detail Modal (Gallery, Ratings & Reviews) */}
      <Dialog open={!!selectedArchiveEvent} onOpenChange={(open) => !open && setSelectedArchiveEvent(null)}>
        <DialogContent dir="rtl" className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <DialogTitle className="text-lg font-bold text-navy dark:text-white flex items-center gap-2">
                <Archive className="h-5 w-5 text-primary" />
                <span>{selectedArchiveEvent?.title}</span>
              </DialogTitle>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                رویداد برگزار شده
              </span>
            </div>
          </DialogHeader>

          {selectedArchiveEvent && (
            <div className="space-y-6 pt-2">
              {/* Event Summary Banner */}
              <div className="rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedArchiveEvent.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-slate-500 dark:text-slate-400">
                  <span>سطح: <b>{selectedArchiveEvent.level || 'تخصصی'}</b></span>
                  <span>مدت: <b>{selectedArchiveEvent.duration}</b></span>
                  <span>شیوه برگزاری: <b>{selectedArchiveEvent.format}</b></span>
                </div>
              </div>

              {/* 1. Photo Gallery Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy dark:text-white flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    <span>گالری تصاویر و لحظات رویداد</span>
                    <span className="text-xs text-muted-foreground font-mono">
                      ({toPersianDigits((selectedArchiveEvent.archiveGallery || []).length)} تصویر)
                    </span>
                  </h3>
                </div>

                {/* Photos Grid */}
                {(selectedArchiveEvent.archiveGallery && selectedArchiveEvent.archiveGallery.length > 0) ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {selectedArchiveEvent.archiveGallery.map((img: any) => (
                      <div key={img.id} className="group relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-video">
                        <img
                          src={img.url}
                          alt={img.caption || 'تصویر رویداد'}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          onError={(e) => {
                            // Fallback if image fails
                            (e.target as any).src = '/assets/logo.png'
                          }}
                        />
                        {img.caption && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-[10px] text-white">
                            <p className="truncate">{img.caption}</p>
                          </div>
                        )}
                        {isAdmin && (
                          confirmDeletePhotoId === img.id ? (
                            <div className="absolute top-1.5 right-1.5 flex items-center gap-1 bg-white/95 rounded-lg p-1 shadow">
                              <button
                                type="button"
                                onClick={() => handleDeletePhoto(img.id)}
                                className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePhotoId(null)}
                                className="rounded px-1.5 py-0.5 text-[10px] text-slate-600"
                              >
                                لغو
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDeletePhoto(img.id)}
                              className="absolute top-1.5 right-1.5 rounded-full bg-rose-600/90 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-rose-700 shadow"
                              title="حذف تصویر"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900/40">
                    <ImageIcon className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600 mb-1" />
                    <p>تصویری در گالری این رویداد اضافه نشده است.</p>
                  </div>
                )}

                {/* Admin Add Photo Form */}
                {isAdmin && (
                  <form onSubmit={handleAddPhotoToGallery} className="rounded-xl bg-slate-50 p-3.5 border border-slate-200 dark:bg-slate-900 dark:border-slate-800 space-y-2.5">
                    <span className="text-xs font-bold text-navy dark:text-white flex items-center gap-1.5">
                      <Plus className="h-3.5 w-3.5 text-primary" />
                      افزودن عکس به آرشیو رویداد (مخصوص ادمین)
                    </span>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        placeholder="آدرس تصویر (URL یا base64)"
                        value={newPhotoUrl}
                        onChange={(e) => setNewPhotoUrl(e.target.value)}
                        className="text-xs h-8"
                        dir="ltr"
                      />
                      <Input
                        placeholder="توضیح کوتاه تصویر (اختیاری)"
                        value={newPhotoCaption}
                        onChange={(e) => setNewPhotoCaption(e.target.value)}
                        className="text-xs h-8"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={uploadingPhoto || !newPhotoUrl.trim()}
                        className="text-xs font-bold h-8 gap-1 bg-navy text-white hover:bg-navy/90 dark:bg-primary"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingPhoto ? 'در حال ذخیره...' : 'افزودن تصویر'}</span>
                      </Button>
                    </div>
                  </form>
                )}
              </div>

              {/* 2. Participant Reviews & 3-Axis Ratings (Strictly Real Data) */}
              <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-navy dark:text-white flex items-center gap-2">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span>امتیازات و نظرسنجی شرکت‌کنندگان</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {loadingArchiveReviews
                        ? 'در حال دریافت نظرات ثبت‌شده...'
                        : archiveRatingStats.count > 0
                        ? `بر اساس میانگین ${toPersianDigits(archiveRatingStats.count)} بازخورد واقعی ثبت‌شده`
                        : 'هنوز دیدگاه و امتیازی برای این رویداد ثبت نشده است.'}
                    </p>
                  </div>
                  {archiveRatingStats.count > 0 && archiveRatingStats.overall !== null && (
                    <div className="text-center rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-1.5">
                      <span className="text-[10px] text-amber-700 dark:text-amber-300 block font-bold">میانگین رضایت</span>
                      <span className="font-mono text-lg font-black text-amber-600 dark:text-amber-400">
                        {toPersianDigits(archiveRatingStats.overall)} / ۵
                      </span>
                    </div>
                  )}
                </div>

                {/* 3-Axis Ratings Scoreboard — Only rendered when real reviews exist */}
                {archiveRatingStats.count > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 text-center">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-bold">ارزیابی استاد و تدریس</span>
                      <div className="mt-1 flex items-center justify-center gap-1">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span className="font-mono text-base font-black text-navy dark:text-white">
                          {toPersianDigits(archiveRatingStats.prof ?? 0)}
                        </span>
                        <span className="text-[10px] text-slate-400">/ ۵</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 text-center">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-bold">فضا و بستر برگزاری</span>
                      <div className="mt-1 flex items-center justify-center gap-1">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span className="font-mono text-base font-black text-navy dark:text-white">
                          {toPersianDigits(archiveRatingStats.venue ?? 0)}
                        </span>
                        <span className="text-[10px] text-slate-400">/ ۵</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 text-center">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-bold">هماهنگی و میزبانی</span>
                      <div className="mt-1 flex items-center justify-center gap-1">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span className="font-mono text-base font-black text-navy dark:text-white">
                          {toPersianDigits(archiveRatingStats.org ?? 0)}
                        </span>
                        <span className="text-[10px] text-slate-400">/ ۵</span>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Reviews List */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    نظرات و تجربیات ثبت‌شده:
                  </span>
                  {archiveReviews.length > 0 ? (
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                      {archiveReviews.map((r: any) => (
                        <div key={r.id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-navy dark:text-white">
                              👤 {r.userName || 'شرکت‌کننده'}
                            </span>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                              <span>استاد: {toPersianDigits(r.professorRating || r.rating)}⭐</span>
                              <span>فضا: {toPersianDigits(r.venueRating || r.rating)}⭐</span>
                              <span>میزبانی: {toPersianDigits(r.organizationRating || r.rating)}⭐</span>
                            </div>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                            {r.comment || r.additionalFeedback}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                      هنوز نظری برای این رویداد ثبت نشده است. اولین نفری باشید که تجربه خود را ثبت می‌کند.
                    </p>
                  )}
                </div>

                {/* Participant Review Submission Form */}
                <form onSubmit={handleSubmitReview} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3.5">
                  <h4 className="text-xs font-bold text-navy dark:text-white flex items-center gap-1.5">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <span>ثبت نظر و امتیاز شما درباره این رویداد</span>
                  </h4>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {/* Professor Rating */}
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold">۱. ارزیابی استاد و تدریس</Label>
                      <select
                        className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold dark:border-slate-800 dark:bg-slate-800"
                        value={reviewForm.professorRating}
                        onChange={(e) => setReviewForm({ ...reviewForm, professorRating: Number(e.target.value) })}
                      >
                        <option value={5}>⭐⭐⭐⭐⭐ (عالی - ۵)</option>
                        <option value={4}>⭐⭐⭐⭐ (بسیار خوب - ۴)</option>
                        <option value={3}>⭐⭐⭐ (متوسط - ۳)</option>
                        <option value={2}>⭐⭐ (ضعیف - ۲)</option>
                        <option value={1}>⭐ (خیلی ضعیف - ۱)</option>
                      </select>
                    </div>

                    {/* Venue Rating */}
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold">۲. فضا و بستر برگزاری</Label>
                      <select
                        className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold dark:border-slate-800 dark:bg-slate-800"
                        value={reviewForm.venueRating}
                        onChange={(e) => setReviewForm({ ...reviewForm, venueRating: Number(e.target.value) })}
                      >
                        <option value={5}>⭐⭐⭐⭐⭐ (عالی - ۵)</option>
                        <option value={4}>⭐⭐⭐⭐ (بسیار خوب - ۴)</option>
                        <option value={3}>⭐⭐⭐ (متوسط - ۳)</option>
                        <option value={2}>⭐⭐ (ضعیف - ۲)</option>
                        <option value={1}>⭐ (خیلی ضعیف - ۱)</option>
                      </select>
                    </div>

                    {/* Organization Rating */}
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold">۳. هماهنگی و میزبانی</Label>
                      <select
                        className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold dark:border-slate-800 dark:bg-slate-800"
                        value={reviewForm.organizationRating}
                        onChange={(e) => setReviewForm({ ...reviewForm, organizationRating: Number(e.target.value) })}
                      >
                        <option value={5}>⭐⭐⭐⭐⭐ (عالی - ۵)</option>
                        <option value={4}>⭐⭐⭐⭐ (بسیار خوب - ۴)</option>
                        <option value={3}>⭐⭐⭐ (متوسط - ۳)</option>
                        <option value={2}>⭐⭐ (ضعیف - ۲)</option>
                        <option value={1}>⭐ (خیلی ضعیف - ۱)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold">نام یا سمت شما (اختیاری):</Label>
                    <Input
                      placeholder="مثال: دانشجوی داروسازی دانشگاه تهران"
                      value={reviewForm.authorName}
                      onChange={(e) => setReviewForm({ ...reviewForm, authorName: e.target.value })}
                      className="text-xs h-8"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold">تجربه، نقاط قوت و ایده‌های تکمیلی شما:</Label>
                    <Textarea
                      required
                      rows={2}
                      placeholder="کیفیت دوره، تسلط استاد و پیشنهادات خود را برای بهبود رویدادهای آینده بنویسید..."
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                      className="text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-end">
                    <Button
                      type="submit"
                      disabled={submittingReview}
                      size="sm"
                      className="text-xs font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary gap-1"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{submittingReview ? 'در حال ثبت...' : 'ارسال نظر و امتیاز'}</span>
                    </Button>
                  </div>
                </form>
              </div>

              {/* Admin Danger Zone: Clear from database */}
              {isAdmin && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 dark:border-rose-900 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-rose-700 dark:text-rose-300 block">
                      مدیریت پایگاه داده رویدادها
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      در صورت نیاز به پالایش آرشیو، می‌توانید این رویداد را به طور کامل از دیتابیس پاک‌سازی کنید.
                    </span>
                  </div>
                  {confirmDeleteEventId === selectedArchiveEvent.id ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleDeleteArchivedEvent(selectedArchiveEvent.id)}
                        className="bg-rose-600 text-white hover:bg-rose-700 text-xs font-bold"
                      >
                        تأیید حذف دائمی
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDeleteEventId(null)}
                        className="text-xs"
                      >
                        انصراف
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteArchivedEvent(selectedArchiveEvent.id)}
                      className="border-rose-300 text-rose-700 hover:bg-rose-100 text-xs font-bold shrink-0 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-900/50 gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      پاک‌سازی و حذف از دیتابیس
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

