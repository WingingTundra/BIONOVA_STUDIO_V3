import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Briefcase,
  Calendar,
  CreditCard,
  FileText,
  LifeBuoy,
  Loader2,
  Search,
  User,
  X
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { apiFetch } from '@/lib/api'
import { getVisibleNavGroups, type AdminTab } from '@/lib/adminNavigation'
import { normalizeAdminTab } from '@/lib/adminPermissions'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { AdminNavIcon } from './AdminNavigation'

interface AdminCommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: any
  onSelectTab: (tab: AdminTab, subtab?: string) => void
}

interface SearchResultsPayload {
  users: { id: string; name: string; email?: string; phone?: string; role?: string }[]
  orders: { id: string; title?: string; userName?: string; amountToman?: number; status?: string }[]
  tickets: { id: string; ticketNumber?: string; subject: string; userName?: string; status?: string }[]
  courses: { id: string; title: string; status?: string }[]
  services: { id: string; trackingCode?: string; title: string; status?: string }[]
  content: { id: string; title: string; kind: string; tab?: string }[]
}

const EMPTY_RESULTS: SearchResultsPayload = {
  users: [],
  orders: [],
  tickets: [],
  courses: [],
  services: [],
  content: []
}

export function AdminCommandPalette({
  open,
  onOpenChange,
  user,
  onSelectTab
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<SearchResultsPayload>(EMPTY_RESULTS)
  const inputRef = useRef<HTMLInputElement>(null)
  const { openCustomer360 } = useAdminWorkspace()

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      }, 30)
    } else {
      setQuery('')
      setResults(EMPTY_RESULTS)
    }
  }, [open])

  const navMatches = useMemo(() => {
    const groups = getVisibleNavGroups(user, query)
    return groups.flatMap((g) => g.items.map((item) => ({ groupTitle: g.title, item }))).slice(0, 8)
  }, [user, query])

  useEffect(() => {
    if (!open) return
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults(EMPTY_RESULTS)
      setLoading(false)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await apiFetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal
        })
        if (res.ok) {
          const data = await res.json()
          setResults({
            users: Array.isArray(data.users) ? data.users : [],
            orders: Array.isArray(data.orders) ? data.orders : [],
            tickets: Array.isArray(data.tickets) ? data.tickets : [],
            courses: Array.isArray(data.courses) ? data.courses : [],
            services: Array.isArray(data.services) ? data.services : [],
            content: Array.isArray(data.content) ? data.content : []
          })
        }
      } catch {
        // ignore abort or transient error
      } finally {
        setLoading(false)
      }
    }, 240)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query])

  const jumpTo = (rawTab: string, subtab?: string) => {
    const norm = normalizeAdminTab(rawTab)
    onSelectTab(norm.tab as AdminTab, subtab || norm.subtab)
    onOpenChange(false)
  }

  const hasRemoteResults =
    results.users.length +
      results.orders.length +
      results.tickets.length +
      results.courses.length +
      results.services.length +
      results.content.length >
    0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        hideCloseButton
        className="max-w-2xl p-0 gap-0 overflow-hidden bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
      >
        <DialogTitle className="sr-only">جستجوی سراسری پنل مدیریت</DialogTitle>
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 px-3.5 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی بخش‌ها، کاربران، سفارش‌ها..."
            className="min-w-0 w-full flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none truncate"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
              aria-label="پاک کردن عبارت"
              className="shrink-0 rounded-md px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              پاک کردن
            </button>
          )}
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-800 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="بستن جستجو"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {navMatches.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                بخش‌ها و ابزارهای مدیریتی
              </p>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {navMatches.map(({ groupTitle, item }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpTo(item.id)}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-100 dark:border-slate-800 px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <AdminNavIcon name={item.icon} className="h-4 w-4 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.label}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{groupTitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.users.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                کاربران (مشاهده پرونده ۳۶۰ درجه)
              </p>
              <div className="space-y-1">
                {results.users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      openCustomer360({ id: u.id, name: u.name, email: u.email, phone: u.phone })
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <User className="h-4 w-4 text-indigo-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{u.name}</span>
                      <span className="text-[11px] text-slate-500 truncate">{u.email || u.phone}</span>
                    </span>
                    <span className="text-[10px] font-semibold text-primary shrink-0">پرونده کاربر</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.orders.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">سفارش‌ها</p>
              <div className="space-y-1">
                {results.orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => jumpTo('orders')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CreditCard className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {o.userName || 'کاربر'} · {o.title || o.id}
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {Number(o.amountToman || 0).toLocaleString('fa-IR')} تومان
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.tickets.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">تیکت‌های پشتیبانی</p>
              <div className="space-y-1">
                {results.tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => jumpTo('tickets')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <LifeBuoy className="h-4 w-4 text-amber-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {t.ticketNumber ? `[${t.ticketNumber}] ` : ''}{t.subject}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">{t.userName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.courses.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">دوره‌ها و رویدادها</p>
              <div className="space-y-1">
                {results.courses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => jumpTo('events_mgmt', 'events')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Calendar className="h-4 w-4 text-sky-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{c.title}</span>
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">{c.status || 'فعال'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.services.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">درخواست‌های خدمات</p>
              <div className="space-y-1">
                {results.services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => jumpTo('services_center')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Briefcase className="h-4 w-4 text-teal-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.title}</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">{s.trackingCode || s.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.content.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">محتوا و منابع</p>
              <div className="space-y-1">
                {results.content.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => jumpTo(item.tab || 'media')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-violet-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.title}</span>
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">{item.kind}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {query.trim().length >= 2 && !loading && navMatches.length === 0 && !hasRemoteResults && (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              نتیجه‌ای مطابق با «{query}» در بخش‌ها یا رکوردهای مجاز یافت نشد.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
