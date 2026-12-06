import { normalizeBankDetails, validBankCard } from '@/lib/bankDetails'
import { persianDateLabel } from '@/lib/mediaPresentation'
import { apiFetch, apiJson } from '@/lib/api'
import { useState, useEffect, useRef } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  CreditCard,
  Copy,
  Check,
  Upload,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Tag,
  Clock,
  User,
  Phone,
  Mail,
  FileCheck2,
  FileImage,
  X,
  ShoppingBag,
  Trash2,
  Zap,
  Sparkles,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useContent } from '@/context/ContentContext'
import { useAuth } from '@/context/AuthContext'
import { useCart, type CartItem } from '@/context/CartContext'
import { recordBrowsingHistory } from '@/lib/history'
import {
  DEFAULT_TAX_RATE_PERCENT,
  calculateTaxBreakdown,
  extractOrderTaxBreakdown,
  normalizeTaxRatePercent,
} from '@/lib/tax'

type BankDetails = {
  cardNumber: string
  cardHolder: string
  bankName: string
  sheba: string
  accountNumber?: string
}

export default function Checkout() {
  const { courseId: paramCourseId } = useParams()
  const [searchParams] = useSearchParams()
  const queryCourseId = searchParams.get('courseId')
  const modeParam = searchParams.get('mode')
  const effectiveCourseId = modeParam === 'cart' ? '' : (paramCourseId || queryCourseId || '')

  const navigate = useNavigate()
  const { content } = useContent()
  const { user } = useAuth()
  const cart = useCart()

  const matchedCourse = effectiveCourseId
    ? content.courses.find((item) => String(item.id) === String(effectiveCourseId))
    : undefined

  const hasCustomQuery = Boolean(effectiveCourseId && searchParams.get('title'))
  const course = matchedCourse || {
    id: effectiveCourseId || '',
    title: searchParams.get('title') || '',
    description: searchParams.get('desc') || '',
    price: searchParams.get('price') || '',
    priceAmount: Number(searchParams.get('amount')) || 0,
    level: 'تخصصی',
    format: 'آنلاین تعاملی',
    duration: '',
    status: 'در حال ثبت‌نام',
    seasons: [],
  }
  const hasDirectCourse = Boolean(matchedCourse || hasCustomQuery)
  const isCartMode = !hasDirectCourse

  // Record direct course in browsing history
  useEffect(() => {
    if (hasDirectCourse && course.title) {
      recordBrowsingHistory({
        id: course.id,
        title: course.title,
        category: 'course',
        url: `/checkout/${course.id}`,
      })
    }
  }, [hasDirectCourse, course.id, course.title])

  // Gateway & Bank info state
  const [bankDetails, setBankDetails] = useState<BankDetails>(normalizeBankDetails())
  const [bankError, setBankError] = useState('')
  const [bankLoading, setBankLoading] = useState(true)
  const [gatewayStatus, setGatewayStatus] = useState<{
    enabled: boolean
    provider: string
    providerLabel: string
    sandbox: boolean
    bundleDiscountPercent: number
  } | null>(null)
  const [taxRatePercent, setTaxRatePercent] = useState<number>(DEFAULT_TAX_RATE_PERCENT)

  // Authoritative server-side discount & cart quote
  const [code, setCode] = useState('')
  const [appliedPromoCode, setAppliedPromoCode] = useState('')
  const [validatingCode, setValidatingCode] = useState(false)
  const [cartQuote, setCartQuote] = useState<any>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [directQuote, setDirectQuote] = useState<{
    code: string
    percent: number
    originalToman: number
    discountToman: number
    finalToman: number
  } | null>(null)

  const [availability, setAvailability] = useState<{
    status: 'loading' | 'ready' | 'error'
    data?: any
  }>({ status: 'loading' })

  // Step state: 1 = review & discount, 2 = card transfer & submit receipt, 3 = success confirmation
  const [step, setStep] = useState<1 | 2 | 3>(1)

  // Receipt, delivery & transfer form
  const [copiedCard, setCopiedCard] = useState(false)
  const [copiedSheba, setCopiedSheba] = useState(false)
  const [payerName, setPayerName] = useState(user?.name || '')
  const [payerPhone, setPayerPhone] = useState(user?.phone || '')
  const [payerEmail, setPayerEmail] = useState(user?.email || '')
  const [payerCardEnd, setPayerCardEnd] = useState('')
  const [trackingCode, setTrackingCode] = useState('')
  const [notes, setNotes] = useState('')
  const [deliveryRecipient, setDeliveryRecipient] = useState(user?.name || '')
  const [deliveryPhone, setDeliveryPhone] = useState(user?.phone || '')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [receiptImage, setReceiptImage] = useState<string | null>(null)
  const [receiptFileName, setReceiptFileName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [gatewayBusy, setGatewayBusy] = useState(false)
  const [submittedOrder, setSubmittedOrder] = useState<any>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadBank = async () => {
    setBankLoading(true)
    setBankError('')
    try {
      const res = await apiFetch('/api/company/bank-details')
      if (!res.ok) throw new Error('دریافت حساب بانکی انجام نشد.')
      const data = normalizeBankDetails(await res.json())
      if (!validBankCard(data) || !data.cardHolder) {
        throw new Error('اطلاعات حساب بانکی هنوز تکمیل نشده است.')
      }
      setBankDetails(data)
    } catch (e: any) {
      setBankError(e.message)
    } finally {
      setBankLoading(false)
    }
  }

  useEffect(() => {
    void loadBank()
    apiJson('/api/payments/gateway/status')
      .then((g) => setGatewayStatus(g))
      .catch(() => {})
    apiJson('/api/tax/settings')
      .then((t) => setTaxRatePercent(normalizeTaxRatePercent(t?.ratePercent, DEFAULT_TAX_RATE_PERCENT)))
      .catch(() => {})
  }, [])

  // Check live course availability for direct course mode
  const loadCourseAvailability = async () => {
    if (!matchedCourse?.id) {
      setAvailability({ status: 'ready', data: { registrationOpen: true, isFull: false } })
      return
    }
    setAvailability({ status: 'loading' })
    try {
      const res = await apiFetch(`/api/events/${matchedCourse.id}/availability`)
      if (!res.ok) throw new Error('availability_failed')
      const data = await res.json()
      setAvailability({ status: 'ready', data })
    } catch {
      setAvailability({ status: 'error' })
    }
  }

  useEffect(() => {
    void loadCourseAvailability()
  }, [matchedCourse?.id])

  // Refresh server-authoritative cart quote whenever cart items change
  const refreshCartQuote = async (items: CartItem[], promo?: string) => {
    if (!items.length) {
      setCartQuote(null)
      return
    }
    setQuoteLoading(true)
    try {
      const res = await apiJson('/api/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            kind: i.kind,
            id: i.id,
            quantity: i.quantity || 1,
            deliveryMode: i.deliveryMode || 'digital',
          })),
          discountCode: promo || undefined,
        }),
      })
      setCartQuote(res)
    } catch (err: any) {
      if (promo) {
        toast.error(err?.message || 'کد تخفیف معتبر نیست.')
        setAppliedPromoCode('')
      }
    } finally {
      setQuoteLoading(false)
    }
  }

  useEffect(() => {
    if (isCartMode && cart.items.length > 0) {
      void refreshCartQuote(cart.items, appliedPromoCode)
    } else if (isCartMode) {
      setCartQuote(null)
    }
  }, [isCartMode, cart.items, appliedPromoCode])

  useEffect(() => {
    if (user) {
      if (!payerName) setPayerName(user.name)
      if (!payerPhone) setPayerPhone(user.phone)
      if (!payerEmail) setPayerEmail(user.email)
      if (!deliveryRecipient) setDeliveryRecipient(user.name)
      if (!deliveryPhone) setDeliveryPhone(user.phone)
    }
  }, [user])

  // Authoritative Calculation (Strictly Toman)
  const directOriginalToman = directQuote?.originalToman ?? Math.round((Number(course.priceAmount) || 0) / 10)
  const directDiscountToman = directQuote?.discountToman ?? 0
  const directBaseAfterPromoToman = directQuote ? directQuote.finalToman : directOriginalToman
  const directTax = calculateTaxBreakdown(directBaseAfterPromoToman, taxRatePercent)

  const subtotalToman = isCartMode
    ? Number(cartQuote?.subtotalToman ?? cart.subtotalToman)
    : directOriginalToman
  const bundleDiscountPercent = isCartMode ? Number(cartQuote?.bundleDiscountPercent ?? 0) : 0
  const bundleDiscountToman = isCartMode ? Number(cartQuote?.bundleDiscountToman ?? 0) : 0
  const promoDiscountPercent = isCartMode
    ? Number(cartQuote?.promoDiscountPercent ?? 0)
    : Number(directQuote?.percent ?? 0)
  const promoDiscountToman = isCartMode
    ? Number(cartQuote?.promoDiscountToman ?? 0)
    : directDiscountToman

  const fallbackCartBaseToman = Math.max(0, cart.subtotalToman - bundleDiscountToman - promoDiscountToman)
  const fallbackCartTax = calculateTaxBreakdown(fallbackCartBaseToman, taxRatePercent)

  const baseBeforeTaxToman = isCartMode
    ? Number(cartQuote?.subtotalBeforeTaxToman ?? fallbackCartTax.baseToman)
    : directTax.baseToman
  const activeTaxRatePercent = isCartMode
    ? normalizeTaxRatePercent(cartQuote?.taxRatePercent, taxRatePercent)
    : directTax.taxRatePercent
  const taxAmountToman = isCartMode
    ? Number(cartQuote?.taxAmountToman ?? fallbackCartTax.taxAmountToman)
    : directTax.taxAmountToman
  const finalPriceTomans = isCartMode
    ? Number(cartQuote?.finalTotalToman ?? fallbackCartTax.finalTotalToman)
    : directTax.finalTotalToman
  const finalPriceRials = finalPriceTomans * 10
  const requiresDelivery = isCartMode && Boolean(cartQuote?.requiresDelivery)

  const isRegistrationBlocked =
    !isCartMode &&
    availability.status === 'ready' &&
    Boolean(availability.data) &&
    (availability.data.cancelled || availability.data.registrationOpen === false || availability.data.isFull)

  const handleApplyCode = async () => {
    const clean = code.trim().toUpperCase()
    if (!clean) {
      toast.error('لطفاً کد تخفیف را وارد کنید.')
      return
    }
    setValidatingCode(true)
    try {
      if (isCartMode) {
        const res = await apiJson('/api/checkout/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.items.map((i) => ({
              kind: i.kind,
              id: i.id,
              quantity: i.quantity || 1,
              deliveryMode: i.deliveryMode || 'digital',
            })),
            discountCode: clean,
          }),
        })
        setCartQuote(res)
        setAppliedPromoCode(res.appliedDiscountCode || clean)
        toast.success(`کد تخفیف ${res.appliedDiscountCode || clean} (${res.promoDiscountPercent}٪) با موفقیت اعمال شد.`)
      } else {
        const res = await apiFetch('/api/discounts/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: clean,
            courseId: matchedCourse?.id || undefined,
            amount: course.priceAmount || 0,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.valid) {
          setDirectQuote(null)
          toast.error(data.error || 'کد تخفیف نامعتبر یا منقضی شده است.')
          return
        }
        setDirectQuote({
          code: data.code || clean,
          percent: Number(data.percent) || 0,
          originalToman: Math.round(Number(data.originalAmount ?? course.priceAmount ?? 0) / 10),
          discountToman: Math.round((Number(data.discountAmount) || 0) / 10),
          finalToman: Math.round(Number(data.finalAmount ?? course.priceAmount ?? 0) / 10),
        })
        setAppliedPromoCode(data.code || clean)
        toast.success(`${data.percent}٪ تخفیف توسط سرور تأیید و اعمال گردید.`)
      }
    } catch (err: any) {
      toast.error(err?.message || 'کد تخفیف معتبر یا فعال نیست.')
    } finally {
      setValidatingCode(false)
    }
  }

  const handleRemoveCode = () => {
    setDirectQuote(null)
    setAppliedPromoCode('')
    setCode('')
  }

  const handleCopyCard = () => {
    if (!validBankCard(bankDetails)) return
    const rawNumber = bankDetails.cardNumber.replace(/[\s-]/g, '')
    navigator.clipboard.writeText(rawNumber)
    setCopiedCard(true)
    toast.success('شماره کارت با موفقیت کپی شد.')
    setTimeout(() => setCopiedCard(false), 2500)
  }

  const handleCopySheba = () => {
    const rawSheba = bankDetails.sheba.replace(/[\s-]/g, '')
    navigator.clipboard.writeText(rawSheba)
    setCopiedSheba(true)
    toast.success('شماره شبا با موفقیت کپی شد.')
    setTimeout(() => setCopiedSheba(false), 2500)
  }

  const [receiptUploading, setReceiptUploading] = useState(false)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('لطفاً فقط فایل تصویری (JPG، PNG یا WebP) فیش واریز را انتخاب کنید.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم تصویر نباید بیشتر از ۱۰ مگابایت باشد.')
      return
    }
    if (!user) {
      toast.error('برای بارگذاری تصویر رسید ابتدا وارد حساب کاربری شوید.')
      navigate(`/login?redirect=${encodeURIComponent(isCartMode ? '/checkout?mode=cart' : `/checkout/${course.id}`)}`)
      return
    }

    setReceiptUploading(true)
    setReceiptFileName(file.name)
    try {
      const uploadBlob: Blob = await new Promise((resolve) => {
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
          canvas.toBlob(
            (blob) => resolve(blob || file),
            'image/jpeg',
            0.82
          )
        }
        img.onerror = () => {
          URL.revokeObjectURL(objUrl)
          resolve(file)
        }
        img.src = objUrl
      })

      const safeExt = uploadBlob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg')
      const safeName = `receipt.${['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(safeExt) ? safeExt : 'jpg'}`
      const upRes = await apiFetch(`/api/user/uploads/file?name=${encodeURIComponent(safeName)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: uploadBlob,
      })
      const upData = await upRes.json().catch(() => ({}))
      if (!upRes.ok || !upData?.url) {
        throw new Error(upData?.error || 'بارگذاری تصویر فیش در سرور ناموفق بود.')
      }
      setReceiptImage(upData.url)
      toast.success('تصویر فیش با بهینه‌سازی حجم در سرور ذخیره شد.')
    } catch (err: any) {
      setReceiptImage(null)
      setReceiptFileName('')
      toast.error(err?.message || 'خطا در بارگذاری تصویر رسید بانکی.')
    } finally {
      setReceiptUploading(false)
      if (e.target) e.target.value = ''
    }
  }

  const handleCancelCheckout = async (currentStep: number) => {
    if (hasDirectCourse) {
      try {
        await apiFetch('/api/audit/abandoned-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id || 'guest',
            userName: payerName || user?.name || 'مشتری بالقوه',
            userPhone: payerPhone || user?.phone || '',
            userEmail: payerEmail || user?.email || '',
            courseId: course.id,
            courseTitle: course.title,
            stepReached:
              currentStep === 2
                ? 'مرحله ۲: انصراف در صفحه اطلاعات کارت بانکی و بارگذاری فیش'
                : 'مرحله ۱: انصراف در صفحه پیش‌فاکتور دوره',
            amount: finalPriceRials,
            reason: 'انصراف کاربر از تکمیل فرایند ثبت‌نام و پرداخت',
          }),
        })
      } catch {}
    }
    toast.info('فرایند پرداخت متوقف شد.')
    navigate('/courses')
  }

  const validateDeliveryBeforePay = () => {
    if (!requiresDelivery) return true
    if (!deliveryRecipient.trim() || !/^09\d{9}$/.test(deliveryPhone.trim()) || deliveryAddress.trim().length < 8) {
      toast.error('برای اقلام چاپی، نام گیرنده، شماره موبایل معتبر (09...) و نشانی کامل پستی الزامی است.')
      return false
    }
    return true
  }

  const handleGatewayCheckout = async () => {
    if (!user) {
      navigate('/login', { state: { from: isCartMode ? '/checkout?mode=cart' : `/checkout/${course.id}` } })
      return
    }
    if (!validateDeliveryBeforePay()) return

    const itemsPayload = isCartMode
      ? cart.items.map((i) => ({
          kind: i.kind,
          id: i.id,
          quantity: i.quantity || 1,
          deliveryMode: i.deliveryMode || 'digital',
        }))
      : [{ kind: 'course', id: course.id }]

    setGatewayBusy(true)
    try {
      const res = await apiJson('/api/payments/gateway/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsPayload,
          discountCode: appliedPromoCode || undefined,
          delivery: requiresDelivery
            ? {
                recipient: deliveryRecipient.trim(),
                phone: deliveryPhone.trim(),
                address: deliveryAddress.trim(),
              }
            : undefined,
          payerName: payerName.trim() || user.name,
          payerPhone: payerPhone.trim() || user.phone,
          payerEmail: payerEmail.trim() || user.email,
          notes: notes.trim(),
        }),
      })

      if (res.settledImmediately) {
        if (isCartMode) cart.clearCart()
        setSubmittedOrder(Array.isArray(res.orders) ? res.orders[0] : null)
        setStep(3)
        toast.success('ثبت‌نام و فعال‌سازی دسترسی با موفقیت تکمیل شد!')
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
      toast.error(err?.message || 'شروع پرداخت از درگاه بانکی ناموفق بود.')
    } finally {
      setGatewayBusy(false)
    }
  }

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      toast.error('برای ثبت رسید و نهایی‌سازی خرید، ابتدا وارد حساب کاربری شوید.')
      navigate(`/login?redirect=${encodeURIComponent(isCartMode ? '/checkout?mode=cart' : `/checkout/${course.id}`)}`)
      return
    }
    if (receiptUploading) {
      toast.info('تصویر فیش هنوز در حال بارگذاری و بهینه‌سازی است؛ لطفاً چند ثانیه صبر کنید.')
      return
    }
    if (!validBankCard(bankDetails) || bankError) {
      toast.error('ابتدا اطلاعات بانکی را دوباره دریافت کنید.')
      return
    }
    if (!trackingCode.trim()) {
      toast.error('وارد کردن شماره پیگیری یا ارجاع بانکی الزامی است.')
      return
    }
    if (!payerName.trim() || !payerPhone.trim()) {
      toast.error('لطفاً نام و نام خانوادگی و شماره موبایل خود را وارد کنید.')
      return
    }
    if (!validateDeliveryBeforePay()) return

    setSubmitting(true)
    try {
      if (isCartMode) {
        const res = await apiJson('/api/checkout/card-transfer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.items.map((i) => ({
              kind: i.kind,
              id: i.id,
              quantity: i.quantity || 1,
              deliveryMode: i.deliveryMode || 'digital',
            })),
            discountCode: appliedPromoCode || undefined,
            delivery: requiresDelivery
              ? {
                  recipient: deliveryRecipient.trim(),
                  phone: deliveryPhone.trim(),
                  address: deliveryAddress.trim(),
                }
              : undefined,
            trackingCode: trackingCode.trim(),
            payerCardEnd: payerCardEnd.trim(),
            payerName: payerName.trim(),
            payerPhone: payerPhone.trim(),
            payerEmail: payerEmail.trim(),
            receiptImageUrl: receiptImage,
            notes: notes.trim(),
          }),
        })
        cart.clearCart()
        setSubmittedOrder(Array.isArray(res.orders) ? res.orders[0] : null)
        setStep(3)
        toast.success('سفارش سبد خرید و فیش واریزی با موفقیت ثبت شد!')
      } else {
        const payload = {
          userId: user?.id || 'guest',
          userName: payerName.trim(),
          userEmail: payerEmail.trim(),
          userPhone: payerPhone.trim(),
          courseId: course.id,
          courseTitle: course.title,
          amount: finalPriceRials,
          discountApplied: appliedPromoCode || null,
          trackingCode: trackingCode.trim(),
          payerCardEnd: payerCardEnd.trim(),
          payerName: payerName.trim(),
          receiptImageUrl: receiptImage,
          notes: notes.trim(),
        }
        const res = await apiFetch('/api/orders/card-transfer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'خطایی در ثبت فیش واریز رخ داد.')
        setSubmittedOrder(data.order)
        setStep(3)
        toast.success('فیش واریزی با موفقیت ثبت شد و در صف بررسی قرار گرفت!')
      }
    } catch (err: any) {
      toast.error(err.message || 'خطا در ثبت اطلاعات پرداخت.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleFreeEnroll = async () => {
    if (!user) {
      navigate('/login', { state: { from: isCartMode ? '/checkout?mode=cart' : `/checkout/${course.id}` } })
      return
    }
    await handleGatewayCheckout()
  }

  const handleAddDirectCourseToCart = () => {
    if (!hasDirectCourse) return
    cart.addItem({
      kind: 'course',
      id: course.id,
      title: course.title,
      subtitle: `${course.format || 'دوره'} · ${course.level || 'تخصصی'}`,
      priceToman: directOriginalToman,
      imageUrl: (course as any).imageUrl,
    })
    toast.success('دوره به سبد خرید اضافه شد. می‌توانید سایر دوره‌ها یا فایل‌ها را با تخفیف گروهی اضافه کنید.')
    navigate('/checkout?mode=cart')
  }

  // Empty cart screen
  if (isCartMode && cart.items.length === 0 && step !== 3) {
    return (
      <div dir="rtl" className="container-x max-w-2xl py-20 text-center space-y-5">
        <ShoppingBag className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
        <h1 className="text-2xl font-extrabold text-navy dark:text-white">سبد خرید شما در حال حاضر خالی است</h1>
        <p className="text-sm leading-7 text-slate-500 dark:text-slate-400">
          می‌توانید دوره‌ها، پمفلت‌های فروشگاه و اشتراک‌های بانک سؤال را به سبد خرید اضافه کنید تا در خریدهای چندآیتمی از تخفیف گروهی بهره‌مند شوید.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild className="bg-navy text-white dark:bg-primary font-bold">
            <Link to="/courses">مشاهده دوره‌ها و رویدادها</Link>
          </Button>
          <Button asChild variant="outline" className="font-bold">
            <Link to="/departments/shop">فروشگاه پمفلت و فایل‌ها</Link>
          </Button>
          <Button asChild variant="outline" className="font-bold">
            <Link to="/departments/subscriptions">اشتراک‌های بانک سؤال</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      {isRegistrationBlocked && (
        <div
          role="alert"
          dir="rtl"
          className="container-x my-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800 flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            {availability.data?.cancelled
              ? 'این رویداد لغو شده است و امکان ثبت‌نام در آن وجود ندارد.'
              : availability.data?.isFull
                ? 'ظرفیت این رویداد تکمیل شده است. می‌توانید از صفحه رویداد در لیست انتظار ثبت‌نام کنید.'
                : 'ثبت‌نام این رویداد در حال حاضر بسته است.'}
          </span>
          <Link to={`/courses/${course.id}`} className="font-bold underline text-rose-900">
            مشاهده صفحه رویداد
          </Link>
        </div>
      )}

      <PageHeader
        no="03"
        titleEn="Checkout & Online Payment"
        title={isCartMode ? 'سبد خرید و تسویه حساب یکپارچه' : 'ثبت‌نام و تسویه حساب دوره'}
        description="پرداخت آنی آنلاین از طریق درگاه بانکی یا ثبت فیش کارت‌به‌کارت — تمامی مبالغ به تومان است"
      />

      {!isCartMode && (course as any)?.bannerUrl && (
        <div className="container-x pt-8">
          <img
            className="w-full max-h-[460px] aspect-video object-contain rounded-2xl border bg-slate-50 dark:bg-slate-900"
            src={(course as any).bannerUrl}
            alt={`بنر ${course.title}`}
          />
          <p className="text-sm mt-3 text-primary">شروع دوره: {persianDateLabel((course as any).startsAt, true)}</p>
        </div>
      )}

      <div className="container-x max-w-5xl py-10" dir="rtl">
        {/* Step Indicator */}
        <div className="mb-10 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-bold">
          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2 transition-colors ${
              step === 1
                ? 'bg-navy text-white shadow-md'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
            }`}
          >
            <span>{step > 1 ? '✓' : '۱'}</span>
            <span>بررسی سفارش و تخفیف</span>
          </div>

          <span className="text-slate-300">←</span>

          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2 transition-colors ${
              step === 2
                ? 'bg-navy text-white shadow-md'
                : step === 3
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <span>{step > 2 ? '✓' : '۲'}</span>
            <span>پرداخت (درگاه آنلاین یا کارت‌به‌کارت)</span>
          </div>

          <span className="text-slate-300">←</span>

          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2 transition-colors ${
              step === 3
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <span>۳</span>
            <span>تأیید و فعال‌سازی</span>
          </div>
        </div>

        {/* ================= STEP 1: REVIEW & DISCOUNT ================= */}
        {step === 1 && (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            {/* Left column */}
            <div className="space-y-6">
              {isCartMode ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                    <h2 className="text-lg font-extrabold text-navy dark:text-white flex items-center gap-2">
                      <ShoppingBag className="h-5 w-5 text-primary" />
                      <span>اقلام سبد خرید ({cart.items.length.toLocaleString('fa-IR')})</span>
                    </h2>
                    {gatewayStatus && gatewayStatus.bundleDiscountPercent > 0 && cart.items.length === 1 && (
                      <span className="text-xs font-bold text-primary inline-flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5" />
                        با افزودن ۱ آیتم دیگر، {gatewayStatus.bundleDiscountPercent.toLocaleString('fa-IR')}٪ تخفیف گروهی بگیرید
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cart.items.map((item) => {
                      const quoted = cartQuote?.items?.find(
                        (qi: any) => qi.kind === item.kind && qi.id === item.id
                      )
                      const lineTotalToman = quoted
                        ? Number(quoted.lineSubtotalToman)
                        : Number(item.priceToman || 0) * Math.max(1, Number(item.quantity) || 1)
                      return (
                        <div key={`${item.kind}-${item.id}`} className="py-4 flex items-center justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <p className="text-[11px] font-bold text-primary">
                              {item.kind === 'course'
                                ? 'دوره و کارگاه'
                                : item.kind === 'product'
                                  ? 'فروشگاه فایل و پمفلت'
                                  : 'اشتراک بانک سؤال'}
                            </p>
                            <h3 className="text-sm font-extrabold text-navy dark:text-white truncate">
                              {item.title}
                            </h3>
                            {item.subtitle && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-sm font-black text-navy dark:text-white tabular-nums">
                              {lineTotalToman.toLocaleString('fa-IR')} تومان
                            </span>
                            <button
                              type="button"
                              onClick={() => cart.removeItem(item.kind, item.id)}
                              aria-label={`حذف ${item.title}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 bg-white p-7 shadow-sm rounded-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <span className="text-xs font-bold text-primary dark:text-violet-300">
                      {course.level} · {course.format}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      مدت آموزش: {course.duration}
                    </span>
                  </div>

                  <h1 className="mt-4 text-2xl font-extrabold text-navy dark:text-white leading-9">
                    {course.title}
                  </h1>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{course.description}</p>

                  {course.seasons && course.seasons.length > 0 && (
                    <div className="mt-6 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <h4 className="text-xs font-bold text-navy dark:text-slate-200">سرفصل‌های آموزشی:</h4>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                        {course.seasons.map((s: any, idx: number) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {directOriginalToman > 0 && (
                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        قصد خرید هم‌زمان چند دوره، پمفلت یا اشتراک بانک سؤال را دارید؟
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleAddDirectCourseToCart}
                        className="gap-1.5 text-xs font-bold"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>افزودن به سبد خرید</span>
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Delivery details if cart includes print product */}
              {requiresDelivery && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                    <Truck className="h-4 w-4 text-primary" />
                    <span>اطلاعات ارسال نسخه چاپی</span>
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Input
                      value={deliveryRecipient}
                      onChange={(e) => setDeliveryRecipient(e.target.value)}
                      placeholder="نام و نام خانوادگی گیرنده *"
                    />
                    <Input
                      dir="ltr"
                      value={deliveryPhone}
                      onChange={(e) => setDeliveryPhone(e.target.value)}
                      placeholder="شماره موبایل گیرنده (09...) *"
                    />
                    <div className="sm:col-span-2">
                      <Textarea
                        rows={2}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="نشانی کامل پستی همراه با کد پستی *"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Discount Code Section */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <label className="flex items-center gap-1.5 text-xs font-bold text-navy dark:text-slate-200">
                  <Tag className="h-4 w-4 text-primary" />
                  آیا کد تخفیف دارید؟
                </label>
                <div className="mt-2.5 flex gap-2">
                  <Input
                    dir="ltr"
                    placeholder="مثال: BIO30 یا NOROOZ"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="font-mono text-sm tracking-wider uppercase"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={validatingCode}
                    onClick={handleApplyCode}
                    className="shrink-0 font-bold border-primary text-primary hover:bg-primary hover:text-white"
                  >
                    {validatingCode ? 'در حال بررسی...' : 'اعمال تخفیف'}
                  </Button>
                </div>

                {appliedPromoCode && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <span>
                      کد تخفیف {appliedPromoCode} تأیید شد ({promoDiscountPercent.toLocaleString('fa-IR')}٪ تخفیف)
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveCode}
                      className="text-[11px] underline hover:text-rose-600"
                    >
                      حذف کد
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Price Summary & Payment Actions (Strictly Toman) */}
            <aside className="h-fit space-y-4">
              <div className="border border-slate-200 bg-white p-6 shadow-sm rounded-xl dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-bold text-navy dark:text-white border-b pb-3 dark:border-slate-800">
                  خلاصه فاکتور تسویه (تومان)
                </h3>

                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>جمع کل اقلام:</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {subtotalToman.toLocaleString('fa-IR')} تومان
                    </span>
                  </div>

                  {bundleDiscountToman > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-bold">
                      <span>تخفیف سبد چندآیتمی ({bundleDiscountPercent.toLocaleString('fa-IR')}٪):</span>
                      <span className="font-mono tabular-nums">
                        - {bundleDiscountToman.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                  )}

                  {promoDiscountToman > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-bold">
                      <span>کد تخفیف ({promoDiscountPercent.toLocaleString('fa-IR')}٪):</span>
                      <span className="font-mono tabular-nums">
                        - {promoDiscountToman.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>مبلغ پایه (قبل از مالیات):</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {baseBeforeTaxToman.toLocaleString('fa-IR')} تومان
                    </span>
                  </div>

                  {baseBeforeTaxToman > 0 && (
                    <div className="flex justify-between text-slate-700 dark:text-slate-300">
                      <span>مالیات ({activeTaxRatePercent.toLocaleString('fa-IR')}٪):</span>
                      <span className="font-mono font-semibold tabular-nums">
                        + {taxAmountToman.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                  )}

                  <div className="border-t border-dashed border-slate-200 dark:border-slate-700 pt-3">
                    <div className="flex items-center justify-between text-base font-extrabold text-navy dark:text-white">
                      <span>مبلغ نهایی قابل پرداخت:</span>
                      <span className="font-mono text-primary text-lg tabular-nums">
                        {finalPriceTomans === 0
                          ? 'رایگان'
                          : `${finalPriceTomans.toLocaleString('fa-IR')} تومان`}
                      </span>
                    </div>
                  </div>
                </div>

                {finalPriceTomans === 0 ? (
                  <Button
                    disabled={gatewayBusy || isRegistrationBlocked || quoteLoading}
                    onClick={handleFreeEnroll}
                    className="mt-6 w-full gap-2 bg-emerald-600 py-6 text-sm font-extrabold text-white hover:bg-emerald-700 shadow-lg transition-all"
                  >
                    {gatewayBusy ? 'در حال ثبت‌نام…' : user ? 'تکمیل آنی ثبت‌نام رایگان' : 'ورود برای ثبت‌نام رایگان'}
                    <Check className="h-4 w-4" />
                  </Button>
                ) : (
                  <div className="mt-6 space-y-2.5">
                    {gatewayStatus?.enabled && (
                      <Button
                        type="button"
                        disabled={gatewayBusy || isRegistrationBlocked || quoteLoading}
                        onClick={handleGatewayCheckout}
                        className="w-full gap-2 bg-emerald-600 py-6 text-sm font-extrabold text-white hover:bg-emerald-700 shadow-md transition-all"
                      >
                        <Zap className="h-4 w-4" />
                        <span>
                          {gatewayBusy
                            ? 'در حال انتقال به درگاه...'
                            : user
                              ? 'پرداخت آنی آنلاین (درگاه بانکی)'
                              : 'ورود و پرداخت آنی آنلاین'}
                        </span>
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant={gatewayStatus?.enabled ? 'outline' : 'default'}
                      disabled={bankLoading || !!bankError || !validBankCard(bankDetails) || isRegistrationBlocked}
                      onClick={() => setStep(2)}
                      className={`w-full gap-2 py-5 text-xs font-extrabold ${
                        !gatewayStatus?.enabled ? 'bg-navy text-white hover:bg-navy/90' : ''
                      }`}
                    >
                      <span>پرداخت کارت‌به‌کارت و ارسال فیش</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {gatewayStatus?.enabled && gatewayStatus.sandbox && (
                  <p className="mt-3 text-[11px] leading-5 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-2.5">
                    درگاه آنلاین در حال حاضر روی حالت آزمایشی (Sandbox) قرار دارد تا پیش از اتصال کد پذیرنده بانکی، جریان کامل پرداخت و فعال‌سازی آزمایش شود.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => handleCancelCheckout(1)}
                  className="mt-3 block w-full text-center text-xs text-rose-500 hover:text-rose-600 font-semibold transition-colors py-1"
                >
                  ✕ انصراف و بازگشت به دوره‌ها
                </button>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs text-indigo-950 dark:border-indigo-900/50 dark:bg-indigo-950/20 dark:text-indigo-200 flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <p className="leading-5">
                  در پرداخت آنلاین دسترسی بلافاصله فعال می‌شود و در کارت‌به‌کارت تمام فیش‌ها توسط واحد مالی بایونوا بررسی می‌گردند.
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* ================= STEP 2: BANK CARD & RECEIPT SUBMISSION ================= */}
        {step === 2 && (
          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <form
              onSubmit={handleSubmitTransfer}
              className="border border-slate-200 bg-white p-7 shadow-sm rounded-xl dark:border-slate-800 dark:bg-slate-900 space-y-6"
            >
              <div>
                <h2 className="text-xl font-extrabold text-navy dark:text-white">
                  مشخصات واریز و ثبت فیش کارت‌به‌کارت
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  پس از انتقال وجه به کارت رسمی بایونوا، اطلاعات زیر را جهت بررسی سریع و فعال‌سازی ثبت‌نام تکمیل کنید.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-primary" />
                    نام و نام خانوادگی واریزکننده *
                  </label>
                  <Input required placeholder="مثال: سارا محمدی" value={payerName} onChange={(e) => setPayerName(e.target.value)} />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-primary" />
                    شماره موبایل *
                  </label>
                  <Input
                    required
                    dir="ltr"
                    type="tel"
                    placeholder="09123456789"
                    value={payerPhone}
                    onChange={(e) => setPayerPhone(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    ایمیل
                  </label>
                  <Input
                    dir="ltr"
                    type="email"
                    placeholder="sara@example.com"
                    value={payerEmail}
                    onChange={(e) => setPayerEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-primary" />
                    ۴ رقم آخر کارت واریزکننده (اختیاری)
                  </label>
                  <Input
                    dir="ltr"
                    maxLength={4}
                    placeholder="مثال: 5678"
                    value={payerCardEnd}
                    onChange={(e) => setPayerCardEnd(e.target.value)}
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 flex items-center gap-1.5">
                    <FileCheck2 className="h-4 w-4 text-primary" />
                    شماره پیگیری / شماره ارجاع بانکی *
                  </label>
                  <Input
                    required
                    dir="ltr"
                    placeholder="کد پیگیری مندرج روی رسید (مثال: 82947163)"
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    className="font-mono text-sm tracking-wider font-bold"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-navy dark:text-slate-200 flex items-center gap-1.5">
                    <FileImage className="h-4 w-4 text-primary" />
                    تصویر فیش یا اسکرین‌شات واریزی
                  </label>

                  <input type="file" ref={fileInputRef} accept="image/*" onChange={handleFileChange} className="hidden" />

                  {receiptImage ? (
                    <div className="relative rounded-lg border border-emerald-300 bg-emerald-50/50 p-4 dark:border-emerald-800 dark:bg-emerald-950/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img src={receiptImage} alt="Receipt Preview" className="h-16 w-16 rounded object-cover border border-slate-200" />
                          <div>
                            <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300">تصویر فیش بارگذاری شد</p>
                            <p className="text-[11px] text-slate-500 font-mono truncate max-w-xs">{receiptFileName || 'receipt.png'}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptImage(null)
                            setReceiptFileName('')
                          }}
                          className="rounded p-1 text-slate-400 hover:text-rose-500"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => !receiptUploading && fileInputRef.current?.click()}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                        receiptUploading
                          ? 'cursor-wait border-primary/50 bg-primary/5 opacity-80'
                          : 'cursor-pointer border-slate-300 hover:border-primary hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <Upload className={`h-8 w-8 text-primary/70 ${receiptUploading ? 'animate-pulse' : ''}`} />
                      <p className="mt-2 text-xs font-bold text-navy dark:text-white">
                        {receiptUploading ? 'در حال فشرده‌سازی و بارگذاری تصویر فیش...' : 'برای انتخاب تصویر رسید کلیک کنید'}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        تصاویر به‌صورت خودکار بهینه‌سازی می‌شوند (حداکثر ۱۰ مگابایت)
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-navy dark:text-slate-200">توضیحات تکمیلی (اختیاری)</label>
                  <Textarea
                    placeholder="توضیحات درباره نحوه واریز یا هماهنگی..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-6">
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)} className="font-bold text-xs">
                    ← بازگشت به فاکتور
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleCancelCheckout(2)}
                    className="font-bold text-xs text-rose-500 hover:text-rose-600"
                  >
                    انصراف
                  </Button>
                </div>

                <Button type="submit" disabled={submitting} className="gap-2 bg-emerald-600 px-6 py-6 text-sm font-extrabold text-white hover:bg-emerald-700 shadow-lg">
                  {submitting ? 'در حال ثبت رسید...' : 'تأیید نهایی و ارسال فیش واریز'}
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            </form>

            {/* Right: Bank Card Preview (Strictly Toman) */}
            <aside className="space-y-5">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-navy p-6 text-white shadow-2xl border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-violet-300">{bankDetails.bankName}</span>
                </div>
                <div className="my-6 flex items-center justify-between">
                  <div className="h-8 w-11 rounded bg-amber-400/80 border border-amber-300/50" />
                  <span className="font-latin text-[10px] tracking-widest text-white/50 uppercase">BIONOVA PAY</span>
                </div>
                <div className="text-center" dir="ltr">
                  <p className="font-mono text-xl sm:text-2xl font-bold tracking-[0.2em] text-white">
                    <bdi dir="ltr">{normalizeBankDetails(bankDetails).formattedCard}</bdi>
                  </p>
                </div>
                <div className="mt-6 flex items-end justify-between border-t border-white/10 pt-4 text-xs">
                  <div>
                    <p className="text-[10px] text-white/60">نام دارنده حساب:</p>
                    <p className="mt-0.5 font-bold text-white">{bankDetails.cardHolder}</p>
                  </div>
                  <div className="text-left" dir="ltr">
                    <p className="text-[10px] text-white/60">مبلغ واریزی:</p>
                    <p className="mt-0.5 font-mono font-bold text-emerald-400 tabular-nums">
                      {finalPriceTomans.toLocaleString('fa-IR')} تومان
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <Button
                  type="button"
                  disabled={bankLoading || !!bankError || !validBankCard(bankDetails)}
                  onClick={handleCopyCard}
                  className={`w-full gap-2 py-5 font-bold ${copiedCard ? 'bg-emerald-600 text-white' : 'bg-primary text-white hover:bg-primary/90'}`}
                >
                  {copiedCard ? (
                    <>
                      <Check className="h-4 w-4" /> شماره کارت ۱۶ رقمی کپی شد
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" /> کپی شماره کارت جهت انتقال
                    </>
                  )}
                </Button>
                {bankDetails.sheba && (
                  <Button type="button" variant="outline" onClick={handleCopySheba} className="w-full gap-2 text-xs font-bold">
                    <Copy className="h-3.5 w-3.5" />
                    {copiedSheba ? 'شماره شبا کپی شد' : 'کپی شماره شبا (پایا / ساتنا)'}
                  </Button>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* ================= STEP 3: CONFIRMATION ================= */}
        {step === 3 && (
          <div className="mx-auto max-w-xl text-center border border-emerald-200 bg-white p-10 rounded-2xl shadow-xl dark:border-emerald-900/60 dark:bg-slate-900">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-10 w-10" />
            </div>

            <h2 className="mt-6 text-2xl font-black text-navy dark:text-white">
              {finalPriceTomans === 0 ? 'ثبت‌نام شما با موفقیت انجام شد!' : 'رسید پرداخت شما با موفقیت ثبت شد!'}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              اطلاعات سفارش شما در سامانه بایونوا ثبت شد. پس از بررسی و تأیید مالی، تمامی دسترسی‌های مربوطه در پنل کاربری شما فعال می‌گردد.
            </p>

            <div className="my-6 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50 text-right space-y-2 text-xs">
              {trackingCode && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">کد پیگیری ثبت‌شده:</span>
                  <span className="font-mono font-bold text-navy dark:text-white">{trackingCode}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">شماره سفارش:</span>
                <span className="font-mono font-bold text-primary">{submittedOrder?.id || 'ord-confirmed'}</span>
              </div>
              {(() => {
                const ordTax = submittedOrder ? extractOrderTaxBreakdown(submittedOrder) : null
                const displayBase = ordTax?.hasStoredTax ? ordTax.baseToman : baseBeforeTaxToman
                const displayRate = ordTax?.hasStoredTax ? ordTax.taxRatePercent : activeTaxRatePercent
                const displayTax = ordTax?.hasStoredTax ? ordTax.taxAmountToman : taxAmountToman
                const displayTotal = ordTax?.hasStoredTax ? ordTax.totalToman : finalPriceTomans
                return (
                  <>
                    {displayBase > 0 && (
                      <>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">مبلغ پایه:</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {displayBase.toLocaleString('fa-IR')} تومان
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            مالیات ({displayRate.toLocaleString('fa-IR')}٪):
                          </span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {displayTax.toLocaleString('fa-IR')} تومان
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-2">
                      <span className="font-bold text-navy dark:text-white">مبلغ نهایی قابل پرداخت:</span>
                      <span className="font-mono font-bold text-navy dark:text-white tabular-nums">
                        {displayTotal === 0 ? 'رایگان' : `${displayTotal.toLocaleString('fa-IR')} تومان`}
                      </span>
                    </div>
                  </>
                )
              })()}
            </div>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button asChild className="w-full sm:w-auto bg-navy font-bold text-white hover:bg-navy/90">
                <Link to="/dashboard">مشاهده دسترسی‌ها در پنل کاربری</Link>
              </Button>
              <Button asChild variant="outline" className="w-full sm:w-auto font-bold">
                <Link to="/courses">بازگشت به فهرست دوره‌ها</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
