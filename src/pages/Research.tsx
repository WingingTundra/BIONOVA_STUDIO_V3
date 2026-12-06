import {ResearchCover, validateResearchCoverFile, researchCoverUrlError} from '@/components/ResearchCover'
import {countResearchWords, parseResearchReferences, researchEditorialError, researchAuthor, researchKeywords, researchKeywordError, researchKeywordFacets, keywordKey} from '@/lib/researchEditorial'
import {calculateResearchArticleReadTime} from '@/lib/readTime'
import {AssetUpload} from '@/components/AssetUpload'
import { apiFetch } from '@/lib/api'
import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search,
  BookOpen,
  Clock,
  User,
  ShieldCheck,
  Plus,
  Filter,
  CheckCircle2,
  Calendar,
  ExternalLink,
  ChevronLeft,
  FileText,
  AlertCircle,
  Eye,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAuth } from '@/context/AuthContext'
import { formatPersianDate } from '@/lib/persianDate'
import { toast } from 'sonner'

export interface ResearchArticleItem {
  id: string
  title: string
  subtitle?: string
  summary: string
  content?: string
  category: string
  tags?: string[]
  coverImage?: string
  imageCaption?: string
  authorName: string
  authorTitle?: string
  authorAvatar?: string
  publisherName?: string
  references?: Array<{ id: string; text: string; url?: string }>
  status: 'draft' | 'pending_review' | 'published' | 'archived'
  readTimeMinutes: number
  doiOrUrl?: string
  createdAt: string
  publishedAt?: string
  reviewedBy?: string
  reviewNotes?: string
}

