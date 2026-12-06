import { useMemo } from 'react'
import { Check } from 'lucide-react'
import type { QuestionDepartment } from '@/lib/questionBank'

interface MajorsAndTitlesGridProps {
  departments: QuestionDepartment[]
  selectedId: string
  onSelect: (id: string) => void
  totalQuestions?: number
  className?: string
}

/**
 * Shared responsive CSS Grid container for Core Disciplines and Specialized Majors / Professional Titles.
 * Transitions gracefully from a single-column layout on mobile (`grid-cols-1`)
 * to balanced multi-column grids on tablets (`sm:grid-cols-2`) and desktops (`lg:grid-cols-3` / `xl:grid-cols-4`),
 * keeping every title legible, visible, and aligned.
 */
export function MajorsAndTitlesGrid({
  departments,
  selectedId,
  onSelect,
  totalQuestions,
  className = '',
}: MajorsAndTitlesGridProps) {
  const { coreMajors, specializedTitles } = useMemo(() => {
    const visible = departments.filter((d) => !d.archived && d.visible !== false)
    const core: QuestionDepartment[] = []
    const specialized: QuestionDepartment[] = []
    for (const item of visible) {
      if (item.id.startsWith('dept-') || item.label.trim().length > 14) {
        specialized.push(item)
      } else {
        core.push(item)
      }
    }
    return { coreMajors: core, specializedTitles: specialized }
  }, [departments])

  const totalVisible = coreMajors.length + specializedTitles.length

  return (
    <div
      dir="rtl"
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-5 space-y-4 ${className}`}
    >
      {/* Header & Unboxed Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
          فیلتر بر اساس رشته و عناوین تخصصی
        </span>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{totalVisible.toLocaleString('fa-IR')} رشته و عنوان فعال</span>
          {typeof totalQuestions === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span>{totalQuestions.toLocaleString('fa-IR')} سؤال منتشرشده</span>
            </>
          )}
        </div>
      </div>

      {/* Primary Core Majors Grid (1 col mobile -> 2 col sm -> 3 col md -> 4 col xl) */}
      <div
        role="group"
        aria-label="رشته‌های پایه"
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5"
      >
        <button
          type="button"
          aria-pressed={selectedId === ''}
          onClick={() => onSelect('')}
          className={`min-h-[44px] sm:min-h-[40px] w-full rounded-xl border px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
            selectedId === ''
              ? 'border-primary bg-primary text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-primary/60 hover:text-primary'
          }`}
        >
          <span className="truncate">همه رشته‌ها</span>
          {selectedId === '' && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        </button>

        {coreMajors.map((item) => {
          const active = selectedId === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(item.id)}
              className={`min-h-[44px] sm:min-h-[40px] w-full rounded-xl border px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                active
                  ? 'border-primary bg-primary text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/60 hover:text-primary'
              }`}
            >
              <span className="truncate">{item.label}</span>
              {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      {/* Specialized Majors & Professional Titles Grid (1 col mobile -> 2 col sm -> 3 col lg) */}
      {specializedTitles.length > 0 && (
        <div className="pt-3.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
          <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
            دپارتمان‌ها، گرایش‌ها و عناوین تخصصی
          </span>
          <div
            role="group"
            aria-label="گرایش‌ها و عناوین تخصصی"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
          >
            {specializedTitles.map((item) => {
              const active = selectedId === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(item.id)}
                  className={`min-h-[44px] w-full rounded-xl border px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 text-right leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/60 hover:text-primary'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
