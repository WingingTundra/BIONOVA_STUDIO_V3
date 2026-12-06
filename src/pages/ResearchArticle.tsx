import {ResearchCover} from '@/components/ResearchCover'
import {researchAuthor, referenceUrl, researchKeywords, keywordKey} from '@/lib/researchEditorial'
import {calculateResearchArticleReadTime} from '@/lib/readTime'
import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ExternalLink,
  Clock,
  Calendar,
  ShieldCheck,
  BookOpen,
  Share2,
  Trash2,
  Edit,
  CheckCircle2,
  FileText,
  UserCheck
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { formatPersianDate } from '@/lib/persianDate'
import { research } from '@/data/research'
import { toast } from 'sonner'

export default function ResearchArticle() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [article, setArticle] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const isStaff = user?.role === 'superadmin' || user?.role === 'admin' || user?.isStaff

  useEffect(() => {
    const fetchArticle = async () => {
      setLoading(true)
      try {
        const res = await apiFetch(`/api/research/articles/${id}`)
        if (res.ok) {
          const data = await res.json()
          setArticle(data)
          setLoading(false)
          return
        }
      } catch {
        // quiet fallback
      }

      setLoading(false)
    }

    fetchArticle()
  }, [id])

  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleDelete = async () => {
    try {
      const res = await apiFetch(`/api/research/articles/${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('مقاله با موفقیت حذف گردید.')
        navigate('/research')
      } else {
        toast.error('خطا در حذف مقاله')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setConfirmDelete(false)
    }
  }

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href)
    toast.success('لینک مقاله در کلیپ‌بورد کپی شد.')
  }

  if (loading) {
    return (
      <div className="container-x py-24 text-center text-xs text-slate-400" dir="rtl">
        در حال بارگذاری مقاله پژوهشی...
      </div>
    )
  }

  if (!article) {
    return (
      <div className="container-x py-24 text-center" dir="rtl">
        <p className="text-base font-bold text-navy dark:text-white">این مقاله در سامانه یافت نشد.</p>
        <Link className="mt-4 inline-block text-xs font-bold text-primary hover:underline" to="/research">
          بازگشت به فهرست مقالات ریسرچ الرت
        </Link>
      </div>
    )
  }

  const author = researchAuthor(article, user)
  const formattedDate = article.publishedAt
    ? formatPersianDate(article.publishedAt)
    : formatPersianDate(article.createdAt)

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/40 dark:bg-slate-950 transition-colors">
      <PageHeader
        no="03"
        titleEn="Research Alert · Scientific Digest"
        title="ریسرچ الرت بایونوا"
        description="متن کامل، تحلیل روش‌شناسی، استنادها و ارزیابی نقادانه مقاله."
      />

      <article className="container-x max-w-4xl py-10">
        {/* Navigation Breadcrumb & Staff Controls */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <Link
            to="/research"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-primary transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت به تمامی مقالات ریسرچ الرت</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="gap-1.5 text-xs font-bold rounded-xl dark:bg-slate-900"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>اشتراک‌گذاری</span>
            </Button>

            {isStaff && (
              confirmDelete ? (
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 dark:border-rose-900/50 dark:bg-rose-950/30">
                  <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">حذف شود؟</span>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleDelete}
                    className="h-7 px-2.5 text-[11px] font-bold rounded-lg"
                  >
                    بله، حذف
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(false)}
                    className="h-7 px-2 text-[11px] font-bold rounded-lg"
                  >
                    انصراف
                  </Button>
                </div>
              ) : (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmDelete(true)}
                  className="gap-1.5 text-xs font-bold rounded-xl"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف مقاله</span>
                </Button>
              )
            )}
          </div>
        </div>

        {/* Editorial Standards Metadata Header (Mayo Clinic / Medscape style) */}
        <header className="mb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-primary/10 px-3 py-1 font-bold text-primary dark:bg-primary/20">
              {researchKeywords(article.tags)[0] || 'ریسرچ الرت'}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">{formattedDate}</span>
            <span className="text-slate-400">·</span>
            <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              {calculateResearchArticleReadTime(article).toLocaleString('fa-IR')} دقیقه زمان تقریبی مطالعه
            </span>
            <span className="text-slate-400">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
              <ShieldCheck className="h-3.5 w-3.5" />
              داوری‌شده توسط شورای علمی
            </span>
          </div>

          <div className="flex flex-wrap gap-2">{researchKeywords(article.tags).map(tag=><Link key={keywordKey(tag)} to={`/research?keyword=${encodeURIComponent(tag)}`} className="rounded-full bg-primary/5 px-3 py-1 text-xs font-bold text-primary">{tag}</Link>)}</div>
          {/* Main Headline */}
          <h1 className="text-2xl sm:text-4xl font-black text-navy dark:text-white leading-[1.35]">
            {article.title}
          </h1>

          {/* Subtitle / Key Hook */}
          {article.subtitle && (
            <p className="text-base sm:text-lg font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
              {article.subtitle}
            </p>
          )}

          {/* Author & Publisher Attribution Box */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs mt-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700">
                  {author.avatar ? (
                    <img
                      src={author.avatar}
                      alt={author.name}
                      className="h-full w-full object-cover object-center"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-bold text-primary">
                      {author.name?.charAt(0) || 'ن'}
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/about?member=${encodeURIComponent(author.name)}#team-directory`}
                      className="text-sm font-black text-navy dark:text-white hover:text-primary transition-colors"
                    >
                      {author.name}
                    </Link>
                    <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                      نویسنده و پژوهشگر
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {author.title}
                  </p>
                </div>
              </div>

              <div className="text-xs sm:text-left border-t sm:border-t-0 sm:border-r border-slate-100 dark:border-slate-800 pt-2 sm:pt-0 sm:pr-4">
                <p className="font-bold text-navy dark:text-white">
                  {article.publisherName || 'شورای علمی و پژوهشی بایونوا'}
                </p>
                <p className="text-[11px] text-slate-400 font-latin">BioNOVA Editorial Board & Peer Review</p>
              </div>
            </div>
          </div>
        </header>

        {/* 16:9 Featured Cover Image with Caption */}
        {article.coverImage && (
          <figure className="mb-10 space-y-2">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-sm">
              <ResearchCover src={article.coverImage} alt={article.title} className="h-full w-full"/>
            </div>
            {article.imageCaption && (
              <figcaption className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                {article.imageCaption}
              </figcaption>
            )}
          </figure>
        )}

        {/* Abstract & Key Takeaways Highlight Box */}
        <section className="mb-10 rounded-2xl border-2 border-primary/20 bg-primary/5 p-6 dark:border-primary/30 dark:bg-primary/10">
          <div className="flex items-center gap-2 text-primary font-black text-sm mb-3">
            <BookOpen className="h-4 w-4" />
            <span>چکیده اجرایی و نکات کلیدی (Abstract & Key Takeaways)</span>
          </div>
          <p className="text-sm font-semibold leading-relaxed text-slate-800 dark:text-slate-200 text-justify">
            {article.summary}
          </p>
        </section>

        {/* Article Full Body */}
        {article.content && (
          <section className="prose prose-slate dark:prose-invert max-w-none mb-12">
            <div className="text-base leading-9 text-slate-700 dark:text-slate-300 text-justify space-y-6">
              {article.content.split(/\n\s*\n/).filter(Boolean).map((paragraph: string, index: number) => (
                <p key={index} className="whitespace-pre-line break-words">{paragraph}</p>
              ))}
            </div>
          </section>
        )}

        {article.fileUrl&&<a className="block border rounded-xl p-4 mb-6 text-primary" href={article.fileUrl} target="_blank" rel="noreferrer">دریافت فایل PDF مقاله</a>}{/* Citations & References Section (Numbered, Clean) */}
        {article.references && article.references.length > 0 && (
          <section className="mb-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
            <div className="flex items-center gap-2 text-navy dark:text-white font-extrabold text-sm mb-4">
              <FileText className="h-4 w-4 text-primary" />
              <span>منابع، ارجاعات و استنادهای علمی (References & Citations)</span>
            </div>

            <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400 font-mono list-decimal list-inside">
              {article.references.map((ref: any, idx: number) => (
                <li key={ref.id || idx} className="leading-relaxed">
                  <span className="font-sans ms-1">{ref.text}</span>
                  {referenceUrl(ref.url) && (
                    <a
                      href={referenceUrl(ref.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 ms-2 font-bold text-primary hover:underline"
                    >
                      <span>مشاهده در ژورنال</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Source / DOI Link if present */}
        {referenceUrl(article.doiOrUrl) && (
          <div className="mb-12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <div>
              <span className="font-bold text-navy dark:text-white block">منبع مرجع ژورنال بین‌المللی:</span>
              <code className="text-indigo-700 dark:text-indigo-300 font-mono break-all mt-0.5 block">
                {article.doiOrUrl}
              </code>
            </div>
            <Button asChild size="sm" className="shrink-0 text-xs font-bold gap-1 bg-indigo-600 text-white hover:bg-indigo-700">
              <a href={referenceUrl(article.doiOrUrl)} target="_blank" rel="noreferrer">
                <span>مشاهده مقاله اصلی</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        )}

        {/* Editorial Disclaimer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 pt-6 text-[11px] text-slate-400 leading-relaxed text-justify">
          <p>
            <b>سلب مسئولیت و اصول تحریریه:</b> محتوای ریسرچ الرت بایونوا صرفاً با هدف آموزش تخصصی و ارتقای سواد پژوهشی جامعه سلامت منتشر می‌گردد. تصمیم‌گیری‌های بالینی و درمانی باید همواره بر اساس راهنماهای بالینی معتبر (Clinical Guidelines) و صلاحدید پزشک معالج صورت گیرد.
          </p>
        </footer>
      </article>
    </div>
  )
}
