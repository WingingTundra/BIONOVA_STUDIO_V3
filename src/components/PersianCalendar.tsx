import { useState, useMemo } from 'react'
import {
  ChevronRight,
  ChevronLeft,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Radio,
  ExternalLink,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  PERSIAN_MONTH_NAMES,
  PERSIAN_WEEK_DAYS,
  toPersianDigits,
  getCurrentJalaliDate,
  getDaysInJalaliMonth,
  getFirstDayOfJalaliMonth,
  jalaliToGregorian
} from '@/lib/persianDate'
import { Link } from 'react-router-dom'

export interface CalendarEvent {
  id: string
  title: string
  jy: number
  jm: number
  jd: number
  time?: string
  format?: string
  deliveryFormat?: 'online' | 'physical' | 'hybrid'
  level?: string
  price?: string
  capacity?: number
  remainingSeats?: number
  url?: string
}

interface PersianCalendarProps {
  events?: CalendarEvent[]
  onSelectDate?: (jy: number, jm: number, jd: number) => void
  onSelectEvent?: (event: CalendarEvent) => void
  className?: string
  compact?: boolean
}

export function PersianCalendar({
  events = [],
  onSelectDate,
  onSelectEvent,
  className = '',
  compact = false
}: PersianCalendarProps) {
  const today = useMemo(() => getCurrentJalaliDate(), [])
  const [currentYear, setCurrentYear] = useState(today.jy)
  const [currentMonth, setCurrentMonth] = useState(today.jm)
  const [selectedDay, setSelectedDay] = useState<number | null>(today.jd)

  const daysInMonth = useMemo(
    () => getDaysInJalaliMonth(currentYear, currentMonth),
    [currentYear, currentMonth]
  )

  const firstDayOffset = useMemo(
    () => getFirstDayOfJalaliMonth(currentYear, currentMonth),
    [currentYear, currentMonth]
  )

  const prevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12)
      setCurrentYear((y) => y - 1)
    } else {
      setCurrentMonth((m) => m - 1)
    }
    setSelectedDay(null)
  }

  const nextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1)
      setCurrentYear((y) => y + 1)
    } else {
      setCurrentMonth((m) => m + 1)
    }
    setSelectedDay(null)
  }

  const goToToday = () => {
    setCurrentYear(today.jy)
    setCurrentMonth(today.jm)
    setSelectedDay(today.jd)
  }

  // Filter events for the current month
  const monthEvents = useMemo(() => {
    return events.filter((e) => e.jy === currentYear && e.jm === currentMonth)
  }, [events, currentYear, currentMonth])

  // Events of selected day
  const selectedDayEvents = useMemo(() => {
    if (!selectedDay) return []
    return monthEvents.filter((e) => e.jd === selectedDay)
  }, [monthEvents, selectedDay])

  return (
    <div
      dir="rtl"
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      {/* Calendar Header Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold text-navy dark:text-white">
            {PERSIAN_MONTH_NAMES[currentMonth - 1]} {toPersianDigits(currentYear)}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={goToToday}
            className="text-xs font-medium"
          >
            امروز
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={prevMonth}
            className="h-8 w-8"
            aria-label="ماه قبل"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={nextMonth}
            className="h-8 w-8"
            aria-label="ماه بعد"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Weekday Names Header */}
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
        {PERSIAN_WEEK_DAYS.map((d) => (
          <div key={d.short} className="py-1">
            <span className="hidden sm:inline">{d.full}</span>
            <span className="sm:hidden">{d.short}</span>
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="mt-2 grid grid-cols-7 gap-1 text-center">
        {/* Empty cells before month start */}
        {Array.from({ length: firstDayOffset }).map((_, i) => (
          <div key={`empty-${i}`} className="h-10 sm:h-12" />
        ))}

        {/* Days of month */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNumber = i + 1
          const isToday =
            today.jy === currentYear &&
            today.jm === currentMonth &&
            today.jd === dayNumber

          const isSelected = selectedDay === dayNumber

          const dayEvents = monthEvents.filter((e) => e.jd === dayNumber)
          const hasEvents = dayEvents.length > 0

          return (
            <button
              key={dayNumber}
              type="button"
              onClick={() => {
                setSelectedDay(dayNumber)
                onSelectDate?.(currentYear, currentMonth, dayNumber)
              }}
              className={`relative flex min-h-[44px] h-11 sm:h-12 w-full flex-col items-center justify-between rounded-lg p-1 text-xs transition-transform active:scale-[0.97] ${
                isSelected
                  ? 'bg-navy text-white shadow dark:bg-primary dark:text-white font-bold'
                  : isToday
                  ? 'border border-primary font-bold text-primary dark:text-violet-300'
                  : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span className="font-mono text-xs sm:text-sm font-semibold">
                {toPersianDigits(dayNumber)}
              </span>

              {/* Event indicator dots */}
              {hasEvents && (
                <div className="flex items-center gap-0.5">
                  {dayEvents.slice(0, 3).map((e, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected
                          ? 'bg-white'
                          : e.deliveryFormat === 'physical'
                          ? 'bg-emerald-500'
                          : e.deliveryFormat === 'hybrid'
                          ? 'bg-purple-500'
                          : 'bg-primary'
                      }`}
                    />
                  ))}
                  {dayEvents.length > 3 && (
                    <span className="text-[9px] text-slate-400">+</span>
                  )}
                </div>
              )}
            </button>
          )
        })}
      </div>

      {/* Selected Day Event List */}
      {!compact && selectedDay && (
        <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
              رویدادهای {toPersianDigits(selectedDay)}{' '}
              {PERSIAN_MONTH_NAMES[currentMonth - 1]}
            </h3>
            <span className="text-xs text-slate-400">
              {toPersianDigits(selectedDayEvents.length)} مورد
            </span>
          </div>

          {selectedDayEvents.length > 0 ? (
            <div className="mt-3 space-y-2">
              {selectedDayEvents.map((evt) => (
                <div
                  key={evt.id}
                  onClick={() => onSelectEvent?.(evt)}
                  className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs transition-colors hover:border-primary dark:border-slate-800 dark:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy dark:text-white">
                        {evt.title}
                      </span>
                      {evt.format && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                          {evt.format}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
                      {evt.time && (
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="h-3 w-3 text-primary" />
                          {evt.time}
                        </span>
                      )}
                      {evt.deliveryFormat && (
                        <span className="flex items-center gap-1">
                          {evt.deliveryFormat === 'online' ? (
                            <Radio className="h-3 w-3 text-blue-500" />
                          ) : (
                            <MapPin className="h-3 w-3 text-emerald-500" />
                          )}
                          {evt.deliveryFormat === 'online'
                            ? 'آنلاین'
                            : evt.deliveryFormat === 'physical'
                            ? 'حضوری'
                            : 'هیبرید'}
                        </span>
                      )}
                      {evt.remainingSeats !== undefined && (
                        <span className="flex items-center gap-1 font-mono">
                          <Users className="h-3 w-3 text-amber-500" />
                          {evt.remainingSeats > 0
                            ? `${toPersianDigits(evt.remainingSeats)} صندلی خالی`
                            : 'تکمیل ظرفیت'}
                        </span>
                      )}
                    </div>
                  </div>

                  <Button asChild size="sm" className="shrink-0 text-xs font-bold">
                    <Link to={evt.url || `/checkout/${evt.id}`}>
                      مشاهده و ثبت‌نام
                      <ExternalLink className="h-3 w-3 mr-1" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-400">
              در این روز رویداد یا کلاسی برنامه‌ریزی نشده است.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
