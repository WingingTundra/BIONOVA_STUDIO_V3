import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react'
import { resolveMediaCaption, type ArchiveMediaItem } from '@/lib/archives'
import { resolveSafeMediaImageUrl, resolveShowcaseVideo } from '@/lib/videoEmbed'

export interface LightboxMediaEntry extends ArchiveMediaItem {
  albumTitle?: string
  albumSlug?: string
  eventDate?: string
  location?: string
}

interface ArchiveMediaLightboxProps {
  items: LightboxMediaEntry[]
  index: number | null
  onClose: () => void
  onChangeIndex: (nextIndex: number) => void
  showAlbumLink?: boolean
}

export function ArchiveMediaLightbox({
  items,
  index,
  onClose,
  onChangeIndex,
  showAlbumLink = true
}: ArchiveMediaLightboxProps) {
  const [zoomed, setZoomed] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)

  const open = index !== null && index >= 0 && index < items.length
  const current = open ? items[index] : null

  useEffect(() => {
    setZoomed(false)
    setImgError(false)
  }, [index, current?.id])

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (dialogRef.current?.requestFullscreen) {
        await dialogRef.current.requestFullscreen()
      }
    } catch {
      // Fullscreen may be restricted inside embedded frames; overlay already fills viewport
    }
  }

  useEffect(() => {
    if (!open || index === null) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {})
        }
        onClose()
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((index + 1) % items.length)
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((index - 1 + items.length) % items.length)
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {})
      }
    }
  }, [open, index, items.length, onClose, onChangeIndex])

  if (!open || !current || index === null) return null

  const resolvedVideo = current.type === 'video' ? resolveShowcaseVideo(current.mediaUrl) : null
  const safePhoto = current.type === 'photo' ? resolveSafeMediaImageUrl(current.mediaUrl) : ''
  const safePoster = current.posterUrl ? resolveSafeMediaImageUrl(current.posterUrl) : ''
  const resolvedCaption = resolveMediaCaption(current, index, current.albumTitle)

  const handlePrev = () => onChangeIndex((index - 1 + items.length) % items.length)
  const handleNext = () => onChangeIndex((index + 1) % items.length)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoomed || e.touches.length !== 1) return
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (
      zoomed ||
      items.length <= 1 ||
      touchStartX.current === null ||
      touchStartY.current === null ||
      e.changedTouches.length !== 1
    ) {
      touchStartX.current = null
      touchStartY.current = null
      return
    }
    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current
    touchStartX.current = null
    touchStartY.current = null

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      // RTL swipe: swiping right advances to next, swiping left goes to prev
      if (dx > 0) handleNext()
      else handlePrev()
    }
  }

  return (
    <div
      ref={dialogRef}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={resolvedCaption}
      className="fixed inset-0 z-[100] flex flex-col bg-slate-950/95 backdrop-blur-md text-white animate-in fade-in duration-150"
    >
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-white/75 shrink-0">
            {current.type === 'video' ? (
              <Film className="h-3.5 w-3.5 text-violet-300" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5 text-violet-300" />
            )}
            <span>
              {(index + 1).toLocaleString('fa-IR')} / {items.length.toLocaleString('fa-IR')}
            </span>
          </span>
          {current.albumTitle && (
            <span className="hidden sm:inline text-xs font-semibold text-white/80 truncate">
              · {current.albumTitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {current.type === 'photo' && safePhoto && !imgError && (
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? 'بزرگ‌نمایی عادی' : 'بزرگ‌نمایی تصویر'}
              title={zoomed ? 'بزرگ‌نمایی عادی' : 'بزرگ‌نمایی تصویر'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'خروج از تمام‌صفحه' : 'نمایش تمام‌صفحه'}
            title={isFullscreen ? 'خروج از تمام‌صفحه (F)' : 'نمایش تمام‌صفحه (F)'}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن نمایشگر"
            title="بستن (Esc)"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Media Stage (supports touch swipe on mobile) */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 select-none overflow-hidden"
        onClick={onClose}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Previous Button (Right side in RTL) */}
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handlePrev()
            }}
            aria-label="رسانه قبلی"
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/25 text-white backdrop-blur transition-colors"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}

        {/* Next Button (Left side in RTL) */}
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handleNext()
            }}
            aria-label="رسانه بعدی"
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/25 text-white backdrop-blur transition-colors"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* Media Content */}
        <div
          className="relative z-10 max-h-full max-w-5xl w-full flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {current.type === 'video' ? (
            resolvedVideo?.kind === 'iframe' ? (
              <div className="aspect-video w-full max-w-4xl overflow-hidden rounded-2xl bg-black shadow-2xl">
                <iframe
                  key={resolvedVideo.src}
                  src={resolvedVideo.src}
                  title={current.caption || current.albumTitle || 'ویدیوی آرشیو بایونوا'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : resolvedVideo?.kind === 'file' ? (
              <video
                key={resolvedVideo.src}
                src={resolvedVideo.src}
                poster={safePoster || undefined}
                controls
                autoPlay
                playsInline
                className="max-h-[70vh] max-w-full rounded-2xl bg-black shadow-2xl"
              />
            ) : (
              <div className="rounded-2xl border border-white/15 bg-white/5 px-8 py-12 text-center text-sm text-white/75">
                فرمت این ویدیو قابل پخش نیست.
              </div>
            )
          ) : safePhoto && !imgError ? (
            <img
              src={safePhoto}
              alt={current.caption || current.albumTitle || 'تصویر آرشیو بایونوا'}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              onClick={() => setZoomed((z) => !z)}
              className={`max-h-[70vh] max-w-full rounded-xl object-contain transition-transform duration-200 ease-out cursor-zoom-in ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            />
          ) : (
            <div className="rounded-2xl border border-white/15 bg-white/5 px-8 py-12 text-center text-sm text-white/75">
              تصویر در دسترس نیست.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Caption, Attribution & Compact Thumbnail Strip */}
      <div className="border-t border-white/10 px-4 sm:px-6 py-3.5 shrink-0 bg-slate-950/90 space-y-3">
        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-white leading-6">{resolvedCaption}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
              {current.eventDate && <span>{current.eventDate}</span>}
              {current.eventDate && current.location && <span aria-hidden="true">·</span>}
              {current.location && <span>{current.location}</span>}
              {(current.eventDate || current.location) && current.credit && (
                <span aria-hidden="true">·</span>
              )}
              {current.credit && <span>عکاس / ثبت: {current.credit}</span>}
            </div>
          </div>

          {showAlbumLink && current.albumSlug && (
            <Link
              to={`/archives/${encodeURIComponent(current.albumSlug)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white transition-colors shrink-0 whitespace-nowrap"
            >
              <span>مشاهده کامل آلبوم</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {/* Scrollable Thumbnail Filmstrip for Multi-Item Albums */}
        {items.length > 1 && (
          <div className="mx-auto max-w-5xl flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
            {items.map((item, idx) => {
              const isCurrent = idx === index
              const thumb =
                item.type === 'video'
                  ? resolveSafeMediaImageUrl(item.posterUrl || '')
                  : resolveSafeMediaImageUrl(item.mediaUrl)
              return (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  onClick={() => onChangeIndex(idx)}
                  aria-label={`نمایش مورد ${(idx + 1).toLocaleString('fa-IR')}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                    isCurrent
                      ? 'border-primary opacity-100 scale-105'
                      : 'border-transparent opacity-55 hover:opacity-90'
                  } bg-slate-900`}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-white/70">
                      {item.type === 'video' ? (
                        <Film className="h-4 w-4" />
                      ) : (
                        <ImageIcon className="h-4 w-4" />
                      )}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
