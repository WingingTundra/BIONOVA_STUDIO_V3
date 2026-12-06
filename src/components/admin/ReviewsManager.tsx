import { apiFetch } from '@/lib/api'
import React, { useState, useEffect } from 'react'
import {
  Star,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Filter,
  Search,
  Reply,
  Trash2,
  Sparkles,
  User,
  ThumbsUp
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import type { EventReview } from '@/lib/content'

export function ReviewsManager() {
  const { openCustomer360 } = useAdminWorkspace()
  const [reviews, setReviews] = useState<EventReview[]>([])
  const [loading, setLoading] = useState(true)
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending' | 'hidden'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [replyingId, setReplyingId] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)

  const fetchReviews = () => {
    setLoading(true)
    apiFetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setReviews(data)
        }
      })
      .catch(() => toast.error('خطا در دریافت نظرات'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchReviews()
  }, [])

  const handleUpdateStatus = async (id: string, status: 'approved' | 'hidden') => {
    try {
      const res = await apiFetch(`/api/reviews/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      if (res.ok) {
        toast.success(`وضعیت نظر به ${status === 'approved' ? 'تأییدشده' : 'مخفی'} تغییر یافت.`)
        fetchReviews()
      }
    } catch {
      toast.error('خطای شبکه')
    }
  }

  const handleSendReply = async (id: string) => {
    if (!replyText.trim()) return
    try {
      const res = await apiFetch(`/api/reviews/${id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: replyText.trim() })
      })
      if (res.ok) {
        toast.success('پاسخ مدیر با موفقیت ثبت شد.')
        setReplyingId(null)
        setReplyText('')
        fetchReviews()
      }
    } catch {
      toast.error('خطای شبکه')
    }
  }

  const handleDelete = async (id: string) => {
    if (!(await confirmAction('آیا از حذف این بازخورد اطمینان دارید؟', { title: 'حذف بازخورد کاربر', confirmLabel: 'بله، حذف شود' }))) return
    try {
      const res = await apiFetch(`/api/reviews/${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('بازخورد با موفقیت حذف شد.')
        fetchReviews()
      }
    } catch {
      toast.error('خطای شبکه')
    }
  }

  // Filtered reviews
  const filtered = reviews.filter((r) => {
    if (ratingFilter !== 'all' && r.rating !== ratingFilter) return false
    if (statusFilter !== 'all' && r.status !== statusFilter) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      return (
        r.userName.toLowerCase().includes(q) ||
        r.eventTitle.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      )
    }
    return true
  })

  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '۵.۰'

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-md">
              <Star className="h-6 w-6 fill-white" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-navy dark:text-white">
                مدیریت نظرات و بازخورد دانشجویان (Reviews & Feedback)
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                بررسی نظرات و امتیازات ثبت‌شده برای رویدادها، پاسخ‌گویی رسمی مدیر، فیلتر بر اساس امتیاز و تأیید نمایش در سایت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 text-center dark:bg-amber-950/30 dark:border-amber-900/40">
              <span className="text-[10px] text-slate-500 block font-bold">میانگین رضایت</span>
              <span className="text-lg font-extrabold text-amber-600 font-mono">★ {averageRating}</span>
            </div>
            <Button variant="outline" size="sm" onClick={fetchReviews} className="text-xs font-bold">
              به‌روزرسانی
            </Button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
          <div className="relative w-64">
            <Search className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در نظرات، دانشجو یا رویداد..."
              className="h-8 pr-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 font-bold">امتیاز:</span>
            {[
              { id: 'all', label: 'همه' },
              { id: 5, label: '۵ ستاره' },
              { id: 4, label: '۴ ستاره' },
              { id: 3, label: '۳ ستاره' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setRatingFilter(f.id as any)}
                className={`rounded-lg px-2.5 py-1 font-bold transition-all ${
                  ratingFilter === f.id
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}

            <span className="text-slate-300 mr-2">|</span>

            <span className="text-slate-500 font-bold">وضعیت:</span>
            {[
              { id: 'all', label: 'همه' },
              { id: 'approved', label: 'تأییدشده' },
              { id: 'pending', label: 'در انتظار' },
              { id: 'hidden', label: 'مخفی' }
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setStatusFilter(s.id as any)}
                className={`rounded-lg px-2.5 py-1 font-bold transition-all ${
                  statusFilter === s.id
                    ? 'bg-navy text-white dark:bg-primary shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-xs">
          <span className="font-bold text-slate-900 dark:text-white">
            {selectedIds.length.toLocaleString('fa-IR')} نظر انتخاب شده است
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['approve', 'تأیید و انتشار گروهی', 'bg-emerald-600 hover:bg-emerald-700 text-white'],
                ['hide', 'مخفی‌سازی گروهی', 'bg-amber-600 hover:bg-amber-700 text-white'],
                ['delete', 'حذف گروهی', 'bg-rose-600 hover:bg-rose-700 text-white'],
              ] as const
            ).map(([action, label, cls]) => (
              <Button
                key={action}
                type="button"
                size="sm"
                disabled={bulkBusy}
                onClick={async () => {
                  if (action === 'delete') {
                    const ok = await confirmAction(
                      `آیا از حذف دائمی ${selectedIds.length.toLocaleString('fa-IR')} بازخورد انتخاب‌شده مطمئن هستید؟`,
                      { title: 'حذف گروهی نظرات', confirmLabel: 'بله، حذف شوند' }
                    )
                    if (!ok) return
                  }
                  setBulkBusy(true)
                  try {
                    const res = await apiFetch('/api/admin/bulk/reviews', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ids: selectedIds, action }),
                    })
                    const d = await res.json().catch(() => ({}))
                    if (!res.ok) throw new Error(d.error || 'عملیات گروهی انجام نشد.')
                    toast.success(`${Number(d.updatedCount || 0).toLocaleString('fa-IR')} نظر به‌روزرسانی شد.`)
                    setSelectedIds([])
                    fetchReviews()
                  } catch (e: any) {
                    toast.error(e?.message || 'خطا در عملیات گروهی')
                  } finally {
                    setBulkBusy(false)
                  }
                }}
                className={`h-8 text-xs font-bold ${cls}`}
              >
                {label}
              </Button>
            ))}
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedIds([])} className="h-8 text-xs">
              لغو انتخاب
            </Button>
          </div>
        </div>
      )}

      {/* Reviews List */}
      <div className="space-y-4">
        {filtered.map((rev) => (
          <div
            key={rev.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition-all"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(rev.id)}
                  onChange={(e) =>
                    setSelectedIds((prev) =>
                      e.target.checked ? [...prev, rev.id] : prev.filter((id) => id !== rev.id)
                    )
                  }
                  aria-label={`انتخاب نظر ${rev.userName}`}
                  className="h-4 w-4 accent-primary shrink-0"
                />
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 font-bold dark:bg-slate-800 dark:text-slate-300">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openCustomer360({ id: (rev as any).userId, name: rev.userName })}
                      className="font-extrabold text-xs text-navy dark:text-white hover:text-primary hover:underline"
                      title="مشاهده پرونده ۳۶۰ درجه کاربر"
                    >
                      {rev.userName}
                    </button>
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary dark:text-violet-300">
                      رویداد: {rev.eventTitle}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="font-mono">
                      {new Date(rev.createdAt).toLocaleDateString('fa-IR')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Star Rating Display */}
              <div className="flex items-center gap-1 text-amber-500">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${
                      star <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                    }`}
                  />
                ))}
                <span className="font-mono font-bold mr-1 text-xs text-slate-600 dark:text-slate-400">
                  ({rev.rating}/۵)
                </span>
              </div>
            </div>

            {/* Comment Text */}
            <p className="mt-3 text-xs leading-7 text-slate-700 dark:text-slate-300 bg-slate-50/50 p-3 rounded-xl dark:bg-slate-800/30">
              {rev.comment}
            </p>

            {/* Admin Reply If Any */}
            {rev.adminReply && (
              <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-950 dark:border-indigo-900/40 dark:bg-indigo-950/30 dark:text-indigo-200">
                <div className="flex items-center gap-1.5 font-bold text-primary">
                  <Reply className="h-3.5 w-3.5" />
                  پاسخ تیم مدیریت بایونوا:
                </div>
                <p className="mt-1 leading-6">{rev.adminReply}</p>
              </div>
            )}

            {/* Reply Input Form */}
            {replyingId === rev.id && (
              <div className="mt-3 space-y-2 border-t pt-3 dark:border-slate-800">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  ثبت پاسخ اختصاصی برای {rev.userName}:
                </label>
                <Textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="متن پاسخ خود را به صورت محترمانه و حرفه‌ای وارد کنید..."
                  rows={2}
                  className="text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setReplyingId(null)}>
                    انصراف
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleSendReply(rev.id)}
                    className="bg-navy text-xs font-bold text-white hover:bg-navy/90"
                  >
                    ارسال پاسخ
                  </Button>
                </div>
              </div>
            )}

            {/* Actions Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleUpdateStatus(rev.id, rev.status === 'approved' ? 'hidden' : 'approved')}
                  className="gap-1.5 text-xs font-bold"
                >
                  {rev.status === 'approved' ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                      مخفی‌سازی نظر
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      تأیید و انتشار نظر
                    </>
                  )}
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setReplyingId(rev.id)
                    setReplyText(rev.adminReply || '')
                  }}
                  className="gap-1.5 text-xs font-bold"
                >
                  <Reply className="h-3.5 w-3.5 text-primary" />
                  {rev.adminReply ? 'ویرایش پاسخ' : 'پاسخ به کاربر'}
                </Button>
              </div>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDelete(rev.id)}
                className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center text-xs text-muted-foreground dark:border-slate-800 dark:bg-slate-900">
            هیچ نظری با فیلتر انتخابی یافت نشد.
          </div>
        )}
      </div>
    </div>
  )
}
