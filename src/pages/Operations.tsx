import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, BarChart3, Lock, RefreshCw, ShieldCheck } from 'lucide-react'
import { apiJson } from '@/lib/api'
import { canAdmin } from '@/lib/adminPermissions'
import { useAuth } from '@/context/AuthContext'
import { AttendanceV5 } from '@/components/admin/AttendanceV5'
import { Button } from '@/components/ui/button'

export default function Operations() {
  const { user } = useAuth()
  const [groups, setGroups] = useState<any[]>([])
  const [health, setHealth] = useState<{ ok?: boolean; time?: string } | null>(null)
  const [error, setError] = useState('')

  const load = () => {
    apiJson('/api/admin/command-center')
      .then(setGroups)
      .catch((e) => setError(e.message))
    apiJson('/api/health')
      .then(setHealth)
      .catch(() => setHealth({ ok: false }))
  }

  useEffect(() => {
    if (!['admin', 'superadmin'].includes(user?.role || '')) return
    load()
    const id = setInterval(load, 30000)
    return () => clearInterval(id)
  }, [user?.id, user?.role])

  if (!['admin', 'superadmin'].includes(user?.role || '')) {
    return (
      <main className="container-x max-w-md py-20 text-center space-y-4" dir="rtl">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          برای مشاهده میز عملیات روز رویداد بایونوا باید با حساب مدیریت وارد شوید.
        </p>
        <Button asChild className="font-bold">
          <Link to="/login">ورود با حساب مدیریت</Link>
        </Button>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50/50 dark:bg-slate-950 py-10 px-4" dir="rtl">
      <div className="container-x space-y-8">
        {/* Focused Event-Day Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <p className="font-latin text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
              BIONOVA / LIVE EVENT OPERATIONS DESK
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-navy dark:text-white flex items-center gap-2.5">
              <Activity className="h-6 w-6 text-primary" />
              میز عملیات زنده روز رویداد و صف فوری
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              پایش لحظه‌ای صف‌های نیازمند رسیدگی، ثبت حضور QR شرکت‌کنندگان و وضعیت آنلاین سرور
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {health && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  health.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {health.ok ? 'سرویس آنلاین و پایدار' : 'اختلال در سلامت سرویس'}
              </span>
            )}
            <Button type="button" variant="outline" size="sm" onClick={load} className="gap-1.5 font-bold text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              بروزرسانی
            </Button>
            {user?.role === 'superadmin' && (
              <Button asChild variant="outline" size="sm" className="gap-1.5 font-bold text-xs">
                <Link to="/admin?tab=security">
                  <Lock className="h-3.5 w-3.5" />
                  کنترل سرور و نگهداری
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm" className="gap-1.5 font-bold text-xs">
              <Link to="/admin?tab=analytics">
                <BarChart3 className="h-3.5 w-3.5" />
                آمار و قیف فروش
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5 font-bold text-xs">
              <Link to="/admin">
                <ArrowRight className="h-3.5 w-3.5" />
                پنل مدیریت
              </Link>
            </Button>
          </div>
        </div>

        {error && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-300"
          >
            {error}
          </div>
        )}

        {/* Live Action Queues */}
        {groups.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4">
            {groups.map((g) => (
              <article
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between space-y-4"
                key={g.title}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-sm text-navy dark:text-white">{g.title}</h2>
                    <span className="rounded-lg bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-extrabold tabular-nums">
                      {Number(g.count || 0).toLocaleString('fa-IR')}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {g.items.length === 0 ? (
                      <p className="text-xs text-slate-400">مورد در انتظاری وجود ندارد.</p>
                    ) : (
                      g.items.map((i: any) => (
                        <p key={i.id} className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          • {i.title}
                        </p>
                      ))
                    )}
                  </div>
                </div>
                <Link
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  to={`/admin?tab=${g.tab}`}
                >
                  بررسی درخواست‌ها ←
                </Link>
              </article>
            ))}
          </div>
        )}

        {/* Live Event-Day Attendance QR Desk */}
        {(user?.role === 'superadmin' || canAdmin(user, 'events')) && <AttendanceV5 />}
      </div>
    </main>
  )
}
