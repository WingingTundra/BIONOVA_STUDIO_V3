import { cn } from '@/lib/utils'

export function SectionHeading({
  kicker,
  title,
  description,
  light = false,
  className,
}: {
  kicker: string
  title: string
  description?: string
  light?: boolean
  className?: string
}) {
  return (
    <div className={cn('academic-section-heading', className)}>
      <p
        className={cn(
          'font-latin mb-2 text-xs font-semibold uppercase tracking-[0.28em]',
          light ? 'text-violet-300' : 'text-primary'
        )}
      >
        {kicker}
      </p>
      <h2 className={cn('text-2xl sm:text-3xl md:text-4xl font-extrabold', light ? 'text-white' : 'text-navy dark:text-white')}>
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            'mt-3 max-w-2xl text-sm leading-7 font-normal tracking-normal',
            light ? 'text-white/75' : 'text-slate-600 dark:text-slate-300'
          )}
        >
          {description}
        </p>
      )}
    </div>
  )
}
