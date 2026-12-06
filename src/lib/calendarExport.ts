export interface CalendarEventInput {
  id: string
  title: string
  description?: string
  startsAt?: string
  durationHours?: number
  location?: string
  url?: string
}

function toIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  )
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function parseStartAndEnd(event: CalendarEventInput): { start: Date; end: Date } | null {
  if (!event.startsAt) return null
  const start = new Date(event.startsAt)
  if (Number.isNaN(start.getTime())) return null
  const hours = Math.max(0.5, Number(event.durationHours) || 2)
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000)
  return { start, end }
}

export function downloadEventIcs(event: CalendarEventInput): boolean {
  const range = parseStartAndEnd(event)
  if (!range) return false

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BioNOVA//Events Calendar//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(event.id)}@bionovaac.ir`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(range.start)}`,
    `DTEND:${toIcsUtc(range.end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    ...(event.description ? [`DESCRIPTION:${escapeIcsText(event.description)}`] : []),
    ...(event.location ? [`LOCATION:${escapeIcsText(event.location)}`] : []),
    ...(event.url ? [`URL:${escapeIcsText(event.url)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `bionova-${event.id.replace(/[^a-zA-Z0-9_-]/g, '') || 'event'}.ics`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string | null {
  const range = parseStartAndEnd(event)
  if (!range) return null
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toIcsUtc(range.start)}/${toIcsUtc(range.end)}`,
    ...(event.description ? { details: event.description } : {}),
    ...(event.location ? { location: event.location } : {}),
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
