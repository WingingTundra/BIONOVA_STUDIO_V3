import { ClinicalLibrary } from '@/components/ClinicalLibrary'
import { PublicationShowcase } from '@/components/PublicationShowcase'
import { HomeExperience } from '@/components/HomeExperience'
import { CourseCard } from '@/components/CourseCard'
import { podcastDuration, persianDateLabel } from '@/lib/mediaPresentation'
import { apiFetch, apiJson } from '@/lib/api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mic, FileText, Clock, Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SectionHeading } from '@/components/SectionHeading'
import { useContent } from '@/context/ContentContext'
import { useSiteContent } from '@/context/SiteContentContext'
import { episodes } from '@/data/podcasts'
import { validateEmail } from '@/lib/auth'

export default function Home() {
  const { content } = useContent()
  const { getContent } = useSiteContent()
  const site: any = content.site
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [lead, setLead] = useState({ name: '', phone: '', goal: '' })
  const [verifiedReviews, setVerifiedReviews] = useState<any[]>([])

  useEffect(() => {
    let active = true
    apiFetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (!active || !Array.isArray(list)) return
        const approved = list
          .filter(
            (r: any) =>
              r.status === 'approved' &&
              String(r.comment || r.additionalFeedback || '').trim().length >= 8
          )
          .slice(0, 3)
        setVerifiedReviews(approved)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const latestEpisode: any =
    content.media.find((item) => item.type === 'podcast' && item.published) ||
    episodes[0]

  const homeNews =
    content.researchArticles && content.researchArticles.length > 0
      ? content.researchArticles.filter((a: any) => a.status === 'published').slice(0, 3)
      : content.media.filter((item: any) => item.type === 'news' && item.published).slice(0, 3)

  const missionText = getContent(
    'about_mission',
    site?.about?.mission ||
      site?.mission ||
      'ارتقای سطح علمی و پژوهشی دانشجویان علوم پزشکی از طریق آموزش‌های مهارت‌محور، راهنمایی تخصصی و دسترسی به منابع استاندارد جهانی.'
  )
  const visionText = getContent(
    'about_vision',
    site?.about?.vision ||
      site?.vision ||
      'تبدیل شدن به مرجع اول آموزش‌های پژوهشی و توانمندسازی دانشگاهی در حوزه‌ی علوم پزشکی و سلامت در سطح کشور و منطقه.'
  )

  return (
    <div className="nova-home">
      <HomeExperience />
      <div className="container-x"><ClinicalLibrary compact /></div>
      <PublicationShowcase />

      {/* ───────── About strip ───────── */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-secondary/60 dark:bg-slate-900/40">
        <div className="container-x grid gap-12 py-20 lg:grid-cols-[1fr_1.4fr]">
          <SectionHeading
            kicker="Identity"
            title={getContent('home_identity_title', 'هویت و رسالت بایونوا')}
          />
          <div className="grid gap-8 sm:grid-cols-2">
            <div className="border-t-4 border-primary pt-4">
              <h3 className="mb-2 text-lg font-bold text-navy dark:text-white">ماموریت ما</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{missionText}</p>
            </div>
            <div className="border-t-4 border-navy dark:border-primary pt-4">
              <h3 className="mb-2 text-lg font-bold text-navy dark:text-white">چشم‌انداز</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{visionText}</p>
              <Link to="/about" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary">
                آشنایی بیشتر با تیم ما <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Research + Podcast ───────── */}
      <section className="container-x grid gap-14 py-20 md:py-28 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="mb-8 flex items-end justify-between">
            <SectionHeading
              kicker="Research Alert"
              title={getContent('home_research_title', 'ریسرچ‌الرت؛ تازه‌های پژوهش پزشکی')}
            />
            <Link to="/research" className="hidden text-sm font-bold text-primary sm:block">
              مشاهده آرشیو پژوهشی
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {homeNews.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                <p className="text-sm text-muted-foreground">هنوز خبر پژوهشی منتشر نشده است.</p>
                <Link to="/research" className="text-sm font-bold text-primary">
                  مشاهده صفحه ریسرچ الرت
                </Link>
              </div>
            ) : (
              homeNews.slice(0, 3).map((r: any) => (
                <Link to={`/research/${r.id}`} key={r.id} className="group block py-6">
                  <div className="mb-2 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="bg-accent px-2 py-0.5 font-semibold text-accent-foreground">
                      {r.category || 'پژوهش بالینی'}
                    </span>
                    <span>{r.createdAt ? new Date(r.createdAt).toLocaleDateString('fa-IR') : '۱۴۰۳/۰۸/۰۱'}</span>
                  </div>
                  <h3 className="text-lg font-bold text-navy dark:text-white group-hover:text-primary transition-colors">
                    {r.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{r.description || r.summary}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        {content.media.some((item) => item.type === 'podcast' && item.published) && (
          <aside className="bg-navy dark:bg-slate-900 border border-transparent dark:border-slate-800 p-8 text-white rounded-2xl">
            <p className="font-latin mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-violet-300">
              <Mic className="h-4 w-4" /> Bionova Podcast
            </p>
            <p className="text-sm text-white/60">
              قسمت {(latestEpisode?.episodeNumber || latestEpisode?.no || 1).toLocaleString('fa-IR')}
            </p>
            <h3 className="mt-1 text-2xl font-bold leading-snug">{latestEpisode?.title}</h3>
            <p className="mt-3 text-sm text-white/70">{latestEpisode?.description}</p>
            <div className="mt-6 flex items-center gap-4 text-xs text-white/60">
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> {podcastDuration(latestEpisode) || 'مدت ثبت نشده'}
              </span>
              <span>{persianDateLabel(latestEpisode?.createdAt)}</span>
            </div>
            <Button asChild className="mt-8 w-full font-bold">
              <Link to="/podcasts">شنیدن همه قسمت‌ها</Link>
            </Button>
          </aside>
        )}
      </section>

      {/* ───────── Courses ───────── */}
      {content.courses.length > 0 && (
        <section className="bg-navy dark:bg-slate-950 text-white border-y border-slate-800">
          <div className="container-x py-20 md:py-28">
            <div className="mb-12 flex items-end justify-between">
              <SectionHeading
                kicker="Academy & Bootcamps"
                title={getContent('home_courses_title', 'دوره‌های فشرده و دوره‌های تخصصی')}
                light
              />
              <Link to="/courses" className="hidden text-sm font-bold text-violet-300 sm:block">
                مشاهده همه دوره‌ها
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {content.courses.slice(0, 4).map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───────── NovaNotes preview ───────── */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="container-x py-16 md:py-24">
          <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              kicker="NovaNotes"
              title={getContent('home_notes_title', 'نوانوت؛ جزوات و خلاصه‌درس‌های هوشمند')}
              description={getContent(
                'home_notes_desc',
                'جزوه‌های ساختاریافته، نقشه‌های ذهنی و یادداشت‌های بالینی دسته‌بندی‌شده بر پایه موضوع و فصل برای مطالعه سریع و عمیق.'
              )}
            />
            <Link
              to="/novanotes"
              className="inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0 rounded-xl border border-primary/25 bg-primary/10 px-4 py-2.5 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
            >
              <span>ورود به اتاق مطالعه نوانوت‌ها</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>

          {content.notes.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {content.notes.slice(0, 3).map((n) => (
                <Link
                  key={n.id}
                  to="/novanotes"
                  className="group flex gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-5 transition-all hover:border-primary hover:bg-white dark:hover:bg-slate-900/90"
                >
                  <div className="flex h-24 w-20 shrink-0 flex-col items-center justify-center rounded-xl bg-navy dark:bg-slate-800 text-violet-300 border border-white/10">
                    <FileText className="h-7 w-7" />
                    <span className="mt-1.5 font-latin text-[9px] tracking-widest text-white/60">NOTES</span>
                  </div>
                  <div className="min-w-0 flex flex-1 flex-col justify-between">
                    <div>
                      <p className="text-xs font-bold text-primary truncate">{n.subject || 'یادداشت آموزشی'}</p>
                      <h3 className="mt-1 text-base font-extrabold text-navy dark:text-white group-hover:text-primary transition-colors line-clamp-2">
                        {n.title}
                      </h3>
                    </div>
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {n.pages ? `${n.pages.toLocaleString('fa-IR')} صفحه` : 'فایل مطالعه'}
                      {n.level ? ` · ${n.level}` : ''}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr] items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 p-5 sm:p-8">
              <div className="flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-bold text-primary">اتاق مطالعه دیجیتال بایونوا</p>
                  <h3 className="text-lg sm:text-2xl font-extrabold text-navy dark:text-white leading-snug">
                    {getContent(
                      'home_notes_spotlight_title',
                      'از پراکندگی جزوات، به یادگیری منظم و مرجع‌محور'
                    )}
                  </h3>
                  <p className="text-sm leading-7 text-slate-600 dark:text-slate-300 max-w-xl">
                    {getContent(
                      'home_notes_spotlight_desc',
                      'مجموعه‌ای یکپارچه از خلاصه‌درس‌های بالینی، جزوات دوره‌های پژوهشی و نقشه‌های مفهومی که توسط شورای علمی بایونوا تدوین و به‌روزرسانی می‌شوند.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <span>دسته‌بندی موضوعی و فصلی</span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span>مناسب مرور سریع پیش از آزمون</span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span>قابل دریافت با فرمت PDF</span>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-primary">قفسه منابع آموزشی</p>
                    <p className="text-sm font-extrabold text-navy dark:text-white">کتابخانه دیجیتال نوانوت</p>
                    <p className="text-xs leading-6 text-slate-500 dark:text-slate-400">
                      منابع منتشرشده تیم علمی به محض انتشار در قفسه مطالعه قرار می‌گیرند.
                    </p>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                </div>

                <Button asChild className="mt-6 w-full font-bold">
                  <Link to="/novanotes" className="inline-flex items-center justify-center gap-2">
                    <span>مشاهده کتابخانه نوانوت</span>
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ───────── Real Verified Participant Reviews (only rendered when real approved data exists) ───────── */}
      {verifiedReviews.length > 0 && (
        <section className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="container-x py-16 md:py-20 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <SectionHeading
                kicker="Verified Voices"
                title="تجربه شرکت‌کنندگان واقعی در دوره‌ها و کارگاه‌ها"
              />
              <Link to="/courses" className="text-xs font-bold text-primary hover:underline">
                مشاهده دوره‌ها و کارگاه‌ها
              </Link>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {verifiedReviews.map((rev: any) => {
                const score = Number(rev.rating || rev.professorRating || 5)
                return (
                  <article
                    key={rev.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {score.toLocaleString('fa-IR')} از ۵
                        </span>
                        {rev.eventTitle && (
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                            {rev.eventTitle}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm leading-7 text-slate-700 dark:text-slate-200">
                        «{rev.comment || rev.additionalFeedback}»
                      </p>
                    </div>
                    <p className="border-t border-slate-100 dark:border-slate-800 pt-3 text-xs font-bold text-navy dark:text-slate-300">
                      {rev.userName || 'شرکت‌کننده دوره'}
                    </p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* ───────── Lead capture ───────── */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-accent dark:bg-slate-900/60">
        <div className="container-x grid gap-10 py-14 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="font-latin text-xs font-bold uppercase tracking-[0.2em] text-primary">
              START YOUR RESEARCH JOURNEY
            </p>
            <h2 className="mt-2 text-2xl font-bold text-navy dark:text-white md:text-3xl">
              {getContent('home_lead_title', 'مشاوره و نقشه راه اختصاصی شما در بایونوا')}
            </h2>
            <p className="mt-2 text-muted-foreground leading-7">
              {getContent(
                'home_lead_desc',
                'اگر نمی‌دانید از کدام دوره یا مهارت پژوهشی شروع کنید، اطلاعات خود را ثبت کنید تا تیم بایونوا بهترین مسیر را به شما پیشنهاد دهد.'
              )}
            </p>
          </div>
          <form
            className="grid gap-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:grid-cols-2 rounded-xl"
            onSubmit={async (event) => {
              event.preventDefault()
              if (submitting) return
              if (!lead.name.trim() || !validateEmail(email.trim()) || !lead.phone.trim())
                return toast.error('نام، ایمیل معتبر و موبایل را کامل کنید.')
              setSubmitting(true)
              try {
                await apiJson('/api/contact/messages', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    subject: 'درخواست مشاوره صفحه نخست',
                    message: lead.goal || 'درخواست تماس برای مشاوره',
                    ...lead,
                    email: email.trim().toLowerCase(),
                    source: 'landing-home',
                    createdAt: new Date().toISOString(),
                  }),
                })
                toast.success('اطلاعات شما ثبت شد؛ به‌زودی با شما تماس می‌گیریم.')
                setLead({ name: '', phone: '', goal: '' })
                setEmail('')
              } catch (error) {
                toast.error(error instanceof Error ? error.message : 'ثبت درخواست انجام نشد.')
              } finally {
                setSubmitting(false)
              }
            }}
          >
            <Input
              aria-label="نام و نام خانوادگی"
              maxLength={120}
              autoComplete="name"
              placeholder="نام و نام خانوادگی"
              value={lead.name}
              onChange={(e) => setLead({ ...lead, name: e.target.value })}
              required
            />
            <Input
              dir="ltr"
              type="email"
              aria-label="ایمیل"
              maxLength={254}
              autoComplete="email"
              placeholder="ایمیل (مثلاً user@gmail.com)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              dir="rtl"
              inputMode="tel"
              aria-label="شماره موبایل"
              maxLength={32}
              autoComplete="tel"
              placeholder="شماره موبایل"
              value={lead.phone}
              onChange={(e) => setLead({ ...lead, phone: e.target.value })}
              required
            />
            <Input
              aria-label="هدف آموزشی یا پژوهشی شما"
              maxLength={2000}
              placeholder="هدف شما (مثلاً نگارش مقاله، یادگیری آمار...)"
              value={lead.goal}
              onChange={(e) => setLead({ ...lead, goal: e.target.value })}
            />
            <Button type="submit" disabled={submitting} className="font-bold sm:col-span-2">
              {submitting ? 'در حال ثبت درخواست…' : getContent('home_lead_cta', 'دریافت مشاوره و مسیر پیشنهادی')}
            </Button>
            <p className="text-[11px] text-muted-foreground sm:col-span-2">
              اطلاعات شما نزد بایونوا محفوظ است و تنها برای راهنمایی آموزشی و پژوهشی استفاده می‌شود.
            </p>
          </form>
        </div>
      </section>
    </div>
  )
}
