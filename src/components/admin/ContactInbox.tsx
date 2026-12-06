import { useEffect, useMemo, useState } from 'react'
import { Check, CheckCircle2, Copy, Mail, MailOpen, Phone, RefreshCw, Search, Send } from 'lucide-react'
import { apiJson } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { ArchiveButton } from './ArchiveControls'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { CannedReplyPicker } from './CannedReplyPicker'

export function ContactInbox() {
  const { openCustomer360 } = useAdminWorkspace()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'unread' | 'replied'>('all')
  const [search, setSearch] = useState('')
  const [noteTargetId, setNoteTargetId] = useState<string | null>(null)
  const [noteText, setNoteText] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const data = await apiJson('/api/admin/contact/messages')
      setItems(Array.isArray(data) ? data : [])
    } catch (e: any) {
      setError(e.message || 'دریافت پیام‌های فرم تماس ناموفق بود.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    const timer = setInterval(() => void load(true), 15000)
    return () => clearInterval(timer)
  }, [])

  const isMessageRead = (m: any) => Boolean(m.isRead || m.read || m.replied || m.repliedAt)
  const isMessageReplied = (m: any) => Boolean(m.replied || m.repliedAt)

  const unreadCount = useMemo(() => items.filter((m) => !isMessageRead(m)).length, [items])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((m) => {
      if (filter === 'unread' && isMessageRead(m)) return false
      if (filter === 'replied' && !isMessageReplied(m)) return false
      if (!q) return true
      return [m.name, m.email, m.phone, m.subject, m.message, m.replyNote]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [items, filter, search])

  const toggleRead = async (m: any) => {
    const nextRead = !isMessageRead(m)
    setSavingId(m.id)
    try {
      const res = await apiJson(`/api/admin/contact/messages/${m.id}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: nextRead }),
      })
      setItems((prev) => prev.map((x) => (x.id === m.id ? res.item : x)))
      toast.success(nextRead ? 'پیام به عنوان خوانده‌شده علامت خورد.' : 'پیام به حالت خوانده‌نشده برگشت.')
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت پیام انجام نشد.')
    } finally {
      setSavingId(null)
    }
  }

  const saveReplyNote = async (id: string) => {
    if (!noteText.trim()) return
    setSavingId(id)
    try {
      const res = await apiJson(`/api/admin/contact/messages/${id}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: true, replyNote: noteText.trim() }),
      })
      setItems((prev) => prev.map((x) => (x.id === id ? res.item : x)))
      setNoteTargetId(null)
      setNoteText('')
      toast.success('یادداشت پیگیری ثبت شد و پیام به وضعیت پیگیری‌شده تغییر یافت.')
    } catch (e: any) {
      toast.error(e.message || 'ذخیره یادداشت پیگیری ناموفق بود.')
    } finally {
      setSavingId(null)
    }
  }

  const copyContact = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} کپی شد.`)
    } catch {
      toast.error('کپی انجام نشد.')
    }
  }

  return (
    <section
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            <span>صندوق پیام‌های فرم تماس با ما و درخواست مشاوره ({items.length.toLocaleString('fa-IR')})</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {unreadCount > 0
              ? `${unreadCount.toLocaleString('fa-IR')} پیام خوانده‌نشده منتظر بررسی`
              : 'همه پیام‌های فرم تماس بررسی شده‌اند.'}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void load()}
          disabled={loading}
          className="gap-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>بروزرسانی</span>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو نام، ایمیل، تلفن یا متن پیام..."
            className="h-9 ps-8 text-xs bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
          {(
            [
              ['all', `همه (${items.length.toLocaleString('fa-IR')})`],
              ['unread', `خوانده‌نشده (${unreadCount.toLocaleString('fa-IR')})`],
              ['replied', 'پیگیری‌شده'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md px-3 py-1.5 font-semibold transition-colors whitespace-nowrap ${
                filter === key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          پیامی مطابق با فیلتر انتخابی ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => {
            const read = isMessageRead(m)
            const replied = isMessageReplied(m)
            return (
              <article
                key={m.id}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  read
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    : 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {m.subject || 'پیام فرم تماس'}
                      </strong>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <button
                        type="button"
                        onClick={() =>
                          openCustomer360({
                            id: m.userId,
                            name: m.name,
                            email: m.email,
                            phone: m.phone,
                          })
                        }
                        className="font-semibold text-slate-700 dark:text-slate-300 hover:text-primary hover:underline"
                        title="جستجو و مشاهده پرونده ۳۶۰ درجه کاربر"
                      >
                        {m.name}
                      </button>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={`font-bold ${
                          replied
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : read
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {replied ? 'پیگیری‌شده' : read ? 'خوانده‌شده' : 'جدید / خوانده‌نشده'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      {m.email && (
                        <button
                          type="button"
                          onClick={() => void copyContact(m.email, 'ایمیل')}
                          className="inline-flex items-center gap-1 hover:text-primary font-mono"
                          dir="ltr"
                        >
                          <Copy className="h-3 w-3" />
                          {m.email}
                        </button>
                      )}
                      {m.phone && (
                        <button
                          type="button"
                          onClick={() => void copyContact(m.phone, 'شماره تماس')}
                          className="inline-flex items-center gap-1 hover:text-primary font-mono"
                          dir="ltr"
                        >
                          <Phone className="h-3 w-3" />
                          {m.phone}
                        </button>
                      )}
                      <span className="tabular-nums">
                        {m.createdAt ? new Date(m.createdAt).toLocaleString('fa-IR') : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingId === m.id}
                      onClick={() => void toggleRead(m)}
                      className="h-8 gap-1 text-[11px]"
                    >
                      {read ? <MailOpen className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                      <span>{read ? 'خوانده‌نشده' : 'خوانده شد'}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNoteTargetId(noteTargetId === m.id ? null : m.id)
                        setNoteText(m.replyNote || '')
                      }}
                      className="h-8 text-[11px]"
                    >
                      {m.replyNote ? 'ویرایش یادداشت پیگیری' : 'ثبت یادداشت پیگیری'}
                    </Button>
                    <ArchiveButton kind="contacts" id={m.id} onDone={() => void load(true)} />
                  </div>
                </div>

                <p className="text-xs leading-7 text-slate-700 dark:text-slate-200 whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-slate-950/60 p-3 border border-slate-100 dark:border-slate-800">
                  {m.message}
                </p>

                {m.replyNote && noteTargetId !== m.id && (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold">یادداشت پیگیری داخلی:</p>
                      <p className="whitespace-pre-wrap">{m.replyNote}</p>
                    </div>
                  </div>
                )}

                {noteTargetId === m.id && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        یادداشت پیگیری داخلی
                      </span>
                      <CannedReplyPicker
                        category="contact"
                        label="الگوی آماده پیگیری"
                        onInsert={(txt) => setNoteText((prev) => (prev ? `${prev}\n${txt}` : txt))}
                      />
                    </div>
                    <Textarea
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="نتیجه تماس، ایمیل ارسالی یا وضعیت پیگیری این پیام را ثبت کنید..."
                      className="text-xs bg-white dark:bg-slate-900"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={savingId === m.id || !noteText.trim()}
                        onClick={() => void saveReplyNote(m.id)}
                        className="h-8 gap-1.5 text-xs font-bold bg-primary text-white"
                      >
                        <Send className="h-3 w-3" />
                        <span>ذخیره یادداشت و ثبت پیگیری</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setNoteTargetId(null)
                          setNoteText('')
                        }}
                        className="h-8 text-xs"
                      >
                        انصراف
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
