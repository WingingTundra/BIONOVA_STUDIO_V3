export type ClientErrorSource =
  | 'react_error_boundary'
  | 'window_error'
  | 'unhandled_rejection'
  | 'manual'

export interface ClientErrorReportInput {
  error: unknown
  componentStack?: string
  source?: ClientErrorSource
  route?: string
  context?: string
}

export interface ClientErrorReportResult {
  accepted: boolean
  id?: string
  deduped?: boolean
}

const REPORT_ENDPOINT = '/api/client-errors'
const DEDUPE_WINDOW_MS = 30_000
const BURST_WINDOW_MS = 60_000
const MAX_REPORTS_PER_WINDOW = 15

const recentFingerprints = new Map<string, number>()
let recentTimestamps: number[] = []
let globalHandlersInstalled = false

/**
 * Redact tokens, credentials, cookies, and query secrets before transmitting
 * any diagnostic strings to the backend monitoring endpoint.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return ''
  return input
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]')
    .replace(
      /([?&](?:token|access_token|refresh_token|api_key|apikey|key|secret|password|passwd|auth|session|code)=)[^&#\s]+/gi,
      '$1[REDACTED]'
    )
    .replace(
      /((?:password|passwd|secret|token|authorization|cookie)\s*[:=]\s*["']?)[^\s"',;}{]+/gi,
      '$1[REDACTED]'
    )
}

function clampString(value: unknown, maxLen: number): string {
  const str = typeof value === 'string' ? value : ''
  const redacted = redactSensitiveText(str).trim()
  return redacted.length > maxLen ? redacted.slice(0, maxLen) : redacted
}

function extractErrorFields(error: unknown): {
  name: string
  message: string
  stack: string
} {
  if (error instanceof Error) {
    return {
      name: clampString(error.name || 'Error', 120),
      message: clampString(error.message || 'Unknown runtime error', 500),
      stack: clampString(error.stack || '', 4000),
    }
  }
  if (typeof error === 'string') {
    return {
      name: 'Error',
      message: clampString(error || 'Unknown runtime error', 500),
      stack: '',
    }
  }
  if (error && typeof error === 'object') {
    const rec = error as Record<string, unknown>
    return {
      name: clampString(typeof rec.name === 'string' ? rec.name : 'Error', 120),
      message: clampString(
        typeof rec.message === 'string' ? rec.message : 'Non-Error exception thrown',
        500
      ),
      stack: clampString(typeof rec.stack === 'string' ? rec.stack : '', 4000),
    }
  }
  return {
    name: 'Error',
    message: 'Unknown client runtime error',
    stack: '',
  }
}

function resolveSafeRoute(explicitRoute?: string): string {
  const raw =
    explicitRoute ||
    (typeof window !== 'undefined' ? window.location.pathname : '/')
  // Strip any query strings or fragments to avoid leaking tokens in URLs
  const clean = String(raw || '/').split(/[?#]/)[0].trim() || '/'
  return clampString(clean, 300)
}

function isRateOrDedupeBlocked(fingerprint: string): boolean {
  const now = Date.now()
  for (const [key, ts] of recentFingerprints.entries()) {
    if (now - ts > DEDUPE_WINDOW_MS) recentFingerprints.delete(key)
  }
  const lastSeen = recentFingerprints.get(fingerprint)
  if (lastSeen && now - lastSeen < DEDUPE_WINDOW_MS) {
    return true
  }

  recentTimestamps = recentTimestamps.filter((ts) => now - ts < BURST_WINDOW_MS)
  if (recentTimestamps.length >= MAX_REPORTS_PER_WINDOW) {
    return true
  }

  recentFingerprints.set(fingerprint, now)
  recentTimestamps.push(now)
  return false
}

function isIgnoredClientNoise(message: string, stack = ''): boolean {
  const msg = String(message || '').trim()
  if (!msg) return true
  if (
    msg === 'Script error.' ||
    msg.includes('ResizeObserver loop') ||
    /websocket closed without opened|failed to connect to websocket/i.test(msg)
  ) {
    return true
  }
  if (/\/@vite\/client|\/@react-refresh/i.test(stack) && /websocket|hmr/i.test(msg)) {
    return true
  }
  return false
}

export async function reportClientError(
  input: ClientErrorReportInput
): Promise<ClientErrorReportResult> {
  try {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return { accepted: false }
    }

    const source: ClientErrorSource = input.source || 'manual'
    const { name, message, stack } = extractErrorFields(input.error)
    if (!message || isIgnoredClientNoise(message, stack)) return { accepted: false }

    const route = resolveSafeRoute(input.route)
    const componentStack = clampString(input.componentStack || '', 3000)
    const context = clampString(input.context || '', 240)
    const fingerprint = `${source}|${name}|${message.slice(0, 120)}|${route}`

    if (isRateOrDedupeBlocked(fingerprint)) {
      return { accepted: false, deduped: true }
    }

    const payload = {
      source,
      name,
      message,
      stack,
      componentStack,
      route,
      context,
      viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
      language: clampString(navigator.language || '', 32),
      timestamp: new Date().toISOString(),
    }

    const res = await fetch(REPORT_ENDPOINT, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) return { accepted: false }
    const data = await res.json().catch(() => null)
    return {
      accepted: Boolean(data?.accepted),
      id: typeof data?.id === 'string' ? data.id : undefined,
    }
  } catch {
    // Error reporting must fail silently and never trigger a secondary crash loop.
    return { accepted: false }
  }
}

export function installGlobalErrorHandlers(): () => void {
  if (typeof window === 'undefined' || globalHandlersInstalled) {
    return () => {}
  }
  globalHandlersInstalled = true

  const onWindowError = (event: ErrorEvent) => {
    // Ignore benign cross-origin "Script error.", ResizeObserver, or disabled-HMR WebSocket noise
    const msg = String(event.message || '')
    const stack = event.error instanceof Error ? String(event.error.stack || '') : ''
    if (isIgnoredClientNoise(msg, stack)) {
      return
    }
    void reportClientError({
      error: event.error || new Error(msg),
      source: 'window_error',
      context: event.filename
        ? `${resolveSafeRoute(event.filename)}:${event.lineno || 0}:${event.colno || 0}`
        : undefined,
    })
  }

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason
    // Ignore aborted fetch requests triggered by navigation or timeouts
    if (reason && typeof reason === 'object' && (reason as { name?: string }).name === 'AbortError') {
      return
    }
    const { message, stack } = extractErrorFields(reason)
    if (isIgnoredClientNoise(message, stack)) {
      event.preventDefault()
      return
    }
    void reportClientError({
      error: reason ?? 'Unhandled promise rejection',
      source: 'unhandled_rejection',
    })
  }

  window.addEventListener('error', onWindowError)
  window.addEventListener('unhandledrejection', onUnhandledRejection)

  return () => {
    window.removeEventListener('error', onWindowError)
    window.removeEventListener('unhandledrejection', onUnhandledRejection)
    globalHandlersInstalled = false
  }
}
