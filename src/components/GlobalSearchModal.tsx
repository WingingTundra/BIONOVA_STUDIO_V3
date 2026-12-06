import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  BookOpen,
  FileText,
  Headphones,
  GraduationCap,
  HeartPulse,
  Sparkles,
  Award,
  ArrowLeft,
  Camera,
  ShoppingBag,
  Briefcase,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface SearchItem {
  id: string
  title: string
  subtitle?: string
  category: string
  to: string
  kind: 'course' | 'research' | 'department' | 'note' | 'podcast' | 'archive' | 'product' | 'service' | 'patient' | 'page'
}

const QUICK_PAGES: SearchItem[] = [
  { id: 'qp-services', title: 'مرکز خدمات علمی، پژوهشی و دیجیتال', subtitle: 'تعرفه‌ها، برآورد هزینه و ثبت درخواست پروژه', category: 'صفحه', to: '/services', kind: 'page' },
  { id: 'qp-courses', title: 'دوره‌ها و کارگاه‌های آموزشی', subtitle: 'فهرست رویدادهای پیش‌رو و آرشیو', category: 'صفحه', to: '/courses', kind: 'page' },
  { id: 'qp-archives', title: 'آرشیو رویدادها و گالری تصاویر', subtitle: 'عکس‌ها و ویدیوهای سمینارها، کارگاه‌ها و دورهمی‌ها', category: 'صفحه', to: '/archives', kind: 'page' },
  { id: 'qp-exams', title: 'آکادمی، بانک سؤال و آزمون زمان‌دار', subtitle: 'تمرین تخصصی و برنامه مطالعه', category: 'صفحه', to: '/departments/exams', kind: 'page' },
  { id: 'qp-patient', title: 'آموزش به بیمار و خانواده', subtitle: 'راهنماهای معتبر سلامت', category: 'صفحه', to: '/patient-education', kind: 'page' },
  { id: 'qp-shop', title: 'فروشگاه پمفلت و فایل آموزشی', subtitle: 'کتابچه‌ها و منابع قابل دانلود', category: 'صفحه', to: '/departments/shop', kind: 'page' },
  { id: 'qp-about', title: 'درباره بایونوا و اعضای تیم', subtitle: 'ویدیوی معرفی، تاریخچه و شورای علمی', category: 'صفحه', to: '/about', kind: 'page' },
  { id: 'qp-cert', title: 'استعلام اصالت گواهی‌نامه', subtitle: 'بررسی آنلاین شناسه گواهی‌نامه', category: 'صفحه', to: '/verify-certificate', kind: 'page' },
  { id: 'qp-faq', title: 'پرسش‌های متداول و راهنما', subtitle: 'پاسخ پرسش‌های پرتکرار', category: 'صفحه', to: '/faq', kind: 'page' },
]

