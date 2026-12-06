import logo from '@/assets/logo.png'
import { cn } from '@/lib/utils'

export function Logo({
  light = false,
  className = 'h-16 w-auto'
}: {
  light?: boolean
  className?: string
}) {
  return (
    <img
      src={logo}
      alt="بایونوا"
      width={451}
      height={403}
      draggable={false}
      className={cn(
        'object-contain shrink-0 select-none',
        light && 'brightness-0 invert',
        className
      )}
    />
  )
}