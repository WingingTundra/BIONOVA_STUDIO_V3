import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Award,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Film,
  GraduationCap,
  Image as ImageIcon,
  MapPin,
  Play,
  Search,
  Target
} from 'lucide-react'
import { AboutHeroVideoPlayer } from '@/components/AboutHeroVideoPlayer'
import { TeamChart } from '@/components/TeamChart'
import { EditableText } from '@/components/EditableText'
import {
  ArchiveMediaLightbox,
  type LightboxMediaEntry
} from '@/components/ArchiveMediaLightbox'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/context/AuthContext'
import { useContent } from '@/context/ContentContext'
import { useSiteContent } from '@/context/SiteContentContext'
import { apiFetch } from '@/lib/api'
import { resolveMediaCaption, type ArchiveHighlightMediaItem } from '@/lib/archives'
import { siteCopy } from '@/lib/sitePresentation'
import { chartGroupsFor, CHART_GROUPS, groupLabel, sortTeam, type TeamMember } from '@/lib/team'
import {
  resolveSafeMediaImageUrl,
  resolveSafePosterUrl,
  resolveShowcaseVideo
} from '@/lib/videoEmbed'
import { site as defaultSite } from '@/data/site'

function TeamAvatar({
  name,
  image,
  size = 'md',
  focalPoint
}: {
  name: string
  image?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  focalPoint?: 'auto' | 'top' | 'center' | 'bottom'
}) {
  const [imageError, setImageError] = useState(false)

  useEffect(() => {
    setImageError(false)
  }, [image])

  const dims =
    size === 'xl'
      ? 'h-32 w-32 text-4xl'
      : size === 'lg'
        ? 'h-28 w-28 text-3xl'
        : size === 'sm'
          ? 'h-11 w-11 text-sm'
          : 'h-24 w-24 text-2xl'

  return (
    <div
      className={`
        relative shrink-0 overflow-hidden rounded-full
        border-[3px] border-violet-100 dark:border-slate-700 bg-navy
        transition-all duration-300 ease-out
        group-hover:border-primary group-hover:scale-[1.03]
        ${dims}
      `}
    >
      {image && !imageError ? (
        <img
          src={image}
          alt={`تصویر ${name}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          style={{
            objectPosition:
              focalPoint === 'top'
                ? 'center top'
                : focalPoint === 'bottom'
                  ? 'center bottom'
                  : 'center'
          }}
          className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
          onError={() => setImageError(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-extrabold text-violet-300">
          {name.trim().charAt(0) || 'ب'}
        </div>
      )}
    </div>
  )
}

function EditorialHeading({
  title,
  subtitle,
  action
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-7 w-1.5 rounded-full bg-primary shrink-0"
          />
          <h2 className="text-2xl sm:text-3xl font-black text-navy dark:text-white tracking-tight">
            {title}
          </h2>
        </div>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 pr-4">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

type FilterGroup = 'all' | 'ceo' | 'faculty' | 'managers' | 'researchers'

const STORY_CHAPTERS = [
  {
    no: '۰۱',
    label: 'جرقه و مسئله',
    title: 'پر کردن شکاف میان کلاس درس و پژوهش واقعی',
    body: 'جرقه اولیه‌ی شکل‌گیری بایونوا با هدف رفع یک چالش بنیادین در فضای دانشگاهی رقم خورد: وجود فاصله‌ای عمیق میان آموزش‌های نظری دانشگاه و مهارت‌های عملی لازم برای ورود به دنیای پژوهش‌های استاندارد و تولیدات علمی بین‌المللی.',
    highlight: 'تمرکز بر مهارت عملی، نه صرفاً تئوری',
    linkTo: '/courses',
    linkLabel: 'مشاهده دوره‌ها و کارگاه‌ها'
  },
  {
    no: '۰۲',
    label: 'ساختار و منتورینگ',
    title: 'همراهی پژوهشگران، اساتید و تیم فناوری زیر یک سقف',
    body: 'بسیاری از دانشجویان مستعد علوم پزشکی، داروسازی، دندان‌پزشکی و پیراپزشکی با وجود انگیزه‌ی بالا، در نقطه شروع پژوهش، ایده‌پردازی، تحلیل‌های آماری و نگارش مقالات تخصصی دچار سردرگمی می‌شدند. مدیران بایونوا با بهره‌گیری از تجربیات نخبگان علمی و فناوری‌های نوین آموزشی، ساختار جامعی را پی‌ریزی کردند.',
    highlight: 'دپارتمان‌های تخصصی و مشاوره گام‌به‌گام',
    linkTo: '/departments',
    linkLabel: 'آشنایی با دپارتمان‌های علمی'
  },
  {
    no: '۰۳',
    label: 'زیست‌بوم امروز',
    title: 'از نقطه صفر تا چاپ مقاله و مهارت بالینی',
    body: 'امروز بایونوا با برگزاری دوره‌های فشرده و کارگاه‌های جامع پژوهشی، ارائه‌ی خدمات راهنمایی تخصصی، راه‌اندازی دپارتمان‌های علمی، تولید پادکست و تدوین جزوات هوشمند (نوانوت)، یک مسیر شفاف و کاربردی ساخته است تا هر دانشجو بتواند از «نقطه‌ی صفر» تا «چاپ مقالات در معتبرترین ژورنال‌های جهانی» با اطمینان گام بردارد.',
    highlight: 'مرکز خدمات پژوهشی، آکادمی آزمون و نوانوت‌ها',
    linkTo: '/services',
    linkLabel: 'ورود به مرکز خدمات بایونوا'
  }
] as const

export default function About() {
  const { user } = useAuth()
  const { content } = useContent()
  const { getContent, getRawContent } = useSiteContent()
  const [searchParams] = useSearchParams()

  const [team, setTeam] = useState<TeamMember[]>([])
  const [teamView, setTeamView] = useState<'cards' | 'chart'>('cards')
  const [selectedGroup, setSelectedGroup] = useState<FilterGroup>('all')
  const [teamSearch, setTeamSearch] = useState('')
  const [activeMember, setActiveMember] = useState<TeamMember | null>(null)
  const [activeChapter, setActiveChapter] = useState<number>(0)
  const [activeValueIndex, setActiveValueIndex] = useState<number>(0)

  // Live archive gallery strip
  const [galleryItems, setGalleryItems] = useState<ArchiveHighlightMediaItem[]>([])
  const [archiveAlbumCount, setArchiveAlbumCount] = useState(0)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const galleryScrollRef = useRef<HTMLDivElement>(null)

  const isStaff = Boolean(
    user && !user.disabled && (user.role === 'admin' || user.role === 'superadmin' || user.isStaff)
  )

  // Admin-configurable showcase video settings
  const rawVideoUrl = getRawContent('about_video_url', '')
  const rawPosterUrl = getRawContent('about_video_poster', '')
  const videoTitle = getContent('about_video_title', 'آشنایی با تیم و فضای علمی بایونوا')
  const videoCaption = getContent(
    'about_video_caption',
    'نگاهی صمیمی به اعضای تیم، پشت‌صحنه تولید دوره‌ها و فرهنگ پژوهش در بایونوا.'
  )
  const videoSectionEnabled = getRawContent('about_video_enabled', 'true') !== 'false'

  const resolvedVideo = useMemo(() => resolveShowcaseVideo(rawVideoUrl), [rawVideoUrl])
  const safePoster = useMemo(() => resolveSafePosterUrl(rawPosterUrl), [rawPosterUrl])

  const jumpToSection = (sectionId: string) => {
    const target = document.getElementById(sectionId)
    if (!target) return
    target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start'
    })
  }

  useEffect(() => {
    const fetchTeam = async () => {
      try {
        const res = await apiFetch('/api/cms/team')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            setTeam(sortTeam(data.filter((m: any) => m.isActive !== false)))
            return
          }
        }
      } catch {
        // quiet fallback
      }
      setTeam(
        defaultSite.team.map((m, i) => ({
          id: `team-${i + 1}`,
          name: m.name,
          role: m.role,
          group: m.group,
          tier: (m as any).tier || 3,
          imageUrl: m.image
        }))
      )
    }

    const fetchGallery = async () => {
      try {
        const res = await apiFetch('/api/archives/highlights/media?limit=14')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data?.items)) setGalleryItems(data.items)
          if (typeof data?.totalAlbums === 'number') setArchiveAlbumCount(data.totalAlbums)
        }
      } catch {
        // non-blocking
      }
    }

    void fetchTeam()
    void fetchGallery()
  }, [])

  useEffect(() => {
    const memberParam = searchParams.get('member')?.trim()
    if (!memberParam || team.length === 0) return
    const normalized = memberParam.toLocaleLowerCase('fa')
    const match =
      team.find((m) => m.id === memberParam) ||
      team.find((m) => m.name.trim() === memberParam) ||
      team.find((m) => m.name.toLocaleLowerCase('fa').includes(normalized))
    if (match) {
      setActiveMember(match)
      setTimeout(() => jumpToSection('team-directory'), 80)
    }
  }, [searchParams, team])

  const filteredMembers = useMemo(() => {
    const q = teamSearch.trim().toLocaleLowerCase('fa')
    return team.filter((m) => {
      let groupOk = true
      if (selectedGroup === 'ceo') {
        groupOk = m.group === 'founder' || m.role.includes('مدیرعامل')
      } else if (selectedGroup === 'faculty') {
        groupOk = m.group === 'faculty'
      } else if (selectedGroup === 'managers') {
        groupOk =
          m.group === 'managers' ||
          m.group === 'deputies' ||
          m.role.includes('مدیر') ||
          m.role.includes('معاون') ||
          m.role.toLowerCase().includes('it') ||
          m.role.includes('فناوری')
      } else if (selectedGroup === 'researchers') {
        groupOk = m.group === 'researchers' || (!m.group && m.tier !== 1 && m.tier !== 2)
      }
      if (!groupOk) return false
      if (!q) return true
      return [m.name, m.role, m.bio, m.education, m.city]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('fa')
        .includes(q)
    })
  }, [team, selectedGroup, teamSearch])

  // Real BioNOVA team portraits for the monochrome editorial cover mosaic (when no video is uploaded yet)
  const mosaicMembers = useMemo(
    () => team.filter((m) => Boolean(m.imageUrl || m.image)).slice(0, 10),
    [team]
  )

  const scrollGallery = (dir: 'prev' | 'next') => {
    const el = galleryScrollRef.current
    if (!el) return
    const delta = Math.round(el.clientWidth * 0.72)
    el.scrollBy({
      left: dir === 'next' ? -delta : delta,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    })
  }

  const lightboxEntries: LightboxMediaEntry[] = useMemo(
    () =>
      galleryItems.map((item) => ({
        ...item,
        albumTitle: item.albumTitle,
        albumSlug: item.albumSlug,
        eventDate: item.eventDate,
        location: item.location
      })),
    [galleryItems]
  )

  return (
    <div dir="rtl" className="min-h-screen bg-white dark:bg-slate-950 transition-colors">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* 01. TOP FULL-WIDTH RESPONSIVE BIONOVA VIDEO PLAYER           */}
      {/* ───────────────────────────────────────────────────────────── */}
      <AboutHeroVideoPlayer
        enabled={videoSectionEnabled}
        resolvedVideo={resolvedVideo}
        safePoster={safePoster}
        videoTitle={videoTitle}
        videoCaption={videoCaption}
        isStaff={isStaff}
        mosaicMembers={mosaicMembers}
        onJumpToSection={jumpToSection}
      />

      {/* Main Content Container */}
      <div className="container-x py-12 sm:py-16 space-y-20">
        {/* ───────────────────────────────────────────────────────────── */}
        {/* 02. EDITORIAL INTRODUCTION ("معرفی بایونوا")                  */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section id="about-intro" aria-label="معرفی بایونوا" className="scroll-mt-24 space-y-8">
          <div className="max-w-4xl space-y-5">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-8 w-1.5 rounded-full bg-primary shrink-0" />
              <h1 className="text-2xl sm:text-4xl font-black text-navy dark:text-white tracking-tight">
                معرفی بایونوا
              </h1>
            </div>

            <div className="space-y-4 text-[15px] sm:text-base leading-9 text-slate-700 dark:text-slate-300 text-justify">
              <EditableText
                contentKey="about_story_lead"
                defaultValue="بایونوا، نام تجاری شرکت آینده‌سازان زیست‌پژوه، مجموعه‌ای پیشرو در آموزش سلامت، مهارت‌آموزی بالینی و توانمندسازی پژوهشی است. ما جمعی از اساتید، پژوهشگران، دانشجویان مستعد و متخصصان فناوری هستیم که کنار هم فاصله‌ی میان کلاس درس و پژوهش واقعی را به یک مسیر شفاف، استاندارد و کاربردی تبدیل می‌کنیم."
                multiline
                label="متن معرفی بایونوا"
                as="p"
              />
              <EditableText
                contentKey="about_intro_secondary"
                defaultValue="از برگزاری دوره‌های فشرده و کارگاه‌های مهارتی تا راه‌اندازی دپارتمان‌های تخصصی، بانک سؤالات بالینی، نوانوت‌ها، پادکست‌های علمی و مرکز خدمات پژوهشی، هر قدم در بایونوا با هدف همراهی واقعی با دانشجویان، پژوهشگران و خانواده‌ها طراحی شده است."
                multiline
                label="پاراگراف دوم معرفی بایونوا"
                as="p"
              />
            </div>
          </div>

          {/* Crisp Hairline Metrics Strip (No Cards-Within-Cards) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 border-y border-slate-200 dark:border-slate-800 py-7">
            <div>
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-navy dark:text-white">
                {team.length.toLocaleString('fa-IR')}
              </span>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                عضو هیئت علمی، مدیر و پژوهشگر
              </p>
            </div>
            <div>
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-primary">
                {content.departments.length.toLocaleString('fa-IR')}
              </span>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                دپارتمان تخصصی و پژوهشی
              </p>
            </div>
            <div>
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-navy dark:text-white">
                {content.courses.length.toLocaleString('fa-IR')}
              </span>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                دوره، کارگاه و رویداد آموزشی
              </p>
            </div>
            <div>
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-primary">
                {archiveAlbumCount > 0
                  ? archiveAlbumCount.toLocaleString('fa-IR')
                  : '۹ تا ۲۱'}
              </span>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {archiveAlbumCount > 0
                  ? 'آلبوم ثبت‌شده در آرشیو رویدادها'
                  : 'پاسخ‌گویی و همراهی تیم بایونوا'}
              </p>
            </div>
          </div>
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 03. PHOTO & VIDEO GALLERY STRIP ("گالری تصاویر")              */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section id="about-gallery" aria-label="گالری تصاویر و آرشیو رویدادها" className="scroll-mt-24 space-y-6">
          <EditorialHeading
            title="گالری تصاویر و لحظه‌های بایونوا"
            subtitle="گزیده‌ای از تصاویر و ویدیوهای سمینارها، کارگاه‌ها، دورهمی‌ها و پشت‌صحنه فعالیت‌های ما"
            action={
              <div className="flex flex-wrap items-center gap-2">
                {galleryItems.length > 2 && (
                  <div className="hidden sm:flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() => scrollGallery('prev')}
                      aria-label="تصاویر قبلی"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollGallery('next')}
                      aria-label="تصاویر بعدی"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {isStaff && (
                  <Link
                    to="/admin?tab=archives"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>مدیریت آرشیو</span>
                  </Link>
                )}

                <Link
                  to="/archives"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy/90 dark:bg-primary dark:hover:bg-primary/90 px-4 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap"
                >
                  <span>مشاهده کامل آرشیو</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Link>
              </div>
            }
          />

          {galleryItems.length > 0 ? (
            /* Horizontal Edge-Peeking Editorial Photo Strip */
            <div
              ref={galleryScrollRef}
              className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory pb-3"
            >
              {galleryItems.map((item, idx) => {
                const isVideo = item.type === 'video'
                const thumb = isVideo
                  ? resolveSafeMediaImageUrl(item.posterUrl || '')
                  : resolveSafeMediaImageUrl(item.mediaUrl)
                const videoMeta = isVideo ? resolveShowcaseVideo(item.mediaUrl) : null
                const captionText = resolveMediaCaption(item, idx, item.albumTitle)

                return (
                  <button
                    key={`${item.albumId}-${item.id}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`مشاهده تمام‌صفحه: ${captionText}`}
                    className="group relative w-[80vw] sm:w-[400px] lg:w-[460px] aspect-[16/10] shrink-0 snap-start overflow-hidden rounded-3xl bg-slate-900 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={captionText}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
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
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy via-slate-900 to-slate-950 text-white/75">
                        {isVideo ? (
                          <Film className="h-10 w-10 text-violet-300" />
                        ) : (
                          <ImageIcon className="h-10 w-10 text-violet-300" />
                        )}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />

                    {isVideo && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/95 text-navy shadow-lg transition-transform duration-200 ease-out group-hover:scale-110">
                          <Play className="h-6 w-6 fill-navy translate-x-[1px]" />
                        </span>
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                      <p className="text-[11px] font-semibold text-white/75 truncate">
                        {item.albumTitle}
                        {item.eventDate ? ` · ${item.eventDate}` : ''}
                      </p>
                      <p className="mt-1 text-xs sm:text-sm font-bold leading-snug line-clamp-1">
                        {captionText}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            /* Clean Editorial Callout when Archive is ready for its first event uploads */
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Camera className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-navy dark:text-white">
                    گالری تصاویر و ویدیوهای پس از رویدادها
                  </h3>
                  <p className="text-xs sm:text-sm leading-7 text-slate-600 dark:text-slate-400">
                    تصاویر و گزارش‌های ویدیویی سمینارها، کارگاه‌ها و گردهمایی‌های برگزارشده در آرشیو بایونوا ثبت و در همین گالری به‌صورت خودکار نمایش داده می‌شوند.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {isStaff ? (
                  <Button
                    asChild
                    className="bg-primary hover:bg-primary/90 text-white text-xs font-bold gap-1.5 h-10 px-4"
                  >
                    <Link to="/admin?tab=archives">
                      <Camera className="h-4 w-4" />
                      <span>افزودن اولین آلبوم رویداد</span>
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="outline"
                    className="text-xs font-bold gap-1.5 h-10 px-4"
                  >
                    <Link to="/archives">
                      <span>ورود به بخش آرشیو</span>
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 04. INTERACTIVE TEAM DIRECTORY (CARDS + ORG CHART + SPOTLIGHT) */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section id="team-directory" className="scroll-mt-24 space-y-7">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-slate-200 dark:border-slate-800 pb-6">
            <EditorialHeading
              title="هیئت مؤسس، شورای علمی و کادر بایونوا"
              subtitle="برای خواندن معرفی کامل، سوابق و جایگاه هر عضو روی کارت او کلیک کنید."
            />

            {/* Interactive Category Filter Segmented Bar */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold">
              {(
                [
                  ['all', `همه (${team.length.toLocaleString('fa-IR')})`],
                  ['ceo', 'بنیان‌گذار و مدیرعامل'],
                  ['faculty', 'هیئت علمی و استادها'],
                  ['managers', 'مدیران و IT'],
                  ['researchers', 'پژوهشگران']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedGroup(id)}
                  className={`rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors ${
                    selectedGroup === id
                      ? 'bg-white text-navy dark:bg-slate-800 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-navy dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* View Mode Toggle + Live Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1"
              role="group"
              aria-label="شیوه نمایش اعضای بایونوا"
            >
              <button
                type="button"
                aria-pressed={teamView === 'cards'}
                onClick={() => setTeamView('cards')}
                className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                  teamView === 'cards'
                    ? 'bg-primary text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-navy dark:hover:text-white'
                }`}
              >
                نمایش کارت‌ها
              </button>
              <button
                type="button"
                aria-pressed={teamView === 'chart'}
                onClick={() => setTeamView('chart')}
                className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                  teamView === 'chart'
                    ? 'bg-primary text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-navy dark:hover:text-white'
                }`}
              >
                نمایش چارت سازمانی
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="جستجوی نام، سمت یا تخصص..."
                className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ps-9 pe-3 text-xs text-slate-900 dark:text-slate-100 focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {teamView === 'chart' ? (
            <TeamChart members={filteredMembers} />
          ) : filteredMembers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                عضوی مطابق با جستجو یا فیلتر انتخابی یافت نشد
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedGroup('all')
                  setTeamSearch('')
                }}
                className="text-xs font-bold text-primary hover:underline"
              >
                نمایش همه اعضای تیم
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
              {filteredMembers.map((member) => {
                const photo = member.imageUrl || member.image
                const isCEO = member.group === 'founder' || member.role.includes('مدیرعامل')
                const isFaculty =
                  member.tier === 2 ||
                  member.group === 'faculty' ||
                  member.name.includes('معینی') ||
                  member.name.includes('صمدیه')
                const isIT =
                  member.role.toLowerCase().includes('it') || member.role.includes('فناوری')

                const roleCategory = isCEO
                  ? 'بنیان‌گذار و مدیرعامل'
                  : isFaculty
                    ? 'شورای علمی'
                    : isIT
                      ? 'فناوری و زیرساخت'
                      : groupLabel(member.group)

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setActiveMember(member)}
                    className={`group relative flex flex-col justify-between text-right overflow-hidden rounded-2xl border bg-white dark:bg-slate-900 p-4 sm:p-5 transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isCEO
                        ? 'border-primary/60 dark:border-primary/60'
                        : isFaculty
                          ? 'border-indigo-200 dark:border-indigo-900/60 hover:border-indigo-400'
                          : isIT
                            ? 'border-cyan-200 dark:border-cyan-900/60 hover:border-cyan-400'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-center justify-between gap-2 text-[11px] mb-3">
                        <span
                          className={`font-bold truncate ${
                            isCEO
                              ? 'text-primary'
                              : isFaculty
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : isIT
                                  ? 'text-cyan-700 dark:text-cyan-400'
                                  : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {roleCategory}
                        </span>
                      </div>

                      <div className="flex w-full justify-center py-2">
                        <TeamAvatar
                          name={member.name}
                          image={photo}
                          size={isCEO ? 'lg' : 'md'}
                          focalPoint={member.focalPoint}
                        />
                      </div>

                      <div className="mt-4 space-y-1.5 text-center">
                        <h3 className="text-sm sm:text-base font-extrabold text-navy dark:text-white group-hover:text-primary transition-colors truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs font-semibold text-primary dark:text-violet-300 leading-snug line-clamp-2">
                          {siteCopy(member.role)}
                        </p>
                        {member.bio && (
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                            {siteCopy(member.bio)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 w-full flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {member.city || groupLabel(member.group)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-primary opacity-80 group-hover:opacity-100 transition-opacity shrink-0">
                        <span>معرفی</span>
                        <ArrowLeft className="h-3 w-3 transition-transform duration-200 group-hover:-translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 05. INTERACTIVE 3-CHAPTER STORY ("داستان شکل‌گیری بایونوا")   */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section aria-label="داستان شکل‌گیری بایونوا" className="space-y-8">
          <EditorialHeading
            title="داستان شکل‌گیری بایونوا"
            subtitle="از یک دغدغه دانشگاهی تا ساخت زیست‌بوم جامع آموزش سلامت و پژوهش"
          />

          <div className="grid gap-6 lg:grid-cols-12 items-stretch">
            {/* Chapter Selector Rail */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-2.5" role="tablist" aria-label="فصل‌های داستان بایونوا">
              {STORY_CHAPTERS.map((ch, idx) => {
                const selected = activeChapter === idx
                return (
                  <button
                    key={ch.no}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveChapter(idx)}
                    className={`w-full text-right rounded-2xl border p-4 sm:p-5 transition-all duration-200 ${
                      selected
                        ? 'border-primary bg-primary/5 dark:bg-primary/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-navy dark:text-white">
                        <span className="font-mono text-primary ml-2">{ch.no}.</span>
                        {ch.label}
                      </span>
                      <ArrowLeft
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          selected ? 'text-primary -translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {ch.title}
                    </p>
                  </button>
                )
              })}
            </div>

            {/* Active Chapter Reading Pane */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-6 sm:p-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-primary">
                    فصل {STORY_CHAPTERS[activeChapter].no} · {STORY_CHAPTERS[activeChapter].label}
                  </span>
                  <span className="tabular-nums">
                    {(activeChapter + 1).toLocaleString('fa-IR')} از ۳
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-navy dark:text-white leading-snug">
                  {STORY_CHAPTERS[activeChapter].title}
                </h3>

                <p className="text-sm sm:text-[15px] leading-8 text-slate-700 dark:text-slate-300 text-justify">
                  {STORY_CHAPTERS[activeChapter].body}
                </p>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {STORY_CHAPTERS[activeChapter].highlight}
                  </span>
                  <Link
                    to={STORY_CHAPTERS[activeChapter].linkTo}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary hover:underline whitespace-nowrap"
                  >
                    <span>{STORY_CHAPTERS[activeChapter].linkLabel}</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2">
                {STORY_CHAPTERS.map((ch, idx) => (
                  <button
                    key={ch.no}
                    type="button"
                    onClick={() => setActiveChapter(idx)}
                    aria-label={`فصل ${ch.label}`}
                    className={`h-1.5 rounded-full transition-colors ${
                      idx <= activeChapter
                        ? 'bg-primary'
                        : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 06. MISSION & VISION (INLINE EDITABLE DUAL PANELS)            */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section aria-label="ماموریت و چشم‌انداز" className="grid gap-6 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-navy p-7 sm:p-9 text-white border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-bold text-violet-300">
              <Target className="h-4 w-4" />
              <span>ماموریت بایونوا</span>
            </div>
            <h2 className="mt-3 text-xl sm:text-2xl font-black">چرا بایونوا وجود دارد؟</h2>
            <div className="mt-4 text-justify text-sm leading-8 text-white/90">
              <EditableText
                contentKey="about_mission"
                defaultValue={defaultSite.mission}
                multiline
                label="ماموریت بایونوا"
                as="p"
              />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-indigo-600 to-indigo-700 p-7 sm:p-9 text-white">
            <div className="flex items-center gap-2 text-xs font-bold text-white/85">
              <Award className="h-4 w-4" />
              <span>چشم‌انداز افق ۲۰۳۰</span>
            </div>
            <h2 className="mt-3 text-xl sm:text-2xl font-black">به کدام سمت حرکت می‌کنیم؟</h2>
            <div className="mt-4 text-justify text-sm leading-8 text-white/95">
              <EditableText
                contentKey="about_vision"
                defaultValue={defaultSite.vision}
                multiline
                label="چشم‌انداز بایونوا"
                as="p"
              />
            </div>
          </div>
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 07. CORE VALUES                                               */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section aria-label="ارزش‌های بنیادین بایونوا" className="space-y-7">
          <EditorialHeading
            title="ارزش‌های بنیادین بایونوا"
            subtitle="چهار ستون اصلی که در تمام دوره‌ها، مقالات و خدمات پژوهشی ما جاری است"
          />

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {defaultSite.values.map((v, i) => {
              const focused = activeValueIndex === i
              return (
                <button
                  key={v.title}
                  type="button"
                  onClick={() => setActiveValueIndex(i)}
                  onMouseEnter={() => setActiveValueIndex(i)}
                  className={`text-right rounded-2xl border p-6 transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    focused
                      ? 'border-primary bg-white dark:bg-slate-900 shadow-sm -translate-y-0.5'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-extrabold tabular-nums ${
                      focused ? 'text-primary' : 'text-slate-400'
                    }`}
                  >
                    {(i + 1).toString().padStart(2, '0')}.
                  </span>
                  <h3 className="mt-3 text-base font-extrabold text-navy dark:text-white">
                    {v.title}
                  </h3>
                  <p className="mt-2.5 text-justify text-xs leading-6 text-slate-600 dark:text-slate-400">
                    {v.text}
                  </p>
                </button>
              )
            })}
          </div>
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 08. COLLABORATION CTA                                         */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section className="rounded-3xl bg-navy p-7 sm:p-10 text-white border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold text-violet-300">همکاری علمی و مشاوره اختصاصی</p>
            <h3 className="text-xl sm:text-2xl font-black leading-snug">
              ایده پژوهشی، پیشنهاد همکاری یا پروژه تخصصی دارید؟
            </h3>
            <p className="text-xs sm:text-sm leading-7 text-white/75">
              تیم راهنمایی، دپارتمان‌های علمی و مرکز خدمات پژوهشی بایونوا آماده گفت‌وگو و ارزیابی مسیر همکاری با شما هستند.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button
              asChild
              className="bg-primary hover:bg-primary/90 text-white font-bold text-xs h-11 px-6 whitespace-nowrap"
            >
              <Link to="/contact">تماس با شورای علمی بایونوا</Link>
            </Button>
            <Link
              to="/archives"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-5 h-11 text-xs font-bold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Camera className="h-4 w-4" />
              <span>آرشیو رویدادها</span>
            </Link>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-5 h-11 text-xs font-bold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4" />
              <span>مرکز خدمات</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Interactive Team Member Profile Spotlight Modal */}
      <Dialog open={Boolean(activeMember)} onOpenChange={(open) => !open && setActiveMember(null)}>
        <DialogContent dir="rtl" className="sm:max-w-lg rounded-2xl p-6">
          {activeMember && (
            <div className="space-y-5">
              <DialogHeader className="text-right space-y-0">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                  <TeamAvatar
                    name={activeMember.name}
                    image={activeMember.imageUrl || activeMember.image}
                    size="xl"
                    focalPoint={activeMember.focalPoint}
                  />
                  <div className="min-w-0 flex-1 text-center sm:text-right space-y-1.5 pt-1">
                    <p className="text-xs font-bold text-primary">
                      {groupLabel(activeMember.group)}
                    </p>
                    <DialogTitle className="text-xl font-black text-navy dark:text-white">
                      {activeMember.name}
                    </DialogTitle>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {siteCopy(activeMember.role)}
                    </p>
                  </div>
                </div>
              </DialogHeader>

              {(activeMember.education || activeMember.city) && (
                <div className="flex flex-wrap items-center gap-4 border-y border-slate-100 dark:border-slate-800 py-3 text-xs text-slate-600 dark:text-slate-300">
                  {activeMember.education && (
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap className="h-4 w-4 text-primary shrink-0" />
                      <span>{activeMember.education}</span>
                    </span>
                  )}
                  {activeMember.city && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      <span>{activeMember.city}</span>
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">معرفی و سوابق</h4>
                <p className="text-sm leading-7 text-slate-700 dark:text-slate-200 whitespace-pre-line">
                  {activeMember.bio
                    ? siteCopy(activeMember.bio)
                    : 'عضو فعال تیم علمی و اجرایی بایونوا در پیشبرد برنامه‌های آموزشی، پژوهشی و مشاوره‌ای.'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  بخش‌های همکاری:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {chartGroupsFor(activeMember)
                      .map((g) => CHART_GROUPS[g])
                      .join(' · ')}
                  </strong>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveMember(null)}
                  className="text-xs font-bold"
                >
                  بستن
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Fullscreen Cinema Lightbox for About Gallery Strip */}
      <ArchiveMediaLightbox
        items={lightboxEntries}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </div>
  )
}