export function GlobalSearchModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { content } = useContent()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [archiveAlbums, setArchiveAlbums] = useState<any[]>([])
  const [shopProducts, setShopProducts] = useState<any[]>([])
  const [servicesCatalog, setServicesCatalog] = useState<any[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60)
      Promise.all([
        apiFetch('/api/archives').then((r) => (r.ok ? r.json() : { albums: [] })).catch(() => ({ albums: [] })),
        apiFetch('/api/products').then((r) => (r.ok ? r.json() : [])).catch(() => []),
        apiFetch('/api/services-center/catalog').then((r) => (r.ok ? r.json() : { categories: [] })).catch(() => ({ categories: [] })),
      ]).then(([arch, prods, srv]) => {
        if (Array.isArray(arch?.albums)) setArchiveAlbums(arch.albums)
        if (Array.isArray(prods)) setShopProducts(prods)
        const cats = Array.isArray(srv?.categories) ? srv.categories : Array.isArray(srv) ? srv : []
        const flatServices = cats.flatMap((cat: any) =>
          (Array.isArray(cat.items) ? cat.items : [cat]).map((it: any) => ({
            ...it,
            categoryTitle: cat.title || cat.name || 'خدمات علمی',
          }))
        )
        setServicesCatalog(flatServices)
      })
    } else {
      setQuery('')
    }
  }, [open])

  const allItems = useMemo<SearchItem[]>(() => {
    const courses: SearchItem[] = (content.courses || []).map((c: any) => ({
      id: `course-${c.id}`,
      title: c.title || '',
      subtitle: [c.level, c.format, c.price].filter(Boolean).join(' · '),
      category: 'دوره و رویداد',
      to: `/courses/${c.id}`,
      kind: 'course',
    }))

    const articles: SearchItem[] = (content.researchArticles || [])
      .filter((a: any) => a.status === 'published')
      .map((a: any) => ({
        id: `art-${a.id}`,
        title: a.title || '',
        subtitle: a.summary || a.category || '',
        category: 'ریسرچ الرت',
        to: `/research/${a.id}`,
        kind: 'research',
      }))

    const departments: SearchItem[] = ((content as any).departments || [])
      .filter((d: any) => d && !d.archived && d.visible !== false)
      .map((d: any, idx: number) => ({
        id: `search-dept-${d.id || d.slug || idx}`,
        title: d.name || d.title || '',
        subtitle: d.description || 'دپارتمان علمی تخصصی',
        category: 'دپارتمان',
        to: `/departments/${d.slug || d.id}`,
        kind: 'department',
      }))

    const notes: SearchItem[] = (content.notes || []).map((n: any) => ({
      id: `note-${n.id}`,
      title: n.title || '',
      subtitle: [n.subject, n.level].filter(Boolean).join(' · '),
      category: 'نوانوت',
      to: '/novanotes',
      kind: 'note',
    }))

    const podcasts: SearchItem[] = (content.media || [])
      .filter((m: any) => m.type === 'podcast' && m.published)
      .map((p: any) => ({
        id: `pod-${p.id}`,
        title: p.title || '',
        subtitle: p.presenter || p.season || 'پادکست علمی بایونوا',
        category: 'پادکست',
        to: `/podcasts?kind=${encodeURIComponent(p.podcastKind || 'research')}&season=${encodeURIComponent(p.season || 'فصل اول')}&episode=${encodeURIComponent(p.id)}`,
        kind: 'podcast',
      }))

    const archives: SearchItem[] = archiveAlbums.map((a: any) => ({
      id: `arch-${a.id}`,
      title: a.title || '',
      subtitle: [a.eventDate, a.location, a.subtitle].filter(Boolean).join(' · ') || 'آلبوم عکس و ویدیوی رویداد',
      category: 'آرشیو رویداد',
      to: `/archives/${encodeURIComponent(a.slug || a.id)}`,
      kind: 'archive',
    }))

    const products: SearchItem[] = shopProducts.map((p: any) => ({
      id: `prod-${p.id}`,
      title: p.title || '',
      subtitle: `${Number(p.price || 0).toLocaleString('fa-IR')} تومان${p.description ? ' · ' + String(p.description).slice(0, 60) : ''}`,
      category: 'فروشگاه فایل و پمفلت',
      to: '/departments/shop',
      kind: 'product',
    }))

    const services: SearchItem[] = servicesCatalog
      .filter((s: any) => s && s.title)
      .map((s: any, idx: number) => ({
        id: `srv-${s.id || idx}`,
        title: s.title || s.name || '',
        subtitle: s.categoryTitle || s.description || 'مرکز خدمات علمی و پژوهشی',
        category: 'خدمات تخصصی',
        to: '/services',
        kind: 'service',
      }))

    const resources: SearchItem[] = ((content as any).departmentResources || []).map((r: any, idx: number) => {
      const isPatient = r.intendedAudience === 'patient'
      return {
        id: `res-${r.id || r.slug || idx}`,
        title: r.title || '',
        subtitle: r.subtitle || r.summary || '',
        category: isPatient ? 'آموزش به بیمار' : 'منابع دپارتمان',
        to: isPatient
          ? `/patient-education/${encodeURIComponent(r.slug || r.id)}`
          : `/departments/${encodeURIComponent(r.departmentSlug || 'all')}/${encodeURIComponent(r.slug || r.id)}`,
        kind: isPatient ? 'patient' : 'department',
      }
    })

    return [
      ...courses,
      ...products,
      ...services,
      ...resources,
      ...archives,
      ...articles,
      ...departments,
      ...notes,
      ...podcasts,
      ...QUICK_PAGES,
    ]
  }, [content, archiveAlbums, shopProducts, servicesCatalog])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return QUICK_PAGES
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [allItems, query])

  const iconFor = (kind: SearchItem['kind']) => {
    switch (kind) {
      case 'course':
        return <BookOpen className="h-4 w-4 text-primary" />
      case 'research':
        return <Sparkles className="h-4 w-4 text-blue-500" />
      case 'department':
        return <GraduationCap className="h-4 w-4 text-emerald-600" />
      case 'note':
        return <FileText className="h-4 w-4 text-amber-600" />
      case 'podcast':
        return <Headphones className="h-4 w-4 text-violet-500" />
      case 'archive':
        return <Camera className="h-4 w-4 text-rose-500" />
      case 'product':
        return <ShoppingBag className="h-4 w-4 text-teal-600" />
      case 'service':
        return <Briefcase className="h-4 w-4 text-indigo-600" />
      case 'patient':
        return <HeartPulse className="h-4 w-4 text-emerald-600" />
      default:
        return <Award className="h-4 w-4 text-slate-500" />
    }
  }

  const handleSelect = (to: string) => {
    onOpenChange(false)
    navigate(to)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" hideCloseButton className="max-w-xl p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>جستجوی سریع در بایونوا</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 px-3.5 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو در دوره‌ها، خدمات و منابع..."
            aria-label="جستجو در کل سایت"
            className="min-w-0 w-full flex-1 bg-transparent text-sm text-navy dark:text-white placeholder:text-slate-400 focus:outline-none truncate"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
              aria-label="پاک کردن عبارت جستجو"
              className="shrink-0 rounded-md px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
            >
              پاک کردن
            </button>
          )}
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-800 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="بستن جستجو"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2.5">
          <p className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400">
            {query.trim() ? `نتایج جستجو (${results.length.toLocaleString('fa-IR')})` : 'دسترسی سریع'}
          </p>

          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              موردی مطابق با «{query}» پیدا نشد. کلیدواژه دیگری امتحان کنید.
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.to)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                        {iconFor(item.kind)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-navy dark:text-white truncate">
                          {item.title}
                        </p>
                        {item.subtitle && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        {item.category}
                      </span>
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-4 py-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>برای بستن کلید Esc را بزنید</span>
          <span dir="ltr" className="font-mono">Ctrl + K</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
