import { PublicationShowcase } from '@/components/PublicationShowcase'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FileText,
  CreditCard,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ShoppingBag,
  LogIn,
  Eye,
  Zap,
  Tag,
  Upload,
  X,
} from 'lucide-react'
import { apiJson, apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ExternalMediaModal, type ExternalMediaViewerTarget } from '@/components/ExternalMediaModal'
import { DEFAULT_TAX_RATE_PERCENT, calculateTaxBreakdown, normalizeTaxRatePercent } from '@/lib/tax'
import { toast } from 'sonner'

async function compressImageToJpegBlob(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image()
    const objUrl = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(objUrl)
      const maxDim = 1280
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(file)
        return
      }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.82)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objUrl)
      resolve(file)
    }
    img.src = objUrl
  })
}

export default function EducationalShop() {
  const { user } = useAuth()
  const { addItem, hasItem } = useCart()
  const navigate = useNavigate()
  const [products, setProducts] = useState<any[]>([])
  const [orders, setOrders] = useState<any[]>([])
  const [bank, setBank] = useState<any>(null)
  const [gatewayStatus, setGatewayStatus] = useState<any>(null)
  const [taxRatePercent, setTaxRatePercent] = useState<number>(DEFAULT_TAX_RATE_PERCENT)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState('')
  const [tracking, setTracking] = useState('')
  const [cardModes, setCardModes] = useState<Record<string, 'digital' | 'print'>>({})
  const [cardQuantities, setCardQuantities] = useState<Record<string, number>>({})
  const [recipient, setRecipient] = useState('')
  const [deliveryPhone, setDeliveryPhone] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [promoCodeInput, setPromoCodeInput] = useState('')
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; percent: number } | null>(null)
  const [promoBusy, setPromoBusy] = useState(false)
  const [receiptImageUrl, setReceiptImageUrl] = useState('')
  const [receiptUploading, setReceiptUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [gatewayBusyId, setGatewayBusyId] = useState('')
  const [copiedCard, setCopiedCard] = useState(false)
  const [copiedSheba, setCopiedSheba] = useState(false)
  const [viewerTarget, setViewerTarget] = useState<ExternalMediaViewerTarget | null>(null)

  const loadShop = () => {
    setLoading(true)
    Promise.all([
      apiJson('/api/products'),
      apiJson('/api/company/bank-details').catch(() => null),
      apiJson('/api/payments/gateway/status').catch(() => null),
      apiJson('/api/tax/settings').catch(() => null),
      user ? apiJson('/api/orders?userId=' + encodeURIComponent(user.id)).catch(() => []) : Promise.resolve([]),
    ])
      .then(([p, b, gw, taxRes, o]) => {
        if (Array.isArray(p)) setProducts(p)
        setBank(b)
        setGatewayStatus(gw)
        if (taxRes) {
          setTaxRatePercent(normalizeTaxRatePercent(taxRes.ratePercent, DEFAULT_TAX_RATE_PERCENT))
        }
        if (Array.isArray(o)) setOrders(o)
      })
      .catch((e) => toast.error(e.message || 'دریافت فهرست محصولات انجام نشد.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadShop()
  }, [user?.id])

  useEffect(() => {
    if (user) {
      if (!recipient && user.name) setRecipient(user.name)
      if (!deliveryPhone && user.phone) setDeliveryPhone(user.phone)
    }
  }, [user])

  const getModeFor = (p: any): 'digital' | 'print' => (p.printEnabled && cardModes[p.id] === 'print' ? 'print' : 'digital')
  const getQtyFor = (p: any): number => (getModeFor(p) === 'print' ? Math.max(1, Math.min(100, cardQuantities[p.id] || 1)) : 1)
  const calcBaseToman = (p: any): number => {
    const mode = getModeFor(p)
    const qty = getQtyFor(p)
    return mode === 'print'
      ? (Number(p.price || 0) + Number(p.printPrice || 0)) * qty + Number(p.deliveryFee || 0)
      : Number(p.price || 0)
  }
  const calcFinalToman = (p: any): number => {
    const base = calcBaseToman(p)
    if (!appliedDiscount || selected !== p.id) return base
    return Math.max(0, base - Math.round((base * appliedDiscount.percent) / 100))
  }

  const getProductStatus = (product: any): 'owned' | 'pending' | 'available' => {
    if (!user) return 'available'
    const matching = orders.filter(
      (o: any) =>
        o.productId === product.id ||
        o.serviceId === product.id ||
        o.serviceId === `product:${product.id}`
    )
    if (matching.some((o: any) => ['تأیید و پرداخت شد', 'تکمیل شده', 'approved'].includes(o.status))) {
      return 'owned'
    }
    if (matching.some((o: any) => ['در انتظار تأیید رسید', 'در حال بررسی', 'pending'].includes(o.status))) {
      return 'pending'
    }
    return 'available'
  }

  const handleOpenProtectedProduct = async (product: any) => {
    try {
      if (product.isExternal) {
        const res = await apiFetch(`/api/user/products/${product.id}/download?format=json`)
        if (!res.ok) {
          toast.error('برای مشاهده فایل کامل، ابتدا باید خرید شما ثبت و تأیید شده باشد.')
          return
        }
        const data = await res.json()
        if (data?.externalUrl) {
          setViewerTarget({
            title: product.title,
            url: data.externalUrl,
            kind: 'pdf',
            subtitle: 'نسخه کامل خریداری‌شده (نمایش محافظت‌شده در پلتفرم)',
          })
          return
        }
      }

      const checkRes = await apiFetch(`/api/user/products/${product.id}/download?inline=1`, { method: 'HEAD' })
      if (!checkRes.ok) {
        toast.error('برای مطالعه نسخه کامل، ابتدا باید خرید شما ثبت و تأیید شده باشد.')
        return
      }
      setViewerTarget({
        title: product.title,
        url: `/api/user/products/${product.id}/download?inline=1`,
        kind: 'pdf',
        subtitle: 'نسخه کامل خریداری‌شده (نمایش محافظت‌شده در پلتفرم)',
      })
    } catch {
      toast.error('خطا در باز کردن فایل محصول.')
    }
  }

  const handleApplyPromo = async (product: any) => {
    const code = promoCodeInput.trim().toUpperCase()
    if (!code) {
      toast.error('لطفاً کد تخفیف را وارد کنید.')
      return
    }
    setPromoBusy(true)
    try {
      const baseToman = calcBaseToman(product)
      const res = await apiJson('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, amount: baseToman * 10 }),
      })
      setAppliedDiscount({ code: res.code || code, percent: Number(res.percent || 0) })
      toast.success(`کد تخفیف ${Number(res.percent || 0).toLocaleString('fa-IR')}٪ اعمال شد.`)
    } catch (err: any) {
      setAppliedDiscount(null)
      toast.error(err?.message || 'کد تخفیف معتبر یا فعال نیست.')
    } finally {
      setPromoBusy(false)
    }
  }

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('فقط فایل تصویری فیش واریز مجاز است.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم تصویر نباید بیشتر از ۱۰ مگابایت باشد.')
      return
    }
    setReceiptUploading(true)
    try {
      const blob = await compressImageToJpegBlob(file)
      const upRes = await apiFetch('/api/user/uploads/file?name=receipt.jpg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: blob,
      })
      const upData = await upRes.json().catch(() => ({}))
      if (!upRes.ok || !upData?.url) {
        throw new Error(upData?.error || 'بارگذاری تصویر فیش ناموفق بود.')
      }
      setReceiptImageUrl(upData.url)
      toast.success('تصویر فیش واریزی با موفقیت بارگذاری شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری تصویر رسید')
    } finally {
      setReceiptUploading(false)
      if (e.target) e.target.value = ''
    }
  }

  const handleInstantGatewayPay = async (product: any) => {
    if (!user) {
      navigate('/login', { state: { from: '/departments/shop' } })
      return
    }
    const mode = getModeFor(product)
    const qty = getQtyFor(product)
    if (mode === 'print') {
      if (!recipient.trim() || !/^09\d{9}$/.test(deliveryPhone.trim()) || deliveryAddress.trim().length < 8) {
        toast.error('برای سفارش چاپی، نام گیرنده، شماره موبایل معتبر و نشانی کامل الزامی است.')
        return
      }
    }
    setGatewayBusyId(product.id)
    try {
      const res = await apiJson('/api/payments/gateway/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ kind: 'product', id: product.id, deliveryMode: mode, quantity: qty }],
          discountCode: appliedDiscount?.code || undefined,
          delivery:
            mode === 'print'
              ? {
                  recipient: recipient.trim(),
                  phone: deliveryPhone.trim(),
                  address: deliveryAddress.trim(),
                }
              : undefined,
        }),
      })
      if (res.settledImmediately) {
        toast.success('دریافت محصول با موفقیت فعال شد.')
        loadShop()
        return
      }
      if (res.paymentUrl) {
        if (String(res.paymentUrl).startsWith('/')) {
          navigate(res.paymentUrl)
        } else {
          window.location.assign(res.paymentUrl)
        }
      }
    } catch (err: any) {
      toast.error(err?.message || 'اتصال به درگاه پرداخت ناموفق بود.')
    } finally {
      setGatewayBusyId('')
    }
  }

  const handleOrderSubmit = async (e: React.FormEvent, product: any) => {
    e.preventDefault()
    if (receiptUploading) {
      toast.info('تصویر فیش هنوز در حال بارگذاری است.')
      return
    }
    const mode = getModeFor(product)
    const qty = getQtyFor(product)
    const finalPayableToman = calculateTaxBreakdown(calcFinalToman(product), taxRatePercent).finalTotalToman
    setBusy(true)
    try {
      await apiJson(`/api/user/products/${product.id}/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingCode: tracking.trim(),
          deliveryMode: mode,
          quantity: qty,
          recipient: recipient.trim(),
          phone: deliveryPhone.trim(),
          address: deliveryAddress.trim(),
          discountCode: appliedDiscount?.code || undefined,
          receiptImageUrl: receiptImageUrl || undefined,
        }),
      })
      toast.success(
        finalPayableToman > 0
          ? 'رسید خرید با موفقیت ثبت شد و در صف بررسی واحد مالی قرار گرفت.'
          : 'دسترسی محصول با موفقیت فعال شد.'
      )
      setSelected('')
      setTracking('')
      setReceiptImageUrl('')
      setPromoCodeInput('')
      setAppliedDiscount(null)
      loadShop()
    } catch (err: any) {
      toast.error(err.message || 'ثبت درخواست انجام نشد.')
    } finally {
      setBusy(false)
    }
  }

  const handleAddToCart = (product: any) => {
    const mode = getModeFor(product)
    const qty = getQtyFor(product)
    const unitToman =
      mode === 'print' ? Number(product.price || 0) + Number(product.printPrice || 0) : Number(product.price || 0)
    addItem({
      kind: 'product',
      id: product.id,
      title: product.title,
      subtitle: mode === 'print' ? 'نسخه چاپی و ارسال پستی' : product.format ? `فایل ${product.format}` : 'محصول آموزشی دیجیتال',
      priceToman: unitToman,
      deliveryMode: mode,
      quantity: qty,
      deliveryFeeToman: mode === 'print' ? Number(product.deliveryFee || 0) : 0,
      imageUrl: product.coverUrl,
    })
    toast.success(`«${product.title}» (${mode === 'print' ? `${qty.toLocaleString('fa-IR')} جلد چاپی` : 'دیجیتال'}) به سبد خرید اضافه شد.`)
  }

  const copyCardNumber = async () => {
    if (!bank?.cardNumber) return
    try {
      await navigator.clipboard.writeText(String(bank.cardNumber).replace(/[\s-]/g, ''))
      setCopiedCard(true)
      toast.success('شماره کارت کپی شد.')
      setTimeout(() => setCopiedCard(false), 2000)
    } catch {
      toast.error('کپی شماره کارت انجام نشد.')
    }
  }

  const copyShebaNumber = async () => {
    const raw = String(bank?.sheba || bank?.iban || '').replace(/\s+/g, '')
    if (!raw) return
    try {
      await navigator.clipboard.writeText(raw)
      setCopiedSheba(true)
      toast.success('شماره شبا کپی شد.')
      setTimeout(() => setCopiedSheba(false), 2000)
    } catch {
      toast.error('کپی شماره شبا انجام نشد.')
    }
  }

  const shebaValue = String(bank?.sheba || bank?.iban || '').trim()

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PublicationShowcase shop />
      <main id="publication-list" className="container-x py-12 space-y-8">
        {loading ? (
          <div className="grid md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : !products.length ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <ShoppingBag className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
            <h2 className="text-lg font-bold text-navy dark:text-white">هنوز محصولی منتشر نشده است</h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              به‌زودی پمفلت‌ها، کتابچه‌های بالینی و فایل‌های تخصصی بایونوا در این بخش عرضه خواهند شد.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((p) => {
              const status = getProductStatus(p)
              const isFree = !p.price || Number(p.price) <= 0
              const isFormOpen = selected === p.id
              const inCart = hasItem('product', p.id)
              const cardMode = getModeFor(p)
              const cardQty = getQtyFor(p)
              const activeBaseToman = calcBaseToman(p)
              const activeAfterDiscountToman = calcFinalToman(p)
              const activeTax = calculateTaxBreakdown(activeAfterDiscountToman, taxRatePercent)
              const activeFinalToman = activeTax.finalTotalToman

              return (
                <article
                  key={p.id}
                  className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-4">
                    {p.coverUrl ? (
                      <img
                        className="max-h-full max-w-full object-contain rounded-lg"
                        src={p.coverUrl}
                        alt={p.title}
                        loading="lazy"
                      />
                    ) : (
                      <FileText className="h-14 w-14 text-slate-300 dark:text-slate-700" />
                    )}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      {p.format && (
                        <span className="rounded-lg bg-navy/85 text-white px-2.5 py-1 text-[10px] font-bold uppercase font-mono">
                          {p.format}
                        </span>
                      )}
                      {status === 'owned' && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-2.5 py-1 text-[10px] font-bold">
                          <CheckCircle2 className="h-3 w-3" />
                          خریداری‌شده
                        </span>
                      )}
                      {status === 'pending' && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 text-white px-2.5 py-1 text-[10px] font-bold">
                          <Clock className="h-3 w-3" />
                          در انتظار تأیید
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5 space-y-4">
                    <div className="space-y-1.5 flex-1">
                      <h2 className="font-extrabold text-base sm:text-lg text-navy dark:text-white leading-snug">
                        {p.title}
                      </h2>
                      {p.description && (
                        <p className="text-xs leading-6 text-slate-600 dark:text-slate-400 line-clamp-3">
                          {p.description}
                        </p>
                      )}
                    </div>

                    {p.printEnabled && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2 space-y-2 text-[11px]">
                        <div className="grid grid-cols-2 gap-1">
                          <button
                            type="button"
                            onClick={() => setCardModes((prev) => ({ ...prev, [p.id]: 'digital' }))}
                            className={`rounded-lg py-1.5 font-bold transition-colors ${
                              cardMode === 'digital' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            نسخه دیجیتال
                          </button>
                          <button
                            type="button"
                            onClick={() => setCardModes((prev) => ({ ...prev, [p.id]: 'print' }))}
                            className={`rounded-lg py-1.5 font-bold transition-colors ${
                              cardMode === 'print' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            چاپ و ارسال پستی
                          </button>
                        </div>
                        {cardMode === 'print' && (
                          <div className="flex items-center justify-between px-1">
                            <span className="text-slate-500 font-semibold">تعداد جلد چاپی:</span>
                            <Input
                              type="number"
                              min={1}
                              max={100}
                              value={cardQty}
                              onChange={(e) =>
                                setCardQuantities((prev) => ({
                                  ...prev,
                                  [p.id]: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                                }))
                              }
                              className="w-20 h-7 text-xs text-center font-mono"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                      <span className="text-xs text-slate-500">
                        {cardMode === 'print' ? 'جمع با چاپ و ارسال:' : 'مبلغ:'}
                      </span>
                      <span className="text-base font-black text-primary tabular-nums">
                        {isFree && cardMode === 'digital'
                          ? 'رایگان'
                          : `${activeBaseToman.toLocaleString('fa-IR')} تومان`}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {p.sampleUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewerTarget({
                              title: `پیش‌نمایش نمونه: ${p.title}`,
                              url: p.sampleUrl,
                              kind: 'pdf',
                              subtitle: 'نسخه نمونه آموزشی',
                            })
                          }
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          مطالعه آنلاین نمونه PDF
                        </button>
                      )}

                      {!user ? (
                        <div className="flex gap-2">
                          <Button asChild className="flex-1 gap-1.5 font-bold">
                            <Link to="/login" state={{ from: '/departments/shop' }}>
                              <LogIn className="h-4 w-4" />
                              ورود برای خرید
                            </Link>
                          </Button>
                          {!isFree && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => handleAddToCart(p)}
                              title="افزودن به سبد خرید"
                              className="px-3"
                            >
                              {inCart ? <Check className="h-4 w-4 text-emerald-600" /> : <ShoppingBag className="h-4 w-4" />}
                            </Button>
                          )}
                        </div>
                      ) : status === 'owned' ? (
                        <Button
                          type="button"
                          onClick={() => handleOpenProtectedProduct(p)}
                          className="w-full gap-1.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <Eye className="h-4 w-4" />
                          مطالعه محافظت‌شده نسخه کامل
                        </Button>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              onClick={() => {
                                if (isFormOpen) {
                                  setSelected('')
                                } else {
                                  setSelected(p.id)
                                  setTracking('')
                                  setReceiptImageUrl('')
                                  setPromoCodeInput('')
                                  setAppliedDiscount(null)
                                }
                              }}
                              className="flex-1 gap-1.5 font-bold"
                            >
                              <CreditCard className="h-4 w-4" />
                              {isFree && cardMode === 'digital'
                                ? 'دریافت رایگان فایل'
                                : status === 'pending'
                                ? 'ثبت رسید جدید'
                                : 'خرید سریع / درگاه'}
                            </Button>
                            {!isFree && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleAddToCart(p)}
                                title={inCart ? 'موجود در سبد خرید' : 'افزودن به سبد خرید (تخفیف سبد چندآیتمی)'}
                                className={`px-3 ${inCart ? 'border-emerald-500 text-emerald-600' : ''}`}
                              >
                                {inCart ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
                              </Button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenProtectedProduct(p)}
                            className="block w-full text-center text-[11px] font-semibold text-slate-500 hover:text-primary"
                          >
                            قبلاً خریده‌اید؟ مطالعه نسخه کامل
                          </button>
                        </div>
                      )}
                    </div>

                    {isFormOpen && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
                        {p.printEnabled && cardMode === 'print' && (
                          <div className="space-y-2 text-xs">
                            <Input
                              value={recipient}
                              onChange={(e) => setRecipient(e.target.value)}
                              placeholder="نام و نام خانوادگی گیرنده"
                            />
                            <Input
                              dir="ltr"
                              value={deliveryPhone}
                              onChange={(e) => setDeliveryPhone(e.target.value)}
                              placeholder="09123456789"
                            />
                            <Input
                              value={deliveryAddress}
                              onChange={(e) => setDeliveryAddress(e.target.value)}
                              placeholder="نشانی کامل پستی و کد پستی"
                            />
                          </div>
                        )}

                        {activeBaseToman > 0 && (
                          <div className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs">
                            <div className="flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
                              <Tag className="h-3.5 w-3.5 text-primary" />
                              <span>کد تخفیف (اختیاری)</span>
                            </div>
                            <div className="flex gap-1.5">
                              <Input
                                dir="ltr"
                                value={promoCodeInput}
                                onChange={(e) => setPromoCodeInput(e.target.value)}
                                placeholder="مثال: RETENTION15"
                                className="h-8 text-xs font-mono"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={promoBusy}
                                onClick={() => void handleApplyPromo(p)}
                                className="h-8 px-3 text-xs font-bold shrink-0"
                              >
                                {promoBusy ? '...' : 'اعمال'}
                              </Button>
                            </div>
                            {appliedDiscount && (
                              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                تخفیف {appliedDiscount.percent.toLocaleString('fa-IR')}٪ ({appliedDiscount.code}) اعمال شد · مبلغ پایه پس از تخفیف:{' '}
                                {activeAfterDiscountToman.toLocaleString('fa-IR')} تومان
                              </p>
                            )}
                          </div>
                        )}

                        {activeAfterDiscountToman > 0 && (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs space-y-1.5">
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>مبلغ پایه:</span>
                              <span className="font-mono tabular-nums">
                                {activeTax.baseToman.toLocaleString('fa-IR')} تومان
                              </span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>مالیات ({activeTax.taxRatePercent.toLocaleString('fa-IR')}٪):</span>
                              <span className="font-mono tabular-nums">
                                + {activeTax.taxAmountToman.toLocaleString('fa-IR')} تومان
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-1.5 font-extrabold text-navy dark:text-white">
                              <span>مبلغ نهایی قابل پرداخت:</span>
                              <span className="font-mono text-primary tabular-nums">
                                {activeFinalToman.toLocaleString('fa-IR')} تومان
                              </span>
                            </div>
                          </div>
                        )}

                        {activeFinalToman > 0 && gatewayStatus?.enabled && (
                          <Button
                            type="button"
                            disabled={gatewayBusyId === p.id}
                            onClick={() => void handleInstantGatewayPay(p)}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 text-xs"
                          >
                            <Zap className="h-4 w-4" />
                            <span>
                              {gatewayBusyId === p.id
                                ? 'در حال انتقال به درگاه...'
                                : `پرداخت آنی آنلاین (${activeFinalToman.toLocaleString('fa-IR')} تومان)`}
                            </span>
                          </Button>
                        )}

                        <form onSubmit={(e) => handleOrderSubmit(e, p)} className="space-y-2.5 pt-1">
                          {activeFinalToman > 0 && (
                            <>
                              <div className="space-y-1.5 text-xs border-t border-slate-200 dark:border-slate-800 pt-2">
                                <div className="flex justify-between">
                                  <span className="text-slate-500">یا کارت‌به‌کارت به مبلغ نهایی:</span>
                                  <span className="font-bold text-navy dark:text-white tabular-nums">
                                    {activeFinalToman.toLocaleString('fa-IR')} تومان
                                  </span>
                                </div>
                                {bank?.cardNumber ? (
                                  <div className="flex items-center justify-between gap-2 pt-1">
                                    <span dir="ltr" className="font-mono font-bold text-primary">
                                      {bank.cardNumber}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={copyCardNumber}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-primary"
                                    >
                                      {copiedCard ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                                      {copiedCard ? 'کپی شد' : 'کپی کارت'}
                                    </button>
                                  </div>
                                ) : (
                                  <p className="text-rose-600 text-[11px]">اطلاعات کارت بانکی هنوز تنظیم نشده است.</p>
                                )}
                                {shebaValue && (
                                  <div className="flex items-center justify-between gap-2">
                                    <span dir="ltr" className="font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                      {shebaValue}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={copyShebaNumber}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-primary shrink-0"
                                    >
                                      {copiedSheba ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                                      {copiedSheba ? 'کپی شد' : 'کپی شبا'}
                                    </button>
                                  </div>
                                )}
                                {bank?.cardHolder && (
                                  <p className="text-[11px] text-slate-500">به نام: {bank.cardHolder}</p>
                                )}
                              </div>

                              <Input
                                dir="ltr"
                                inputMode="numeric"
                                required
                                placeholder="شماره پیگیری بانکی"
                                aria-label="شماره پیگیری"
                                value={tracking}
                                onChange={(e) => setTracking(e.target.value)}
                              />

                              <div className="space-y-1">
                                {receiptImageUrl ? (
                                  <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] dark:border-emerald-800 dark:bg-emerald-950/30">
                                    <span className="font-bold text-emerald-700 dark:text-emerald-300">تصویر رسید بارگذاری شد</span>
                                    <button
                                      type="button"
                                      onClick={() => setReceiptImageUrl('')}
                                      className="text-rose-600 hover:text-rose-700"
                                      aria-label="حذف تصویر رسید"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-2 px-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-primary cursor-pointer">
                                    <Upload className="h-3.5 w-3.5 text-primary" />
                                    <span>{receiptUploading ? 'در حال بارگذاری تصویر...' : 'پیوست تصویر فیش واریزی (اختیاری)'}</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={receiptUploading}
                                      onChange={handleReceiptFileChange}
                                      className="hidden"
                                    />
                                  </label>
                                )}
                              </div>
                            </>
                          )}

                          <Button type="submit" disabled={busy || receiptUploading} variant={activeFinalToman === 0 ? 'default' : 'outline'} className="w-full font-bold text-xs">
                            {busy ? 'در حال ثبت...' : activeFinalToman === 0 ? 'تأیید و فعال‌سازی رایگان' : 'ثبت فیش کارت‌به‌کارت'}
                          </Button>
                        </form>
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>

      <ExternalMediaModal target={viewerTarget} onClose={() => setViewerTarget(null)} />
    </div>
  )
}

