import {ArchiveButton} from './ArchiveControls'
import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import {
  LifeBuoy,
  MessageSquare,
  Send,
  CheckCircle,
  Clock,
  AlertCircle,
  Filter,
  RefreshCw,
  Search,
  User,
  ArrowRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { CannedReplyPicker } from './CannedReplyPicker'

export function TicketsManager() {
  const { user } = useAuth()
  const { openCustomer360 } = useAdminWorkspace()
  const [tickets, setTickets] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTicket, setActiveTicket] = useState<any | null>(null)
  const [replyText, setReplyText] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)

  const loadTickets = async () => {
    setLoading(true)
    try {
      const url = statusFilter === 'all' ? '/api/admin/tickets' : `/api/admin/tickets?status=${statusFilter}`
      const res = await apiFetch(url)
      const data = await res.json();if(!res.ok)throw Error(data.error||'دریافت درخواست‌ها ناموفق بود.')
      if (Array.isArray(data)) {
        setTickets(data)
        if (activeTicket) {
          const updated = data.find((t: any) => t.id === activeTicket.id)
          if (updated) setActiveTicket(updated)
        }
      }
    } catch (err: any) {
      toast.error('خطا در دریافت تیکت‌ها: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTickets();const timer=setInterval(loadTickets,10000);return()=>clearInterval(timer)
  }, [statusFilter])

  const handleSendReply = async () => {
    if (!activeTicket || !replyText.trim()) return
    setSendingReply(true)
    try {
      const res = await apiFetch(`/api/tickets/${activeTicket.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: replyText.trim(),
          senderType: 'admin',
          senderName: user?.name || 'پشتیبانی فنی و آموزشی بایونوا'
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در ارسال پاسخ')

      toast.success('پاسخ شما برای کاربر ارسال و ثبت شد.')
      setReplyText('')
      setActiveTicket(data.ticket)
      loadTickets()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setSendingReply(false)
    }
  }

  const handleStatusChange = async (newStatus: string) => {
    if (!activeTicket) return
    try {
      const res = await apiFetch(`/api/admin/tickets/${activeTicket.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در تغییر وضعیت')

      toast.success(`وضعیت تیکت به «${newStatus === 'closed' ? 'بسته شده' : 'در حال بررسی'}» تغییر یافت.`)
      setActiveTicket(data.ticket)
      loadTickets()
    } catch (err: any) {
      toast.error(err.message)
    }
  }

  const filteredTickets = tickets.filter(
    (t) =>
      t.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.userName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.ticketNumber?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-black text-navy dark:text-white flex items-center gap-2">
            <LifeBuoy className="h-6 w-6 text-primary" />
            کنسول مدیریت تیکت‌های پشتیبانی کاربران
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            رسیدگی به درخواست‌های فنی، مالی، آموزشی و صدور مدارک با ثبت تاریخچه پاسخ‌ها
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadTickets}
            disabled={loading}
            className="text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ml-1.5 ${loading ? 'animate-spin' : ''}`} />
            به‌روزرسانی
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tickets List Column */}
        <div className="lg:col-span-5 space-y-3">
          {/* Filter Bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="شماره تیکت، موضوع یا نام کاربر..."
                className="h-9 pr-8 text-xs bg-white dark:bg-slate-900"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs text-navy dark:text-white"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="open">تیکت‌های باز</option>
              <option value="in_progress">در حال بررسی</option>
              <option value="closed">بسته شده</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 p-2.5 text-[11px]">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {selectedIds.length.toLocaleString('fa-IR')} تیکت انتخاب‌شده
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['in_progress', 'در حال بررسی'],
                    ['closed', 'بستن گروهی'],
                    ['open', 'باز کردن'],
                  ] as const
                ).map(([st, label]) => (
                  <Button
                    key={st}
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={bulkBusy}
                    onClick={async () => {
                      setBulkBusy(true)
                      try {
                        const res = await apiFetch('/api/admin/bulk/tickets', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ ids: selectedIds, status: st }),
                        })
                        const d = await res.json().catch(() => ({}))
                        if (!res.ok) throw new Error(d.error || 'تغییر وضعیت گروهی انجام نشد.')
                        toast.success(`${Number(d.updatedCount || 0).toLocaleString('fa-IR')} تیکت به‌روزرسانی شد.`)
                        setSelectedIds([])
                        void loadTickets()
                      } catch (err: any) {
                        toast.error(err?.message || 'خطا در تغییر گروهی تیکت‌ها')
                      } finally {
                        setBulkBusy(false)
                      }
                    }}
                    className="h-7 px-2 text-[11px] font-bold"
                  >
                    {label}
                  </Button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-1.5 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  لغو
                </button>
              </div>
            </div>
          )}

          {/* Ticket Cards */}
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {loading && tickets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">در حال دریافت تیکت‌ها...</div>
            ) : filteredTickets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs border border-dashed rounded-xl p-6">
                هیچ تیکتی با این مشخصات یافت نشد.
              </div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = activeTicket?.id === t.id
                const isChecked = selectedIds.includes(t.id)
                return (
                  <div
                    key={t.id}
                    onClick={() => setActiveTicket(t)}
                    className={`p-3.5 rounded-xl border text-right cursor-pointer transition-all ${
                      isSelected
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id)
                            )
                          }
                          aria-label={`انتخاب تیکت ${t.ticketNumber || t.subject}`}
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span className="font-mono text-[10px] text-slate-400 font-bold">{t.ticketNumber}</span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          t.status === 'open'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                            : t.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        }`}
                      >
                        {t.status === 'open' ? 'جدید / باز' : t.status === 'in_progress' ? 'در حال پیگیری' : 'بسته شده'}
                      </span>
                    </div>

                    <div className="font-bold text-xs text-navy dark:text-white line-clamp-1 mb-1">
                      {t.subject}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{t.userName}</span>
                      <span className="font-mono text-[10px]">
                        {new Date(t.updatedAt || t.createdAt).toLocaleDateString('fa-IR')}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Ticket Details & Conversation Column */}
        <div className="lg:col-span-7">
          {activeTicket ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">{activeTicket.ticketNumber}</span>
                    <h3 className="font-bold text-base text-navy dark:text-white">{activeTicket.subject}</h3>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        openCustomer360({
                          id: activeTicket.userId,
                          name: activeTicket.userName,
                          email: activeTicket.userEmail,
                          phone: activeTicket.userPhone,
                        })
                      }
                      className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 hover:text-primary hover:underline"
                      title="مشاهده پرونده ۳۶۰ درجه کاربر"
                    >
                      <User className="h-3.5 w-3.5 text-primary" />
                      <span>کاربر: {activeTicket.userName}</span>
                    </button>
                    {activeTicket.userPhone && <span>تماس: {activeTicket.userPhone}</span>}
                    {activeTicket.userEmail && <span>ایمیل: {activeTicket.userEmail}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <ArchiveButton kind="tickets" id={activeTicket.id} onDone={()=>{setActiveTicket(null);loadTickets()}}/>
                  {activeTicket.status !== 'closed' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStatusChange('closed')}
                      className="text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      بستن تیکت
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStatusChange('open')}
                      className="text-xs text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                    >
                      بازگشایی مجدد
                    </Button>
                  )}
                </div>
              </div>

              {/* Message Thread */}
              <div className="space-y-3 max-h-[360px] overflow-y-auto p-2">
                {activeTicket.messages?.map((m: any, idx: number) => {
                  const isAdmin = m.sender === 'admin'
                  return (
                    <div
                      key={m.id || idx}
                      className={`flex flex-col ${isAdmin ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl p-3.5 text-xs ${
                          isAdmin
                            ? 'bg-primary text-white rounded-tr-none'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-none'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 mb-1 text-[10px] opacity-80 font-semibold">
                          <span>{m.senderName}</span>
                          <span className="font-mono">
                            {new Date(m.timestamp).toLocaleTimeString('fa-IR', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{m.message}</p>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Reply Box */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">ارسال پاسخ پشتیبانی</span>
                  <CannedReplyPicker
                    category="ticket"
                    label="بانک پاسخ‌های آماده"
                    onInsert={(txt) => setReplyText((prev) => (prev ? `${prev}\n${txt}` : txt))}
                  />
                </div>
                <Textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="متن پاسخ رسمی کارشناس به این تیکت..."
                  rows={3}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={handleSendReply}
                    disabled={sendingReply || !replyText.trim()}
                    className="text-xs bg-primary text-white hover:bg-primary/90"
                  >
                    <Send className={`h-3.5 w-3.5 ml-1.5 ${sendingReply ? 'animate-spin' : ''}`} />
                    {sendingReply ? 'در حال ارسال...' : 'ارسال پاسخ به کاربر'}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-400 text-xs p-8 text-center">
              <MessageSquare className="h-10 w-10 mb-2 text-slate-300 dark:text-slate-600" />
              برای مشاهده مکالمات و ارسال پاسخ، یکی از تیکت‌ها را از لیست انتخاب کنید.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
