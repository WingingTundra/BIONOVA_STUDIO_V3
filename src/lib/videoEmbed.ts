export type ResolvedShowcaseVideo =
  | { kind: 'file'; src: string; providerLabel: string }
  | { kind: 'iframe'; src: string; providerLabel: string }

const SAFE_LOCAL_VIDEO_RE = /^\/(uploads|assets)\/[a-zA-Z0-9._/-]+\.(mp4|webm|ogg)$/i
const SAFE_LOCAL_IMAGE_RE = /^\/(uploads|assets|team)\/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp|gif)$/i

/**
 * Safely validates and resolves a showcase video URL for the About page.
 * Supports local uploaded MP4/WebM/OGG files, HTTPS direct video files,
 * and allowlisted Aparat / YouTube / Vimeo embeds. Rejects unsafe schemes.
 */
export function resolveShowcaseVideo(rawInput: unknown): ResolvedShowcaseVideo | null {
  const raw = String(rawInput ?? '').trim()
  if (!raw) return null
  if (/[\x00-\x1f\s<>]/.test(raw)) return null
  if (raw.includes('..')) return null

  // 1. Local uploaded video on this server
  if (raw.startsWith('/')) {
    if (raw.startsWith('//')) return null
    if (SAFE_LOCAL_VIDEO_RE.test(raw)) {
      return { kind: 'file', src: raw, providerLabel: 'فایل ویدیویی سرور بایونوا' }
    }
    return null
  }

  // 2. HTTPS URLs only
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null

  const host = url.hostname.toLowerCase().replace(/^www\./, '')

  // Aparat
  if (host === 'aparat.com') {
    const vMatch = url.pathname.match(/^\/v\/([a-zA-Z0-9_-]{3,40})\/?$/)
    if (vMatch) {
      return {
        kind: 'iframe',
        src: `https://www.aparat.com/video/video/embed/videohash/${encodeURIComponent(vMatch[1])}/vt/frame`,
        providerLabel: 'آپارات'
      }
    }
    const embedMatch = url.pathname.match(/^\/video\/video\/embed\/videohash\/([a-zA-Z0-9_-]{3,40})\/vt\/frame\/?$/)
    if (embedMatch) {
      return {
        kind: 'iframe',
        src: `https://www.aparat.com/video/video/embed/videohash/${encodeURIComponent(embedMatch[1])}/vt/frame`,
        providerLabel: 'آپارات'
      }
    }
    return null
  }

  // YouTube
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const vid =
      url.searchParams.get('v') ||
      url.pathname.match(/^\/(?:embed|shorts)\/([a-zA-Z0-9_-]{11})/)?.[1] ||
      ''
    if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${vid}?rel=0`,
        providerLabel: 'یوتیوب'
      }
    }
    return null
  }
  if (host === 'youtu.be') {
    const vid = url.pathname.slice(1).split('/')[0] || ''
    if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${vid}?rel=0`,
        providerLabel: 'یوتیوب'
      }
    }
    return null
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = url.pathname.match(/^\/(?:video\/)?(\d{5,15})/)?.[1] || ''
    if (id) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${id}`,
        providerLabel: 'ویمیو'
      }
    }
    return null
  }

  // Direct HTTPS video file (.mp4 / .webm / .ogg)
  if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) {
    return {
      kind: 'file',
      src: url.toString(),
      providerLabel: 'لینک مستقیم ویدیو'
    }
  }

  return null
}

/**
 * Validates a poster or gallery image URL (local uploaded/team/asset path or HTTPS URL).
 */
export function resolveSafePosterUrl(rawInput: unknown): string {
  const raw = String(rawInput ?? '').trim()
  if (!raw || /[\x00-\x1f\s<>]/.test(raw) || raw.includes('..')) return ''
  if (raw.startsWith('/')) {
    if (raw.startsWith('//')) return ''
    return SAFE_LOCAL_IMAGE_RE.test(raw) ? raw : ''
  }
  try {
    const url = new URL(raw)
    if (url.protocol === 'https:') return url.toString()
  } catch {
    return ''
  }
  return ''
}

export const resolveSafeMediaImageUrl = resolveSafePosterUrl
