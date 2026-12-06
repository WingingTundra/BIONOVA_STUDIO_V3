import { REQUEST_STATUS_LABELS, type ServiceRequestStatus } from '../src/lib/servicesCenter.ts'

export function serviceStatusSmsMode(env: Record<string, unknown>) {
  return env.MELIPAYAMAK_MODE === 'shared' && String(env.MELIPAYAMAK_BODY_ID).trim() === '582401'
}

export function serviceStatusSmsValue(status: unknown) {
  return typeof status === 'string' && Object.hasOwn(REQUEST_STATUS_LABELS, status)
    ? REQUEST_STATUS_LABELS[status as ServiceRequestStatus]
    : undefined
}
