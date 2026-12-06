import { useEffect, useRef, useState } from 'react'
import { ChevronDown, MessageSquarePlus, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export type CannedReplyCategory = 'ticket' | 'receipt_reject' | 'contact' | 'service_center'

export interface CannedReplyItem {
  id: string
  title: string
  category: CannedReplyCategory
  body: string
  isDefault?: boolean
}

interface CannedReplyPickerProps {
  category?: 'all' | CannedReplyCategory
  onInsert: (text: string) => void
  label?: string
}

export function CannedReplyPicker({
  category = 'all',
  onInsert,
  label = 'پاسخ آماده'
}: CannedReplyPickerProps) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<CannedReplyItem[]>([])
  const [loadedKey, setLoadedKey] = useState<string>('')
  const [showAdd, setShowAdd] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')
  const [saving, setSaving] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const load = async () => {
    try {
      const qs = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : ''
      const res = await apiFetch(`/api/admin/canned-replies${qs}`)
      if (res.ok) {
        const data = await res.json()
        setItems(Array.isArray(data.items) ? data.items : [])
        setLoadedKey(category)
      }
    } catch {
      // non-blocking
    }
  }

  useEffect(() => {
    if (open && loadedKey !== category) {
      void load()
    }
  }, [open, category, loadedKey])

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onDocClick)
    return () => window.removeEventListener('mousedown', onDocClick)
  }, [open])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !newBody.trim()) return
    setSaving(true)
    try {
      const res = await apiFetch('/api/admin/canned-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: category === 'all' ? 'ticket' : category,
          body: newBody.trim()
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره قالب')
      if (data.item) {
        setItems((prev) => [data.item, ...prev])
      }
      setNewTitle('')
      setNewBody('')
      setShowAdd(false)
      toast.success('قالب پاسخ آماده ذخیره شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت قالب')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await apiFetch(`/api/admin/canned-replies/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      })
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id))
        toast.success('قالب حذف شد.')
      }
    } catch {
      toast.error('حذف قالب انجام نشد.')
    }
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((p) => !p)}
        className="h-8 gap-1.5 text-xs font-bold"
      >
        <MessageSquarePlus className="h-3.5 w-3.5 text-primary" />
        <span>{label}</span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </Button>

      {open && (
        <div
          dir="rtl"
          className="absolute start-0 bottom-10 z-50 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              بانک پاسخ‌های آماده
            </span>
            <button
              type="button"
              onClick={() => setShowAdd((p) => !p)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
            >
              <Plus className="h-3 w-3" />
              {showAdd ? 'بازگشت' : 'قالب جدید'}
            </button>
          </div>

          {showAdd ? (
            <form onSubmit={handleCreate} className="p-3 space-y-2.5">
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="عنوان کوتاه قالب..."
                className="h-8 text-xs"
                required
              />
              <textarea
                rows={3}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="متن کامل پاسخ..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-xs"
                required
              />
              <Button type="submit" size="sm" disabled={saving} className="w-full h-8 text-xs font-bold">
                {saving ? 'در حال ذخیره...' : 'ذخیره قالب در بانک'}
              </Button>
            </form>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {items.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-400">قالبی در این دسته ثبت نشده است.</p>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onInsert(item.body)
                        setOpen(false)
                      }}
                      className="flex-1 text-right space-y-0.5 min-w-0"
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{item.body}</p>
                    </button>
                    {!item.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`حذف قالب ${item.title}`}
                        className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
