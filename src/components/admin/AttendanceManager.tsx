import { AttendanceV5 } from './AttendanceV5'

export function AttendanceManager({ eventId }: { eventId?: string } = {}) {
  return <AttendanceV5 eventId={eventId} />
}
