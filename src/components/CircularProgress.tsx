import { useEffect, useState } from 'react'
import { toPersianDigits } from '@/lib/persianDate'

export type CircularProgressTone = 'primary' | 'emerald' | 'sky' | 'amber' | 'rose'

const STROKE_CLASSES: Record<CircularProgressTone, string> = {
  primary: 'stroke-primary dark:stroke-violet-400',
  emerald: 'stroke-emerald-600 dark:stroke-emerald-400',
  sky: 'stroke-sky-600 dark:stroke-sky-400',
  amber: 'stroke-amber-500 dark:stroke-amber-400',
  rose: 'stroke-rose-600 dark:stroke-rose-400',
}

const VALUE_CLASSES: Record<CircularProgressTone, string> = {
  primary: 'text-primary dark:text-violet-300',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  sky: 'text-sky-700 dark:text-sky-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-700 dark:text-rose-400',
}

export interface CircularProgressProps {
  value: number
  size?: number
  strokeWidth?: number
  tone?: CircularProgressTone
  label?: string
  sublabel?: string
  centerText?: string
  showPercent?: boolean
  className?: string
}

export function CircularProgress({
  value,
  size = 76,
  strokeWidth = 6.5,
  tone = 'primary',
  label,
  sublabel,
  centerText,
  showPercent = true,
  className = '',
}: CircularProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number.isFinite(value) ? value : 0)))
  const [animatedValue, setAnimatedValue] = useState(0)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced) {
      setAnimatedValue(clamped)
      return
    }

    const frame = requestAnimationFrame(() => {
      setAnimatedValue(clamped)
    })
    return () => cancelAnimationFrame(frame)
  }, [clamped])

  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (animatedValue / 100) * circumference

  return (
    <div className={`inline-flex flex-col items-center gap-2 ${className}`}>
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'درصد پیشرفت'}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-slate-200/90 dark:stroke-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={`${STROKE_CLASSES[tone]} transition-[stroke-dashoffset] duration-700 ease-out`}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          <span
            className={`font-mono tabular-nums font-black ${
              size >= 84 ? 'text-base' : size >= 64 ? 'text-sm' : 'text-xs'
            } ${VALUE_CLASSES[tone]}`}
          >
            {centerText ?? (showPercent ? `${toPersianDigits(clamped)}٪` : toPersianDigits(clamped))}
          </span>
        </div>
      </div>

      {(label || sublabel) && (
        <div className="text-center space-y-0.5">
          {label && (
            <p className="text-xs font-extrabold text-navy dark:text-slate-100 leading-5">
              {label}
            </p>
          )}
          {sublabel && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-4">
              {sublabel}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
