import { cn } from '@/lib/utils'

/**
 * شبکه شش‌ضلعی (الهام‌گرفته از ساختار مولکولی) برای پس‌زمینه هیرو.
 * خانه‌های بنفش با اندیس‌های `accent` مشخص می‌شوند.
 */
export function HexField({ className }: { className?: string }) {
  const r = 34
  const w = Math.sqrt(3) * r
  const cols = 7
  const rows = 8
  const accent = new Set(['1-2', '2-4', '3-1', '4-3', '5-5', '6-2', '3-5'])
  const outline = new Set(['0-3', '2-1', '4-5', '5-2', '6-4', '1-5', '7-3'])

  const hexes = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = col * w + (row % 2 ? w / 2 : 0) + r
      const cy = row * r * 1.5 + r
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 180) * (60 * i - 30)
        return `${(cx + (r - 3) * Math.cos(a)).toFixed(1)},${(cy + (r - 3) * Math.sin(a)).toFixed(1)}`
      }).join(' ')
      const key = `${row}-${col}`
      hexes.push(
        <polygon
          key={key}
          points={pts}
          fill={accent.has(key) ? '#7c3aed' : 'transparent'}
          stroke={accent.has(key) ? 'none' : outline.has(key) ? '#a78bfa' : 'rgba(255,255,255,0.14)'}
          strokeWidth={outline.has(key) ? 1.8 : 1}
        />
      )
    }
  }

  return (
    <svg
      viewBox={`0 0 ${cols * w + r} ${rows * r * 1.5 + r}`}
      className={cn('h-full w-full', className)}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      {hexes}
    </svg>
  )
}
