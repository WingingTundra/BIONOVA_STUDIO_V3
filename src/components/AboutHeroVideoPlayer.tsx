import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  Film,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX
} from 'lucide-react'
import type { ResolvedShowcaseVideo } from '@/lib/videoEmbed'
import type { TeamMember } from '@/lib/team'

interface AboutHeroVideoPlayerProps {
  enabled: boolean
  resolvedVideo: ResolvedShowcaseVideo | null
  safePoster: string
  videoTitle: string
  videoCaption: string
  isStaff: boolean
  mosaicMembers: TeamMember[]
  onJumpToSection?: (id: string) => void
}

function formatTimeFa(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '۰۰:۰۰'
  const total = Math.floor(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(mins)}:${pad(secs)}`.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
}

export function AboutHeroVideoPlayer({
  enabled,
  resolvedVideo,
  safePoster,
  videoTitle,
  videoCaption,
  isStaff,
  mosaicMembers,
  onJumpToSection
}: AboutHeroVideoPlayerProps) {
  const navigate = useNavigate()
  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const hideTimerRef = useRef<number | null>(null)

  const [started, setStarted] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [bufferedEnd, setBufferedEnd] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [videoError, setVideoError] = useState(false)
  const [showStandbyNotice, setShowStandbyNotice] = useState(false)

  // Reset player state when source changes
  useEffect(() => {
    setStarted(false)
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setBufferedEnd(0)
    setVideoError(false)
    setShowStandbyNotice(false)
    setControlsVisible(true)
  }, [resolvedVideo?.src])

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current)
    }
  }, [])

  const bumpControls = useCallback(() => {
    setControlsVisible(true)
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current)
    if (isPlaying) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false)
      }, 2600)
    }
  }, [isPlaying])

  const togglePlay = useCallback(() => {
    const vid = videoRef.current
    if (!vid) return
    setStarted(true)
    if (vid.paused || vid.ended) {
      void vid.play().catch(() => {
        setVideoError(true)
      })
    } else {
      vid.pause()
    }
  }, [])

  const toggleMute = useCallback(() => {
    const vid = videoRef.current
    if (!vid) return
    const nextMuted = !vid.muted
    vid.muted = nextMuted
    setIsMuted(nextMuted)
    if (!nextMuted && vid.volume === 0) {
      vid.volume = 0.8
      setVolume(0.8)
    }
  }, [])

  const handleVolumeChange = (nextVal: number) => {
    const vid = videoRef.current
    if (!vid) return
    const clamped = Math.min(1, Math.max(0, nextVal))
    vid.volume = clamped
    vid.muted = clamped === 0
    setVolume(clamped)
    setIsMuted(clamped === 0)
  }

  const handleSeek = (ratio: number) => {
    const vid = videoRef.current
    if (!vid || !duration) return
    const nextTime = Math.min(duration, Math.max(0, ratio * duration))
    vid.currentTime = nextTime
    setCurrentTime(nextTime)
  }

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current
    if (!el) return
    try {
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) {
          await el.requestFullscreen()
        } else if (videoRef.current && (videoRef.current as any).webkitEnterFullscreen) {
          ;(videoRef.current as any).webkitEnterFullscreen()
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen()
      }
    } catch {
      // Sandboxed iframe may restrict fullscreen; ignore gracefully
    }
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (resolvedVideo?.kind !== 'file') return
    if (e.key === ' ' || e.key.toLowerCase() === 'k') {
      e.preventDefault()
      togglePlay()
      bumpControls()
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault()
      toggleMute()
      bumpControls()
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault()
      void toggleFullscreen()
    } else if (e.key === 'ArrowRight' && videoRef.current) {
      e.preventDefault()
      videoRef.current.currentTime = Math.min(duration || 0, videoRef.current.currentTime + 5)
      bumpControls()
    } else if (e.key === 'ArrowLeft' && videoRef.current) {
      e.preventDefault()
      videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5)
      bumpControls()
    }
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0

  const renderPosterBackdrop = (monochrome = false) => {
    if (safePoster) {
      return (
        <img
          src={safePoster}
          alt={videoTitle}
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] ${
            monochrome ? 'grayscale contrast-[1.05]' : ''
          }`}
        />
      )
    }
    if (mosaicMembers.length > 0) {
      return (
        <div className="grid h-full w-full grid-cols-4 sm:grid-cols-5 grid-rows-2 gap-0.5 bg-slate-900">
          {mosaicMembers.slice(0, 10).map((m, idx) => (
            <div
              key={m.id}
              className={`relative overflow-hidden bg-slate-800 ${
                idx >= 8 ? 'hidden sm:block' : ''
              }`}
            >
              <img
                src={m.imageUrl || m.image}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top grayscale contrast-[1.08] brightness-[0.82] transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      )
    }
    return <div className="h-full w-full bg-gradient-to-br from-navy via-slate-900 to-slate-950" />
  }

  return (
    <section
      aria-label="ویدیوی معرفی تیم بایونوا"
      className="w-full bg-navy text-white border-b border-white/10"
    >
      {/* Top Breadcrumb & Brand Strip */}
      <div className="container-x py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <nav aria-label="مسیر صفحه" className="flex items-center gap-1.5 text-slate-300">
            <Link to="/" className="hover:text-white transition-colors">
              خانه
            </Link>
            <ChevronLeft className="h-3.5 w-3.5 text-slate-500" />
            <span className="font-bold text-white">درباره ما</span>
          </nav>
          <span aria-hidden="true" className="hidden sm:inline text-white/20">
            ·
          </span>
          <span className="hidden sm:inline text-violet-300/90 font-medium">
            آینده‌سازان زیست‌پژوه · معرفی تیم و فضای علمی بایونوا
          </span>
        </div>

        {isStaff && (
          <Link
            to="/admin?tab=about"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/90 hover:border-violet-400 hover:bg-primary/20 hover:text-white transition-colors whitespace-nowrap"
          >
            <Settings2 className="h-3.5 w-3.5 text-violet-300" />
            <span>مدیریت ویدیو و تیم</span>
          </Link>
        )}
      </div>

      {/* Full-Width Responsive Cinema Video Stage */}
      {enabled && (
        <>
          <div className="w-full bg-slate-950 border-y border-white/10">
            <div
              ref={stageRef}
              tabIndex={resolvedVideo?.kind === 'file' ? 0 : undefined}
              onKeyDown={handleKeyDown}
              onMouseMove={bumpControls}
              onMouseLeave={() => {
                if (isPlaying) setControlsVisible(false)
              }}
              className="relative mx-auto w-full max-w-[1680px] aspect-video max-h-[76vh] bg-slate-950 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {resolvedVideo?.kind === 'iframe' ? (
                safePoster && !started ? (
                  <button
                    type="button"
                    onClick={() => setStarted(true)}
                    aria-label={`پخش ویدیوی ${videoTitle}`}
                    className="group relative block h-full w-full focus-visible:outline-none"
                  >
                    {renderPosterBackdrop(false)}
                    <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/25 to-navy/20 group-hover:via-navy/35 transition-colors" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-primary text-white shadow-2xl ring-4 ring-white/20 transition-transform duration-200 ease-out group-hover:scale-110">
                        <Play className="h-7 w-7 sm:h-8 sm:w-8 fill-white translate-x-[1px]" />
                      </span>
                    </div>
                  </button>
                ) : (
                  <iframe
                    src={resolvedVideo.src}
                    title={videoTitle}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                )
              ) : resolvedVideo?.kind === 'file' ? (
                <>
                  <video
                    ref={videoRef}
                    src={resolvedVideo.src}
                    poster={safePoster || undefined}
                    playsInline
                    preload="metadata"
                    onClick={() => {
                      togglePlay()
                      bumpControls()
                    }}
                    onPlay={() => {
                      setStarted(true)
                      setIsPlaying(true)
                      setVideoError(false)
                    }}
                    onPause={() => {
                      setIsPlaying(false)
                      setControlsVisible(true)
                    }}
                    onEnded={() => {
                      setIsPlaying(false)
                      setControlsVisible(true)
                    }}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget
                      setDuration(Number.isFinite(v.duration) ? v.duration : 0)
                    }}
                    onTimeUpdate={(e) => {
                      const v = e.currentTarget
                      setCurrentTime(v.currentTime)
                      if (v.buffered.length > 0) {
                        setBufferedEnd(v.buffered.end(v.buffered.length - 1))
                      }
                    }}
                    onError={() => setVideoError(true)}
                    className="h-full w-full object-contain bg-slate-950 cursor-pointer"
                  />

                  {/* Pre-play Branded Cover Overlay */}
                  {!started && !videoError && (
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={`پخش ویدیوی ${videoTitle}`}
                      className="group absolute inset-0 z-10 flex items-center justify-center focus-visible:outline-none"
                    >
                      {safePoster ? (
                        <img
                          src={safePoster}
                          alt={videoTitle}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/25 to-navy/20 group-hover:via-navy/35 transition-colors" />
                      <span className="relative z-10 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-primary text-white shadow-2xl ring-4 ring-white/20 transition-transform duration-200 ease-out group-hover:scale-110">
                        <Play className="h-7 w-7 sm:h-8 sm:w-8 fill-white translate-x-[1px]" />
                      </span>
                    </button>
                  )}

                  {/* Graceful Playback Error Recovery */}
                  {videoError && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-navy/95 p-6 text-center">
                      <Film className="h-8 w-8 text-violet-300" />
                      <p className="text-sm font-bold text-white">پخش مستقیم این ویدیو با خطا مواجه شد.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoError(false)
                          videoRef.current?.load()
                          togglePlay()
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary/90 transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>تلاش مجدد</span>
                      </button>
                    </div>
                  )}

                  {/* Branded BIONOVA Cinema Control Bar */}
                  {started && !videoError && (
                    <div
                      dir="ltr"
                      className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-transparent px-4 sm:px-6 pt-10 pb-3.5 transition-opacity duration-200 ${
                        controlsVisible || !isPlaying
                          ? 'opacity-100'
                          : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      {/* Interactive Seek Bar */}
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label="زمان پخش ویدیو"
                        aria-valuemin={0}
                        aria-valuemax={Math.round(duration)}
                        aria-valuenow={Math.round(currentTime)}
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect()
                          const ratio = (e.clientX - rect.left) / rect.width
                          handleSeek(ratio)
                        }}
                        className="group/seek relative mb-3 h-2 w-full cursor-pointer rounded-full bg-white/20"
                      >
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-white/30"
                          style={{ width: `${bufferedPct}%` }}
                        />
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-75"
                          style={{ width: `${progressPct}%` }}
                        />
                        <span
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white shadow ring-2 ring-primary opacity-0 group-hover/seek:opacity-100 transition-opacity"
                          style={{ left: `${progressPct}%` }}
                        />
                      </div>

                      {/* Controls Row */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={isPlaying ? 'توقف ویدیو' : 'پخش ویدیو'}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-primary transition-colors"
                          >
                            {isPlaying ? (
                              <Pause className="h-4 w-4 fill-white" />
                            ) : (
                              <Play className="h-4 w-4 fill-white translate-x-[1px]" />
                            )}
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={toggleMute}
                              aria-label={isMuted ? 'وصل صدا' : 'بی‌صدا'}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                            >
                              {isMuted || volume === 0 ? (
                                <VolumeX className="h-4 w-4" />
                              ) : (
                                <Volume2 className="h-4 w-4" />
                              )}
                            </button>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={isMuted ? 0 : volume}
                              onChange={(e) => handleVolumeChange(Number(e.target.value))}
                              aria-label="تنظیم بلندی صدا"
                              className="hidden sm:block w-20 accent-violet-500 cursor-pointer"
                            />
                          </div>

                          <span className="text-xs font-medium tabular-nums text-white/85">
                            {formatTimeFa(currentTime)} / {formatTimeFa(duration)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            dir="rtl"
                            className="hidden md:inline text-xs font-semibold text-white/75 truncate max-w-[260px]"
                          >
                            {videoTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleFullscreen()}
                            aria-label={isFullscreen ? 'خروج از تمام‌صفحه' : 'نمایش تمام‌صفحه'}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-primary transition-colors"
                          >
                            {isFullscreen ? (
                              <Minimize2 className="h-4 w-4" />
                            ) : (
                              <Maximize2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Standby Full-Width BIONOVA Showcase Stage (until admin uploads/links video) */
                <button
                  type="button"
                  onClick={() => {
                    if (isStaff) {
                      navigate('/admin?tab=about')
                    } else {
                      setShowStandbyNotice((prev) => !prev)
                    }
                  }}
                  aria-label={
                    isStaff
                      ? 'بارگذاری ویدیوی معرفی تیم در پنل مدیریت'
                      : 'نمایش وضعیت ویدیوی معرفی تیم بایونوا'
                  }
                  className="group relative block h-full w-full overflow-hidden focus-visible:outline-none"
                >
                  {renderPosterBackdrop(true)}
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/35 to-navy/25 group-hover:via-navy/45 transition-colors" />

                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
                    <span className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-primary text-white shadow-2xl ring-4 ring-white/20 transition-transform duration-200 ease-out group-hover:scale-110">
                      <Play className="h-7 w-7 sm:h-8 sm:w-8 fill-white translate-x-[1px]" />
                    </span>

                    {showStandbyNotice && !isStaff && (
                      <span className="max-w-md rounded-xl border border-white/15 bg-navy/90 px-4 py-2 text-xs font-semibold text-white/95 backdrop-blur-sm">
                        ویدیوی رسمی معرفی تیم بایونوا در حال تدوین است و به‌زودی در همین پخش‌کننده منتشر می‌شود.
                      </span>
                    )}
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Integrated Theater Caption & Section Jump Strip */}
          <div className="container-x py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-xs sm:text-sm">
              <Film className="h-4 w-4 text-violet-300 shrink-0" />
              <span className="font-extrabold text-white">{videoTitle}</span>
              {videoCaption && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="text-slate-300 text-xs sm:text-[13px]">{videoCaption}</span>
                </>
              )}
              {resolvedVideo && (
                <>
                  <span aria-hidden="true" className="text-white/25 hidden sm:inline">
                    ·
                  </span>
                  <span className="text-[11px] font-medium text-violet-300 hidden sm:inline">
                    {resolvedVideo.providerLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs shrink-0">
              {!resolvedVideo && isStaff && (
                <Link
                  to="/admin?tab=about"
                  className="inline-flex items-center gap-1 font-bold text-violet-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  <span>بارگذاری ویدیوی معرفی تیم</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Link>
              )}

              {onJumpToSection && (
                <div className="flex items-center gap-3 text-slate-300">
                  <button
                    type="button"
                    onClick={() => onJumpToSection('about-intro')}
                    className="hover:text-white transition-colors whitespace-nowrap font-semibold"
                  >
                    معرفی بایونوا
                  </button>
                  <span aria-hidden="true" className="text-white/20">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToSection('about-gallery')}
                    className="hover:text-white transition-colors whitespace-nowrap font-semibold"
                  >
                    گالری تصاویر
                  </button>
                  <span aria-hidden="true" className="text-white/20">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToSection('team-directory')}
                    className="hover:text-white transition-colors whitespace-nowrap font-semibold"
                  >
                    اعضای تیم
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
