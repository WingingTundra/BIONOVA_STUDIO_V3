import { Link } from 'react-router-dom'
import { CalendarDays, Clock3, GraduationCap, ArrowLeft, ShoppingBag, Check } from 'lucide-react'
import { persianDateLabel } from '@/lib/mediaPresentation'
import { useCart } from '@/context/CartContext'
import { toast } from 'sonner'

export function CourseCard({ course: c }: { course: any }) {
  const { addItem, hasItem } = useCart()
  const isClosed = ['archived', 'completed', 'cancelled', 'بسته', 'تکمیل ظرفیت'].includes(String(c.status || '')) || Boolean(c.cancelled)
  const priceToman = Number(c.priceAmount) > 0 ? Math.round(Number(c.priceAmount) / 10) : 0
  const inCart = hasItem('course', c.id)

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault()
    if (isClosed) return
    addItem({
      kind: 'course',
      id: c.id,
      title: c.title,
      subtitle: `${c.format || 'دوره'} · ${c.level || 'تخصصی'}`,
      priceToman,
      imageUrl: c.imageUrl,
    })
    toast.success(`«${c.title}» به سبد خرید اضافه شد.`)
  }

  return (
    <article className="academic-course-card flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <Link
        to={`/checkout/${c.id}`}
        className="aspect-square overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
      >
        {c.imageUrl ? (
          <img className="h-full w-full object-cover" src={c.imageUrl} alt={c.title} loading="lazy" />
        ) : (
          <div className="text-center p-8 text-primary">
            <GraduationCap className="mx-auto mb-4 h-16 w-16 opacity-70" />
            <span className="text-sm">دوره‌های بایونوا</span>
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5 gap-4">
        <p className="text-xs text-primary">
          {c.format} · {c.level}
        </p>
        <h3 className="text-lg font-bold leading-8 line-clamp-2 min-h-16">{c.title}</h3>
        <p className="text-xs leading-7 text-slate-500 dark:text-slate-400 line-clamp-2">{c.description}</p>
        <div className="mt-auto space-y-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="flex gap-2">
            <CalendarDays className="h-4 w-4" />
            {persianDateLabel(c.startsAt)}
          </p>
          {c.duration && (
            <p className="flex gap-2">
              <Clock3 className="h-4 w-4" />
              {c.duration}
            </p>
          )}
        </div>
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-wrap justify-between items-center gap-2">
          <span className="font-bold text-sm tabular-nums">
            {priceToman > 0 ? `${priceToman.toLocaleString('fa-IR')} تومان` : 'رایگان'}
          </span>
          <div className="flex items-center gap-1.5">
            {!isClosed && priceToman > 0 && (
              <button
                type="button"
                onClick={handleAddToCart}
                title={inCart ? 'موجود در سبد خرید' : 'افزودن به سبد خرید'}
                aria-label={`افزودن ${c.title} به سبد خرید`}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                  inCart
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary hover:text-primary'
                }`}
              >
                {inCart ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
              </button>
            )}
            <Link
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap"
              to={isClosed ? '/courses' : `/checkout/${c.id}`}
            >
              جزئیات دوره
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
