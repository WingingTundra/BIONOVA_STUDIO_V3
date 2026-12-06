import {
  Headphones,
  Play,
  ArrowRight,
  Search,
  AudioLines,
  Share2,
  MessageSquare,
  Trash2,
  Send,
  Clock,
  Mic,
} from 'lucide-react'
import { podcastDuration } from '@/lib/mediaPresentation'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { useContent } from '@/context/ContentContext'
import { useAuth } from '@/context/AuthContext'
import { apiJson } from '@/lib/api'
import { toast } from 'sonner'

function Episode({ episode: e }: { episode: any }) {
  const audio = useRef<HTMLAudioElement>(null)
  const { user } = useAuth()
  const [speed, setSpeed] = useState(1)
  const [comments, setComments] = useState<any[]>([])
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = () =>
    apiJson(`/api/podcasts/${e.id}/comments`)
      .then(setComments)
      .catch((err) => setError(err.message))

  useEffect(() => {
    if (open) load()
  }, [open, e.id])

  const handleShare = async () => {
    const url =
      location.origin +
      '/podcasts?kind=' +
      encodeURIComponent(e.podcastKind || 'research') +
      '&season=' +
      encodeURIComponent(e.season || 'فصل اول') +
      '&episode=' +
      encodeURIComponent(e.id)
    try {
      if (navigator.share) {
        await navigator.share({ title: e.title, url })
      } else {
        await navigator.clipboard.writeText(url)
        toast.success('لینک قسمت پادکست کپی شد.')
      }
    } catch {
      // user cancelled share sheet
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      await apiJson(`/api/podcasts/comments/${commentId}`, { method: 'DELETE' })
      setConfirmDeleteId(null)
      toast.success('دیدگاه حذف شد.')
      load()
    } catch (err: any) {
      toast.error(err.message || 'حذف دیدگاه انجام نشد.')
    }
  }

  const handleAddComment = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!text.trim()) return
    setSubmitting(true)
    try {
      await apiJson(`/api/podcasts/${e.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim() }),
      })
      setText('')
      setError('')
      toast.success('دیدگاه شما ثبت شد.')
      load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <article
      id={'episode-' + e.id}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 bg-white dark:bg-slate-900 shadow-sm space-y-6"
    >
      <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
        {e.coverUrl ? (
          <img
            src={e.coverUrl}
            alt={e.title}
            className="w-28 h-28 rounded-2xl object-cover border border-slate-200 dark:border-slate-800 shrink-0"
          />
        ) : (
          <div className="w-28 h-28 rounded-2xl bg-navy text-violet-300 flex items-center justify-center shrink-0">
            <Headphones className="h-10 w-10" />
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-primary">
            <span>قسمت {Number(e.episodeNumber || 1).toLocaleString('fa-IR')}</span>
            <span>·</span>
            <span>{e.season || 'فصل اول'}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-navy dark:text-white leading-snug">
            {e.title}
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5 text-primary" />
              گوینده: {e.presenter || 'تیم بایونوا'}
            </span>
            {podcastDuration(e) && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary" />
                مدت: {podcastDuration(e)}
              </span>
            )}
          </div>
        </div>
      </div>

      {e.description && (
        <p className="text-sm leading-8 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
          {e.description}
        </p>
      )}

      {e.audioUrl && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4">
          <audio
            controls
            preload="metadata"
            ref={audio}
            src={e.audioUrl}
            className="w-full"
            onLoadedMetadata={() => {
              if (audio.current) audio.current.playbackRate = speed
            }}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center pt-1">
        <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <span>سرعت پخش:</span>
          <select
            aria-label="سرعت پخش"
            value={speed}
            onChange={(ev) => {
              const rate = Number(ev.target.value)
              setSpeed(rate)
              if (audio.current) audio.current.playbackRate = rate
            }}
            className="bg-transparent font-mono text-primary focus:outline-none"
          >
            {[0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>

        <Button type="button" variant="outline" size="sm" onClick={handleShare} className="gap-1.5 font-bold text-xs">
          <Share2 className="h-3.5 w-3.5" />
          اشتراک‌گذاری
        </Button>

        <Button
          type="button"
          variant={open ? 'default' : 'outline'}
          size="sm"
          onClick={() => setOpen(!open)}
          className="gap-1.5 font-bold text-xs"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          دیدگاه‌ها {comments.length > 0 ? `(${comments.length.toLocaleString('fa-IR')})` : ''}
        </Button>
      </div>

      {open && (
        <section className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
          <h3 className="text-sm font-bold text-navy dark:text-white">دیدگاه شنوندگان</h3>

          {comments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              هنوز دیدگاهی برای این قسمت ثبت نشده است. اولین نفر باشید!
            </p>
          ) : (
            <div className="space-y-3">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs font-bold text-navy dark:text-white">{c.author}</strong>
                    {['admin', 'superadmin'].includes(user?.role || '') &&
                      (confirmDeleteId === c.id ? (
                        <div className="inline-flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            className="font-bold text-rose-600 hover:underline"
                          >
                            تأیید حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-slate-500 hover:underline"
                          >
                            انصراف
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
                        >
                          <Trash2 className="h-3 w-3" />
                          حذف
                        </button>
                      ))}
                  </div>
                  <p className="text-xs sm:text-sm leading-7 text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                    {c.text}
                  </p>
                </div>
              ))}
            </div>
          )}

          {user ? (
            <form onSubmit={handleAddComment} className="space-y-3">
              <textarea
                aria-label="دیدگاه پادکست"
                required
                rows={3}
                maxLength={2000}
                placeholder="نظر یا پرسش خود را درباره این قسمت بنویسید..."
                value={text}
                onChange={(ev) => setText(ev.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm focus:border-primary focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={submitting} className="gap-1.5 font-bold">
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'در حال ثبت…' : 'ثبت دیدگاه'}
              </Button>
            </form>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              برای ثبت دیدگاه ابتدا{' '}
              <Link to="/login" className="font-bold text-primary hover:underline">
                وارد حساب کاربری
              </Link>{' '}
              شوید.
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs text-rose-600 font-semibold">
              {error}
            </p>
          )}
        </section>
      )}
    </article>
  )
}

export default function Podcasts() {
  const { content } = useContent()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const kind = params.get('kind') || ''
  const season = params.get('season') || ''
  const id = params.get('episode') || ''
  const all = content.media.filter((m: any) => m.type === 'podcast' && m.published) as any[]
  const seasons = [
    ...new Set(
      all
        .filter((e) => !kind || (e.podcastKind || 'research') === kind)
        .map((e) => e.season || 'فصل اول')
    ),
  ]
  const items = all
    .filter(
      (e) =>
        (!kind || (e.podcastKind || 'research') === kind) &&
        (!season || (e.season || 'فصل اول') === season) &&
        (e.title + ' ' + (e.description || '')).toLowerCase().includes(query.toLowerCase())
    )
    .sort((a, b) => Number(b.episodeNumber || 1) - Number(a.episodeNumber || 1))
  const active = all.find((e) => e.id === id)

  return (
    <>
      <PageHeader
        no="03"
        title="صدای دانش، همراه شما"
        titleEn="Bionova Audio Library"
        description="روایت‌های آموزشی و پژوهشی برای لحظه‌هایی که می‌خواهید بشنوید، فکر کنید و بیشتر یاد بگیرید."
      />
      <div className="container-x library-page" dir="rtl">
        <div className="audio-editorial">
          <div>
            <p className="library-kicker">LISTEN / LEARN / REFLECT</p>
            <Headphones size={44} strokeWidth={1} />
            <h2>
              یک مکث.
              <br />
              یک ایدهٔ تازه.
            </h2>
            <p>پادکست‌های بایونوا؛ از آموزش کاربردی تا مرور پژوهش‌های علوم پزشکی.</p>
          </div>
          <div className="audio-wave" aria-hidden="true">
            {Array.from({ length: 35 }, (_, i) => (
              <i key={i} style={{ height: `${15 + Math.sin(i * 1.7) ** 2 * 70}%` }} />
            ))}
          </div>
        </div>
        <div className="library-toolbar">
          <nav aria-label="نوع پادکست">
            {[
              ['', 'همه قسمت‌ها'],
              ['educational', 'آموزشی'],
              ['research', 'پژوهشی'],
            ].map(([key, label]) => (
              <button
                key={key}
                aria-pressed={kind === key}
                onClick={() => setParams(key ? { kind: key } : {})}
              >
                {label}
              </button>
            ))}
          </nav>
          <label className="library-search">
            <Search size={17} />
            <input
              aria-label="جستجوی پادکست"
              placeholder="نام قسمت یا موضوع…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="انتخاب فصل پادکست"
            value={season}
            onChange={(e) =>
              setParams({
                ...(kind ? { kind } : {}),
                ...(e.target.value ? { season: e.target.value } : {}),
              })
            }
          >
            <option value="">همه فصل‌ها</option>
            {seasons.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        {id ? (
          <>
            <button className="library-back" onClick={() => setParams(kind ? { kind } : {})}>
              <ArrowRight size={16} />
              بازگشت به کتابخانهٔ صوتی
            </button>
            {active ? (
              <Episode key={active.id} episode={active} />
            ) : (
              <p className="library-empty">این قسمت در دسترس نیست.</p>
            )}
          </>
        ) : (
          <>
            <div className="library-section-label">
              <h2>برای شنیدن و اندیشیدن</h2>
              <span>{items.length.toLocaleString('fa-IR')} قسمت</span>
            </div>
            <div className="podcast-grid">
              {items.map((e) => (
                <article key={e.id} className="podcast-card">
                  <div className="podcast-cover">
                    {e.coverUrl ? (
                      <img src={e.coverUrl} alt={e.title} loading="lazy" />
                    ) : (
                      <>
                        <AudioLines size={70} strokeWidth={0.7} />
                        <span dir="ltr">BIONOVA / AUDIO</span>
                      </>
                    )}
                    <span className="podcast-number">
                      {String(e.episodeNumber || 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="podcast-content">
                    <p className="library-kicker">
                      {e.season || 'فصل اول'} ·{' '}
                      {(e.podcastKind || 'research') === 'research' ? 'پژوهشی' : 'آموزشی'}
                    </p>
                    <h3>{e.title}</h3>
                    <p>{e.description}</p>
                    <div className="podcast-card-foot">
                      <small>
                        {e.presenter || 'تیم بایونوا'}
                        {podcastDuration(e) ? ' · ' + podcastDuration(e) : ''}
                      </small>
                      <button
                        aria-label={'شنیدن ' + e.title}
                        onClick={() => {
                          setParams({
                            kind: e.podcastKind || 'research',
                            season: e.season || 'فصل اول',
                            episode: e.id,
                          })
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                      >
                        <Play size={16} />
                        شنیدن
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {!items.length && (
              <div className="library-empty">
                <Headphones size={35} />
                <h3>{all.length ? 'قسمتی با این جستجو پیدا نشد.' : 'کتابخانهٔ صوتی در حال آماده‌سازی است.'}</h3>
                <p>
                  {all.length
                    ? 'جستجو یا فیلترها را تغییر دهید.'
                    : 'قسمت‌های منتشرشدهٔ آموزشی و پژوهشی در این بخش نمایش داده می‌شوند.'}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
