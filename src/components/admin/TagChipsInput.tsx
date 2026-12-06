import { useState, type KeyboardEvent } from 'react'
import { Plus, X, Check, Edit2, Tag } from 'lucide-react'

export function TagChipsInput({
  tags,
  onChange,
  placeholder = 'برچسب جدید بنویسید و Enter بزنید (مثلاً: قلب، فارماکولوژی)...',
}: {
  tags: string[]
  onChange: (next: string[]) => void
  placeholder?: string
}) {
  const [draft, setDraft] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingValue, setEditingValue] = useState('')

  const addTagsFromText = (raw: string) => {
    const parts = raw
      .split(/[,،\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!parts.length) return
    const next = [...tags]
    for (const part of parts) {
      if (!next.includes(part) && next.length < 50) {
        next.push(part)
      }
    }
    onChange(next)
    setDraft('')
  }

  const removeTag = (index: number) => {
    const next = tags.filter((_, i) => i !== index)
    if (editingIndex === index) setEditingIndex(null)
    else if (editingIndex !== null && index < editingIndex) setEditingIndex(editingIndex - 1)
    onChange(next)
  }

  const startEdit = (index: number) => {
    setEditingIndex(index)
    setEditingValue(tags[index] || '')
  }

  const commitEdit = () => {
    if (editingIndex === null) return
    const cleaned = editingValue.trim()
    if (!cleaned) {
      removeTag(editingIndex)
      setEditingIndex(null)
      return
    }
    const next = tags.map((t, i) => (i === editingIndex ? cleaned : t))
    onChange([...new Set(next)])
    setEditingIndex(null)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
      e.preventDefault()
      addTagsFromText(draft)
    } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
      removeTag(tags.length - 1)
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 p-2.5">
        {!tags.length && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 px-1 py-1">
            <Tag className="h-3.5 w-3.5" />
            هنوز برچسبی اضافه نشده است
          </span>
        )}
        {tags.map((tag, idx) =>
          editingIndex === idx ? (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center gap-1 rounded-lg border border-primary bg-white dark:bg-slate-900 px-2 py-1 text-xs"
            >
              <input
                aria-label="ویرایش متن برچسب"
                dir="auto"
                value={editingValue}
                onChange={(e) => setEditingValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commitEdit()
                  } else if (e.key === 'Escape') {
                    setEditingIndex(null)
                  }
                }}
                onBlur={commitEdit}
                className="w-28 bg-transparent text-xs focus:outline-none"
                autoFocus
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={commitEdit}
                aria-label="ذخیره ویرایش برچسب"
                className="text-emerald-600 hover:text-emerald-700"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </span>
          ) : (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => startEdit(idx)}
                className="inline-flex min-w-0 items-center gap-1 hover:text-primary"
                title="کلیک برای ویرایش برچسب"
              >
                <bdi className="min-w-0 [overflow-wrap:anywhere]">{tag}</bdi>
                <Edit2 className="h-3 w-3 shrink-0 opacity-40 hover:opacity-100" />
              </button>
              <button
                type="button"
                onClick={() => removeTag(idx)}
                aria-label={`حذف برچسب ${tag}`}
                className="shrink-0 rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          aria-label="برچسب جدید"
          dir="auto"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:border-primary focus:outline-none"
        />
        <button
          type="button"
          onClick={() => addTagsFromText(draft)}
          disabled={!draft.trim()}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          افزودن
        </button>
      </div>

      <p className="text-[11px] text-slate-500">
        می‌توانید چند برچسب را با ویرگول هم‌زمان اضافه کنید، روی هر برچسب برای ویرایش کلیک کنید یا با دکمه × آن را حذف نمایید.
      </p>
    </div>
  )
}
