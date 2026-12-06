import { useEffect, useState } from 'react'
import { Search, ShieldAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'

const modeLabels: Record<string, string> = {
  none: 'بدون محدودیت',
  readonly: 'فقط مشاهده',
  suspended: 'تعلیق ورود'
}

export function UserLimitsV5() {
  const [users, setUsers] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [editingUser, setEditingUser] = useState<any>(null)
  const [mode, setMode] = useState<'none' | 'readonly' | 'suspended'>('none')
  const [hours, setHours] = useState('24')
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const list = await apiJson('/api/admin/users')
      setUsers(list)
    } catch (e: any) {
      setMessage(e.message)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const openEditor = (u: any) => {
    setEditingUser(u)
    setMode((u.accessLimit || 'none') as 'none' | 'readonly' | 'suspended')
    setHours('24')
    setReason(u.limitReason || '')
    setFormError('')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingUser) return
    const parsedHours = mode === 'none' ? 0 : Number(hours)
    if (!Number.isFinite(parsedHours) || parsedHours < 0) {
      setFormError('مدت محدودیت باید عدد معتبر صفر یا بزرگ‌تر باشد.')
      return
    }
    setBusy(true)
    setFormError('')
    try {
      await apiJson(`/api/admin/users/${editingUser.id}/limits`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          reason: reason.trim(),
          until: parsedHours > 0 ? new Date(Date.now() + parsedHours * 3600000).toISOString() : null
        })
      })
      toast.success(`محدودیت حساب ${editingUser.name} ذخیره شد.`)
      setMessage(`محدودیت حساب ${editingUser.name} به‌روزرسانی شد.`)
      setEditingUser(null)
      await load()
    } catch (e: any) {
      setFormError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const filteredUsers = users
    .filter(
      (u) =>
        u.role !== 'superadmin' &&
        `${u.name || ''} ${u.email || ''}`.toLowerCase().includes(search.trim().toLowerCase())
    )
    .slice(0, 25)

  return (
    <section
      dir="rtl"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
            محدودیت موقت حساب کاربران
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            اعمال حالت «فقط مشاهده» یا «تعلیق ورود» با مدت مشخص و ثبت دلیل بدون حذف داده‌های کاربر
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-3 text-xs text-slate-900 dark:text-slate-100"
            placeholder="جستجوی نام یا ایمیل..."
            aria-label="جستجوی کاربر برای محدودیت موقت"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {editingUser && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              تنظیم محدودیت برای: {editingUser.name}{' '}
              <span dir="ltr" className="font-mono font-normal text-slate-500">
                ({editingUser.email})
              </span>
            </p>
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              aria-label="بستن فرم محدودیت"
              className="rounded p-1 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">نوع محدودیت</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as any)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
              >
                <option value="none">بدون محدودیت (عادی)</option>
                <option value="readonly">فقط مشاهده (بدون ثبت تغییر)</option>
                <option value="suspended">تعلیق ورود (خروج فوری از نشست‌ها)</option>
              </select>
            </label>

            {mode !== 'none' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  مدت محدودیت به ساعت (۰ برای نامحدود)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs tabular-nums"
                />
              </label>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">دلیل محدودیت یا رفع آن</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="توضیح مختصر برای ثبت در سابقه امنیتی..."
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            />
          </label>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 rounded-lg bg-navy dark:bg-primary px-4 text-xs font-bold text-white disabled:opacity-50"
            >
              {busy ? 'در حال ذخیره...' : 'ذخیره محدودیت'}
            </button>
          </div>
        </form>
      )}

      {filteredUsers.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          کاربری برای نمایش یافت نشد.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredUsers.map((u) => {
            const currentMode = u.accessLimit || 'none'
            return (
              <div
                key={u.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{u.name}</p>
                  <p className="text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                    {u.email}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`font-semibold ${
                      currentMode === 'suspended'
                        ? 'text-rose-600 dark:text-rose-400'
                        : currentMode === 'readonly'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {modeLabels[currentMode] || currentMode}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditor(u)}
                    className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    تنظیم محدودیت
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {message && (
        <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
    </section>
  )
}
