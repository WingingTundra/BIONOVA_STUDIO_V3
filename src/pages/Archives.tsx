import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Columns3,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MapPin,
  Play,
  Search,
  Settings2,
  Share2
} from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useBreadcrumbTitle } from '@/context/BreadcrumbContext'
import {
  ARCHIVE_CATEGORIES,
  archiveCategoryLabel,
  archiveCategoryShortLabel,
  countAlbumMedia,
  getAlbumCover,
  resolveMediaCaption,
  type ArchiveAlbum,
  type ArchiveHighlightMediaItem
} from '@/lib/archives'
import { resolveSafeMediaImageUrl, resolveShowcaseVideo } from '@/lib/videoEmbed'
import {
  ArchiveMediaLightbox,
  type LightboxMediaEntry
} from '@/components/ArchiveMediaLightbox'
import { SEOOptimizer } from '@/lib/seoOptimizer'
import { Button } from '@/components/ui/button'

function MediaThumbCard({
  entry,
  index,
  layout = 'masonry',
  featuredSpan = false,
  onClick
}: {
  entry: LightboxMediaEntry
  index: number
  layout?: 'masonry' | 'grid'
  featuredSpan?: boolean
  onClick: () => void
}) {
  const [imgErr, setImgErr] = useState(false)
  const isVideo = entry.type === 'video'
  const thumbSrc = isVideo
    ? resolveSafeMediaImageUrl(entry.posterUrl || '')
    : resolveSafeMediaImageUrl(entry.mediaUrl)
  const videoMeta = isVideo ? resolveShowcaseVideo(entry.mediaUrl) : null
  const captionText = resolveMediaCaption(entry, index, entry.albumTitle)

  if (layout === 'masonry') {
    return (
      <figure className="break-inside-avoid mb-5 overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <button
          type="button"
          onClick={onClick}
          aria-label={`مشاهده تمام‌صفحه: ${captionText}`}
          className="group relative block w-full overflow-hidden bg-slate-900 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {thumbSrc && !imgErr ? (
            <img
              src={thumbSrc}
              alt={captionText}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className={`w-full transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
                isVideo ? 'aspect-video object-cover' : 'h-auto object-cover'
              }`}
            />
          ) : isVideo && videoMeta?.kind === 'file' ? (
            <video
              src={videoMeta.src}
              muted
              playsInline
              preload="metadata"
              className="aspect-video w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-900 via-navy to-slate-950 p-6 text-white/75">
              {isVideo ? <Film className="h-8 w-8 text-violet-300" /> : <Camera className="h-8 w-8 text-violet-300" />}
              <span className="text-xs font-bold text-center line-clamp-2">{captionText}</span>
            </div>
          )}

          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20 group-hover:bg-slate-950/35 transition-colors">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/95 text-navy shadow-lg transition-transform duration-200 ease-out group-hover:scale-110">
                <Play className="h-6 w-6 fill-navy translate-x-[1px]" />
              </span>
            </div>
          )}
        </button>

        <figcaption className="p-4 space-y-1.5 text-right">
          <p className="text-xs sm:text-sm font-bold text-navy dark:text-slate-100 leading-snug line-clamp-2">
            {captionText}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 font-medium text-primary dark:text-violet-300">
              {isVideo ? (
                <>
                  <Film className="h-3 w-3 shrink-0" />
                  <span>{videoMeta?.providerLabel || 'ویدیو'}</span>
                </>
              ) : (
                <>
                  <ImageIcon className="h-3 w-3 shrink-0" />
                  <span>تصویر</span>
                </>
              )}
            </span>
            {entry.eventDate && (
              <>
                <span aria-hidden="true">·</span>
                <span>{entry.eventDate}</span>
              </>
            )}
            {entry.credit && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[140px]">ثبت: {entry.credit}</span>
              </>
            )}
          </div>
        </figcaption>
      </figure>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`مشاهده تمام‌صفحه: ${captionText}`}
      className={`group relative w-full overflow-hidden rounded-2xl bg-slate-900 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        featuredSpan ? 'sm:col-span-2 sm:row-span-2 aspect-[16/10] sm:aspect-auto sm:min-h-[380px]' : 'aspect-[4/3]'
      }`}
    >
      {thumbSrc && !imgErr ? (
        <img
          src={thumbSrc}
          alt={captionText}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      ) : isVideo && videoMeta?.kind === 'file' ? (
        <video
          src={videoMeta.src}
          muted
          playsInline
          preload="metadata"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-900 via-navy to-slate-950 p-6 text-white/75">
          {isVideo ? <Film className="h-8 w-8 text-violet-300" /> : <Camera className="h-8 w-8 text-violet-300" />}
          <span className="text-xs font-bold text-center line-clamp-2">{captionText}</span>
        </div>
      )}

      {/* Subtle Hover & Readability Scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />

      {/* Centered Play Affordance for Videos */}
      {isVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/95 text-navy shadow-lg transition-transform duration-200 ease-out group-hover:scale-110">
            <Play className="h-6 w-6 fill-navy translate-x-[1px]" />
          </span>
        </div>
      )}

      {/* Guaranteed Bottom Caption & Metadata */}
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <div className="flex items-center justify-between gap-2 text-[11px] text-white/75">
          <span className="inline-flex items-center gap-1.5 font-medium truncate">
            {isVideo ? (
              <>
                <Film className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                <span>{videoMeta?.providerLabel || 'ویدیو'}</span>
              </>
            ) : (
              <>
                <ImageIcon className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                <span>تصویر</span>
              </>
            )}
            {entry.albumTitle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{entry.albumTitle}</span>
              </>
            )}
          </span>
        </div>
        <p className="mt-1 text-xs sm:text-sm font-bold leading-snug line-clamp-2">
          {captionText}
        </p>
      </div>
    </button>
  )
}

