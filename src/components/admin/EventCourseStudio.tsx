import { useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Camera,
  FolderOpen,
  HelpCircle,
  Mail,
  Plus,
  Radio,
  Search,
  Send,
  Smartphone,
  Trash2,
  Video
} from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import type { DeliveryFormat, ManagedCourse } from '@/lib/content'
import { persianDateLabel, validateSquareFile } from '@/lib/mediaPresentation'
import { AssetUpload } from '@/components/AssetUpload'
import { validateResearchCoverFile } from '@/components/ResearchCover'
import { PersianDateTimeField } from '@/components/PersianDateTimeField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EventManager } from './EventManager'
import { EventFilesManager } from './EventFilesManager'
import { RecordingsManager } from './ContentLibraries'
import { ArchivesManager } from './ArchivesManager'
import { EventQuestionsManager } from './EventQuestionsManager'
import { CourseMediaManager } from './CourseMediaManager'

export type EventStudioSubTab = 'events' | 'create' | 'files' | 'recordings' | 'archives' | 'questions'

interface EventCourseStudioProps {
  initialSubTab?: EventStudioSubTab
  courses?: ManagedCourse[]
  onRefresh?: () => void
}

const VALID_SUBTABS: EventStudioSubTab[] = ['events', 'create', 'files', 'recordings', 'archives', 'questions']

const selectClass =
  'mt-1.5 flex h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

