import { useEffect, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface ConfirmOptions {
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

interface ConfirmRequest {
  id: number
  message: string
  options: ConfirmOptions
  resolve: (value: boolean) => void
}

type Listener = (req: ConfirmRequest) => void

let listener: Listener | null = null
let nextId = 1

/**
 * In-app confirmation modal replacement for native window.confirm().
 * Works reliably inside sandboxed iframes and matches BioNOVA's RTL design system.
 */
export function confirmAction(message: string, options: ConfirmOptions = {}): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const req: ConfirmRequest = {
      id: nextId++,
      message,
      options,
      resolve,
    }
    if (listener) {
      listener(req)
    } else {
      resolve(false)
    }
  })
}

export function ConfirmDialogHost() {
  const [queue, setQueue] = useState<ConfirmRequest[]>([])

  useEffect(() => {
    listener = (req) => {
      setQueue((prev) => [...prev, req])
    }
    return () => {
      listener = null
    }
  }, [])

  const active = queue[0] || null

  const decide = (accepted: boolean) => {
    if (!active) return
    active.resolve(accepted)
    setQueue((prev) => prev.slice(1))
  }

  useEffect(() => {
    if (!active) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        decide(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active])

  if (!active) return null

  const destructive = active.options.destructive !== false
  const title = active.options.title || (destructive ? 'تأیید انجام عملیات' : 'تأیید درخواست')
  const confirmLabel = active.options.confirmLabel || (destructive ? 'بله، تأیید می‌کنم' : 'تأیید')
  const cancelLabel = active.options.cancelLabel || 'انصراف'

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-150"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="bionova-confirm-title"
      aria-describedby="bionova-confirm-desc"
      dir="rtl"
      onClick={() => decide(false)}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                destructive
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                  : 'bg-primary/10 text-primary'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="bionova-confirm-title"
              className="text-base font-black text-slate-900 dark:text-white"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => decide(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p
          id="bionova-confirm-desc"
          className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300"
        >
          {active.message}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => decide(false)}
            className="rounded-xl text-xs font-bold"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => decide(true)}
            autoFocus
            className="rounded-xl text-xs font-bold"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
