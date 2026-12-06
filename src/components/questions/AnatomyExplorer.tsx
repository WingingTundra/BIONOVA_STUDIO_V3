import { useState } from 'react'
import { questionOrgans } from '@/lib/questionBank'

const points = [
  { id: 'cardiovascular', x: 55, y: 31 },
  { id: 'respiratory', x: 33, y: 24 },
  { id: 'hepatic', x: 33, y: 43 },
  { id: 'gastrointestinal', x: 61, y: 53 },
  { id: 'renal_urinary', x: 30, y: 61 },
  { id: 'endocrine', x: 50, y: 10 },
  { id: 'musculoskeletal', x: 20, y: 17 },
  { id: 'reproductive', x: 50, y: 80 },
]

export function AnatomyExplorer({
  counts = {},
  selected = '',
  onSelect,
}: {
  counts?: Record<string, number>
  selected?: string
  onSelect: (id: string) => void
}) {
  const [hover, setHover] = useState('')
  const active = hover || selected
  const activeOrgan = questionOrgans.find((o) => o.id === active)

  return (
    <div className="grid gap-7 lg:grid-cols-[minmax(280px,0.88fr)_1fr] items-start">
      {/* Interactive Trunk Anatomy Canvas */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 p-5 overflow-hidden">
        <div className="flex justify-between items-center mb-3">
          <span className="text-xs font-extrabold text-primary">اطلس تعاملی بدن</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-latin" dir="ltr">
            bionova · anatomy
          </span>
        </div>

        <div className="anatomy-canvas relative mx-auto w-full max-w-[340px]" style={{ aspectRatio: '5/8' }}>
          <img
            src="/assets/anatomy/body-atlas.png"
            alt="تصویر آناتومی اندام‌های داخلی تنه؛ برای انتخاب موضوع از نشانگرها و فهرست استفاده کنید"
            className="absolute inset-0 w-full h-full object-contain select-none"
          />
          {points.map((p) => {
            const organ = questionOrgans.find((o) => o.id === p.id)
            if (!organ) return null
            const isActive = active === p.id
            return (
              <button
                key={`${p.id}-${p.y}`}
                type="button"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                onClick={() => onSelect(p.id)}
                onMouseEnter={() => setHover(p.id)}
                onMouseLeave={() => setHover('')}
                onFocus={() => setHover(p.id)}
                onBlur={() => setHover('')}
                aria-label={`${organ.label}، ${counts[p.id] || 0} سؤال`}
                aria-pressed={selected === p.id}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center h-7 w-7 rounded-full border-2 border-white shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40 transition-transform duration-150 ${
                  isActive
                    ? 'bg-primary text-white scale-115 ring-4 ring-primary/25 z-10'
                    : 'bg-white/95 text-primary hover:bg-primary hover:text-white hover:scale-110'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full bg-current" />
              </button>
            )
          })}
        </div>

        <div className="mt-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-center">
          <p className="font-extrabold text-sm text-navy dark:text-white min-h-5">
            {activeOrgan ? activeOrgan.label : 'عضو موردنظر را انتخاب کنید'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {activeOrgan
              ? `${(counts[activeOrgan.id] || 0).toLocaleString('fa-IR')} سؤال منتشرشده در این مبحث`
              : 'روی نقاط آناتومی یا فهرست روبه‌رو کلیک کنید'}
          </p>
        </div>

        <p className="text-center text-[10px] leading-5 text-slate-500 dark:text-slate-400 mt-3">
          تصویر آموزشی تنه؛ همه مباحث، از جمله مغز و اعصاب، در فهرست روبه‌رو در دسترس‌اند.
        </p>
        <a
          href="https://commons.wikimedia.org/wiki/File:Surface_projections_of_the_organs_of_the_trunk_-_without_labels.svg"
          target="_blank"
          rel="noreferrer"
          className="block text-center text-[10px] text-slate-400 hover:text-primary underline mt-1"
        >
          Mikael Häggström · Public Domain
        </a>
      </div>

      {/* Organ / System Selector List */}
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
          یک عضو یا مبحث را انتخاب کنید. سؤال‌ها با همان شناسهٔ اصلی، در دسته‌بندی عضو، رشته و سال آزمون در دسترس‌اند.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {questionOrgans.map((o) => {
            const isActive = active === o.id
            return (
              <button
                type="button"
                key={o.id}
                onClick={() => onSelect(o.id)}
                aria-pressed={selected === o.id}
                onMouseEnter={() => setHover(o.id)}
                onMouseLeave={() => setHover('')}
                className={`flex min-h-14 items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-right transition-all ${
                  isActive
                    ? 'border-primary bg-primary/10 text-navy dark:text-white shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-primary/60'
                }`}
              >
                <span className="text-xs font-bold leading-5">{o.label}</span>
                <span
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                    isActive
                      ? 'bg-primary text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {(counts[o.id] || 0).toLocaleString('fa-IR')}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
