import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Radio,
  Users,
  BookOpen,
  Star,
  HelpCircle,
  Send,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Video,
  Globe,
  ShieldCheck,
  FileText,
  Download,
  Camera,
  Film,
  Play,
  ArrowLeft,
  Eye,
  User,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { ExternalMediaModal, type ExternalMediaViewerTarget } from '@/components/ExternalMediaModal'
import { resolveMediaCaption, type ArchiveAlbum } from '@/lib/archives'
import { resolveSafeMediaImageUrl } from '@/lib/videoEmbed'
import {
  ArchiveMediaLightbox,
  type LightboxMediaEntry,
} from '@/components/ArchiveMediaLightbox'
import { persianDateLabel } from '@/lib/mediaPresentation'
import { toPersianDigits } from '@/lib/persianDate'
import {
  classifyEventLifecycle,
  deliveryFormatLabelFa,
  eventLifecycleLabelFa,
  normalizeDeliveryFormat,
} from '@/lib/eventsV5'
import { buildGoogleCalendarUrl, downloadEventIcs } from '@/lib/calendarExport'
import { useContent } from '@/context/ContentContext'
import { useAuth } from '@/context/AuthContext'
import { recordBrowsingHistory } from '@/lib/history'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export default function EventDetail() {
  const { courseId } = useParams()
  const { content } = useContent()
  const { user } = useAuth()

  const course = useMemo(
    () => content.courses.find((c) => String(c.id) === String(courseId)),
    [content.courses, courseId]
  )

  const [availabilityState, setAvailabilityState] = useState<{
    status: 'loading' | 'ready' | 'error'
    data?: any
  }>({ status: 'loading' })

  const [reviews, setReviews] = useState<any[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [questions, setQuestions] = useState<any[]>([])
  const [questionsLoading, setQuestionsLoading] = useState(true)
  const [linkedArchives, setLinkedArchives] = useState<ArchiveAlbum[]>([])
  const [archiveLightboxItems, setArchiveLightboxItems] = useState<LightboxMediaEntry[]>([])
  const [archiveLightboxIdx, setArchiveLightboxIdx] = useState<number | null>(null)
  const [activeFile, setActiveFile] = useState<ExternalMediaViewerTarget | null>(null)

  useEffect(() => {
    if (!course?.id) {
      setLinkedArchives([])
      return
    }
    let active = true
    apiFetch(`/api/archives?eventId=${encodeURIComponent(String(course.id))}`)
      .then((res) => (res.ok ? res.json() : { albums: [] }))
      .then((data) => {
        if (active && Array.isArray(data?.albums)) setLinkedArchives(data.albums)
      })
      .catch(() => {
        if (active) setLinkedArchives([])
      })
    return () => {
      active = false
    }
  }, [course?.id])

  // Question submission
  const [questionText, setQuestionText] = useState('')
  const [submittingQuestion, setSubmittingQuestion] = useState(false)

  // Review submission
  const [reviewForm, setReviewForm] = useState({
    professorRating: 5,
    venueRating: 5,
    organizationRating: 5,
    comment: '',
    authorName: '',
  })
  const [submittingReview, setSubmittingReview] = useState(false)

  // Waitlist modal
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const [waitlistName, setWaitlistName] = useState('')
  const [waitlistPhone, setWaitlistPhone] = useState('')
  const [waitlistEmail, setWaitlistEmail] = useState('')
  const [submittingWaitlist, setSubmittingWaitlist] = useState(false)

  const loadAvailability = (id: string) => {
    setAvailabilityState({ status: 'loading' })
    apiFetch(`/api/events/${id}/availability`)
      .then((res) => {
        if (!res.ok) throw new Error('availability_failed')
        return res.json()
      })
      .then((data) => setAvailabilityState({ status: 'ready', data }))
      .catch(() => setAvailabilityState({ status: 'error' }))
  }

  useEffect(() => {
    if (!course) return
    recordBrowsingHistory({
      id: course.id,
      title: course.title,
      category: 'course',
      url: `/courses/${course.id}`,
    })
    loadAvailability(course.id)

    setReviewsLoading(true)
    apiFetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setReviews(data.filter((r: any) => r.eventId === course.id || r.eventTitle === course.title))
        }
      })
      .catch(() => {})
      .finally(() => setReviewsLoading(false))

    setQuestionsLoading(true)
    apiFetch(`/api/events/${course.id}/questions`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setQuestions(data)
      })
      .catch(() => {})
      .finally(() => setQuestionsLoading(false))
  }, [course?.id])

  const ratingStats = useMemo(() => {
    if (!reviews.length) return { count: 0, prof: null, venue: null, org: null, overall: null }
    const count = reviews.length
    const prof = +(
      reviews.reduce((acc, r) => acc + (Number(r.professorRating) || Number(r.rating) || 0), 0) / count
    ).toFixed(1)
    const venue = +(
      reviews.reduce((acc, r) => acc + (Number(r.venueRating) || Number(r.rating) || 0), 0) / count
    ).toFixed(1)
    const org = +(
      reviews.reduce((acc, r) => acc + (Number(r.organizationRating) || Number(r.rating) || 0), 0) / count
    ).toFixed(1)
    const overall = +((prof + venue + org) / 3).toFixed(1)
    return { count, prof, venue, org, overall }
  }, [reviews])

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!course || !questionText.trim()) {
      toast.error('لطفاً متن پرسش خود را وارد کنید.')
      return
    }
    setSubmittingQuestion(true)
    try {
      const res = await apiFetch(`/api/events/${course.id}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText.trim(),
          userId: user?.id || 'guest',
          userName: user?.name || 'کاربر بایونوا',
          userEmail: user?.email || '',
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'خطا در ثبت پرسش')
        return
      }
      setQuestions((prev) => [data.question, ...prev])
      setQuestionText('')
      toast.success('پرسش شما با موفقیت ثبت شد.')
    } catch {
      toast.error('خطای ارتباط با سرور')
    } finally {
      setSubmittingQuestion(false)
    }
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!course || !reviewForm.comment.trim()) {
      toast.error('لطفاً متن دیدگاه خود را وارد کنید.')
      return
    }
    setSubmittingReview(true)
    try {
      const res = await apiFetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: course.id,
          eventTitle: course.title,
          userId: user?.id || 'guest',
          userName: reviewForm.authorName.trim() || user?.name || 'شرکت‌کننده رویداد',
          rating: Math.round(
            (reviewForm.professorRating + reviewForm.venueRating + reviewForm.organizationRating) / 3
          ),
          professorRating: reviewForm.professorRating,
          venueRating: reviewForm.venueRating,
          organizationRating: reviewForm.organizationRating,
          comment: reviewForm.comment.trim(),
          additionalFeedback: reviewForm.comment.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'خطا در ثبت دیدگاه')
        return
      }
      setReviews((prev) => [data.review, ...prev])
      setReviewForm({
        professorRating: 5,
        venueRating: 5,
        organizationRating: 5,
        comment: '',
        authorName: user?.name || '',
      })
      toast.success('بازخورد شما با موفقیت ثبت شد.')
    } catch {
      toast.error('خطای ارتباط با سرور')
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleOpenWaitlist = () => {
    setWaitlistName(user?.name || '')
    setWaitlistPhone(user?.phone || '')
    setWaitlistEmail(user?.email || '')
    setWaitlistOpen(true)
  }

  const handleSubmitWaitlist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!course || !waitlistName.trim() || (!waitlistPhone.trim() && !waitlistEmail.trim())) {
      toast.error('نام و حداقل یک راه ارتباطی (موبایل یا ایمیل) الزامی است.')
      return
    }
    setSubmittingWaitlist(true)
    try {
      const res = await apiFetch(`/api/events/${course.id}/waitlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || 'guest',
          userName: waitlistName.trim(),
          userPhone: waitlistPhone.trim(),
          userEmail: waitlistEmail.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'خطا در ثبت لیست انتظار')
        return
      }
      toast.success(data.message || 'شما با موفقیت در لیست انتظار ثبت شدید.')
      setWaitlistOpen(false)
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setSubmittingWaitlist(false)
    }
  }

  if (!course) {
    return (
      <div dir="rtl" className="container-x py-20 text-center space-y-4">
        <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
        <h1 className="text-xl font-extrabold text-navy dark:text-white">رویداد مورد نظر یافت نشد</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          ممکن است این دوره حذف شده یا شناسه آن تغییر کرده باشد.
        </p>
        <Button asChild className="bg-navy text-white dark:bg-primary">
          <Link to="/courses">بازگشت به فهرست رویدادها و دوره‌ها</Link>
        </Button>
      </div>
    )
  }

  const lifecycle = classifyEventLifecycle(course)
  const delivery = normalizeDeliveryFormat(course)
  const avail = availabilityState.data
  const isCancelled = lifecycle === 'cancelled' || Boolean(course.cancelled) || Boolean(avail?.cancelled)
  const isCompleted = lifecycle === 'completed' || course.status === 'archived' || course.status === 'completed'
  const isFull = Boolean(avail?.isFull) || String(course.status || '').trim() === 'تکمیل ظرفیت'
  const registrationClosed =
    isCancelled ||
    isCompleted ||
    avail?.registrationOpen === false ||
    ['ثبت‌نام بسته', 'بسته'].includes(String(course.status || '').trim())

  const remainingSeats: number | null =
    availabilityState.status === 'ready' && typeof avail?.remainingSeats === 'number'
      ? avail.remainingSeats
      : null

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950 pb-16">
      {/* Top Breadcrumb & Title Header */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="container-x py-8 space-y-5">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primary transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت به فهرست دوره‌ها و رویدادها</span>
          </Link>

          <div className="grid gap-8 lg:grid-cols-[1fr_360px] items-start">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                    lifecycle === 'ongoing'
                      ? 'bg-emerald-600 text-white'
                      : lifecycle === 'upcoming'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      : lifecycle === 'cancelled'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {eventLifecycleLabelFa(lifecycle)}
                </span>

                <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                  {delivery === 'hybrid' ? (
                    <Globe className="h-3.5 w-3.5" />
                  ) : delivery === 'physical' ? (
                    <MapPin className="h-3.5 w-3.5" />
                  ) : (
                    <Video className="h-3.5 w-3.5" />
                  )}
                  {deliveryFormatLabelFa(delivery)}
                </span>

                {course.level && (
                  <span className="rounded-md bg-navy px-2.5 py-1 text-xs font-bold text-white dark:bg-slate-800">
                    سطح: {course.level}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-navy dark:text-white leading-snug">
                {course.title}
              </h1>

              <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{course.description}</p>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                  <CalendarIcon className="h-4 w-4" />
                  {course.startsAt ? persianDateLabel(course.startsAt, true) : 'زمان برگزاری متعاقباً اعلام می‌شود'}
                </span>
                {course.duration && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-slate-400" />
                    مدت: {course.duration}
                  </span>
                )}
                {course.format && (
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="h-4 w-4 text-slate-400" />
                    بستر: {course.format}
                  </span>
                )}
                {((course as any).instructor || (course as any).teacher || (course as any).lecturer) && (() => {
                  const inst = String((course as any).instructor || (course as any).teacher || (course as any).lecturer)
                  return (
                    <Link
                      to={`/about?member=${encodeURIComponent(inst)}#team-directory`}
                      className="inline-flex items-center gap-1.5 font-semibold text-navy dark:text-slate-200 hover:text-primary transition-colors"
                    >
                      <User className="h-4 w-4 text-primary" />
                      مدرس: {inst}
                    </Link>
                  )
                })()}
              </div>

              {course.startsAt && !isCancelled && !isCompleted && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const ok = downloadEventIcs({
                        id: course.id,
                        title: course.title,
                        description: course.description,
                        startsAt: course.startsAt,
                        location: course.physicalAddress || course.onlinePlatform || 'بایونوا',
                        url: window.location.href,
                      })
                      if (ok) toast.success('فایل تقویم (.ics) دانلود شد.')
                    }}
                    className="gap-1.5 text-xs font-bold h-8"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    افزودن به تقویم (.ics)
                  </Button>
                  {(() => {
                    const gcal = buildGoogleCalendarUrl({
                      id: course.id,
                      title: course.title,
                      description: course.description,
                      startsAt: course.startsAt,
                      location: course.physicalAddress || course.onlinePlatform || 'بایونوا',
                    })
                    return gcal ? (
                      <a
                        href={gcal}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 h-8 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors"
                      >
                        <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                        افزودن به Google Calendar
                      </a>
                    ) : null
                  })()}
                </div>
              )}

              {isCancelled && ((course as any).cancelReason || (course as any).cancellationReason) && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                  <b>اطلاعیه لغو رویداد:</b> {(course as any).cancelReason || (course as any).cancellationReason}
                </div>
              )}
            </div>

            {/* Sticky Registration & Capacity Card */}
            <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
              {(course.bannerUrl || course.imageUrl) && (
                <img
                  src={course.bannerUrl || course.imageUrl}
                  alt={course.title}
                  className="w-full aspect-video object-cover rounded-xl border border-slate-100 dark:border-slate-800"
                />
              )}

              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 block">شهریه ثبت‌نام</span>
                  <span className="font-mono text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {course.priceAmount
                      ? `${Math.round(course.priceAmount / 10).toLocaleString('fa-IR')} تومان`
                      : course.price || 'رایگان'}
                  </span>
                </div>
              </div>

              {/* Live Capacity Box (Never hardcoded) */}
              <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100 dark:bg-slate-800/50 dark:border-slate-800 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-600 dark:text-slate-300">وضعیت ظرفیت:</span>
                  {availabilityState.status === 'loading' ? (
                    <span className="text-slate-400">در حال استعلام...</span>
                  ) : availabilityState.status === 'error' ? (
                    <button
                      type="button"
                      onClick={() => loadAvailability(course.id)}
                      className="inline-flex items-center gap-1 font-bold text-amber-700 hover:underline"
                    >
                      <RefreshCw className="h-3 w-3" />
                      خطای استعلام · تلاش مجدد
                    </button>
                  ) : isCancelled ? (
                    <span className="font-bold text-rose-600">رویداد لغو شده</span>
                  ) : isCompleted ? (
                    <span className="font-bold text-slate-600">رویداد برگزار شده</span>
                  ) : isFull ? (
                    <span className="font-bold text-rose-600">ظرفیت تکمیل شد</span>
                  ) : remainingSeats !== null ? (
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {toPersianDigits(remainingSeats)} صندلی باقی‌مانده
                    </span>
                  ) : (
                    <span className="text-slate-500">نامشخص</span>
                  )}
                </div>
                {availabilityState.status === 'ready' && typeof avail?.capacity === 'number' && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    ظرفیت کل: {toPersianDigits(avail.capacity)} نفر · رزرو و ثبت‌نام فعال: {toPersianDigits(avail.activeBookings ?? 0)} نفر
                  </p>
                )}
              </div>

              {/* Primary CTA */}
              {isCancelled ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                  ثبت‌نام این رویداد به دلیل لغو شدن غیرفعال است.
                </div>
              ) : isCompleted ? (
                <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 text-center text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  این رویداد به پایان رسیده است. می‌توانید دیدگاه‌ها و آرشیو آن را بررسی کنید.
                </div>
              ) : isFull ? (
                <Button
                  type="button"
                  onClick={handleOpenWaitlist}
                  className="w-full gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold py-5"
                >
                  <Users className="h-4 w-4" />
                  <span>پیوستن به لیست انتظار</span>
                </Button>
              ) : registrationClosed ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-xs font-bold text-amber-800">
                  ثبت‌نام این رویداد در حال حاضر بسته است.
                </div>
              ) : (
                <Button
                  asChild
                  className="w-full gap-2 bg-navy hover:bg-navy/90 text-white dark:bg-primary font-extrabold py-6 text-sm shadow"
                >
                  <Link to={`/checkout/${course.id}`}>
                    ثبت‌نام و ادامه به تسویه حساب
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}

              <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 leading-5">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  پس از تأیید پرداخت، دسترسی به لینک کلاس آنلاین، فایل‌های جلسات و گواهی‌نامه در پنل کاربری شما فعال می‌شود.
                </span>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="container-x pt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          {/* Delivery & Logistics Section */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-base font-extrabold text-navy dark:text-white">نحوه برگزاری و اطلاعات دسترسی</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              {(delivery === 'online' || delivery === 'hybrid') && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/50 dark:bg-blue-950/20 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-blue-900 dark:text-blue-200">
                    <Video className="h-4 w-4 text-blue-600" />
                    <span>بخش آنلاین ({course.onlinePlatform || 'پلتفرم وبینار'})</span>
                  </div>
                  {course.onlineLinkReleased && course.onlineAccessUrl ? (
                    <div className="space-y-2">
                      <p className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        لینک ورود برای شما فعال است:
                      </p>
                      <a
                        href={course.onlineAccessUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700"
                      >
                        ورود به کلاس آنلاین
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ) : (
                    <p className="text-slate-600 dark:text-slate-300 leading-5">
                      {course.releaseTimingNotes ||
                        'لینک اختصاصی ورود به کلاس آنلاین صرفاً پس از تأیید ثبت‌نام و فعال‌سازی توسط برگزارکننده، در پنل کاربری شما نمایش داده می‌شود.'}
                    </p>
                  )}
                </div>
              )}

              {(delivery === 'physical' || delivery === 'hybrid') && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900 dark:text-emerald-200">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    <span>بخش حضوری</span>
                  </div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    {course.physicalAddress || 'نشانی دقیق سالن پس از نهایی شدن ثبت‌نام اطلاع‌رسانی می‌گردد.'}
                  </p>
                  {course.locationNotes && (
                    <p className="text-slate-600 dark:text-slate-300 leading-5">{course.locationNotes}</p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Syllabus / Seasons */}
          {course.seasons && course.seasons.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <h2 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                <span>سرفصل‌ها و محورهای آموزشی</span>
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {course.seasons.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[11px] font-bold text-primary">
                      {toPersianDigits(idx + 1)}
                    </span>
                    <span className="leading-6">{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Session Files Metadata (download only if authorized by backend) */}
          {course.sessionFiles && course.sessionFiles.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <h2 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span>جزوات و فایل‌های تکمیلی جلسات ({toPersianDigits(course.sessionFiles.length)})</span>
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {course.sessionFiles.map((sf) => (
                  <div key={sf.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-navy dark:text-white">
                        {sf.sessionNumber ? `جلسه ${toPersianDigits(sf.sessionNumber)} — ` : ''}
                        {sf.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{sf.fileType?.toUpperCase() || 'فایل آموزشی'}</p>
                    </div>
                    {sf.fileUrl ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveFile({
                              title: sf.title,
                              url: sf.fileUrl,
                              kind: 'auto',
                              subtitle: sf.sessionNumber ? `جلسه ${toPersianDigits(sf.sessionNumber)}` : undefined,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 font-bold text-white hover:bg-navy/90 dark:bg-primary"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          مطالعه و مشاهده در پلتفرم
                        </button>
                      </div>
                    ) : (
                      <span className="rounded bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        مخصوص شرکت‌کنندگان تأییدشده
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Honest Reviews Section */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span>دیدگاه‌ها و ارزیابی شرکت‌کنندگان</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {reviewsLoading
                    ? 'در حال بارگذاری دیدگاه‌ها...'
                    : ratingStats.count > 0
                    ? `بر اساس ${toPersianDigits(ratingStats.count)} بازخورد واقعی ثبت‌شده`
                    : 'هنوز دیدگاهی برای این رویداد ثبت نشده است.'}
                </p>
              </div>
              {ratingStats.count > 0 && ratingStats.overall !== null && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-center dark:border-amber-800 dark:bg-amber-950/40">
                  <span className="block text-[10px] font-bold text-amber-700 dark:text-amber-300">میانگین کل</span>
                  <span className="font-mono text-lg font-black text-amber-600 dark:text-amber-400">
                    {toPersianDigits(ratingStats.overall)} / ۵
                  </span>
                </div>
              )}
            </div>

            {ratingStats.count > 0 && (
              <div className="grid gap-3 sm:grid-cols-3 text-center text-xs">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <span className="text-slate-500 block">تدریس و مدرس</span>
                  <span className="mt-1 block font-mono text-base font-black text-navy dark:text-white">
                    {toPersianDigits(ratingStats.prof ?? 0)} / ۵
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <span className="text-slate-500 block">فضا و بستر برگزاری</span>
                  <span className="mt-1 block font-mono text-base font-black text-navy dark:text-white">
                    {toPersianDigits(ratingStats.venue ?? 0)} / ۵
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <span className="text-slate-500 block">هماهنگی و میزبانی</span>
                  <span className="mt-1 block font-mono text-base font-black text-navy dark:text-white">
                    {toPersianDigits(ratingStats.org ?? 0)} / ۵
                  </span>
                </div>
              </div>
            )}

            {reviews.length > 0 ? (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-navy dark:text-white">{r.userName || 'شرکت‌کننده'}</span>
                      <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                        امتیاز: {toPersianDigits(r.rating || r.professorRating || 5)} / ۵
                      </span>
                    </div>
                    <p className="leading-6 text-slate-700 dark:text-slate-300">{r.comment || r.additionalFeedback}</p>
                  </div>
                ))}
              </div>
            ) : !reviewsLoading ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
                هنوز بازخوردی ثبت نشده است. اگر در این رویداد شرکت کرده‌اید، اولین نفری باشید که دیدگاه خود را ثبت می‌کند.
              </div>
            ) : null}

            {/* Submit Review Form */}
            <form onSubmit={handleSubmitReview} className="border-t border-slate-100 pt-5 dark:border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-navy dark:text-white">ثبت دیدگاه و امتیاز جدید</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label className="text-[11px] font-bold">تدریس (۱ تا ۵)</Label>
                  <select
                    value={reviewForm.professorRating}
                    onChange={(e) => setReviewForm({ ...reviewForm, professorRating: Number(e.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {toPersianDigits(n)} از ۵
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] font-bold">فضا و بستر (۱ تا ۵)</Label>
                  <select
                    value={reviewForm.venueRating}
                    onChange={(e) => setReviewForm({ ...reviewForm, venueRating: Number(e.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {toPersianDigits(n)} از ۵
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] font-bold">هماهنگی (۱ تا ۵)</Label>
                  <select
                    value={reviewForm.organizationRating}
                    onChange={(e) => setReviewForm({ ...reviewForm, organizationRating: Number(e.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {toPersianDigits(n)} از ۵
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Input
                value={reviewForm.authorName}
                onChange={(e) => setReviewForm({ ...reviewForm, authorName: e.target.value })}
                placeholder="نام یا سمت شما (اختیاری)"
                className="text-xs h-9"
              />
              <Textarea
                required
                rows={2}
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                placeholder="تجربه و پیشنهاد خود را درباره این رویداد بنویسید..."
                className="text-xs"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={submittingReview} className="bg-navy text-white dark:bg-primary text-xs font-bold gap-1.5">
                  <Send className="h-3.5 w-3.5" />
                  {submittingReview ? 'در حال ثبت...' : 'ثبت دیدگاه'}
                </Button>
              </div>
            </form>
          </section>

          {/* Linked Post-Event Photo & Video Archives */}
          {linkedArchives.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <Camera className="h-4 w-4 text-primary" />
                  <span>آرشیو تصاویر و ویدیوهای این رویداد</span>
                </h2>
                <Link
                  to="/archives"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                >
                  <span>همه آرشیوهای بایونوا</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="space-y-6">
                {linkedArchives.map((album) => {
                  const entries: LightboxMediaEntry[] = (album.items || []).map((item) => ({
                    ...item,
                    albumTitle: album.title,
                    albumSlug: album.slug,
                    eventDate: album.eventDate,
                    location: album.location,
                  }))
                  return (
                    <div key={album.id} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{album.title}</h3>
                          {album.subtitle && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">{album.subtitle}</p>
                          )}
                        </div>
                        <Link
                          to={`/archives/${encodeURIComponent(album.slug)}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0"
                        >
                          <span>مشاهده کامل آلبوم ({entries.length.toLocaleString('fa-IR')})</span>
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {entries.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {entries.slice(0, 8).map((entry, idx) => {
                            const thumb =
                              entry.type === 'video'
                                ? resolveSafeMediaImageUrl(entry.posterUrl || '')
                                : resolveSafeMediaImageUrl(entry.mediaUrl)
                            const captionText = resolveMediaCaption(entry, idx, album.title)
                            return (
                              <button
                                key={entry.id}
                                type="button"
                                onClick={() => {
                                  setArchiveLightboxItems(entries)
                                  setArchiveLightboxIdx(idx)
                                }}
                                aria-label={`مشاهده تمام‌صفحه: ${captionText}`}
                                className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-900 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={captionText}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-white/75">
                                    {entry.type === 'video' ? (
                                      <Film className="h-6 w-6 text-violet-300" />
                                    ) : (
                                      <Camera className="h-6 w-6 text-violet-300" />
                                    )}
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
                                {entry.type === 'video' && (
                                  <span className="absolute inset-0 flex items-center justify-center bg-slate-950/20">
                                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-navy shadow">
                                      <Play className="h-4 w-4 fill-navy translate-x-[1px]" />
                                    </span>
                                  </span>
                                )}
                                <span className="absolute inset-x-0 bottom-0 p-2 text-[11px] font-bold text-white line-clamp-1">
                                  {captionText}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Event Q&A */}
        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>پرسش و پاسخ رویداد</span>
            </h2>

            <form onSubmit={handleSubmitQuestion} className="space-y-2.5">
              <Textarea
                required
                rows={3}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="پرسش خود درباره پیش‌نیازها، زمان‌بندی یا گواهی‌نامه را بنویسید..."
                className="text-xs"
              />
              <Button
                type="submit"
                size="sm"
                disabled={submittingQuestion}
                className="w-full gap-1.5 bg-navy text-white hover:bg-navy/90 dark:bg-primary text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                {submittingQuestion ? 'در حال ارسال...' : 'ارسال پرسش'}
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-3">
              {questionsLoading ? (
                <p className="text-xs text-slate-400">در حال بارگذاری پرسش‌ها...</p>
              ) : questions.length === 0 ? (
                <p className="text-xs text-slate-500">هنوز پرسشی برای این رویداد ثبت نشده است.</p>
              ) : (
                questions.map((q) => (
                  <div key={q.id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50 space-y-1.5">
                    <p className="font-bold text-slate-800 dark:text-slate-200">{q.question}</p>
                    {q.answer ? (
                      <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                        <b>پاسخ {q.answeredBy || 'تیم آموزشی'}:</b> {q.answer}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400">در انتظار پاسخ مدرس یا تیم برگزاری</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>
      </div>

      {/* Waitlist Dialog */}
      <Dialog open={waitlistOpen} onOpenChange={setWaitlistOpen}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-500" />
              <span>لیست انتظار: {course.title}</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitWaitlist} className="space-y-3 mt-2">
            <div>
              <Label className="text-xs font-bold">نام و نام خانوادگی</Label>
              <Input required value={waitlistName} onChange={(e) => setWaitlistName(e.target.value)} className="mt-1 text-xs h-9" />
            </div>
            <div>
              <Label className="text-xs font-bold">شماره موبایل</Label>
              <Input required dir="ltr" value={waitlistPhone} onChange={(e) => setWaitlistPhone(e.target.value)} className="mt-1 text-xs h-9 font-mono" />
            </div>
            <div>
              <Label className="text-xs font-bold">ایمیل (اختیاری)</Label>
              <Input type="email" dir="ltr" value={waitlistEmail} onChange={(e) => setWaitlistEmail(e.target.value)} className="mt-1 text-xs h-9" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setWaitlistOpen(false)} className="text-xs">
                انصراف
              </Button>
              <Button type="submit" size="sm" disabled={submittingWaitlist} className="bg-navy text-white dark:bg-primary text-xs font-bold">
                {submittingWaitlist ? 'در حال ثبت...' : 'ثبت در لیست انتظار'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ArchiveMediaLightbox
        items={archiveLightboxItems}
        index={archiveLightboxIdx}
        onClose={() => setArchiveLightboxIdx(null)}
        onChangeIndex={setArchiveLightboxIdx}
      />

      <ExternalMediaModal target={activeFile} onClose={() => setActiveFile(null)} />
    </div>
  )
}