export function EventCourseStudio({ initialSubTab = 'events', courses: propCourses, onRefresh }: EventCourseStudioProps) {
  const { content, saveCourses } = useContent()
  const { registerDirty, clearDirty } = useAdminWorkspace()
  const courses = propCourses ?? content.courses ?? []

  const [subTab, setSubTab] = useState<EventStudioSubTab>(
    VALID_SUBTABS.includes(initialSubTab) ? initialSubTab : 'events'
  )

  useEffect(() => {
    if (initialSubTab && VALID_SUBTABS.includes(initialSubTab)) {
      setSubTab(initialSubTab)
    }
  }, [initialSubTab])

  // Course / event creation state
  const [courseDirty, setCourseDirty] = useState(false)
  const [savingCourse, setSavingCourse] = useState(false)
  const [courseError, setCourseError] = useState('')
  const [courseStartsAt, setCourseStartsAt] = useState('')
  const [courseSearch, setCourseSearch] = useState('')
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<string | null>(null)
  const [eventType, setEventType] = useState('دوره جامع')
  const [broadcastChannels, setBroadcastChannels] = useState({
    website: true,
    inApp: true,
    telegram: false,
    sms: false,
    email: false
  })
  const [courseForm, setCourseForm] = useState({
    title: '',
    level: 'مقدماتی تا پیشرفته',
    imageUrl: '',
    bannerUrl: '',
    duration: '',
    format: 'آنلاین تعاملی',
    deliveryFormat: 'online' as DeliveryFormat,
    onlinePlatform: '',
    physicalAddress: '',
    description: '',
    price: '',
    priceAmount: 0,
    status: 'درحال ثبت‌نام',
    seasons: ''
  })

  useEffect(() => {
    registerDirty('course_studio', courseDirty)
    return () => clearDirty('course_studio')
  }, [courseDirty, registerDirty, clearDirty])

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase()
    if (!q) return courses
    return courses.filter((c) => [c.title, c.duration, c.format, c.status].join(' ').toLowerCase().includes(q))
  }, [courses, courseSearch])

  const addCourse = async (e: React.FormEvent) => {
    e.preventDefault()
    setCourseError('')
    if (!courseForm.title.trim()) {
      setCourseError('عنوان رویداد یا دوره الزامی است.')
      return
    }
    if (!courseStartsAt) {
      setCourseError('تاریخ خورشیدی و ساعت شروع را کامل کنید.')
      return
    }
    if (!courseForm.imageUrl || !courseForm.bannerUrl) {
      setCourseError('تصویر مربعی کارت (۱:۱) و بنر کارگاه (۱۶:۹) هر دو الزامی هستند.')
      return
    }
    setSavingCourse(true)
    try {
      const courseId = `course-${Date.now()}`
      const fullTitle = `[${eventType}] ${courseForm.title.trim()}`
      const course: ManagedCourse = {
        id: courseId,
        ...courseForm,
        title: fullTitle,
        startsAt: courseStartsAt ? new Date(courseStartsAt).toISOString() : undefined,
        seasons: courseForm.seasons
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      }
      if (!(await saveCourses([course, ...courses]))) return

      if (
        broadcastChannels.inApp ||
        broadcastChannels.telegram ||
        broadcastChannels.sms ||
        broadcastChannels.email
      ) {
        try {
          const res = await apiFetch('/api/admin/events/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: fullTitle,
              message:
                courseForm.description ||
                `رویداد جدید ${fullTitle} با موفقیت در بایونوا منتشر شد.`,
              channels: broadcastChannels,
              link: `/checkout/${courseId}`
            })
          })
          const data = await res.json()
          if (res.ok && Array.isArray(data.dispatchedChannels)) {
            toast.success(`رویداد ثبت شد و به (${data.dispatchedChannels.join('، ')}) ارسال گردید.`)
          } else {
            toast.success('رویداد در کاتالوگ سایت ثبت شد.')
          }
        } catch {
          toast.success('رویداد در کاتالوگ سایت ثبت شد.')
        }
      } else {
        toast.success('رویداد در کاتالوگ سایت ثبت شد.')
      }

      setCourseStartsAt('')
      setCourseDirty(false)
      setCourseForm({
        title: '',
        level: 'مقدماتی تا پیشرفته',
        imageUrl: '',
        bannerUrl: '',
        duration: '',
        format: 'آنلاین تعاملی',
        deliveryFormat: 'online' as DeliveryFormat,
        onlinePlatform: '',
        physicalAddress: '',
        description: '',
        price: '',
        priceAmount: 0,
        status: 'درحال ثبت‌نام',
        seasons: ''
      })
      onRefresh?.()
    } finally {
      setSavingCourse(false)
    }
  }

  const tabs: { id: EventStudioSubTab; label: string; icon: typeof Radio }[] = [
    { id: 'events', label: 'رویدادها و جلسات', icon: Radio },
    { id: 'create', label: 'ایجاد دوره و کاتالوگ', icon: Plus },
    { id: 'files', label: 'فایل‌های جلسات و مدیا', icon: FolderOpen },
    { id: 'recordings', label: 'ویدیوهای ضبط‌شده', icon: Video },
    { id: 'archives', label: 'آرشیو و گالری', icon: Camera },
    { id: 'questions', label: 'پرسش‌های زنده', icon: HelpCircle }
  ]

  return (
    <div className="space-y-5" dir="rtl">
      {/* Studio Sub-Navigation Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Radio className="h-5 w-5 text-primary" />
              <span>استودیو یکپارچه رویدادها و دوره‌ها</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مدیریت متمرکز کاتالوگ دوره‌ها، فایل‌های جلسات، ویدیوهای ضبط‌شده، گالری تصاویر و پرسش‌های شرکت‌کنندگان
            </p>
          </div>
          {courseDirty && (
            <span className="rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
              پیش‌نویس ذخیره‌نشده
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
          {tabs.map((item) => {
            const Icon = item.icon
            const active = subTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-navy text-white dark:bg-primary'
                    : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {subTab === 'events' && (
        <EventManager
          courses={courses}
          onRefresh={() => onRefresh?.()}
          onSelectEventForFiles={() => setSubTab('files')}
        />
      )}

      {subTab === 'create' && (
        <section className="space-y-6">
          <CourseMediaManager />

          <form
            onSubmit={addCourse}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Radio className="h-4 w-4 text-primary" />
                  <span>انتشار دوره یا رویداد جدید</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  مشخصات دوره، تصاویر، شهریه (تومان) و کانال‌های اطلاع‌رسانی همزمان را تنظیم کنید.
                </p>
              </div>
            </div>

            {courseError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
              >
                {courseError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 my-5">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">تصویر کارت ۱:۱ (اجباری)</p>
                <AssetUpload
                  purpose="square-cover"
                  validateFile={validateSquareFile}
                  accept=".png,.jpg,.jpeg,.webp"
                  onUploaded={(f) => {
                    setCourseForm({ ...courseForm, imageUrl: f.url })
                    setCourseDirty(true)
                    setCourseError('')
                  }}
                />
                {courseForm.imageUrl && (
                  <img
                    className="w-24 aspect-square object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                    src={courseForm.imageUrl}
                    alt="تصویر کارت دوره"
                  />
                )}
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">بنر کارگاه ۱۶:۹ (اجباری)</p>
                <AssetUpload
                  purpose="research-cover"
                  validateFile={validateResearchCoverFile}
                  accept=".png,.jpg,.jpeg,.webp"
                  onUploaded={(f) => {
                    setCourseForm({ ...courseForm, bannerUrl: f.url })
                    setCourseDirty(true)
                    setCourseError('')
                  }}
                />
                {courseForm.bannerUrl && (
                  <img
                    className="w-40 aspect-video object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                    src={courseForm.bannerUrl}
                    alt="بنر کارگاه"
                  />
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  دسته‌بندی و نوع رویداد *
                </Label>
                <select
                  className={selectClass}
                  value={eventType}
                  onChange={(e) => {
                    setEventType(e.target.value)
                    setCourseDirty(true)
                  }}
                >
                  <option value="دوره جامع">دوره جامع آموزشی</option>
                  <option value="کارگاه تخصصی">کارگاه عملی و تخصصی</option>
                  <option value="وبینار آنلاین">وبینار و سخنرانی آنلاین</option>
                  <option value="رویداد حضوری">رویداد و همایش حضوری</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  عنوان رویداد یا دوره *
                </Label>
                <Input
                  className="mt-1.5 text-xs"
                  required
                  placeholder="مثلاً: کارگاه طراحی پرایمر و بیوانفورماتیک کاربردی"
                  value={courseForm.title}
                  onChange={(e) => {
                    setCourseForm({ ...courseForm, title: e.target.value })
                    setCourseDirty(true)
                  }}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  تاریخ و ساعت شروع دوره *
                </Label>
                <PersianDateTimeField
                  value={courseStartsAt}
                  onChange={(val) => {
                    setCourseStartsAt(val)
                    setCourseDirty(true)
                  }}
                />
                {courseStartsAt && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    {persianDateLabel(courseStartsAt, true)}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">مدت زمان آموزش</Label>
                <Input
                  className="mt-1.5 text-xs"
                  placeholder="مثلاً: ۲۰ ساعت (۴ جلسه)"
                  value={courseForm.duration}
                  onChange={(e) => {
                    setCourseForm({ ...courseForm, duration: e.target.value })
                    setCourseDirty(true)
                  }}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">نحوه برگزاری</Label>
                <select
                  className={selectClass}
                  value={courseForm.deliveryFormat}
                  onChange={(e) => {
                    const df = e.target.value as DeliveryFormat
                    setCourseForm({
                      ...courseForm,
                      deliveryFormat: df,
                      format:
                        df === 'hybrid'
                          ? 'ترکیبی (آنلاین و حضوری)'
                          : df === 'physical'
                            ? 'حضوری'
                            : 'آنلاین تعاملی'
                    })
                    setCourseDirty(true)
                  }}
                >
                  <option value="online">آنلاین</option>
                  <option value="physical">حضوری</option>
                  <option value="hybrid">ترکیبی / هیبرید (آنلاین + حضوری)</option>
                </select>
              </div>

              {(courseForm.deliveryFormat === 'online' || courseForm.deliveryFormat === 'hybrid') && (
                <div>
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">پلتفرم آنلاین</Label>
                  <Input
                    className="mt-1.5 text-xs"
                    placeholder="مثلاً: اسکای‌روم / گوگل میت"
                    value={courseForm.onlinePlatform}
                    onChange={(e) => {
                      setCourseForm({ ...courseForm, onlinePlatform: e.target.value })
                      setCourseDirty(true)
                    }}
                  />
                </div>
              )}

              {(courseForm.deliveryFormat === 'physical' || courseForm.deliveryFormat === 'hybrid') && (
                <div>
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    نشانی محل برگزاری حضوری
                  </Label>
                  <Input
                    className="mt-1.5 text-xs"
                    placeholder="نشانی دقیق سالن یا دانشگاه..."
                    value={courseForm.physicalAddress}
                    onChange={(e) => {
                      setCourseForm({ ...courseForm, physicalAddress: e.target.value })
                      setCourseDirty(true)
                    }}
                  />
                </div>
              )}

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  توضیح کوتاه فرمت نمایشی
                </Label>
                <Input
                  className="mt-1.5 text-xs"
                  placeholder="مثلاً: آنلاین تعاملی در اسکای‌روم + ویدیو کامل"
                  value={courseForm.format}
                  onChange={(e) => {
                    setCourseForm({ ...courseForm, format: e.target.value })
                    setCourseDirty(true)
                  }}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">شهریه دوره (تومان)</Label>
                <Input
                  className="mt-1.5 text-xs tabular-nums"
                  type="number"
                  min={0}
                  placeholder="مثلاً: 2500000"
                  value={courseForm.priceAmount ? Math.round(courseForm.priceAmount / 10) : ''}
                  onChange={(e) => {
                    const tomanVal = Math.max(0, Math.round(Number(e.target.value) || 0))
                    setCourseForm({
                      ...courseForm,
                      priceAmount: tomanVal * 10,
                      price: tomanVal ? `${tomanVal.toLocaleString('fa-IR')} تومان` : 'رایگان'
                    })
                    setCourseDirty(true)
                  }}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">متن نمایشی قیمت</Label>
                <Input
                  className="mt-1.5 text-xs"
                  placeholder="مثلاً: ۲,۵۰۰,۰۰۰ تومان"
                  value={courseForm.price}
                  onChange={(e) => {
                    setCourseForm({ ...courseForm, price: e.target.value })
                    setCourseDirty(true)
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  سرفصل‌ها و مباحث رویداد (با کاما جدا کنید)
                </Label>
                <Input
                  className="mt-1.5 text-xs"
                  placeholder="مفاهیم پایه، آنالیز NGS، مدل‌سازی، پرسش و پاسخ"
                  value={courseForm.seasons}
                  onChange={(e) => {
                    setCourseForm({ ...courseForm, seasons: e.target.value })
                    setCourseDirty(true)
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  توضیح کامل رویداد و اهداف آموزشی
                </Label>
                <Textarea
                  className="mt-1.5 text-xs leading-6"
                  rows={3}
                  placeholder="توضیحات تکمیلی، پیش‌نیازها، مدرسان و گواهی پایان دوره..."
                  value={courseForm.description}
                  onChange={(e) => {
                    setCourseForm({ ...courseForm, description: e.target.value })
                    setCourseDirty(true)
                  }}
                />
              </div>
            </div>

            {/* Multi-Channel Broadcast */}
            <div className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="h-4 w-4 text-primary" />
                <span>کانال‌های ارسال اعلان همزمان</span>
              </h4>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                {[
                  { key: 'website' as const, title: 'انتشار در کاتالوگ وب‌سایت', desc: 'نمایش در صفحات رویدادها' },
                  { key: 'inApp' as const, title: 'زنگوله اعلانات سایت', desc: 'اعلان در پنل کاربران' },
                  {
                    key: 'telegram' as const,
                    title: 'ربات تلگرام و بله',
                    desc: 'ارسال وب‌هوک کانال',
                    icon: <Bot className="h-3.5 w-3.5 text-primary" />
                  },
                  {
                    key: 'sms' as const,
                    title: 'پیامک متقاضیان (SMS)',
                    desc: 'ارسال پیامک از وب‌سرویس',
                    icon: <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
                  },
                  {
                    key: 'email' as const,
                    title: 'خبرنامه ایمیلی',
                    desc: 'ارسال خبرنامه به اعضا',
                    icon: <Mail className="h-3.5 w-3.5 text-amber-600" />
                  }
                ].map((channel) => (
                  <label
                    key={channel.key}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={broadcastChannels[channel.key]}
                      onChange={(e) =>
                        setBroadcastChannels({ ...broadcastChannels, [channel.key]: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 rounded text-primary focus:ring-primary"
                    />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {channel.icon}
                        <span>{channel.title}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{channel.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <Button
                type="submit"
                disabled={savingCourse}
                className="gap-2 bg-navy dark:bg-primary px-5 h-10 text-xs font-bold text-white"
              >
                <Radio className="h-4 w-4" />
                <span>{savingCourse ? 'در حال انتشار...' : 'انتشار رویداد و ارسال اعلان'}</span>
              </Button>
            </div>
          </form>

          {/* Courses Catalog List */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  دوره‌ها و رویدادهای کاتالوگ ({courses.length.toLocaleString('fa-IR')})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  جستجو و مدیریت سریع دوره‌های منتشرشده
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="جستجو در عنوان دوره..."
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-3 text-xs"
                />
              </div>
            </div>

            {filteredCourses.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                دوره‌ای مطابق با عبارت جستجو یافت نشد.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCourses.map((course) => (
                  <div key={course.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">{course.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {course.duration || 'مدت ثبت نشده'} · {course.status || 'فعال'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-semibold tabular-nums text-primary">
                        {course.priceAmount
                          ? `${Math.round(course.priceAmount / 10).toLocaleString('fa-IR')} تومان`
                          : course.price || 'رایگان'}
                      </span>
                      {confirmDeleteCourseId === course.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={async () => {
                              await saveCourses(courses.filter((c) => c.id !== course.id))
                              setConfirmDeleteCourseId(null)
                              toast.success('دوره از کاتالوگ حذف شد.')
                            }}
                            className="h-7 bg-rose-600 text-white hover:bg-rose-700 text-[11px] px-2.5"
                          >
                            تأیید حذف
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmDeleteCourseId(null)}
                            className="h-7 text-[11px] px-2"
                          >
                            انصراف
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteCourseId(course.id)}
                          aria-label={`حذف دوره ${course.title}`}
                          className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {subTab === 'files' && <EventFilesManager courses={courses} onRefresh={() => onRefresh?.()} />}
      {subTab === 'recordings' && <RecordingsManager />}
      {subTab === 'archives' && <ArchivesManager />}
      {subTab === 'questions' && <EventQuestionsManager />}
    </div>
  )
}
