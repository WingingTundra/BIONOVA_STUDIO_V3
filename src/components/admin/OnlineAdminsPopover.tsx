import { useEffect, useRef, useState } from 'react'
import { MapPin, MessageSquare, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useAdminPresence } from '@/context/AdminPresenceContext'

interface OnlineAdminsPopoverProps {
  onOpenChat?: () => void
}

function getInitials(name: string) {
  const parts = String(name || 'م').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`
  return (parts[0] || 'م').slice(0, 2)
}

function formatTimeShort(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
}

export function OnlineAdminsPopover({ onOpenChat }: OnlineAdminsPopoverProps) {
  const { user } = useAuth()
  const { onlineCount, admins, wsConnected, refreshPresence } = useAdminPresence()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const displayCount = Math.max(onlineCount, user ? 1 : 0)

  return (
    <div ref={containerRef} className="relative" dir="rtl">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev)
          void refreshPresence()
        }}
        aria-expanded={open}
        aria-label="مشاهده ادمین‌های آنلاین در سایت"
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-500/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
      >
        <span
          className={`h-2 w-2 rounded-full shrink-0 ${
            wsConnected ? 'bg-emerald-500' : 'bg-amber-500'
          }`}
          aria-hidden="true"
        />
        <Users className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">
          {displayCount.toLocaleString('fa-IR')} ادمین آنلاین
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="فهرست مدیران و ادمین‌های آنلاین در وب‌سایت"
          className="fixed inset-x-3 top-[76px] w-auto sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-80 z-50 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                ادمین‌های آنلاین در سایت
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {displayCount.toLocaleString('fa-IR')} نفر هم‌اکنون در سامانه فعال هستند
              </p>
            </div>
            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
              {wsConnected ? 'اتصال زنده' : 'به‌روزرسانی'}
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {admins.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                فقط نشست شما در این لحظه ثبت شده است.
              </div>
            ) : (
              admins.map((admin) => {
                const isSelf = admin.id === user?.id
                return (
                  <div key={admin.id} className="flex items-start gap-2.5 px-4 py-2.5 text-xs">
                    <div className="relative shrink-0 mt-0.5">
                      {admin.avatarUrl ? (
                        <img
                          src={admin.avatarUrl}
                          alt={admin.name}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                          {getInitials(admin.name)}
                        </div>
                      )}
                      <span
                        className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 bg-emerald-500"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {admin.name}
                          {isSelf ? ' (شما)' : ''}
                        </p>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {admin.role === 'superadmin' ? 'مدیر کل' : 'ادمین'}
                        </span>
                      </div>

                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        <MapPin className="h-3 w-3 text-primary shrink-0" aria-hidden="true" />
                        <span className="truncate">{admin.pageLabel}</span>
                      </p>

                      <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {admin.tabsCount > 1
                          ? `${admin.tabsCount.toLocaleString('fa-IR')} تب باز`
                          : '۱ تب فعال'}
                        {admin.lastSeenAt ? ` · آخرین فعالیت ${formatTimeShort(admin.lastSeenAt)}` : ''}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {onOpenChat && (
            <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-2.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenChat()
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary/90 transition-colors"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>هماهنگی در گفت‌وگوی پرسنل</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
