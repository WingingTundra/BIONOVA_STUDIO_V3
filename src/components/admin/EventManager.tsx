import { useMemo, useState } from 'react'
import { apiFetch, apiJson } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import { downloadExcelWorkbook, downloadSingleSheetExcel } from '@/lib/excelExport'
import type { DeliveryFormat, ManagedCourse } from '@/lib/content'
import {
  classifyEventLifecycle,
  deliveryFormatLabelFa,
  eventLifecycleLabelFa,
  formatEventDateFa,
  normalizeDeliveryFormat,
  sortEventsForCategory,
  type EventLifecycleCategory,
} from '@/lib/eventsV5'
import { EventDetailWorkspace } from './EventDetailWorkspace'
import {
  Calendar,
  MapPin,
  Video,
  Globe,
  Search,
  Users,
  QrCode,
  SlidersHorizontal,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
} from 'lucide-react'
import { toast } from 'sonner'

type FilterCategory = EventLifecycleCategory | 'all'

export function EventManager({
  courses: propCourses,
  onRefresh,
}: {
  courses?: ManagedCourse[]
  onRefresh?: () => void
  onSelectEventForFiles?: (courseId?: string) => void
} = {}) {
  const { content, reloadCms } = useContent()
  const courses = propCourses ?? content.courses ?? []
  const [category, setCategory] = useState<FilterCategory>('all')
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | DeliveryFormat>('all')
  const [search, setSearch] = useState('')
  const [openedEvent, setOpenedEvent] = useState<{ id: string; tab: 'overview' | 'registrations' | 'attendance' | 'materials' | 'feedback' } | null>(null)
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null)
  const [exportingExcel, setExportingExcel] = useState(false)

  const handleExportAllEventsExcel = async () => {
    setExportingExcel(true)
    try {
      const data = await apiJson('/api/admin/exports/events-full')
      downloadExcelWorkbook(`bionova-events-${new Date().toISOString().slice(0, 10)}.xls`, [
        {
          name: 'فهرست رویدادها',
          columns: [
            { key: 'title', header: 'عنوان رویداد', width: 220 },
            { key: 'status', header: 'وضعیت', width: 120 },
            { key: 'format', header: 'نحوه برگزاری', width: 120 },
            { key: 'startsAt', header: 'تاریخ شروع', width: 140 },
            { key: 'capacity', header: 'ظرفیت', width: 85, type: 'Number' },
            { key: 'confirmedCount', header: 'ثبت‌نام قطعی', width: 100, type: 'Number' },
            { key: 'pendingCount', header: 'در انتظار پرداخت', width: 105, type: 'Number' },
            { key: 'waitlistCount', header: 'لیست انتظار', width: 95, type: 'Number' },
            { key: 'presentCount', header: 'حضور ثبت‌شده', width: 100, type: 'Number' },
          ],
          rows: data.events || [],
        },
        {
          name: 'ثبت‌نام‌کنندگان',
          columns: [
            { key: 'eventTitle', header: 'رویداد', width: 200 },
            { key: 'name', header: 'نام و نام خانوادگی', width: 160 },
            { key: 'email', header: 'ایمیل', width: 185 },
            { key: 'phone', header: 'موبایل', width: 125 },
            { key: 'status', header: 'وضعیت ثبت‌نام', width: 130 },
            { key: 'attendanceMode', header: 'نوع حضور', width: 105 },
            { key: 'registeredAt', header: 'زمان ثبت‌نام', width: 145 },
          ],
          rows: data.registrations || [],
        },
        {
          name: 'لیست انتظار',
          columns: [
            { key: 'eventTitle', header: 'رویداد', width: 200 },
            { key: 'userName', header: 'نام کاربر', width: 160 },
            { key: 'userEmail', header: 'ایمیل', width: 185 },
            { key: 'userPhone', header: 'موبایل', width: 125 },
            { key: 'createdAt', header: 'تاریخ ثبت', width: 145 },
          ],
          rows: data.waitlist || [],
        },
      ])
      toast.success('فایل اکسل جامع رویدادها (۳ شیت) دانلود شد.')
    } catch {
      downloadSingleSheetExcel(
        `bionova-events-list-${new Date().toISOString().slice(0, 10)}.xls`,
        'رویدادها',
        [
          { key: 'title', header: 'عنوان', width: 220 },
          { key: 'status', header: 'وضعیت', width: 120 },
          { key: 'format', header: 'فرمت', width: 120, value: (c: any) => deliveryFormatLabelFa(normalizeDeliveryFormat(c)) },
          { key: 'startsAt', header: 'زمان شروع', width: 150, value: (c: any) => formatEventDateFa(c.startsAt) },
          { key: 'capacity', header: 'ظرفیت', width: 90, type: 'Number' },
        ],
        filteredEvents
      )
      toast.success('فهرست رویدادهای فیلترشده در قالب اکسل دانلود شد.')
    } finally {
      setExportingExcel(false)
    }
  }

  const handleQuickDuplicate = async (courseId: string) => {
    setDuplicatingId(courseId)
    try {
      const r = await apiFetch(`/api/admin/events/${courseId}/duplicate`, { method: 'POST' })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        toast.error(data.error || 'تکثیر رویداد ناموفق بود.')
        return
      }
      await reloadCms()
      onRefresh?.()
      toast.success(`نسخه کپی «${data.course?.title || ''}» ایجاد شد.`)
    } finally {
      setDuplicatingId(null)
    }
  }

  const nowMs = Date.now()

  const counts = useMemo(() => {
    const map: Record<FilterCategory, number> = {
      all: courses.length,
      ongoing: 0,
      upcoming: 0,
      completed: 0,
      cancelled: 0,
      undated: 0,
    }
    for (const c of courses) {
      const cat = classifyEventLifecycle(c, nowMs)
      map[cat]++
    }
    return map
  }, [courses, nowMs])

  const filteredEvents = useMemo(() => {
    const base = courses.filter((c) => {
      if (category !== 'all' && classifyEventLifecycle(c, nowMs) !== category) return false
      if (deliveryFilter !== 'all' && normalizeDeliveryFormat(c) !== deliveryFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const hay = [c.title, c.description, c.onlinePlatform, c.physicalAddress, c.status].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    return sortEventsForCategory(base, category, nowMs)
  }, [courses, category, deliveryFilter, search, nowMs])

  const activeCourse: ManagedCourse | undefined = openedEvent
    ? courses.find((c) => c.id === openedEvent.id)
    : undefined

  if (activeCourse && openedEvent) {
    return (
      <EventDetailWorkspace
        course={activeCourse}
        initialTab={openedEvent.tab}
        onBack={() => setOpenedEvent(null)}
        onUpdated={() => {
          reloadCms()
          onRefresh?.()
        }}
      />
    )
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header & Lifecycle Summary Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">مرکز مدیریت یکپارچه رویدادها</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              مرتب‌سازی خودکار رویدادهای پیش‌رو از نزدیک‌ترین زمان برگزاری، مدیریت ثبت‌نام‌ها، جلسات و حضور و غیاب QR
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => void handleExportAllEventsExcel()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exportingExcel ? 'در حال ساخت اکسل...' : 'خروجی اکسل جامع رویدادها'}
            </button>
            {counts.undated > 0 && (
              <button
                onClick={() => setCategory('undated')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
              >
                <AlertTriangle className="h-4 w-4" />
                {counts.undated} رویداد بدون تاریخ معتبر
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'همه رویدادها' },
              { id: 'ongoing', label: 'در حال برگزاری' },
              { id: 'upcoming', label: 'پیش‌رو (نزدیک‌ترین اول)' },
              { id: 'completed', label: 'برگزار شده' },
              { id: 'cancelled', label: 'لغو شده' },
              { id: 'undated', label: 'نیازمند تاریخ' },
            ] as Array<{ id: FilterCategory; label: string }>
          ).map((item) => {
            const active = category === item.id
            return (
              <button
                key={item.id}
                onClick={() => setCategory(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-primary'
                    : item.id === 'ongoing' && counts.ongoing > 0
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-emerald-950/60'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {counts[item.id]}
                </span>
              </button>
            )
          })}
        </div>

        {/* Search & Delivery Format Filter */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در عنوان، مکان، پلتفرم یا توضیحات رویداد..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 pr-9 pl-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <select
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value as any)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">همه قالب‌های برگزاری</option>
              <option value="online">فقط آنلاین</option>
              <option value="physical">فقط حضوری</option>
              <option value="hybrid">فقط ترکیبی (هیبرید)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events List */}
      {!filteredEvents.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">هیچ رویدادی در این دسته‌بندی یافت نشد.</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">فیلترها را تغییر دهید یا از بخش دوره‌ها و کارگاه‌ها رویداد جدید ایجاد کنید.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredEvents.map((course) => {
            const lifecycle = classifyEventLifecycle(course, nowMs)
            const delivery = normalizeDeliveryFormat(course)
            const isHybrid = delivery === 'hybrid'
            return (
              <div
                key={course.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md flex flex-col justify-between gap-4 dark:bg-slate-900 ${
                  lifecycle === 'ongoing'
                    ? 'border-emerald-400 ring-1 ring-emerald-200 dark:border-emerald-600 dark:ring-emerald-900/50'
                    : lifecycle === 'undated'
                      ? 'border-amber-300 dark:border-amber-700/60'
                      : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          lifecycle === 'ongoing'
                            ? 'bg-emerald-600 text-white'
                            : lifecycle === 'upcoming'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : lifecycle === 'completed'
                                ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                : lifecycle === 'cancelled'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {eventLifecycleLabelFa(lifecycle)}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300">
                        {isHybrid ? (
                          <Globe className="h-3 w-3" />
                        ) : delivery === 'physical' ? (
                          <MapPin className="h-3 w-3" />
                        ) : (
                          <Video className="h-3 w-3" />
                        )}
                        {deliveryFormatLabelFa(delivery)}
                      </span>
                    </div>

                    {course.price && (
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">{course.price}</span>
                    )}
                  </div>

                  {/* Title & Date */}
                  <div>
                    <h3
                      onClick={() => setOpenedEvent({ id: course.id, tab: 'overview' })}
                      className="text-base font-black text-slate-900 hover:text-emerald-700 cursor-pointer dark:text-white dark:hover:text-emerald-400"
                    >
                      {course.title}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          lifecycle === 'undated' ? 'text-amber-700 dark:text-amber-400 font-bold' : ''
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        {formatEventDateFa(course.startsAt)}
                      </span>
                      {course.duration && (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          {course.duration}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hybrid / Delivery Details Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {(delivery === 'online' || isHybrid) && (
                      <div className="rounded-xl bg-blue-50/60 border border-blue-100 p-2.5 text-blue-900 dark:bg-blue-950/30 dark:border-blue-900/50 dark:text-blue-200">
                        <div className="font-bold flex items-center gap-1">
                          <Video className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          بخش آنلاین: {course.onlinePlatform || 'ثبت نشده'}
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-[10px]">
                          <CheckCircle2 className="h-3 w-3" />
                          {course.onlineLinkReleased ? 'لینک ورود منتشر شده' : 'لینک هنوز منتشر نشده'}
                        </div>
                      </div>
                    )}
                    {(delivery === 'physical' || isHybrid) && (
                      <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-2.5 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900/50 dark:text-emerald-200">
                        <div className="font-bold flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          بخش حضوری
                        </div>
                        <div className="mt-1 truncate text-[10px]" title={course.physicalAddress || ''}>
                          {course.physicalAddress || 'نشانی محل برگزاری ثبت نشده'}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setOpenedEvent({ id: course.id, tab: 'overview' })}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary/90"
                  >
                    مدیریت کامل رویداد
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setOpenedEvent({ id: course.id, tab: 'registrations' })}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Users className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    ثبت‌نام‌ها
                  </button>
                  <button
                    onClick={() => setOpenedEvent({ id: course.id, tab: 'attendance' })}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    جلسات و QR
                  </button>
                  <button
                    type="button"
                    disabled={duplicatingId === course.id}
                    onClick={() => handleQuickDuplicate(course.id)}
                    title="ایجاد نسخه کپی از این رویداد"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
