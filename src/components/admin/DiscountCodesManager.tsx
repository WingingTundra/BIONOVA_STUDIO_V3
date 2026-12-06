import { useEffect, useState } from 'react'
import { Copy, Plus, RefreshCw, Tag, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react'
import { apiJson } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { toast } from 'sonner'

interface DiscountItem {
  id: string
  code: string
  percent: number
  expiresAt?: string
  description?: string
  isActive?: boolean
  active?: boolean
  createdBy?: string
  createdAt?: string
}

export function DiscountCodesManager() {
  const [items, setItems] = useState<DiscountItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [code, setCode] = useState('')
  const [percent, setPercent] = useState('20')
  const [expiresAt, setExpiresAt] = useState('')
  const [description, setDescription] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const data = await apiJson('/api/discounts')
      setItems(Array.isArray(data) ? data : [])
    } catch (e: any) {
      toast.error(e.message || 'دریافت کدهای تخفیف ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = code.trim().toUpperCase()
    const pct = Number(percent)
    if (!trimmed) return toast.error('کد تخفیف را وارد کنید.')
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
      return toast.error('درصد تخفیف باید عددی بین ۱ تا ۱۰۰ باشد.')
    }

    setSaving(true)
    try {
      const res = await apiJson('/api/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: trimmed,
          percent: Math.round(pct),
          expiresAt: expiresAt || '',
          description: description.trim(),
          isActive: true,
        }),
      })
      setItems(Array.isArray(res.discountCodes) ? res.discountCodes : [])
      setCode('')
      setPercent('20')
      setExpiresAt('')
      setDescription('')
      toast.success(`کد تخفیف ${trimmed} (${Math.round(pct)}٪) ثبت شد.`)
    } catch (e: any) {
      toast.error(e.message || 'ثبت کد تخفیف ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (item: DiscountItem) => {
    const currentlyActive = item.isActive !== false && item.active !== false
    try {
      const res = await apiJson(`/api/discounts/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentlyActive }),
      })
      setItems(Array.isArray(res.discountCodes) ? res.discountCodes : items)
      toast.success(`کد ${item.code} ${!currentlyActive ? 'فعال' : 'غیرفعال'} شد.`)
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت ناموفق بود.')
    }
  }

  const handleDelete = async (item: DiscountItem) => {
    const ok = await confirmAction(`کد تخفیف «${item.code}» برای همیشه حذف شود؟`, {
      title: 'حذف کد تخفیف',
      confirmLabel: 'بله، حذف شود',
    })
    if (!ok) return
    try {
      const res = await apiJson(`/api/discounts/${item.id}`, { method: 'DELETE' })
      setItems(Array.isArray(res.discountCodes) ? res.discountCodes : items.filter((d) => d.id !== item.id))
      toast.success(`کد ${item.code} حذف شد.`)
    } catch (e: any) {
      toast.error(e.message || 'حذف کد تخفیف ناموفق بود.')
    }
  }

  const copyCode = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val)
      toast.success(`کد ${val} کپی شد.`)
    } catch {
      toast.error('کپی انجام نشد.')
    }
  }

  const now = Date.now()

  return (
    <section
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Tag className="h-4 w-4 text-primary" />
            <span>مدیریت کدهای تخفیف و کمپین‌ها ({items.length.toLocaleString('fa-IR')})</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            تعریف، فعال‌سازی و مدیریت کدهای تخفیف قابل استفاده در صفحه ثبت‌نام و پرداخت دوره‌ها
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => void load()} disabled={loading} className="gap-1.5 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>بروزرسانی</span>
        </Button>
      </div>

      {/* Create form */}
      <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            کد تخفیف (انگلیسی)
          </label>
          <Input
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
            placeholder="BIONOVA20"
            maxLength={64}
            required
            className="h-9 font-mono text-xs bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            درصد تخفیف (۱ تا ۱۰۰)
          </label>
          <Input
            type="number"
            min={1}
            max={100}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            required
            className="h-9 text-xs tabular-nums bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            تاریخ انقضا (اختیاری)
          </label>
          <Input
            type="date"
            dir="ltr"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            توضیح داخلی (اختیاری)
          </label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="مثلاً ویژه دانشجویان پزشکی"
            maxLength={200}
            className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <Button
          type="submit"
          disabled={saving}
          className="h-9 gap-1.5 text-xs font-bold bg-navy dark:bg-primary text-white hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{saving ? 'در حال ثبت...' : 'ایجاد کد تخفیف'}</span>
        </Button>
      </form>

      {/* List */}
      {loading && items.length === 0 ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          هنوز کد تخفیفی تعریف نشده است. از فرم بالا اولین کد تخفیف را ایجاد کنید.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="p-3 font-semibold">کد</th>
                <th className="p-3 font-semibold">تخفیف</th>
                <th className="p-3 font-semibold">انقضا</th>
                <th className="p-3 font-semibold">وضعیت</th>
                <th className="p-3 font-semibold">توضیح</th>
                <th className="p-3 font-semibold text-left">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const isActive = item.isActive !== false && item.active !== false
                const isExpired =
                  Boolean(item.expiresAt) &&
                  !Number.isNaN(new Date(item.expiresAt!).getTime()) &&
                  new Date(item.expiresAt!).getTime() < now
                const statusText = !isActive ? 'غیرفعال' : isExpired ? 'منقضی‌شده' : 'فعال'
                const statusColor = !isActive
                  ? 'text-slate-500 dark:text-slate-400'
                  : isExpired
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void copyCode(item.code)}
                        className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-white hover:text-primary"
                        title="کپی کد"
                      >
                        <span>{item.code}</span>
                        <Copy className="h-3 w-3 text-slate-400" />
                      </button>
                    </td>
                    <td className="p-3 font-bold tabular-nums text-primary whitespace-nowrap">
                      {Number(item.percent || 0).toLocaleString('fa-IR')}٪
                    </td>
                    <td className="p-3 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.expiresAt ? new Date(item.expiresAt).toLocaleDateString('fa-IR') : 'بدون محدودیت'}
                    </td>
                    <td className={`p-3 font-semibold whitespace-nowrap ${statusColor}`}>{statusText}</td>
                    <td className="p-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {item.description || '—'}
                    </td>
                    <td className="p-3 text-left whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleToggle(item)}
                          className="h-8 gap-1 text-[11px]"
                        >
                          {isActive ? (
                            <>
                              <ToggleRight className="h-3.5 w-3.5 text-emerald-600" />
                              <span>غیرفعال</span>
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="h-3.5 w-3.5 text-slate-400" />
                              <span>فعال‌سازی</span>
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDelete(item)}
                          className="h-8 px-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          aria-label={`حذف کد ${item.code}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
