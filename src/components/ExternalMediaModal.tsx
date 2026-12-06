import { useEffect } from 'react'
import { FileText, Video, X, ShieldCheck } from 'lucide-react'
import { resolveShowcaseVideo } from '@/lib/videoEmbed'
import { useAuth } from '@/context/AuthContext'

export interface ExternalMediaViewerTarget {
  title: string
  url: string
  kind?: 'video' | 'pdf' | 'auto'
  subtitle?: string
}

function isSafeViewerUrl(rawInput: string): boolean {
  const raw = String(rawInput || '').trim()
  if (!raw || /[\x00-\x1f\s<>]/.test(raw) || raw.includes('..')) return false
  if (raw.startsWith('/')) {
    return (
      (/^\/(uploads|assets)\//.test(raw) || /^\/api\/user\/products\/[a-zA-Z0-9_-]+\/download(\?.*)?$/.test(raw)) &&
      !raw.startsWith('//')
    )
  }
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function toEmbedDocumentUrl(rawInput: string): { embedUrl: string; providerLabel: string } | null {
  if (!isSafeViewerUrl(rawInput)) return null
  const raw = rawInput.trim()
  if (raw.startsWith('/')) {
    const cleanEmbed = raw.startsWith('/api/user/products/') && !raw.includes('inline=1')
      ? `${raw}${raw.includes('?') ? '&' : '?'}inline=1`
      : raw
    return { embedUrl: `${cleanEmbed}${cleanEmbed.includes('#') ? '' : '#toolbar=0&navpanes=0'}`, providerLabel: 'پخش و مطالعه امن در سامانه بایونوا' }
  }
  try {
    const u = new URL(raw)
    const host = u.hostname.toLowerCase().replace(/^www\./, '')
    if (host === 'drive.google.com') {
      const m = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)
      const id = m?.[1] || u.searchParams.get('id')
      if (id) {
        return {
          embedUrl: `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`,
          providerLabel: 'نمایشگر امن ابری (بدون اشغال فضای سرور)',
        }
      }
    }
    if (host === 'docs.google.com') {
      const embedUrl = raw.replace(/\/edit(\?.*)?$/i, '/preview')
      return { embedUrl, providerLabel: 'نمایشگر امن اسناد بایونوا' }
    }
    return { embedUrl: raw, providerLabel: 'نمایشگر امن ابری بایونوا' }
  } catch {
    return null
  }
}

export function ExternalMediaModal({
  target,
  onClose,
}: {
  target: ExternalMediaViewerTarget | null
  onClose: () => void
}) {
  const { user } = useAuth()

  useEffect(() => {
    if (!target) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [target, onClose])

  if (!target) return null

  const videoResolved = resolveShowcaseVideo(target.url)
  const docResolved = toEmbedDocumentUrl(target.url)
  const mode =
    target.kind === 'video' || (target.kind !== 'pdf' && Boolean(videoResolved))
      ? 'video'
      : 'pdf'

  const watermarkText = user
    ? `${user.name || 'کاربر بایونوا'} · ${user.phone || user.email || 'BioNOVA'}`
    : 'بایونوا · نمایش انحصاری درون‌پلتفرمی'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
      dir="rtl"
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {mode === 'video' ? <Video className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-navy dark:text-white">
                {target.title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {target.subtitle ||
                  (mode === 'video' ? videoResolved?.providerLabel : docResolved?.providerLabel) ||
                  'نمایشگر امن درون‌پلتفرمی'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن نمایشگر"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative bg-slate-950/95 overflow-hidden">
          {mode === 'video' && videoResolved ? (
            <div className="aspect-video w-full">
              {videoResolved.kind === 'iframe' ? (
                <iframe
                  src={videoResolved.src}
                  title={target.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : (
                <video
                  src={videoResolved.src}
                  controls
                  controlsList="nodownload noremoteplayback"
                  disablePictureInPicture
                  onContextMenu={(e) => e.preventDefault()}
                  className="h-full w-full bg-black"
                />
              )}
            </div>
          ) : docResolved ? (
            <div className="h-[72vh] w-full bg-slate-100 dark:bg-slate-950">
              <iframe
                src={docResolved.embedUrl}
                title={target.title}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                referrerPolicy="no-referrer"
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-slate-300">
              نشانی فایل یا رسانه برای نمایش درون‌پلتفرمی معتبر نیست.
            </div>
          )}

          {/* Subtle Dynamic Per-User Ownership Watermark */}
          {(videoResolved || docResolved) && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-x-0 top-3 bottom-12 z-10 flex flex-wrap items-center justify-around gap-10 overflow-hidden opacity-[0.14]"
            >
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="rotate-[-18deg] text-[11px] font-bold tracking-wide text-white drop-shadow"
                >
                  {watermarkText}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>پخش و مطالعه محافظت‌شده درون پلتفرم بایونوا (بدون افشای لینک خام)</span>
          </span>
          <span className="font-semibold text-slate-500 dark:text-slate-400">استفاده اختصاصی دارنده حساب</span>
        </div>
      </div>
    </div>
  )
}
