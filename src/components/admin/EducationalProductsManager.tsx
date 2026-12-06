import { useEffect, useState } from 'react'
import { Edit3, Package, Plus, Printer, RefreshCw, Search, Trash2, Truck } from 'lucide-react'
import { AssetUpload } from '@/components/AssetUpload'
import { apiJson } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { canAdmin } from '@/lib/adminPermissions'
import { validateSquareFile } from '@/lib/mediaPresentation'
import { Button } from '@/components/ui/button'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { toast } from 'sonner'

const field =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

const blank = {
  id: '',
  title: '',
  kind: 'pamphlet',
  description: '',
  price: 0,
  fileUrl: '',
  sampleUrl: '',
  coverUrl: '',
  published: false,
  printEnabled: false,
  printPrice: 0,
  deliveryFee: 0,
  printCost: 0,
  deliveryCost: 0,
}

const KIND_LABELS: Record<string, string> = {
  pamphlet: 'پمفلت آموزشی',
  'banner-a1': 'بنر A1',
  other: 'سایر محصولات آموزشی',
}

export function EducationalProductsManager() {
  const { user } = useAuth()
  const [form, setForm] = useState(blank)
  const [items, setItems] = useState<any[]>([])
  const [orders, setOrders] = useState<any[]>([])
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')

  const owner = user?.role === 'superadmin'
  const canFinance = canAdmin(user, 'finance')

  const load = async () => {
    setLoading(true)
    try {
      const products = await apiJson('/api/admin/products')
      setItems(Array.isArray(products) ? products : [])
      if (canFinance) {
        const allOrders = await apiJson('/api/orders')
        const printOrders = (Array.isArray(allOrders) ? allOrders : []).filter(
          (o: any) => o.deliveryMode === 'print'
        )
        setOrders(printOrders)
      }
    } catch (e: any) {
      setStatus(e.message || 'دریافت فهرست محصولات ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [canFinance])

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setStatus('')
    try {
      const item = await apiJson('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      setForm({ ...blank, ...item })
      await load()
      toast.success('محصول آموزشی با موفقیت ذخیره شد.')
      setStatus('محصول ذخیره شد.')
    } catch (e: any) {
      toast.error(e.message || 'ذخیره محصول ناموفق بود.')
      setStatus(e.message || 'خطا در ذخیره محصول')
    } finally {
      setSaving(false)
    }
  }

  const handleSavePrintConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.id) return
    setSaving(true)
    try {
      await apiJson(`/api/admin/products/${form.id}/fulfillment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          printEnabled: form.printEnabled,
          printPrice: form.printPrice,
          deliveryFee: form.deliveryFee,
          printCost: form.printCost,
          deliveryCost: form.deliveryCost,
        }),
      })
      await load()
      toast.success('تنظیمات چاپ و پیک ذخیره شد.')
    } catch (e: any) {
      toast.error(e.message || 'ذخیره تنظیمات چاپ ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const handleArchiveProduct = async (p: any) => {
    const ok = await confirmAction(
      `محصول «${p.title}» از فروشگاه حذف و به سطل بازیافت منتقل شود؟ فایل خریداران قبلی حفظ می‌شود.`,
      { title: 'آرشیو محصول آموزشی', confirmLabel: 'بله، آرشیو شود' }
    )
    if (!ok) return
    try {
      await apiJson(`/api/admin/products/${p.id}`, { method: 'DELETE' })
      if (form.id === p.id) setForm(blank)
      toast.success('محصول به سطل بازیافت منتقل شد.')
      await load()
    } catch (e: any) {
      toast.error(e.message || 'حذف محصول انجام نشد.')
    }
  }

  const handleFulfillmentUpdate = async (orderId: string, fulfillmentStatus: string) => {
    try {
      const deliveryTracking = trackingDrafts[orderId] ?? ''
      await apiJson(`/api/admin/product-orders/${orderId}/fulfillment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fulfillmentStatus, deliveryTracking }),
      })
      setOrders((prev) =>
        prev.map((x) => (x.id === orderId ? { ...x, fulfillmentStatus, deliveryTracking } : x))
      )
      toast.success('وضعیت چاپ و ارسال ذخیره شد.')
    } catch (e: any) {
      toast.error(e.message || 'به‌روزرسانی وضعیت ارسال ناموفق بود.')
    }
  }

  const filteredItems = items.filter((p) => {
    if (!search.trim()) return true
    const q = search.trim().toLowerCase()
    return String(p.title || '').toLowerCase().includes(q) || String(p.description || '').toLowerCase().includes(q)
  })

  return (
    <section className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            <span>فروشگاه فایل‌های آموزشی و پیگیری سفارش‌های چاپی</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            تعریف محصولات دانلودی (پمفلت، بنر A1 و بسته‌ها)، تنظیمات چاپ و پیک، و کنترل مراحل ارسال
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setForm(blank)} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            <span>محصول جدید</span>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => void load()} disabled={loading} className="gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Product Editor Form */}
        <div className="lg:col-span-7 space-y-5">
          <form
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            onSubmit={handleSaveProduct}
          >
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              {form.id ? `ویرایش محصول: ${form.title}` : 'ثبت محصول آموزشی جدید'}
            </h3>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                <span>عنوان محصول</span>
                <input
                  required
                  maxLength={200}
                  className={field}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                <span>نوع محصول</span>
                <select
                  className={field}
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value })}
                >
                  <option value="pamphlet">پمفلت</option>
                  <option value="banner-a1">بنر A1</option>
                  <option value="other">سایر محصول‌های آموزشی</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1 sm:col-span-2">
                <span>قیمت فایل دیجیتال (تومان)</span>
                <input
                  className={`${field} tabular-nums`}
                  required
                  type="number"
                  min={0}
                  step={1}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
              <span>توضیح، اندازه و فرمت فایل</span>
              <textarea
                rows={3}
                className={field}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                فایل اصلی قابل فروش (خصوصی — آپلود روی سرور یا لینک خارجی امن HTTPS بدون اشغال فضا)
              </p>
              <AssetUpload accept=".pdf,.zip,.png,.jpg,.jpeg" onUploaded={(f) => setForm({ ...form, fileUrl: f.url })} />
              <input
                type="url"
                dir="ltr"
                value={form.fileUrl}
                onChange={(e) => setForm({ ...form, fileUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/.../view (اختیاری — برای صرفه‌جویی در فضای سرور)"
                className={`${field} font-mono`}
              />
              {form.fileUrl && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  {form.fileUrl.startsWith('https://')
                    ? 'لینک خارجی امن HTTPS متصل شد (بدون اشغال حافظه سرور).'
                    : 'فایل اصلی بارگذاری شده است.'}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                نمونه عمومی PDF (اختیاری — آپلود یا لینک خارجی HTTPS)
              </p>
              <AssetUpload accept=".pdf" onUploaded={(f) => setForm({ ...form, sampleUrl: f.url })} />
              <input
                type="url"
                dir="ltr"
                value={form.sampleUrl}
                onChange={(e) => setForm({ ...form, sampleUrl: e.target.value })}
                placeholder="https://... (لینک پیش‌نمایش PDF در گوگل درایو یا هاست خارجی)"
                className={`${field} font-mono`}
              />
              {form.sampleUrl && (
                <a href={form.sampleUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                  مشاهده نمونه PDF
                </a>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                تصویر عمومی کارت (مربعی ۱:۱، مانند ۱۰۰۰×۱۰۰۰ پیکسل)
              </p>
              <AssetUpload
                purpose="square-cover"
                validateFile={validateSquareFile}
                accept=".png,.jpg,.jpeg,.webp"
                onUploaded={(f) => setForm({ ...form, coverUrl: f.url })}
              />
              {form.coverUrl && (
                <img
                  className="w-32 aspect-square object-contain bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                  src={form.coverUrl}
                  alt="پیش‌نمایش محصول"
                />
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                فایل اصلی را به‌عنوان پیش‌نمایش عمومی بارگذاری نکنید. تصویر غیرمربعی پذیرفته نمی‌شود.
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm({ ...form, published: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-primary"
              />
              <span>انتشار در فروشگاه عمومی سامانه</span>
            </label>

            {status && (
              <p role="status" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs">
                {status}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" disabled={saving} className="bg-navy dark:bg-primary text-white text-xs font-bold">
                {saving ? 'در حال ذخیره...' : 'ذخیره محصول'}
              </Button>
              <Button type="button" variant="outline" onClick={() => { setForm(blank); setStatus('') }} className="text-xs">
                پاک کردن فرم
              </Button>
            </div>
          </form>

          {/* Superadmin-only Print Pricing & Cost Form */}
          {owner && form.id && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              onSubmit={handleSavePrintConfig}
            >
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <Printer className="h-4 w-4 text-primary" />
                <span>تنظیمات چاپ و پیک (فقط مدیر کل)</span>
              </h3>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.printEnabled}
                  onChange={(e) => setForm({ ...form, printEnabled: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-primary"
                />
                <span>چاپ و ارسال فیزیکی این محصول فعال باشد</span>
              </label>
              <div className="grid sm:grid-cols-2 gap-4">
                {(
                  [
                    ['printPrice', 'بهای چاپ هر نسخه برای مشتری'],
                    ['deliveryFee', 'هزینه پیک برای مشتری'],
                    ['printCost', 'هزینه واقعی چاپ برای شرکت'],
                    ['deliveryCost', 'هزینه واقعی پیک برای شرکت'],
                  ] as const
                ).map(([k, label]) => (
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1" key={k}>
                    <span>{label} (تومان)</span>
                    <input
                      className={`${field} tabular-nums`}
                      min={0}
                      max={1e9}
                      type="number"
                      step={1}
                      required
                      value={(form as any)[k]}
                      onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              <p className="text-[11px] leading-6 text-slate-500 dark:text-slate-400">
                جمع مشتری = (بهای فایل + چاپ هر نسخه) × تعداد + پیک. هزینه واقعی پس از تأیید پرداخت به‌صورت خودکار در گزارش سود لحاظ می‌شود.
              </p>
              <Button type="submit" disabled={saving} className="bg-primary text-white text-xs font-bold">
                ذخیره تنظیمات چاپ و پیک
              </Button>
            </form>
          )}
        </div>

        {/* Catalog List Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                کاتالوگ محصولات ({filteredItems.length.toLocaleString('fa-IR')})
              </h3>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در محصولات..."
                className={`${field} ps-8`}
              />
            </div>

            {filteredItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                محصولی ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredItems.map((p) => (
                  <article
                    key={p.id}
                    className={`rounded-lg border p-3.5 flex items-center justify-between gap-3 ${
                      form.id === p.id
                        ? 'border-primary bg-primary/5'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {KIND_LABELS[p.kind] || p.kind} · {Number(p.price || 0).toLocaleString('fa-IR')} تومان ·{' '}
                        <span className={p.published ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400'}>
                          {p.published ? 'منتشرشده' : 'پیش‌نویس'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setForm({ ...blank, ...p })
                          setStatus('')
                        }}
                        className="h-8 gap-1 text-[11px]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>ویرایش</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleArchiveProduct(p)}
                        className="h-8 px-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                        aria-label={`آرشیو ${p.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Print & Delivery Fulfillment Tracking (Finance Scope + Superadmin) */}
      {canFinance && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" />
              <span>پیگیری چاپ و ارسال سفارش‌های فیزیکی ({orders.length.toLocaleString('fa-IR')})</span>
            </h3>
          </div>

          {orders.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              در حال حاضر سفارش چاپ فیزیکی ثبت نشده است.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {orders.map((o) => {
                const paid = ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status)
                const trackingVal = trackingDrafts[o.id] ?? o.deliveryTracking ?? ''
                return (
                  <article
                    key={o.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <strong className="text-sm text-slate-900 dark:text-white">
                        {o.serviceTitle} · {Number(o.quantity || 1).toLocaleString('fa-IR')} نسخه
                      </strong>
                      <span className={`font-semibold shrink-0 ${paid ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                        {o.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      مشتری: {o.userName} · گیرنده: {o.delivery?.recipient || '—'} ·{' '}
                      <span dir="ltr" className="font-mono">{o.delivery?.phone || '—'}</span>
                    </p>
                    {o.delivery?.address && (
                      <p className="text-slate-500 dark:text-slate-400 leading-6">نشانی: {o.delivery.address}</p>
                    )}

                    {paid && (
                      <div className="grid sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <input
                          type="text"
                          value={trackingVal}
                          onChange={(e) => setTrackingDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))}
                          placeholder="کد رهگیری پستی / پیک (اختیاری)"
                          className={field}
                        />
                        <select
                          aria-label={`وضعیت ارسال ${o.serviceTitle}`}
                          className={field}
                          value={o.fulfillmentStatus || 'awaiting_payment'}
                          onChange={(e) => void handleFulfillmentUpdate(o.id, e.target.value)}
                        >
                          <option value="awaiting_payment" disabled>
                            انتخاب مرحله ارسال
                          </option>
                          <option value="printing">در حال چاپ</option>
                          <option value="ready">آماده ارسال</option>
                          <option value="dispatched">تحویل پیک / پست</option>
                          <option value="delivered">تحویل گیرنده</option>
                        </select>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
    </section>
  )
}
