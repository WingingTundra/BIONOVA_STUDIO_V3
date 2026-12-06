import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Files,
  HardDrive,
  Link2,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch, apiJson } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { confirmAction } from '@/components/ui/ConfirmDialog'

function formatMb(bytes?: number) {
  return ((Number(bytes) || 0) / 1048576).toLocaleString('fa-IR', {
    maximumFractionDigits: 2,
  })
}

export function StorageManager() {
  const [data, setData] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checkingLinks, setCheckingLinks] = useState(false)
  const [linkHealth, setLinkHealth] = useState<{
    checkedCount: number
    healthyCount: number
    results: Array<{ source: string; title: string; url: string; host: string; ok: boolean; status: number; latencyMs: number; message: string }>
  } | null>(null)
  const [cleaningAction, setCleaningAction] = useState<'orphans' | 'old_backups' | null>(null)

  const refresh = async () => {
    setLoading(true)
    try {
      const res = await apiJson('/api/admin/security/storage')
      setData(res)
      setError('')
    } catch (e: any) {
      setError(e.message || 'خطا در دریافت وضعیت ذخیره‌سازی')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const handleCheckLinks = async () => {
    setCheckingLinks(true)
    try {
      const res = await apiJson('/api/admin/security/storage/link-health', { method: 'POST' })
      setLinkHealth(res)
      const broken = Math.max(0, Number(res.checkedCount || 0) - Number(res.healthyCount || 0))
      if (broken === 0) {
        toast.success(`همه ${(res.checkedCount || 0).toLocaleString('fa-IR')} لینک خارجی سالم و در دسترس هستند.`)
      } else {
        toast.warning(`${broken.toLocaleString('fa-IR')} لینک نیاز به بررسی دارند.`)
      }
    } catch (e: any) {
      toast.error(e?.message || 'بررسی سلامت لینک‌ها ناموفق بود.')
    } finally {
      setCheckingLinks(false)
    }
  }

  const handleCleanup = async (action: 'orphans' | 'old_backups') => {
    const label =
      action === 'orphans'
        ? 'آیا فایل‌های آپلودشده یتیم (بدون ارجاع و قدیمی‌تر از ۱ ساعت) برای همیشه حذف شوند؟'
        : 'آیا بکاپ‌های قدیمی‌تر از ۵ نسخه اخیر برای آزادسازی فضای دیسک حذف شوند؟'
    const ok = await confirmAction(label, {
      title: action === 'orphans' ? 'پاکسازی فایل‌های یتیم' : 'حذف بکاپ‌های قدیمی',
      confirmLabel: 'بله، پاکسازی شود',
      destructive: true,
    })
    if (!ok) return

    setCleaningAction(action)
    try {
      const res = await apiJson('/api/admin/security/storage/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      toast.success(
        `${Number(res.removedCount || 0).toLocaleString('fa-IR')} مورد حذف و ${formatMb(res.freedBytes)} مگابایت فضا آزاد شد.`
      )
      void refresh()
    } catch (e: any) {
      toast.error(e?.message || 'پاکسازی فضا ناموفق بود.')
    } finally {
      setCleaningAction(null)
    }
  }

  const download = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await apiFetch('/api/admin/security/backup/full', { method: 'POST' })
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        throw new Error(d.error || 'تهیه فایل پشتیبان انجام نشد.')
      }
      const u = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = u
      a.download = `bionova-full-backup-${new Date().toISOString().slice(0, 10)}.tar.gz`
      a.click()
      setTimeout(() => URL.revokeObjectURL(u), 1000)
      toast.success('پشتیبان کامل با موفقیت آماده و دانلود شد.')
      void refresh()
    } catch (e: any) {
      setError(e.message || 'خطا در تهیه نسخه پشتیبان')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-6" dir="rtl">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                ذخیره‌سازی و پشتیبان کامل سامانه
              </h2>
              <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">
                پشتیبان شامل حساب‌ها، محتوا، سفارش‌ها، دیتاست سؤال‌ها و تمام فایل‌های آپلودشده است. توصیه می‌شود یک نسخه را در حافظه خارجی نیز نگهداری کنید.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void refresh()}
              className="gap-1.5 text-xs font-semibold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>بروزرسانی</span>
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void download()}
              className="gap-2 bg-navy dark:bg-primary text-white text-xs font-bold"
            >
              <Download className="h-4 w-4" />
              <span>{busy ? 'در حال آماده‌سازی…' : 'ساخت و دریافت پشتیبان کامل'}</span>
            </Button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {data && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>حساب‌های فعال</span>
                <Users className="h-4 w-4 text-primary" />
              </div>
              <strong className="block mt-2.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {Number(data.activeUsers || 0).toLocaleString('fa-IR')}
              </strong>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>فایل‌های آپلودشده</span>
                <Files className="h-4 w-4 text-indigo-500" />
              </div>
              <strong className="block mt-2.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {Number(data.uploadCount || 0).toLocaleString('fa-IR')}
              </strong>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>حجم کل آپلودها</span>
                <HardDrive className="h-4 w-4 text-emerald-500" />
              </div>
              <strong className="block mt-2.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatMb(data.uploadBytes)} مگابایت
              </strong>
            </div>
          </div>

          {/* Storage-Light Disk Breakdown & External Link Ratio */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-primary" />
                  <span>شاخص میزبانی سبک (Storage-Light)</span>
                </h3>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {Number(data.externalRatio ?? 100).toLocaleString('fa-IR')}٪ لینک خارجی
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, Number(data.externalRatio ?? 100)))}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-3">
                  <span className="text-slate-500 block">منابع مبتنی بر لینک خارجی (HTTPS)</span>
                  <strong className="mt-1 block text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {Number(data.externalLinksCount || 0).toLocaleString('fa-IR')} مورد
                  </strong>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-3">
                  <span className="text-slate-500 block">فایل‌های ذخیره‌شده روی سرور</span>
                  <strong className="mt-1 block text-base font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
                    {Number(data.localMediaCount || 0).toLocaleString('fa-IR')} مورد
                  </strong>
                </div>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  پایش زنده دسترسی لینک‌های گوگل درایو، آپارات و یوتیوب در دوره‌ها و محصولات
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={checkingLinks}
                  onClick={() => void handleCheckLinks()}
                  className="gap-1.5 text-xs font-bold"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingLinks ? 'animate-spin' : ''}`} />
                  <span>{checkingLinks ? 'در حال بررسی لینک‌ها...' : 'بررسی سلامت لینک‌های خارجی'}</span>
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-primary" />
                  <span>تفکیک فضای دیسک سرور و آزادسازی حافظه</span>
                </h3>
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {Number(data.orphanCount || 0).toLocaleString('fa-IR')} فایل یتیم ({formatMb(data.orphanBytes)} MB)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-2.5">
                  <span className="text-[11px] text-slate-500 block">آپلودها</span>
                  <strong className="font-mono tabular-nums">{formatMb(data.uploadBytes)} MB</strong>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-2.5">
                  <span className="text-[11px] text-slate-500 block">بکاپ‌ها</span>
                  <strong className="font-mono tabular-nums">{formatMb(data.backupsBytes)} MB</strong>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-2.5">
                  <span className="text-[11px] text-slate-500 block">دیتابیس JSON</span>
                  <strong className="font-mono tabular-nums">{formatMb(data.dbJsonBytes)} MB</strong>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-2.5">
                  <span className="text-[11px] text-slate-500 block">بانک سؤال SQLite</span>
                  <strong className="font-mono tabular-nums">{formatMb(data.sqliteBytes)} MB</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={cleaningAction !== null || Number(data.orphanCount || 0) === 0}
                  onClick={() => void handleCleanup('orphans')}
                  className="gap-1.5 text-xs font-bold border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {cleaningAction === 'orphans' ? 'در حال پاکسازی...' : 'پاکسازی فایل‌های یتیم (>۱ ساعت)'}
                  </span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={cleaningAction !== null || (data.backups?.length || 0) <= 5}
                  onClick={() => void handleCleanup('old_backups')}
                  className="gap-1.5 text-xs font-bold border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {cleaningAction === 'old_backups' ? 'در حال حذف...' : 'حذف بکاپ‌های قدیمی (نگهداری ۵ نسخه اخیر)'}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          {linkHealth && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  نتیجه بررسی سلامت لینک‌های خارجی ({linkHealth.healthyCount.toLocaleString('fa-IR')} از{' '}
                  {linkHealth.checkedCount.toLocaleString('fa-IR')} سالم)
                </h3>
              </div>
              {linkHealth.results.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  لینک خارجی برای بررسی یافت نشد.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-80 overflow-y-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">بخش</th>
                        <th className="py-2.5 px-3 font-bold">عنوان</th>
                        <th className="py-2.5 px-3 font-bold">دامنه</th>
                        <th className="py-2.5 px-3 font-bold">وضعیت</th>
                        <th className="py-2.5 px-3 font-bold">پاسخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {linkHealth.results.map((item, idx) => (
                        <tr key={`${item.url}-${idx}`}>
                          <td className="py-2 px-3 text-slate-500">{item.source}</td>
                          <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-100">{item.title}</td>
                          <td className="py-2 px-3 font-mono text-[11px]" dir="ltr">{item.host}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`font-bold ${
                                item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {item.message}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                            {Number(item.latencyMs || 0).toLocaleString('fa-IR')} ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                پشتیبان خودکار روزانه هنگام روشن‌بودن سرور اجرا می‌شود و حداقل ۷ روز نگهداری می‌گردد. ارتقای کانتینر Docker داده‌ها را پاک نمی‌کند.
              </span>
            </div>
            {data.lastError ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2.5 py-1 font-bold text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                آخرین پشتیبان ناموفق: {data.lastError}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                وضعیت پشتیبان‌گیری پایدار است
              </span>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                نسخه‌های پشتیبان موجود روی سرور ({(data.backups || []).length.toLocaleString('fa-IR')})
              </h3>
            </div>

            {!data.backups?.length ? (
              <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                هنوز نسخه‌ای روی سرور ساخته نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.backups.map((b: any) => (
                  <div
                    key={b.name}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate" dir="ltr">
                        {b.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {new Date(b.createdAt).toLocaleString('fa-IR')}
                      </p>
                    </div>
                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-bold tabular-nums text-slate-700 dark:text-slate-200">
                      {((Number(b.bytes) || 0) / 1048576).toLocaleString('fa-IR', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      مگابایت
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
