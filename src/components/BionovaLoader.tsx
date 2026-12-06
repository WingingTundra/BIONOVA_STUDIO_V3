import { Logo } from '@/components/Logo'
import { cn } from '@/lib/utils'

interface BionovaLoaderProps {
  variant?: 'page' | 'panel'
  label?: string
  className?: string
}

export function BionovaLoader({
  variant = 'page',
  label = 'در حال آماده‌سازی صفحه…',
  className,
}: BionovaLoaderProps) {
  const isPage = variant === 'page'

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'relative flex flex-col items-center justify-center overflow-hidden text-center',
        isPage
          ? 'min-h-[62vh] w-full bg-[#f4f3f9] px-6 py-20 dark:bg-slate-950'
          : 'min-h-[280px] w-full rounded-xl border border-slate-300 bg-white px-6 py-12 dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      {/* Top route progress shimmer bar */}
      {isPage && (
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-primary/15 dark:bg-primary/20"
        >
          <div className="bionova-route-bar h-full w-2/5 rounded-full bg-gradient-to-r from-primary/40 via-primary to-violet-500" />
        </div>
      )}

      {/* Branded geometric emblem + orbital ring */}
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-slate-300/90 dark:border-slate-800"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary border-r-primary/40 animate-spin"
          style={{ animationDuration: '1.15s' }}
        />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-300/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Logo className="h-10 w-[45px] dark:brightness-0 dark:invert" />
        </div>
      </div>

      {/* Editorial brand wordmark & Persian status */}
      <div className="mt-5 space-y-1.5">
        <p
          dir="ltr"
          className="font-latin text-[11px] font-extrabold uppercase tracking-[0.26em] text-primary dark:text-violet-300"
        >
          BIONOVA
        </p>
        <p className="text-sm font-bold text-navy dark:text-slate-100">
          {label}
        </p>
      </div>

      {/* Calm architectural skeleton hints to anchor perceived layout stability */}
      {isPage && (
        <div
          aria-hidden="true"
          className="mt-10 w-full max-w-md space-y-2.5 opacity-80"
        >
          <div className="mx-auto h-2 w-3/4 rounded-full bg-slate-300/80 dark:bg-slate-800/90 animate-pulse" />
          <div className="mx-auto h-2 w-1/2 rounded-full bg-slate-300/60 dark:bg-slate-800/60 animate-pulse" />
        </div>
      )}
    </div>
  )
}