export default function Research() {
  const { user } = useAuth()
  const [articles, setArticles] = useState<ResearchArticleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchParams,setSearchParams] = useSearchParams()
  const selectedKeyword = keywordKey(searchParams.get('keyword') || '')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'published' | 'pending'>('published')

  // Article Composition & Submission Modal
  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [composeForm, setComposeForm] = useState({
    title: '',
    subtitle: '',
    summary: '',
    content: '',
    category: '',
    keywordsText: '',
    coverImage: '',
    imageCaption: '',
    authorName: user?.name || '',
    authorTitle: user?.title || '',
    authorAvatar: user?.avatarUrl || '',
    publisherName: 'شورای علمی و پژوهشی بایونوا (BioNOVA Research Council)',
    doiOrUrl: '',
    referencesText: ''
  })

  const isStaff = user?.role === 'superadmin' || user?.role === 'admin' || user?.isStaff

  const fetchArticles = async () => {
    setLoading(true)
    try {
      const url = isStaff ? '/api/research/articles?status=all' : '/api/research/articles'
      const res = await apiFetch(url)
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          setArticles(data)
        }
      }
    } catch {
      // quiet fallback
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchArticles()
  }, [isStaff])

  // Handle article submit (Staff = Published directly, Student = Pending Review)
  const handleComposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!composeForm.title.trim() || !composeForm.summary.trim()) {
      toast.error('عنوان و چکیده مقاله الزامی است.')
      return
    }

    const parsedReferences = parseResearchReferences(composeForm.referencesText)
    const payload = {
      ...composeForm,
      authorName: user?.name || '', authorTitle: user?.title || '', authorAvatar: user?.avatarUrl || '',
      sourceUrl: composeForm.doiOrUrl,
      tags: researchKeywords(composeForm.keywordsText),
      category: researchKeywords(composeForm.keywordsText)[0] || '',
      references: parsedReferences,
      status: isStaff ? 'published' : 'pending_review'
    }
    const validationError = researchEditorialError(payload)
    if (validationError) { toast.error(validationError); return }
    const keywordIssue=researchKeywordError(payload.tags)
    if(keywordIssue){toast.error(keywordIssue);return}
    setIsSubmitting(true)
    const coverIssue=await researchCoverUrlError(composeForm.coverImage)
    if(coverIssue){toast.error(coverIssue);setIsSubmitting(false);return}

    try {
      const res = await apiFetch('/api/research/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (res.ok) {
        toast.success(
          isStaff
            ? 'مقاله با موفقیت در ریسرچ الرت منتشر گردید.'
            : 'مقاله شما با موفقیت ثبت شد و در صف ارزیابی شورای علمی قرار گرفت.'
        )
        setIsComposeOpen(false)
        fetchArticles()
      } else {
        const err = await res.json()
        toast.error(err.error || 'خطا در ثبت مقاله')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Handle Staff Moderation (Approve / Reject)
  const handleModerate = async (articleId: string, action: 'approve' | 'reject') => {
    if (action === 'approve') {
      const selected = articles.find(article => article.id === articleId)
      const issue = researchEditorialError(selected || {}) || researchKeywordError(selected?.tags) || await researchCoverUrlError(selected?.coverImage || '')
      if (issue) { toast.error(issue); return }
    }
    try {
      const res = await apiFetch(`/api/research/articles/${articleId}/moderate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: action, reviewNotes: action==='approve'?'تأیید شده توسط هیئت تحریریه':'نیازمند اصلاح توسط نویسنده' })
      })

      if (res.ok) {
        toast.success(action === 'approve' ? 'مقاله تأیید و منتشر شد.' : 'مقاله رد شد.')
        fetchArticles()
      } else { const error=await res.json();toast.error(error.error||'خطا در ارزیابی') }
    } catch {
      toast.error('خطا در ارزیابی')
    }
  }


  // Filtered lists
  const publishedArticles = useMemo(() => {
    return articles.filter((a) => a.status === 'published')
  }, [articles])

  const pendingArticles = useMemo(() => {
    return articles.filter((a) => a.status === 'pending_review')
  }, [articles])

  const facetSource=activeTab==='published'?publishedArticles:pendingArticles
  const keywordFacets=useMemo(()=>researchKeywordFacets(facetSource),[facetSource])

  const displayList = useMemo(() => {
    const source = activeTab === 'published' ? publishedArticles : pendingArticles
    return source.filter((item) => {
      const matchCat = !selectedKeyword || researchKeywords(item.tags).some(tag=>keywordKey(tag)===selectedKeyword)
      const matchQuery =
        (item.title + ' ' + item.summary + ' ' + (item.authorName || '') + ' ' + researchKeywords(item.tags).join(' ')).toLowerCase().includes(
          searchQuery.trim().toLowerCase()
        )
      return matchCat && matchQuery
    })
  }, [activeTab, publishedArticles, pendingArticles, selectedKeyword, searchQuery])

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950 transition-colors">
      <PageHeader
        no="03"
        titleEn="Research Alert · Editorial Review"
        title="ریسرچ الرت بایونوا"
        description="سامانه خلاصه‌سازی، تحلیل نقادانه و انتشار دستاوردهای نوین علوم پزشکی، بالینی و داروسازی مطابق استاندارد Mayo Clinic و Medscape."
      />

      <div className="container-x py-10">
        {/* Editorial Standards Benchmark Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-primary tracking-wider uppercase">
                PEER-REVIEWED SCIENTIFIC DIGEST
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                <ShieldCheck className="h-3 w-3" />
                تحریریه علمی بایونوا
              </span>
            </div>
            <h2 className="text-2xl font-black text-navy dark:text-white">
              دیده‌بان پژوهش‌های سلامت و متاآنالیز
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ارزیابی ساختاریافته مقالات تراز اول جهان با ارجاع مستقیم به متدولوژی، اندازه اثر و پیامدهای بالینی
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab('published')}
                  className={`rounded-lg px-3 py-1.5 transition-all ${
                    activeTab === 'published'
                      ? 'bg-navy text-white dark:bg-primary shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-navy'
                  }`}
                >
                  مقالات منتشرشده ({publishedArticles.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pending')}
                  className={`rounded-lg px-3 py-1.5 transition-all flex items-center gap-1 ${
                    activeTab === 'pending'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-amber-600'
                  }`}
                >
                  <span>صف داوری ({pendingArticles.length})</span>
                  {pendingArticles.length > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                  )}
                </button>
              </div>
            )}

            <Button
              onClick={() => setIsComposeOpen(true)}
              size="sm"
              className="gap-1.5 text-xs font-bold bg-primary text-white hover:bg-primary/90 rounded-xl"
            >
              <Plus className="h-4 w-4" />
              <span>{isStaff ? 'تألیف و انتشار مقاله جدید' : 'ارسال مقاله جهت ارزیابی و انتشار'}</span>
            </Button>
          </div>
        </div>

        {/* Research topics and search */}
        <section aria-label="فیلتر خبرهای پژوهشی" className="mb-8 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/7 text-primary dark:bg-violet-400/10 dark:text-violet-300" aria-hidden="true"><Filter className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-bold text-navy dark:text-slate-100">موضوعات پژوهشی</h2>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">خبرها را بر اساس کلیدواژه مرور کنید</p>
              </div>
            </div>
            <div className="relative w-full sm:w-72 sm:shrink-0">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="جستجو در خبرها و نویسندگان"
                placeholder="جستجو در خبرها و نویسندگان…"
                className="h-10 rounded-xl bg-slate-50/80 ps-9 text-xs dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800" role="group" aria-label="کلیدواژه‌های خبرها">
            {[{key:'',label:'همهٔ خبرها',count:facetSource.length},...keywordFacets].map(tag=>{
              const active=selectedKeyword===tag.key
              return <button
                key={tag.key}
                type="button"
                aria-pressed={active}
                aria-label={`${tag.label}، ${tag.count.toLocaleString('fa-IR')} مقاله`}
                title={tag.label}
                onClick={()=>setSearchParams(tag.key?{keyword:tag.label}:{})}
                className={`inline-flex min-h-10 max-w-full items-center gap-3 rounded-xl border py-1.5 ps-3 pe-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active?'border-primary bg-primary text-white shadow-sm':'border-slate-200 bg-white text-slate-600 hover:border-primary/30 hover:bg-primary/5 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-violet-400/40 dark:hover:bg-violet-400/10 dark:hover:text-violet-200'}`}
              >
                <bdi dir="auto" className="min-w-0 truncate">{tag.label}</bdi>
                <span aria-hidden="true" className={`flex min-h-6 min-w-7 shrink-0 items-center justify-center rounded-lg px-1.5 text-[11px] font-medium tabular-nums ${active?'bg-white/20 text-white':'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'}`}>{tag.count.toLocaleString('fa-IR')}</span>
              </button>
            })}
          </div>
        </section>

        {/* Articles List / Grid */}
        {loading ? (
          <div className="py-20 text-center text-xs text-slate-400">در حال دریافت مقالات ریسرچ الرت...</div>
        ) : displayList.length === 0 ? (
          <div className="py-20 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8">
            <BookOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-navy dark:text-white">مقاله‌ای در این دسته‌بندی یافت نشد.</p>
            <p className="mt-1 text-xs text-slate-500">می‌توانید نخستین مقاله تخصصی را ثبت و منتشر نمایید.</p>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {displayList.map((art) => {
              const formattedDate = art.publishedAt
                ? formatPersianDate(art.publishedAt)
                : formatPersianDate(art.createdAt)

              const author = researchAuthor(art, user)
              return (
                <article
                  key={art.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div>
                    {/* 16:9 FEATURED COVER IMAGE */}
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {art.coverImage ? (
                        <ResearchCover src={art.coverImage} alt={art.title} className="h-full w-full"/>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-navy text-violet-300 text-xs font-mono">
                          BioNOVA Research Digest
                        </div>
                      )}

                      {/* Category Badge */}
                      <div className="absolute top-3 start-3">
                        <span className="rounded-lg bg-navy/85 backdrop-blur-xs text-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                          {researchKeywords(art.tags)[0] || 'ریسرچ الرت'}
                        </span>
                      </div>

                      {art.status === 'pending_review' && (
                        <div className="absolute top-3 end-3">
                          <span className="rounded-lg bg-amber-500 text-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                            در انتظار داوری علمی
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Article Body Details */}
                    <div className="p-5 space-y-3">
                      {/* Mayo/Medscape Unboxed Metadata Line with · */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                        <span>{formattedDate}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {calculateResearchArticleReadTime(art).toLocaleString('fa-IR')} دقیقه مطالعه
                        </span>
                        <span>·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          ارزیابی‌شده
                        </span>
                      </div>

                      {/* Headline */}
                      <Link to={`/research/${art.id}`} className="block">
                        <h3 className="text-base sm:text-lg font-extrabold text-navy dark:text-white group-hover:text-primary transition-colors leading-snug line-clamp-2">
                          {art.title}
                        </h3>
                      </Link>

                      {/* Subtitle / Key Hook */}
                      {art.subtitle && (
                        <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 leading-relaxed line-clamp-1">
                          {art.subtitle}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-1.5">{researchKeywords(art.tags).map(tag=><Link key={keywordKey(tag)} to={`/research?keyword=${encodeURIComponent(tag)}`} className="rounded-full bg-primary/5 px-2 py-1 text-[11px] text-primary">{tag}</Link>)}</div>
                      {/* Summary */}
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify line-clamp-3">
                        {art.summary}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Author Attribution & Action */}
                  <div className="p-5 pt-0">
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between gap-2">
                      {/* Author Avatar & Name */}
                      <div className="flex items-center gap-2 truncate">
                        <div className="h-7 w-7 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-300 dark:border-slate-700">
                          {author.avatar ? (
                            <img src={author.avatar} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] font-bold">
                              {author.name?.charAt(0) || 'ن'}
                            </div>
                          )}
                        </div>
                        <div className="truncate">
                          <p className="text-[11px] font-bold text-navy dark:text-white truncate">
                            {author.name}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {art.publisherName || 'شورای علمی بایونوا'}
                          </p>
                        </div>
                      </div>

                      {/* Link or Moderate Buttons */}
                      {art.status === 'pending_review' && isStaff ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleModerate(art.id, 'approve')}
                            className="text-[11px] font-bold text-emerald-600 hover:underline px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40"
                          >
                            تأیید
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerate(art.id, 'reject')}
                            className="text-[11px] font-bold text-rose-600 hover:underline px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/40"
                          >
                            رد
                          </button>
                        </div>
                      ) : (
                        <Link
                          to={`/research/${art.id}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary group-hover:translate-x-[-2px] transition-transform"
                        >
                          <span>مطالعه کامل</span>
                          <ChevronLeft className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* COMPOSE & SUBMIT ARTICLE MODAL */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Dialog open={isComposeOpen} onOpenChange={setIsComposeOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy dark:text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <span>{isStaff ? 'تألیف و انتشار مقاله در ریسرچ الرت' : 'ارسال مقاله پژوهشی جهت داوری علمی'}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleComposeSubmit} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                تیتر مقاله (Headline)
              </label>
              <Input
                value={composeForm.title}
                onChange={(e) => setComposeForm({ ...composeForm, title: e.target.value })}
                placeholder="مثال: اثربخشی ایمونوتراپی هدفمند بر کارسینومای سلول کلیه..."
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                زیرتیتر یا پیام کلیدی (Subtitle)
              </label>
              <Input
                value={composeForm.subtitle}
                onChange={(e) => setComposeForm({ ...composeForm, subtitle: e.target.value })}
                placeholder="تحلیل کارآزمایی بالینی فاز ۳ منتشرشده در ژورنال NEJM..."
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1" htmlFor="research-keywords">کلیدواژه‌های خبر</label>
                <Input id="research-keywords" value={composeForm.keywordsText} onChange={e=>setComposeForm({...composeForm,keywordsText:e.target.value})} placeholder="سرطان، قلب، پرستاری" required className="text-xs"/>
                <p className="mt-2 text-xs text-slate-500">۱ تا ۱۰ کلیدواژه؛ با ویرگول جدا کنید. کلیدواژه جدید، خودکار به دسته‌بندی خبرها اضافه می‌شود.</p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  شناسه دیجیتال یا لینک ارجاع (DOI / Link)
                </label>
                <Input
                  value={composeForm.doiOrUrl}
                  onChange={(e) => setComposeForm({ ...composeForm, doiOrUrl: e.target.value })}
                  placeholder="https://doi.org/10.1056/NEJMoa..."
                  className="text-xs font-mono"
                />
              </div>
            </div>

            {/* Featured Image 16:9 */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  تصویر شاخص (نسبت ۱۶:۹)
                </label>
                <AssetUpload purpose="research-cover" validateFile={validateResearchCoverFile} accept=".png,.jpg,.jpeg,.webp" onUploaded={f=>setComposeForm({...composeForm,coverImage:f.url})}/>
                <p className="mt-2 text-xs text-slate-500">فقط تصویر افقی ۱۶:۹؛ مانند ۱۶۰۰×۹۰۰ یا ۱۲۸۰×۷۲۰ پیکسل. عکس عمودی، مربعی یا با نسبت دیگر پذیرفته نمی‌شود.</p>
                {composeForm.coverImage&&<ResearchCover src={composeForm.coverImage} alt="تصویر شاخص مقاله" className="mt-3 aspect-video w-full rounded-xl"/>}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  زیرنویس و منبع تصویر (Image Caption)
                </label>
                <Input
                  value={composeForm.imageCaption}
                  onChange={(e) => setComposeForm({ ...composeForm, imageCaption: e.target.value })}
                  placeholder="منبع تصویر: مرکز پژوهش‌های بالینی..."
                  className="text-xs"
                />
              </div>
            </div>

            {/* Summary / Abstract */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                چکیده و نکات کلیدی (Abstract / Key Takeaways)
              </label>
              <Textarea
                value={composeForm.summary}
                onChange={(e) => setComposeForm({ ...composeForm, summary: e.target.value })}
                rows={3}
                placeholder="خلاصه فشرده پژوهش، جمعیت مطالعه، نتایج اصلی و اهمیت آن برای پزشکان و محققان..."
                required
                className="text-xs leading-relaxed"
              />
            </div>

            {/* Full Body */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                متن تفصیلی مقاله (ساختار: مقدمه، روش‌ها، یافته‌ها، تحلیل بالینی، نتیجه‌گیری)
              </label>
              <Textarea
                value={composeForm.content}
                onChange={(e) => setComposeForm({ ...composeForm, content: e.target.value })}
                rows={12}
                required
                placeholder="حداقل ۷۰۰ کلمه؛ مقدمه، شرح خبر، یافته‌های اصلی، محدودیت‌ها و جمع‌بندی را در پاراگراف‌های جدا بنویسید."
                className="text-xs leading-relaxed"
              />
            </div>

            <p className={`text-xs ${countResearchWords(composeForm.content) < 700 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`} aria-live="polite">{countResearchWords(composeForm.content).toLocaleString('fa-IR')} از حداقل ۷۰۰ کلمه؛ زمان تخمینی مطالعه: {calculateResearchArticleReadTime(composeForm).toLocaleString('fa-IR')} دقیقه.</p>
            {/* Author Attribution */}
            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  نام نویسنده / پژوهشگر
                </label>
                <Input
                  value={user?.name || ''}
                  readOnly
                  placeholder="نام نویسنده"
                  className="text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  سمت نویسنده
                </label>
                <Input
                  value={user?.title || ''}
                  readOnly
                  placeholder="مثال: دانشجوی داروسازی و عضو شورا"
                  className="text-xs"
                />
              </div>
            </div>

            <p className="text-xs text-slate-500">نام و عکس نویسنده از حساب شما نمایش داده می‌شود؛ برای تغییر آن‌ها به تنظیمات حساب بروید.</p>
            {/* References */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                منابع خبر (هر خط: عنوان منبع | لینک مقاله یا DOI)
              </label>
              <Textarea
                value={composeForm.referencesText}
                onChange={(e) => setComposeForm({ ...composeForm, referencesText: e.target.value })}
                rows={3}
                placeholder="نام نویسنده، عنوان مقاله، ژورنال و سال | https://doi.org/..."
                className="text-xs font-mono leading-relaxed"
              />
            </div>

            <DialogFooter className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsComposeOpen(false)}
                className="text-xs"
              >
                انصراف
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="text-xs bg-primary text-white font-bold"
              >
                {isStaff ? 'انتشار رسمی مقاله' : 'ثبت جهت بررسی هیئت داوران'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
