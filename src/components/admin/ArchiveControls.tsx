import { useEffect, useState } from 'react'
import { RotateCcw, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'
import { confirmAction } from '@/components/ui/ConfirmDialog'

export function ArchiveButton({
  kind,
  id,
  onDone,
  label = 'حذف'
}: {
  kind: string
  id: string
  onDone: () => void
  label?: string
}) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 px-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 transition-colors"
      onClick={async (e) => {
        e.stopPropagation()
        if (
          !(await confirmAction(
            kind === 'receipts'
              ? 'این فیش از فهرست رسیدها حذف شود؟ ثبت‌نام و درآمد سفارش حفظ می‌شود. فیش از بخش بازیابی قابل بازگرداندن است.'
              : 'این مورد حذف شود؟ از بخش بازیابی حذف‌شده‌ها قابل بازگرداندن است.',
            { title: 'تأیید حذف و انتقال به سطل بازیافت', confirmLabel: 'بله، حذف شود' }
          ))
        )
          return
        setBusy(true)
        try {
          await apiJson(`/api/admin/records/${kind}/${encodeURIComponent(id)}`, { method: 'DELETE' })
          toast.success('حذف شد؛ امکان بازیابی از سطل بازیافت وجود دارد.')
          onDone()
        } catch (e: any) {
          toast.error(e.message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <Trash2 size={13} aria-hidden="true" />
      <span>{busy ? 'در حال حذف...' : label}</span>
    </button>
  )
}

export function RecycleBin() {
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const list = await apiJson('/api/admin/recycle-bin')
      setRows(list)
      setError('')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = rows.filter((r) =>
    `${r.label || ''} ${r.title || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  )

  return (
    <section
      dir="rtl"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">بازیابی حذف‌شده‌ها</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            موارد حذف‌شده در حوزه دسترسی شما؛ بازیابی، مورد را بدون از دست رفتن اطلاعات به بخش اصلی برمی‌گرداند.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در موارد حذف‌شده..."
            aria-label="جستجو در سطل بازیافت"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-3 text-xs"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading && rows.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {search ? 'موردی مطابق با جستجوی شما پیدا نشد.' : 'موردی برای بازیابی وجود ندارد.'}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((r) => (
            <article
              key={r.id}
              className="py-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <strong className="text-sm font-bold text-slate-900 dark:text-white block truncate">
                  {r.label} · {r.title}
                </strong>
                <p className="text-xs mt-1 tabular-nums text-slate-500 dark:text-slate-400">
                  زمان حذف: {new Date(r.deletedAt).toLocaleString('fa-IR')}
                </p>
              </div>
              <button
                type="button"
                disabled={!!busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                onClick={async () => {
                  setBusy(r.id)
                  try {
                    await apiJson(`/api/admin/recycle-bin/${r.id}/restore`, { method: 'POST' })
                    await load()
                    toast.success('مورد با موفقیت بازیابی شد.')
                  } catch (e: any) {
                    toast.error(e.message)
                  } finally {
                    setBusy('')
                  }
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>{busy === r.id ? 'در حال بازیابی...' : 'بازیابی'}</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export function NotificationManager() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const list = await apiJson('/api/admin/member-notifications')
      setItems(list)
      setError('')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <section
      dir="rtl"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">اعلان‌های ثبت‌شده برای اعضا</h3>
      </div>
      {error && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      {loading && items.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2].map((i) => (
            <div key={i} className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">اعلانی ثبت نشده است.</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((n) => (
            <article key={n.id} className="py-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <strong className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</strong>
                <ArchiveButton kind="notifications" id={n.id} onDone={load} />
              </div>
              <p className="text-xs leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {n.message}
              </p>
              <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                مخاطب: {n.userId === 'all' ? 'همه اعضا' : n.userId} ·{' '}
                {new Date(n.createdAt).toLocaleString('fa-IR')}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
