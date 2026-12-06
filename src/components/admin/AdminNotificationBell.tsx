import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Bell, CheckCircle2, Clock } from 'lucide-react'
import type { CommandCenterGroup } from './AdminDashboardOverview'
import type { AdminTab } from '@/lib/adminNavigation'
import { canOpenAdminTab, normalizeAdminTab } from '@/lib/adminPermissions'

interface AdminNotificationBellProps {
  user: any
  commandGroups: CommandCenterGroup[]
  onSelectTab: (tab: AdminTab, subtab?: string) => void
}

export function AdminNotificationBell({ user, commandGroups, onSelectTab }: AdminNotificationBellProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const actionable = (commandGroups || []).filter(
    (g) => (g.count || 0) > 0 && canOpenAdminTab(user, g.tab)
  )
  const totalCount = actionable.reduce((sum, g) => sum + (g.count || 0), 0)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onEsc)
    return () => {
      window.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const handleJump = (rawTab: string) => {
    const normalized = normalizeAdminTab(rawTab)
    onSelectTab(normalized.tab as AdminTab, normalized.subtab)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="صندوق اقدام‌ها و اعلان‌های فوری مدیریت"
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/50 hover:text-primary transition-colors"
      >
        <Bell className="h-4 w-4" />
        {totalCount > 0 && (
          <span className="absolute -top-1.5 -end-1.5 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold tabular-nums flex items-center justify-center shadow-sm">
            {totalCount > 99 ? '+۹۹' : totalCount.toLocaleString('fa-IR')}
          </span>
        )}
      </button>

      {open && (
        <div
          dir="rtl"
          className="fixed inset-x-3 top-[76px] w-auto sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-96 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">صندوق اقدام‌های فوری</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {totalCount > 0
                  ? `${totalCount.toLocaleString('fa-IR')} مورد نیازمند بررسی در صف شما`
                  : 'صف بررسی‌های شما کاملاً به‌روز است'}
              </p>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {actionable.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                <span>همه موارد صف با موفقیت رسیدگی شده‌اند.</span>
              </div>
            ) : (
              actionable.map((group) => (
                <div key={`${group.tab}-${group.title}`} className="p-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <button
                    type="button"
                    onClick={() => handleJump(group.tab)}
                    className="w-full text-right space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{group.title}</span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-700 dark:text-amber-300">
                        {group.count.toLocaleString('fa-IR')} مورد
                        <ArrowLeft className="h-3 w-3" />
                      </span>
                    </div>
                    {group.items.slice(0, 2).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400"
                      >
                        <span className="truncate">• {entry.title}</span>
                        {entry.at && (
                          <span className="inline-flex items-center gap-1 shrink-0 text-[10px]">
                            <Clock className="h-2.5 w-2.5" />
                            {new Date(entry.at).toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                    ))}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
