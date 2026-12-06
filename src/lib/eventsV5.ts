import type { DeliveryFormat, ManagedCourse } from './content'

export type EventLifecycleCategory = 'ongoing' | 'upcoming' | 'completed' | 'cancelled' | 'undated'

const COMPLETED_STATUS_RE = /(برگزار\s*شده|پایان\s*یافته|تکمیل\s*شده|completed|finished|ended)/i
const CANCELLED_STATUS_RE = /(لغو\s*شده|کنسل|cancelled|canceled)/i
const DEFAULT_EVENT_DURATION_MS = 3 * 60 * 60 * 1000

const toAsciiDigits = (value: string) =>
  value
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))

export function parseEventTimestamp(value?: string | null): number | null {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const ms = Date.parse(trimmed)
  return Number.isFinite(ms) ? ms : null
}

export function inferEventEndTimestamp(course: Partial<ManagedCourse>, startMs: number): number {
  const explicitEnd = parseEventTimestamp(course.endsAt)
  if (explicitEnd !== null && explicitEnd > startMs) return explicitEnd

  const durationText = toAsciiDigits(String(course.duration || ''))
  const hoursMatch = durationText.match(/(\d+(?:\.\d+)?)\s*(ساعت|hour|hr)/i)
  if (hoursMatch) {
    const hours = Number(hoursMatch[1])
    if (Number.isFinite(hours) && hours > 0 && hours <= 24) {
      return startMs + Math.round(hours * 60 * 60 * 1000)
    }
  }
  const daysMatch = durationText.match(/(\d+)\s*(روز|day)/i)
  if (daysMatch) {
    const days = Number(daysMatch[1])
    if (Number.isFinite(days) && days > 0 && days <= 14) {
      return startMs + days * 24 * 60 * 60 * 1000
    }
  }
  return startMs + DEFAULT_EVENT_DURATION_MS
}

export function normalizeDeliveryFormat(course: Partial<ManagedCourse>): DeliveryFormat {
  if (course.deliveryFormat === 'hybrid' || course.deliveryFormat === 'physical' || course.deliveryFormat === 'online') {
    return course.deliveryFormat
  }
  const formatText = String(course.format || '').toLowerCase()
  const hasOnline = /(آنلاین|وبینار|مجازی|online|zoom|skyroom)/i.test(formatText) || Boolean(course.onlinePlatform || course.onlineAccessUrl)
  const hasPhysical = /(حضوری|کارگاه حضوری|physical|in-person|onsite)/i.test(formatText) || Boolean(course.physicalAddress)
  if (/(هیبرید|ترکیبی|hybrid)/i.test(formatText) || (hasOnline && hasPhysical)) return 'hybrid'
  if (hasPhysical) return 'physical'
  return 'online'
}

export function classifyEventLifecycle(course: Partial<ManagedCourse>, nowMs: number = Date.now()): EventLifecycleCategory {
  const statusText = String(course.status || '').trim()
  if (course.cancelled === true || CANCELLED_STATUS_RE.test(statusText)) {
    return 'cancelled'
  }

  const startMs = parseEventTimestamp(course.startsAt)
  if (startMs === null) {
    if (COMPLETED_STATUS_RE.test(statusText)) return 'completed'
    return 'undated'
  }

  if (COMPLETED_STATUS_RE.test(statusText)) {
    return 'completed'
  }

  const endMs = inferEventEndTimestamp(course, startMs)
  if (nowMs < startMs) return 'upcoming'
  if (nowMs >= startMs && nowMs <= endMs) return 'ongoing'
  return 'completed'
}

export function sortEventsForCategory<T extends Partial<ManagedCourse>>(
  events: T[],
  category: EventLifecycleCategory | 'all',
  nowMs: number = Date.now()
): T[] {
  const copy = [...events]
  if (category === 'upcoming') {
    return copy.sort((a, b) => {
      const aTs = parseEventTimestamp(a.startsAt) ?? Number.POSITIVE_INFINITY
      const bTs = parseEventTimestamp(b.startsAt) ?? Number.POSITIVE_INFINITY
      if (aTs !== bTs) return aTs - bTs
      return String(a.title || '').localeCompare(String(b.title || ''), 'fa')
    })
  }
  if (category === 'ongoing') {
    return copy.sort((a, b) => {
      const aTs = parseEventTimestamp(a.startsAt) ?? Number.POSITIVE_INFINITY
      const bTs = parseEventTimestamp(b.startsAt) ?? Number.POSITIVE_INFINITY
      if (aTs !== bTs) return aTs - bTs
      return String(a.title || '').localeCompare(String(b.title || ''), 'fa')
    })
  }
  if (category === 'completed') {
    return copy.sort((a, b) => {
      const aStart = parseEventTimestamp(a.startsAt)
      const bStart = parseEventTimestamp(b.startsAt)
      const aEnd = aStart !== null ? inferEventEndTimestamp(a, aStart) : -1
      const bEnd = bStart !== null ? inferEventEndTimestamp(b, bStart) : -1
      if (aEnd !== bEnd) return bEnd - aEnd
      return String(a.title || '').localeCompare(String(b.title || ''), 'fa')
    })
  }
  if (category === 'cancelled' || category === 'undated') {
    return copy.sort((a, b) => {
      const aTs = parseEventTimestamp(a.startsAt) ?? -1
      const bTs = parseEventTimestamp(b.startsAt) ?? -1
      if (aTs !== bTs) return bTs - aTs
      return String(a.title || '').localeCompare(String(b.title || ''), 'fa')
    })
  }

  const priority: Record<EventLifecycleCategory, number> = {
    ongoing: 0,
    upcoming: 1,
    undated: 2,
    completed: 3,
    cancelled: 4,
  }
  return copy.sort((a, b) => {
    const catA = classifyEventLifecycle(a, nowMs)
    const catB = classifyEventLifecycle(b, nowMs)
    if (catA !== catB) return priority[catA] - priority[catB]
    if (catA === 'upcoming' || catA === 'ongoing') {
      const aTs = parseEventTimestamp(a.startsAt) ?? Number.POSITIVE_INFINITY
      const bTs = parseEventTimestamp(b.startsAt) ?? Number.POSITIVE_INFINITY
      if (aTs !== bTs) return aTs - bTs
    }
    if (catA === 'completed') {
      const aStart = parseEventTimestamp(a.startsAt)
      const bStart = parseEventTimestamp(b.startsAt)
      const aEnd = aStart !== null ? inferEventEndTimestamp(a, aStart) : -1
      const bEnd = bStart !== null ? inferEventEndTimestamp(b, bStart) : -1
      if (aEnd !== bEnd) return bEnd - aEnd
    }
    return String(a.title || '').localeCompare(String(b.title || ''), 'fa')
  })
}

export function eventLifecycleLabelFa(category: EventLifecycleCategory): string {
  switch (category) {
    case 'ongoing':
      return 'در حال برگزاری'
    case 'upcoming':
      return 'پیش‌رو'
    case 'completed':
      return 'برگزار شده'
    case 'cancelled':
      return 'لغو شده'
    case 'undated':
      return 'نیازمند تاریخ'
  }
}

export function deliveryFormatLabelFa(format: DeliveryFormat): string {
  switch (format) {
    case 'online':
      return 'آنلاین'
    case 'physical':
      return 'حضوری'
    case 'hybrid':
      return 'ترکیبی (آنلاین و حضوری)'
  }
}

export function formatEventDateFa(value?: string | null): string {
  const ts = parseEventTimestamp(value)
  if (ts === null) return 'تاریخ ثبت نشده'
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString()
  }
}