export default function Archives() {
  const { slug } = useParams<{ slug?: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const isStaff = Boolean(user && !user.disabled && ['admin', 'superadmin'].includes(user.role))

  // List state
  const [albums, setAlbums] = useState<ArchiveAlbum[]>([])
  const [counts, setCounts] = useState<{
    albums: number
    photos: number
    videos: number
    byCategory: Record<string, number>
  }>({ albums: 0, photos: 0, videos: 0, byCategory: { all: 0 } })
  const [loadingList, setLoadingList] = useState(true)
  const [category, setCategory] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [browseMode, setBrowseMode] = useState<'albums' | 'media'>('albums')
  const [allMedia, setAllMedia] = useState<ArchiveHighlightMediaItem[]>([])
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'photo' | 'video'>('all')
  const [mediaLayout, setMediaLayout] = useState<'masonry' | 'grid'>('masonry')

  // Detail state (when /archives/:slug is active)
  const [activeAlbum, setActiveAlbum] = useState<ArchiveAlbum | null>(null)
  const [loadingAlbum, setLoadingAlbum] = useState(false)
  const [albumNotFound, setAlbumNotFound] = useState(false)
  const [albumMediaFilter, setAlbumMediaFilter] = useState<'all' | 'photo' | 'video'>('all')

  // Lightbox state
  const [lightboxItems, setLightboxItems] = useState<LightboxMediaEntry[]>([])
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  // Fetch albums list
  useEffect(() => {
    let active = true
    setLoadingList(true)
    apiFetch('/api/archives')
      .then((res) => (res.ok ? res.json() : { albums: [], counts: { albums: 0, photos: 0, videos: 0, byCategory: {} } }))
      .then((data) => {
        if (!active) return
        setAlbums(Array.isArray(data?.albums) ? data.albums : [])
        if (data?.counts) setCounts(data.counts)
      })
      .catch(() => {
        if (active) setAlbums([])
      })
      .finally(() => {
        if (active) setLoadingList(false)
      })

    apiFetch('/api/archives/highlights/media?limit=60')
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        if (active && Array.isArray(data?.items)) setAllMedia(data.items)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [slug])

  // Fetch single album detail when :slug is present
  useEffect(() => {
    if (!slug) {
      setActiveAlbum(null)
      setAlbumNotFound(false)
      return
    }
    let active = true
    setLoadingAlbum(true)
    setAlbumNotFound(false)
    setAlbumMediaFilter('all')
    apiFetch(`/api/archives/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!active) return
        if (!res.ok) {
          setAlbumNotFound(true)
          setActiveAlbum(null)
          return
        }
        const data = await res.json()
        setActiveAlbum(data?.album || null)
      })
      .catch(() => {
        if (active) setAlbumNotFound(true)
      })
      .finally(() => {
        if (active) setLoadingAlbum(false)
      })
    return () => {
      active = false
    }
  }, [slug])

  // Dynamic OpenGraph & Schema.org structured metadata for Archives pages
  useEffect(() => {
    if (slug) {
      if (activeAlbum) {
        SEOOptimizer.optimizeArchiveAlbum(activeAlbum)
      }
    } else {
      SEOOptimizer.optimizeArchivesIndex(albums, counts)
    }
    return () => {
      SEOOptimizer.clearStructuredData()
    }
  }, [slug, activeAlbum, albums, counts])

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase()
    return albums.filter((a) => {
      if (category !== 'all' && a.category !== category) return false
      if (!q) return true
      return [
        a.title,
        a.subtitle,
        a.description,
        a.location,
        a.eventDate,
        a.linkedEventTitle,
        ...(a.tags || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [albums, category, search])

  const filteredAllMedia = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allMedia.filter((m) => {
      if (category !== 'all' && m.albumCategory !== category) return false
      if (mediaTypeFilter !== 'all' && m.type !== mediaTypeFilter) return false
      if (!q) return true
      return [m.caption, m.credit, m.albumTitle, m.location, m.eventDate]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [allMedia, category, mediaTypeFilter, search])

  const spotlightAlbum = useMemo(() => {
    if (category !== 'all' || search.trim() || browseMode !== 'albums') return null
    return filteredAlbums.find((a) => a.featured) || filteredAlbums[0] || null
  }, [filteredAlbums, category, search, browseMode])

  const gridAlbums = useMemo(() => {
    if (!spotlightAlbum) return filteredAlbums
    return filteredAlbums.filter((a) => a.id !== spotlightAlbum.id)
  }, [filteredAlbums, spotlightAlbum])

  useBreadcrumbTitle(slug ? activeAlbum?.title : null)

  // ─────────────────────────────────────────────
  // SINGLE ALBUM DETAIL VIEW (/archives/:slug)
  // ─────────────────────────────────────────────
  if (slug) {
    const albumItems: LightboxMediaEntry[] = (activeAlbum?.items || [])
      .filter((item) => albumMediaFilter === 'all' || item.type === albumMediaFilter)
      .map((item) => ({
        ...item,
        albumTitle: activeAlbum?.title,
        albumSlug: activeAlbum?.slug,
        eventDate: activeAlbum?.eventDate,
        location: activeAlbum?.location
      }))
    const mediaStats = activeAlbum ? countAlbumMedia(activeAlbum) : { photos: 0, videos: 0, total: 0 }

    return (
      <div dir="rtl" className="min-h-screen bg-white dark:bg-slate-950 transition-colors">
        <div className="container-x py-8 sm:py-12 space-y-10">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/archives"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-primary transition-colors"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بازگشت به فهرست آلبوم‌ها</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              {activeAlbum && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(window.location.href)
                      toast.success('لینک اشتراک‌گذاری آلبوم کپی شد.')
                    } catch {
                      toast.error('امکان کپی خودکار نبود؛ لینک را از نوار آدرس کپی کنید.')
                    }
                  }}
                  className="h-9 text-xs font-bold gap-1.5"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>کپی لینک آلبوم</span>
                </Button>
              )}
              {isStaff && (
                <Button asChild size="sm" variant="outline" className="h-9 text-xs font-bold gap-1.5">
                  <Link to="/admin?tab=archives">
                    <Settings2 className="h-3.5 w-3.5" />
                    <span>ویرایش در مدیریت آرشیو</span>
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => navigate('/archives')}
                className="h-9 text-xs font-bold gap-1.5 text-slate-600 dark:text-slate-300"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>بازگشت به همه آلبوم‌ها</span>
              </Button>
            </div>
          </div>

          {loadingAlbum ? (
            <div className="space-y-4 py-12">
              <div className="h-8 w-64 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
              <div className="h-4 w-96 max-w-full rounded bg-slate-100 dark:bg-slate-900 animate-pulse" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-4">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="aspect-[4/3] rounded-2xl bg-slate-100 dark:bg-slate-900 animate-pulse" />
                ))}
              </div>
            </div>
          ) : albumNotFound || !activeAlbum ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-12 text-center space-y-4">
              <Camera className="h-10 w-10 mx-auto text-slate-400" />
              <h1 className="text-xl font-black text-navy dark:text-white">آلبوم مورد نظر یافت نشد</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                ممکن است این آلبوم حذف شده یا هنوز منتشر نشده باشد.
              </p>
              <Button asChild className="bg-primary text-white text-xs font-bold">
                <Link to="/archives">مشاهده همه آلبوم‌های آرشیو</Link>
              </Button>
            </div>
          ) : (
            <>
              {/* Editorial Album Header */}
              <header className="space-y-5 border-b border-slate-200 dark:border-slate-800 pb-8">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-1.5 h-8 w-1.5 rounded-full bg-primary shrink-0" />
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span className="text-primary font-bold">
                        {archiveCategoryLabel(activeAlbum.category)}
                      </span>
                      {activeAlbum.eventDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {activeAlbum.eventDate}
                          </span>
                        </>
                      )}
                      {activeAlbum.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {activeAlbum.location}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Eye className="h-3.5 w-3.5" />
                        {Number(activeAlbum.viewsCount || 0).toLocaleString('fa-IR')} بازدید
                      </span>
                    </div>

                    <h1 className="text-2xl sm:text-4xl font-black text-navy dark:text-white leading-tight [text-wrap:balance]">
                      {activeAlbum.title}
                    </h1>

                    {activeAlbum.subtitle && (
                      <p className="text-sm sm:text-base font-medium text-slate-600 dark:text-slate-300">
                        {activeAlbum.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                {activeAlbum.description && (
                  <p className="max-w-3xl text-sm sm:text-[15px] leading-8 text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {activeAlbum.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  {/* Filter Segmented Control + Masonry/Grid Switch */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setAlbumMediaFilter('all')}
                        className={`rounded-lg px-3.5 py-2 whitespace-nowrap transition-colors ${
                          albumMediaFilter === 'all'
                            ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                        }`}
                      >
                        همه ({mediaStats.total.toLocaleString('fa-IR')})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAlbumMediaFilter('photo')}
                        className={`rounded-lg px-3.5 py-2 whitespace-nowrap transition-colors ${
                          albumMediaFilter === 'photo'
                            ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                        }`}
                      >
                        تصاویر ({mediaStats.photos.toLocaleString('fa-IR')})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAlbumMediaFilter('video')}
                        className={`rounded-lg px-3.5 py-2 whitespace-nowrap transition-colors ${
                          albumMediaFilter === 'video'
                            ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                        }`}
                      >
                        ویدیوها ({mediaStats.videos.toLocaleString('fa-IR')})
                      </button>
                    </div>

                    <div
                      role="group"
                      aria-label="حالت نمایش گالری"
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                    >
                      <button
                        type="button"
                        onClick={() => setMediaLayout('masonry')}
                        aria-pressed={mediaLayout === 'masonry'}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 whitespace-nowrap transition-colors ${
                          mediaLayout === 'masonry'
                            ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                        }`}
                      >
                        <Columns3 className="h-3.5 w-3.5" />
                        <span>چیدمان آزاد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaLayout('grid')}
                        aria-pressed={mediaLayout === 'grid'}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 whitespace-nowrap transition-colors ${
                          mediaLayout === 'grid'
                            ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        <span>شبکه‌ای</span>
                      </button>
                    </div>
                  </div>

                  {activeAlbum.linkedEventId && (
                    <Link
                      to={`/courses/${encodeURIComponent(activeAlbum.linkedEventId)}`}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary hover:underline whitespace-nowrap"
                    >
                      <span>صفحه رویداد مرتبط: {activeAlbum.linkedEventTitle || 'مشاهده رویداد'}</span>
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </header>

              {/* Media Masonry / Bento Grid */}
              {albumItems.length === 0 ? (
                <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-12 text-center space-y-2">
                  <ImageIcon className="h-9 w-9 mx-auto text-slate-400" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    رسانه‌ای در این فیلتر ثبت نشده است.
                  </p>
                </div>
              ) : mediaLayout === 'masonry' ? (
                <div className="columns-1 sm:columns-2 lg:columns-3 gap-5">
                  {albumItems.map((entry, idx) => (
                    <MediaThumbCard
                      key={entry.id}
                      entry={entry}
                      index={idx}
                      layout="masonry"
                      onClick={() => {
                        setLightboxItems(albumItems)
                        setLightboxIndex(idx)
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {albumItems.map((entry, idx) => (
                    <MediaThumbCard
                      key={entry.id}
                      entry={entry}
                      index={idx}
                      layout="grid"
                      featuredSpan={idx === 0 && albumItems.length >= 4}
                      onClick={() => {
                        setLightboxItems(albumItems)
                        setLightboxIndex(idx)
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Quiet Unboxed Tags Footer */}
              {activeAlbum.tags && activeAlbum.tags.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-slate-700 dark:text-slate-300">برچسب‌ها:</span>
                  <span>{activeAlbum.tags.join(' · ')}</span>
                </div>
              )}
            </>
          )}
        </div>

        <ArchiveMediaLightbox
          items={lightboxItems}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={setLightboxIndex}
          showAlbumLink={false}
        />
      </div>
    )
  }

  // ─────────────────────────────────────────────
  // MAIN ARCHIVES GALLERY INDEX (/archives)
  // ─────────────────────────────────────────────
  return (
    <div dir="rtl" className="min-h-screen bg-white dark:bg-slate-950 transition-colors">
      <div className="container-x py-8 sm:py-12 space-y-12">
        {/* Editorial Header */}
        <header className="space-y-6">
          {isStaff && (
            <div className="flex justify-end">
              <Button asChild size="sm" variant="outline" className="h-9 text-xs font-bold gap-1.5">
                <Link to="/admin?tab=archives">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span>مدیریت و افزودن آلبوم</span>
                </Link>
              </Button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-8">
            <div className="max-w-2xl space-y-3">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-8 w-1.5 rounded-full bg-primary shrink-0" />
                <h1 className="text-2xl sm:text-4xl font-black text-navy dark:text-white tracking-tight">
                  آرشیو رویدادها و گالری بایونوا
                </h1>
              </div>
              <p className="text-sm sm:text-base leading-8 text-slate-600 dark:text-slate-300">
                ثبت لحظه‌ها، تصاویر و ویدیوهای سمینارها، کارگاه‌های تخصصی، همایش‌ها و دورهمی‌های علمی تیم و جامعه بایونوا.
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums pt-1">
                <span>{counts.albums.toLocaleString('fa-IR')} آلبوم رویداد</span>
                <span aria-hidden="true">·</span>
                <span>{counts.photos.toLocaleString('fa-IR')} تصویر</span>
                <span aria-hidden="true">·</span>
                <span>{counts.videos.toLocaleString('fa-IR')} ویدیو</span>
              </div>
            </div>

            {/* View Switcher + Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setBrowseMode('albums')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 whitespace-nowrap transition-colors flex-1 sm:flex-initial ${
                    browseMode === 'albums'
                      ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>آلبوم‌ها</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseMode('media')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 whitespace-nowrap transition-colors flex-1 sm:flex-initial ${
                    browseMode === 'media'
                      ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>همه تصاویر و ویدیوها</span>
                </button>
              </div>

              <div className="relative sm:w-64">
                <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی رویداد، مکان یا عنوان..."
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ps-9 pe-3 text-xs text-slate-900 dark:text-slate-100 focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Category Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                category === 'all'
                  ? 'bg-navy text-white dark:bg-primary'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              همه ({(counts.byCategory.all ?? albums.length).toLocaleString('fa-IR')})
            </button>
            {ARCHIVE_CATEGORIES.map((cat) => {
              const count = counts.byCategory[cat.id] || 0
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                    category === cat.id
                      ? 'bg-navy text-white dark:bg-primary'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.shortLabel}
                  {count > 0 ? ` (${count.toLocaleString('fa-IR')})` : ''}
                </button>
              )
            })}
          </div>
        </header>

        {/* Loading State */}
        {loadingList ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-[16/10] rounded-2xl bg-slate-100 dark:bg-slate-900 animate-pulse" />
                <div className="h-5 w-3/4 rounded bg-slate-100 dark:bg-slate-900 animate-pulse" />
                <div className="h-3.5 w-1/2 rounded bg-slate-100 dark:bg-slate-900 animate-pulse" />
              </div>
            ))}
          </div>
        ) : albums.length === 0 ? (
          /* Clean Editorial Empty State when no albums have been uploaded yet */
          <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-6 py-16 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Camera className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-black text-navy dark:text-white">
              آرشیو رویدادهای بایونوا آماده ثبت اولین خاطرات است
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-7 text-slate-600 dark:text-slate-400">
              پس از برگزاری هر سمینار، کارگاه یا گردهمایی، تصاویر و ویدیوهای برگزیده آن در این بخش به تفکیک رویداد منتشر می‌شود.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {isStaff ? (
                <Button asChild className="bg-primary hover:bg-primary/90 text-white text-xs font-bold gap-2 h-10 px-5">
                  <Link to="/admin?tab=archives">
                    <Camera className="h-4 w-4" />
                    <span>ایجاد اولین آلبوم عکس و ویدیو</span>
                  </Link>
                </Button>
              ) : (
                <Button asChild className="bg-navy hover:bg-navy/90 dark:bg-primary text-white text-xs font-bold gap-2 h-10 px-5">
                  <Link to="/courses">
                    <span>مشاهده رویدادها و کارگاه‌های پیش‌رو</span>
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </Button>
              )}
            </div>
          </section>
        ) : browseMode === 'media' ? (
          /* Unified All-Media Stream View */
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                  {(
                    [
                      ['all', 'همه رسانه‌ها'],
                      ['photo', 'فقط تصاویر'],
                      ['video', 'فقط ویدیوها']
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMediaTypeFilter(id)}
                      className={`rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors ${
                        mediaTypeFilter === id
                          ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="حالت نمایش گالری"
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                >
                  <button
                    type="button"
                    onClick={() => setMediaLayout('masonry')}
                    aria-pressed={mediaLayout === 'masonry'}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors ${
                      mediaLayout === 'masonry'
                        ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                    }`}
                  >
                    <Columns3 className="h-3.5 w-3.5" />
                    <span>چیدمان آزاد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaLayout('grid')}
                    aria-pressed={mediaLayout === 'grid'}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors ${
                      mediaLayout === 'grid'
                        ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>شبکه‌ای</span>
                  </button>
                </div>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredAllMedia.length.toLocaleString('fa-IR')} مورد
              </span>
            </div>

            {filteredAllMedia.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
                رسانه‌ای مطابق با فیلتر انتخابی یافت نشد.
              </div>
            ) : mediaLayout === 'masonry' ? (
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-5">
                {filteredAllMedia.map((item, idx) => (
                  <MediaThumbCard
                    key={`${item.albumId}-${item.id}`}
                    entry={item}
                    index={idx}
                    layout="masonry"
                    onClick={() => {
                      setLightboxItems(filteredAllMedia)
                      setLightboxIndex(idx)
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredAllMedia.map((item, idx) => (
                  <MediaThumbCard
                    key={`${item.albumId}-${item.id}`}
                    entry={item}
                    index={idx}
                    layout="grid"
                    featuredSpan={idx === 0 && filteredAllMedia.length >= 4}
                    onClick={() => {
                      setLightboxItems(filteredAllMedia)
                      setLightboxIndex(idx)
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        ) : filteredAlbums.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              آلبومی مطابق با جستجو یا دسته‌بندی انتخابی یافت نشد.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all')
                setSearch('')
              }}
              className="text-xs font-bold text-primary hover:underline"
            >
              نمایش همه آلبوم‌ها
            </button>
          </div>
        ) : (
          /* Albums View: Featured Spotlight + Album Grid */
          <div className="space-y-12">
            {spotlightAlbum && (
              <Link
                to={`/archives/${encodeURIComponent(spotlightAlbum.slug)}`}
                className="group grid gap-6 lg:grid-cols-12 items-stretch overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 transition-shadow hover:shadow-lg"
              >
                {/* Hero Cover Image */}
                <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[360px] overflow-hidden bg-slate-900">
                  {getAlbumCover(spotlightAlbum) ? (
                    <img
                      src={getAlbumCover(spotlightAlbum)}
                      alt={spotlightAlbum.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy via-slate-900 to-slate-950 text-white/70">
                      <Camera className="h-12 w-12 text-violet-300" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                  <div className="absolute bottom-4 right-4 flex items-center gap-3 text-xs font-bold text-white">
                    {(() => {
                      const c = countAlbumMedia(spotlightAlbum)
                      return (
                        <>
                          {c.photos > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5" />
                              {c.photos.toLocaleString('fa-IR')} تصویر
                            </span>
                          )}
                          {c.videos > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Film className="h-3.5 w-3.5" />
                              {c.videos.toLocaleString('fa-IR')} ویدیو
                            </span>
                          )}
                        </>
                      )
                    })()}
                  </div>
                </div>

                {/* Editorial Details */}
                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-primary">
                        {archiveCategoryLabel(spotlightAlbum.category)}
                      </span>
                      {spotlightAlbum.eventDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{spotlightAlbum.eventDate}</span>
                        </>
                      )}
                      {spotlightAlbum.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{spotlightAlbum.location}</span>
                        </>
                      )}
                    </div>

                    <h2 className="text-xl sm:text-2xl font-black text-navy dark:text-white leading-snug group-hover:text-primary transition-colors">
                      {spotlightAlbum.title}
                    </h2>

                    {(spotlightAlbum.subtitle || spotlightAlbum.description) && (
                      <p className="text-sm leading-7 text-slate-600 dark:text-slate-300 line-clamp-4">
                        {spotlightAlbum.subtitle || spotlightAlbum.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-200/80 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary">
                      <span>مشاهده کامل آلبوم</span>
                      <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {Number(spotlightAlbum.viewsCount || 0).toLocaleString('fa-IR')} بازدید
                    </span>
                  </div>
                </div>
              </Link>
            )}

            {gridAlbums.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {gridAlbums.map((album) => {
                  const cover = getAlbumCover(album)
                  const c = countAlbumMedia(album)
                  return (
                    <Link
                      key={album.id}
                      to={`/archives/${encodeURIComponent(album.slug)}`}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                        {cover ? (
                          <img
                            src={cover}
                            alt={album.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy via-slate-900 to-slate-950 text-white/70">
                            <Camera className="h-8 w-8 text-violet-300" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                        <div className="absolute bottom-3 right-3 flex items-center gap-2.5 text-[11px] font-bold text-white tabular-nums">
                          {c.photos > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5" />
                              {c.photos.toLocaleString('fa-IR')}
                            </span>
                          )}
                          {c.videos > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Film className="h-3.5 w-3.5" />
                              {c.videos.toLocaleString('fa-IR')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-bold text-primary">
                              {archiveCategoryShortLabel(album.category)}
                            </span>
                            {album.eventDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{album.eventDate}</span>
                              </>
                            )}
                            {album.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[140px]">{album.location}</span>
                              </>
                            )}
                          </div>

                          <h3 className="text-base font-extrabold text-navy dark:text-white leading-snug group-hover:text-primary transition-colors line-clamp-2">
                            {album.title}
                          </h3>

                          {(album.subtitle || album.description) && (
                            <p className="text-xs leading-6 text-slate-600 dark:text-slate-400 line-clamp-2">
                              {album.subtitle || album.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-primary">
                            <span>باز کردن گالری</span>
                            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {c.total.toLocaleString('fa-IR')} فایل
                          </span>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <ArchiveMediaLightbox
        items={lightboxItems}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </div>
  )
}
