/**
 * Centralized user-facing error sanitization.
 * Ensures users never see raw JavaScript exceptions, HTML fragments, JSON parse errors,
 * stack traces, or internal implementation details.
 */

const DEFAULT_UNEXPECTED = 'خطای غیرمنتظره‌ای رخ داد. لطفاً صفحه را تازه‌سازی کرده و دوباره تلاش کنید.'
const DEFAULT_NETWORK = 'ارتباط با سرور برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کرده و لحظاتی بعد دوباره تلاش کنید.'
const DEFAULT_SERVER_BUSY = 'سرور موقتاً در دسترس نیست. لطفاً چند لحظه دیگر دوباره تلاش کنید.'

const PERSIAN_CHAR_RE = /[\u0600-\u06FF]/

const TECHNICAL_PATTERNS: RegExp[] = [
  /unexpected token/i,
  /not valid json/i,
  /json\.parse/i,
  /unexpected end of json/i,
  /syntaxerror/i,
  /typeerror/i,
  /referenceerror/i,
  /<!doctype/i,
  /<html[\s>]/i,
  /<head[\s>]/i,
  /cannot read propert/i,
  /undefined is not/i,
  /is not a function/i,
  /sqlite/i,
  /enoent|eacces|econnrefused|econnreset|etimedout/i,
  /chunkloaderror|loading chunk|failed to fetch dynamically imported/i,
  /stack trace|\bat\s+[A-Za-z0-9_$.]+\s*\(/i,
]

const NETWORK_PATTERNS: RegExp[] = [
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /load failed/i,
  /aborterror|aborted|timed?\s*out/i,
  /err_connection|err_internet|err_network/i,
]

export function statusFallbackMessage(status: number, fallback = DEFAULT_UNEXPECTED): string {
  if (status === 400) return 'اطلاعات واردشده کامل یا معتبر نیست. لطفاً ورودی‌ها را بررسی کرده و دوباره تلاش کنید.'
  if (status === 401) return 'نشست کاربری شما منقضی شده یا اطلاعات ورود نادرست است. لطفاً دوباره وارد شوید.'
  if (status === 403) return 'دسترسی شما به این بخش یا عملیات محدود است.'
  if (status === 404) return 'مورد یا صفحه درخواستی پیدا نشد.'
  if (status === 408) return 'پاسخ‌گویی سرور بیش از حد طول کشید. لطفاً دوباره تلاش کنید.'
  if (status === 413) return 'حجم فایل یا اطلاعات ارسالی بیش از حد مجاز است.'
  if (status === 429) return 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً چند دقیقه دیگر دوباره تلاش کنید.'
  if (status >= 500) return DEFAULT_SERVER_BUSY
  return fallback
}

/**
 * Converts any thrown Error, API message, or unknown value into a clean Persian message.
 */
export function toUserFriendlyError(error: unknown, fallback = DEFAULT_UNEXPECTED): string {
  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message || '')
          : ''

  const cleaned = raw.trim()
  if (!cleaned) return fallback

  if (NETWORK_PATTERNS.some((re) => re.test(cleaned))) {
    return DEFAULT_NETWORK
  }

  if (TECHNICAL_PATTERNS.some((re) => re.test(cleaned))) {
    return DEFAULT_UNEXPECTED
  }

  // If the message contains no Persian text at all, treat it as an internal/technical error.
  if (!PERSIAN_CHAR_RE.test(cleaned)) {
    return fallback
  }

  // Guard against overly long or HTML-like strings even if they contain Persian characters.
  if (cleaned.length > 260 || /<\/?[a-z][\s\S]*>/i.test(cleaned)) {
    return fallback
  }

  return cleaned
}

/**
 * Safely parses a fetch Response as JSON without ever throwing raw SyntaxError
 * (e.g., `Unexpected token '<', "<html><hea"... is not valid JSON`).
 */
export async function parseApiResponse<T = any>(
  response: Response,
  fallbackError?: string
): Promise<T> {
  const contentType = response.headers.get('content-type') || ''
  let data: any = null
  let parsedAsJson = false

  if (contentType.includes('application/json') || contentType.includes('+json')) {
    try {
      data = await response.json()
      parsedAsJson = true
    } catch {
      data = null
    }
  } else {
    const text = await response.text().catch(() => '')
    const trimmed = text.trim()
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        data = JSON.parse(trimmed)
        parsedAsJson = true
      } catch {
        data = null
      }
    }
  }

  const requestId =
    (data && typeof data === 'object' && typeof data.requestId === 'string' && data.requestId) ||
    response.headers.get('x-request-id') ||
    ''

  if (!response.ok) {
    const serverMessage =
      data && typeof data === 'object' && typeof data.error === 'string'
        ? data.error
        : data && typeof data === 'object' && typeof data.message === 'string'
          ? data.message
          : ''
    const friendly = serverMessage
      ? toUserFriendlyError(serverMessage, statusFallbackMessage(response.status, fallbackError))
      : statusFallbackMessage(response.status, fallbackError)
    const withCode =
      response.status >= 500 && requestId && !friendly.includes(requestId)
        ? `${friendly} (کد پیگیری: ${requestId})`
        : friendly
    const err: any = new Error(withCode)
    if (requestId) err.requestId = requestId
    throw err
  }

  if (!parsedAsJson) {
    const base = fallbackError || DEFAULT_UNEXPECTED
    throw new Error(requestId ? `${base} (کد پیگیری: ${requestId})` : base)
  }

  return data as T
}
