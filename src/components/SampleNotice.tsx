import { Info } from 'lucide-react'

/**
 * نوار «محتوای نمونه».
 * وقتی محتوای واقعی را گذاشتید، استفاده از این کامپوننت را از صفحه حذف کنید.
 */
export function SampleNotice({ text = 'محتوای این بخش فعلاً نمونه است و به‌تدریج تکمیل می‌شود.' }: { text?: string }) {
  return (
    <div className="mb-8 flex items-center gap-3 border border-dashed border-primary/40 bg-accent px-4 py-3 text-sm text-accent-foreground">
      <Info className="h-4 w-4 shrink-0" />
      {text}
    </div>
  )
}
