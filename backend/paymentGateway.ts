import crypto from 'node:crypto'
import { maskSecret, isSafeHttpsApiUrl } from './integrationsConfig.ts'
import { productQuote } from './commerceV3.ts'
import {
  subscriptionPlans,
  activateQuestionSubscription,
  QUESTION_SERVICE_PREFIX,
} from './questionAccess.ts'
import {
  ensureServicesCenter,
  syncServiceRequestFromOrder,
} from './servicesCenterV5.ts'
import { tomanToRial } from '../src/lib/servicesCenter.ts'
import {
  DEFAULT_TAX_RATE_PERCENT,
  normalizeTaxRatePercent,
  calculateTaxBreakdown,
} from '../src/lib/tax.ts'

export function resolveTaxRatePercent(db: any): number {
  return normalizeTaxRatePercent(db?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT)
}

export type GatewayProvider = 'sandbox' | 'zarinpal' | 'idpay'

export interface StoredPaymentIntegration {
  enabled?: boolean
  provider?: GatewayProvider
  merchantId?: string
  apiKey?: string
  sandbox?: boolean
  callbackBase?: string
  bundleDiscountPercent?: number
  updatedAt?: string
  updatedBy?: string
}

export interface CheckoutCartInputItem {
  kind: 'course' | 'product' | 'question_subscription' | 'service_center'
  id: string
  quantity?: number
  deliveryMode?: 'digital' | 'print'
  milestoneIndex?: number
}

export interface ComputedQuoteItem {
  kind: 'course' | 'product' | 'question_subscription' | 'service_center'
  id: string
  title: string
  quantity: number
  deliveryMode: 'digital' | 'print'
  unitPriceToman: number
  deliveryFeeToman: number
  lineSubtotalToman: number
  fulfillmentCostToman: number
  allocatedSubtotalToman: number
  taxAmountToman: number
  allocatedToman: number
  allocatedRial: number
  bundleEligible: boolean
  meta: Record<string, any>
}

export interface ComputedCheckoutQuote {
  items: ComputedQuoteItem[]
  requiresDelivery: boolean
  subtotalToman: number
  bundleDiscountPercent: number
  bundleDiscountToman: number
  promoDiscountPercent: number
  promoDiscountToman: number
  appliedDiscountCode: string | null
  subtotalBeforeTaxToman: number
  taxRatePercent: number
  taxAmountToman: number
  taxAmountRial: number
  finalTotalToman: number
  finalTotalRial: number
}

const PAID_STATUSES = ['تأیید و پرداخت شد', 'تکمیل شده']

function parseBoolEnv(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val
  const s = String(val ?? '').trim().toLowerCase()
  if (s === 'true' || s === '1' || s === 'yes') return true
  if (s === 'false' || s === '0' || s === 'no') return false
  return fallback
}

export function resolvePaymentGatewayConfig(
  db: any,
  baseEnv: Record<string, any> = process.env
) {
  const saved: StoredPaymentIntegration = db?.integrations?.payment || {}
  const fromPanel = Boolean(saved.updatedAt)

  const providerRaw = String(
    fromPanel
      ? saved.provider || 'sandbox'
      : baseEnv.PAYMENT_GATEWAY_PROVIDER || (baseEnv.PAYMENT_GATEWAY_MERCHANT_ID ? 'zarinpal' : 'sandbox')
  )
    .trim()
    .toLowerCase()
  const provider: GatewayProvider =
    providerRaw === 'zarinpal' || providerRaw === 'idpay' ? providerRaw : 'sandbox'

  const merchantId = String(
    fromPanel ? saved.merchantId || '' : baseEnv.PAYMENT_GATEWAY_MERCHANT_ID || ''
  ).trim()
  const apiKey = String(
    fromPanel ? saved.apiKey || '' : baseEnv.PAYMENT_GATEWAY_API_KEY || ''
  ).trim()
  const enabled = fromPanel
    ? typeof saved.enabled === 'boolean'
      ? saved.enabled
      : true
    : parseBoolEnv(baseEnv.PAYMENT_GATEWAY_ENABLED, true)
  const sandbox = fromPanel
    ? typeof saved.sandbox === 'boolean'
      ? saved.sandbox
      : provider === 'sandbox'
    : parseBoolEnv(baseEnv.PAYMENT_GATEWAY_SANDBOX, provider === 'sandbox' || (!merchantId && !apiKey))
  const callbackBaseRaw = String(
    fromPanel ? saved.callbackBase || '' : baseEnv.PAYMENT_GATEWAY_CALLBACK_BASE || ''
  ).trim()
  const callbackBase = isSafeHttpsApiUrl(callbackBaseRaw) ? callbackBaseRaw.replace(/\/+$/, '') : ''

  const bundleDiscountPercent = Math.max(
    0,
    Math.min(50, Number.isInteger(Number(saved.bundleDiscountPercent)) ? Number(saved.bundleDiscountPercent) : 10)
  )

  const hasLiveCreds =
    (provider === 'zarinpal' && merchantId.length >= 16) ||
    (provider === 'idpay' && apiKey.length >= 8)

  const useLocalSandboxSimulator =
    provider === 'sandbox' || (sandbox && !hasLiveCreds)

  const providerLabel =
    provider === 'zarinpal'
      ? 'زرین‌پال (Zarinpal)'
      : provider === 'idpay'
        ? 'آیدی‌پی (IDPay)'
        : 'درگاه شبیه‌ساز آزمایشی بایونوا (Sandbox)'

  return {
    source: fromPanel ? ('panel' as const) : (merchantId || apiKey ? ('env' as const) : ('default' as const)),
    enabled,
    provider,
    providerLabel,
    merchantId,
    apiKey,
    sandbox,
    hasLiveCreds,
    useLocalSandboxSimulator,
    callbackBase,
    bundleDiscountPercent,
    updatedAt: saved.updatedAt || null,
    updatedBy: saved.updatedBy || null,
  }
}

function normalizeCallbackOrigin(req: any, callbackBase: string): string {
  if (callbackBase && isSafeHttpsApiUrl(callbackBase)) return callbackBase
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim()
    .toLowerCase()
  const proto = protoHeader === 'https' ? 'https' : 'http'
  const host = String(req.get('host') || '127.0.0.1:3000').replace(/[^a-zA-Z0-9.:-]/g, '')
  return `${proto}://${host}`
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || ''), 'utf8')
  const bufB = Buffer.from(String(b || ''), 'utf8')
  if (!bufA.length || bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function buildQuoteError(message: string, status = 400): Error & { status: number } {
  const err = new Error(message) as Error & { status: number }
  err.status = status
  return err
}

export function computeCheckoutQuote(
  db: any,
  user: any,
  rawItems: unknown,
  rawDiscountCode?: string,
  opts?: { bundleDiscountPercent?: number; taxRatePercent?: number }
): ComputedCheckoutQuote {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw buildQuoteError('سبد خرید خالی است.')
  }
  if (rawItems.length > 20) {
    throw buildQuoteError('حداکثر ۲۰ آیتم در هر تراکنش مجاز است.')
  }

  const seenKeys = new Set<string>()
  const items: ComputedQuoteItem[] = []

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') throw buildQuoteError('ساختار آیتم سبد خرید معتبر نیست.')
    const item = raw as CheckoutCartInputItem
    const kind = item.kind
    const id = String(item.id || '').trim()
    if (!id) throw buildQuoteError('شناسه آیتم معتبر نیست.')

    const dedupeKey = `${kind}:${id}:${item.milestoneIndex ?? ''}`
    if (seenKeys.has(dedupeKey)) {
      throw buildQuoteError('آیتم تکراری در سبد خرید وجود دارد.')
    }
    seenKeys.add(dedupeKey)

    if (kind === 'course') {
      const course = (db.courses || []).find((c: any) => c.id === id)
      if (!course) throw buildQuoteError('دوره یا رویداد انتخاب‌شده یافت نشد.', 404)
      if (
        course.cancelled ||
        ['archived', 'completed', 'cancelled', 'بسته', 'تکمیل ظرفیت'].includes(String(course.status || ''))
      ) {
        throw buildQuoteError(`ثبت‌نام «${course.title}» بسته یا لغو شده است.`)
      }
      if (
        user &&
        (db.orders || []).some(
          (o: any) => o.userId === user.id && o.serviceId === course.id && PAID_STATUSES.includes(o.status)
        )
      ) {
        throw buildQuoteError(`شما قبلاً در «${course.title}» ثبت‌نام کرده‌اید.`, 409)
      }
      const cap =
        Number(course.capacity) ||
        (course.physicalCapacity
          ? Number(course.physicalCapacity) + Number(course.onlineCapacity || 0)
          : Number(course.onlineCapacity || 50))
      const booked = (db.orders || []).filter(
        (o: any) =>
          o.serviceId === course.id &&
          ['تأیید و پرداخت شد', 'در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status)
      ).length
      if (booked >= cap) {
        throw buildQuoteError(`ظرفیت «${course.title}» تکمیل شده است.`)
      }
      const unitToman = Math.max(0, Math.round((Number(course.priceAmount) || 0) / 10))
      items.push({
        kind: 'course',
        id: course.id,
        title: course.title,
        quantity: 1,
        deliveryMode: 'digital',
        unitPriceToman: unitToman,
        deliveryFeeToman: 0,
        lineSubtotalToman: unitToman,
        fulfillmentCostToman: 0,
        allocatedSubtotalToman: unitToman,
        taxAmountToman: 0,
        allocatedToman: unitToman,
        allocatedRial: unitToman * 10,
        bundleEligible: unitToman > 0,
        meta: { courseId: course.id },
      })
    } else if (kind === 'product') {
      const product = (db.educationalProducts || []).find((p: any) => p.id === id && p.published)
      if (!product) throw buildQuoteError('محصول آموزشی انتخاب‌شده یافت نشد یا منتشر نشده است.', 404)
      const mode = item.deliveryMode === 'print' ? 'print' : 'digital'
      const qty = mode === 'print' ? Number(item.quantity ?? 1) : 1
      let pq: ReturnType<typeof productQuote>
      try {
        pq = productQuote(product, { deliveryMode: mode, quantity: qty })
      } catch (err: any) {
        throw buildQuoteError(err?.message || 'تعداد یا نوع دریافت محصول معتبر نیست.')
      }
      items.push({
        kind: 'product',
        id: product.id,
        title: product.title,
        quantity: pq.quantity,
        deliveryMode: pq.mode,
        unitPriceToman: Math.round(pq.subtotal / pq.quantity),
        deliveryFeeToman: pq.delivery,
        lineSubtotalToman: pq.total,
        fulfillmentCostToman: pq.cost,
        allocatedSubtotalToman: pq.total,
        taxAmountToman: 0,
        allocatedToman: pq.total,
        allocatedRial: pq.total * 10,
        bundleEligible: pq.total > 0,
        meta: { productId: product.id },
      })
    } else if (kind === 'question_subscription') {
      const plans = subscriptionPlans(db)
      const plan = plans.find((p: any) => p.system === id)
      if (!plan || plan.enabled === false) {
        throw buildQuoteError('طرح اشتراک بانک سؤال یافت نشد یا غیرفعال است.', 404)
      }
      const priceToman = Math.max(0, Math.round(Number(plan.priceToman) || 0))
      if (!Number.isSafeInteger(priceToman) || priceToman <= 0) {
        throw buildQuoteError('قیمت این طرح اشتراک معتبر نیست.')
      }
      items.push({
        kind: 'question_subscription',
        id: plan.system,
        title: plan.title,
        quantity: 1,
        deliveryMode: 'digital',
        unitPriceToman: priceToman,
        deliveryFeeToman: 0,
        lineSubtotalToman: priceToman,
        fulfillmentCostToman: 0,
        allocatedSubtotalToman: priceToman,
        taxAmountToman: 0,
        allocatedToman: priceToman,
        allocatedRial: priceToman * 10,
        bundleEligible: true,
        meta: {
          system: plan.system,
          scope: structuredClone(plan.scope || { system: plan.system }),
          durationDays: Number(plan.durationDays) || 365,
        },
      })
    } else if (kind === 'service_center') {
      if (!user) throw buildQuoteError('برای پرداخت مرحله خدمات وارد حساب کاربری شوید.', 401)
      const sc = ensureServicesCenter(db)
      const reqObj = sc.requests.find((r: any) => r.id === id)
      if (!reqObj) throw buildQuoteError('پرونده خدمات موردنظر یافت نشد.', 404)
      if (reqObj.userId !== user.id) {
        throw buildQuoteError('فقط صاحب پرونده مجاز به پرداخت مراحل این درخواست است.', 403)
      }
      const acceptedQuote = reqObj.quotes.find(
        (q: any) => q.version === reqObj.acceptedQuoteVersion && q.status === 'accepted'
      )
      if (!acceptedQuote) {
        throw buildQuoteError('ابتدا باید پیش‌فاکتور رسمی این پرونده را بپذیرید.')
      }
      const milestoneIdx = Number(item.milestoneIndex ?? 0)
      const milestone = acceptedQuote.paymentSchedule.find((m: any) => m.index === milestoneIdx)
      if (!milestone) throw buildQuoteError('مرحله پرداخت انتخاب‌شده معتبر نیست.', 404)
      if (milestone.paidAt) throw buildQuoteError('این مرحله پرداخت قبلاً تسویه شده است.', 409)
      const amountToman = Math.max(0, Math.round(Number(milestone.amountToman) || 0))
      items.push({
        kind: 'service_center',
        id: reqObj.id,
        title: `${reqObj.serviceTitleSnapshot} (${reqObj.trackingCode} — ${milestone.title})`,
        quantity: 1,
        deliveryMode: 'digital',
        unitPriceToman: amountToman,
        deliveryFeeToman: 0,
        lineSubtotalToman: amountToman,
        fulfillmentCostToman: 0,
        allocatedSubtotalToman: amountToman,
        taxAmountToman: 0,
        allocatedToman: amountToman,
        allocatedRial: tomanToRial(amountToman),
        bundleEligible: false,
        meta: {
          serviceId: reqObj.serviceId,
          serviceRequestId: reqObj.id,
          serviceTrackingCode: reqObj.trackingCode,
          quoteVersion: acceptedQuote.version,
          milestoneIndex: milestoneIdx,
          milestoneTitle: milestone.title,
        },
      })
    } else {
      throw buildQuoteError('نوع آیتم سبد خرید معتبر نیست.')
    }
  }

  const subtotalToman = items.reduce((s, it) => s + it.lineSubtotalToman, 0)
  const bundleConfigPct = opts?.bundleDiscountPercent ?? resolvePaymentGatewayConfig(db).bundleDiscountPercent
  const eligibleBundleCount = items.filter((it) => it.bundleEligible).length
  const eligibleBundleSum = items
    .filter((it) => it.bundleEligible)
    .reduce((s, it) => s + it.lineSubtotalToman, 0)

  const bundleDiscountPercent =
    eligibleBundleCount >= 2 && eligibleBundleSum >= 10000 && bundleConfigPct > 0 ? bundleConfigPct : 0
  const bundleDiscountToman =
    bundleDiscountPercent > 0 ? Math.round((eligibleBundleSum * bundleDiscountPercent) / 100) : 0

  const afterBundleToman = Math.max(0, subtotalToman - bundleDiscountToman)

  let appliedDiscountCode: string | null = null
  let promoDiscountPercent = 0
  let promoDiscountToman = 0

  const codeClean = String(rawDiscountCode || '').trim().toUpperCase()
  if (codeClean) {
    const discount = (db.discountCodes || []).find(
      (item: any) =>
        String(item.code || '').trim().toUpperCase() === codeClean &&
        item.isActive !== false &&
        item.active !== false &&
        (!item.expiresAt ||
          Number.isNaN(new Date(item.expiresAt).getTime()) ||
          new Date(item.expiresAt).getTime() >= Date.now()) &&
        (!item.maxUses || Number(item.usedCount || 0) < Number(item.maxUses))
    )
    if (!discount) {
      throw buildQuoteError('کد تخفیف واردشده معتبر یا فعال نیست.')
    }
    promoDiscountPercent = Math.max(0, Math.min(100, Number(discount.percent) || 0))
    promoDiscountToman = Math.round((afterBundleToman * promoDiscountPercent) / 100)
    appliedDiscountCode = String(discount.code)
  }

  const subtotalBeforeTaxToman = Math.max(0, afterBundleToman - promoDiscountToman)
  const effectiveTaxRate =
    opts?.taxRatePercent !== undefined
      ? normalizeTaxRatePercent(opts.taxRatePercent, DEFAULT_TAX_RATE_PERCENT)
      : resolveTaxRatePercent(db)
  const taxBreakdown = calculateTaxBreakdown(subtotalBeforeTaxToman, effectiveTaxRate)
  const taxRatePercent = taxBreakdown.taxRatePercent
  const taxAmountToman = taxBreakdown.taxAmountToman
  const taxAmountRial = taxBreakdown.taxAmountRial
  const finalTotalToman = taxBreakdown.finalTotalToman
  const finalTotalRial = taxBreakdown.finalTotalRial

  // Proportional exact integer allocation so split db.orders sum strictly to subtotalBeforeTaxToman, taxAmountToman, and finalTotalToman
  if (subtotalToman > 0) {
    let remainingBaseToman = subtotalBeforeTaxToman
    let remainingTaxToman = taxAmountToman
    const paidItems = items.filter((it) => it.lineSubtotalToman > 0)
    paidItems.forEach((it, idx) => {
      if (idx === paidItems.length - 1) {
        it.allocatedSubtotalToman = Math.max(0, remainingBaseToman)
        it.taxAmountToman = Math.max(0, remainingTaxToman)
      } else {
        const baseShare = Math.min(
          remainingBaseToman,
          Math.round((it.lineSubtotalToman / subtotalToman) * subtotalBeforeTaxToman)
        )
        const taxShare = Math.min(
          remainingTaxToman,
          Math.round((it.lineSubtotalToman / subtotalToman) * taxAmountToman)
        )
        it.allocatedSubtotalToman = baseShare
        it.taxAmountToman = taxShare
        remainingBaseToman -= baseShare
        remainingTaxToman -= taxShare
      }
      it.allocatedToman = it.allocatedSubtotalToman + it.taxAmountToman
      it.allocatedRial = it.allocatedToman * 10
    })
  } else {
    items.forEach((it) => {
      it.allocatedSubtotalToman = 0
      it.taxAmountToman = 0
      it.allocatedToman = 0
      it.allocatedRial = 0
    })
  }

  return {
    items,
    requiresDelivery: items.some((it) => it.deliveryMode === 'print'),
    subtotalToman,
    bundleDiscountPercent,
    bundleDiscountToman,
    promoDiscountPercent,
    promoDiscountToman,
    appliedDiscountCode,
    subtotalBeforeTaxToman,
    taxRatePercent,
    taxAmountToman,
    taxAmountRial,
    finalTotalToman,
    finalTotalRial,
  }
}

function settleQuoteOrders(
  db: any,
  user: any,
  quote: ComputedCheckoutQuote,
  opts: {
    txId?: string
    provider?: string
    refId: string
    paymentMethodLabel: string
    status: string
    delivery?: { recipient: string; phone: string; address: string }
    payerName?: string
    payerPhone?: string
    payerEmail?: string
    payerCardEnd?: string
    receiptImageUrl?: string
    note?: string
    isVerifiedPaid: boolean
  }
) {
  const now = new Date().toISOString()
  const cartGroupId = quote.items.length > 1 ? opts.txId || `grp-${crypto.randomUUID()}` : undefined
  const createdOrders: any[] = []
  const userRecord = (db.users || []).find((u: any) => u.id === user.id)

  for (const item of quote.items) {
    const orderId = `ord-${crypto.randomUUID()}`
    let serviceId = item.id
    let serviceType: string | undefined = undefined

    if (item.kind === 'product') {
      serviceId = `product:${item.id}`
      serviceType = 'educational_product'
    } else if (item.kind === 'question_subscription') {
      serviceId = `${QUESTION_SERVICE_PREFIX}${item.id}`
      serviceType = 'question_subscription'
    } else if (item.kind === 'service_center') {
      serviceId = item.meta.serviceId
      serviceType = 'service_center'
    }

    const order: any = {
      id: orderId,
      userId: user.id,
      userName: opts.payerName || user.name || 'کاربر بایونوا',
      userEmail: opts.payerEmail || user.email || '',
      userPhone: opts.payerPhone || user.phone || opts.delivery?.phone || '',
      serviceType,
      serviceId,
      serviceTitle: item.title,
      subtotalBeforeTaxToman: item.allocatedSubtotalToman,
      taxRatePercent: quote.taxRatePercent,
      taxAmountToman: item.taxAmountToman,
      taxAmountRial: item.taxAmountToman * 10,
      amount: item.allocatedRial,
      amountToman: item.allocatedToman,
      status: opts.status,
      paymentMethod: opts.paymentMethodLabel,
      gatewayProvider: opts.provider,
      gatewayTxId: opts.txId,
      cartGroupId,
      discountCode: quote.appliedDiscountCode || undefined,
      note: opts.note || '',
      receipt: {
        trackingCode: opts.refId,
        payerCardEnd: opts.payerCardEnd || '----',
        payerName: opts.payerName || user.name || '',
        receiptImageUrl: opts.receiptImageUrl || '',
        submittedAt: now,
      },
      createdAt: now,
    }

    if (item.kind === 'product') {
      order.deliveryMode = item.deliveryMode
      order.quantity = item.quantity
      if (item.deliveryMode === 'print') {
        order.delivery = opts.delivery
        order.fulfillmentCostToman = item.fulfillmentCostToman
        order.fulfillmentStatus = opts.isVerifiedPaid ? 'printing' : 'awaiting_payment'
      }
    }

    if (item.kind === 'question_subscription') {
      order.subscriptionSystem = item.meta.system
      order.subscriptionScope = structuredClone(item.meta.scope || { system: item.meta.system })
      order.subscriptionDurationDays = item.meta.durationDays || 365
    }

    if (item.kind === 'service_center') {
      order.serviceRequestId = item.meta.serviceRequestId
      order.serviceTrackingCode = item.meta.serviceTrackingCode
      order.quoteVersion = item.meta.quoteVersion
      order.milestoneIndex = item.meta.milestoneIndex
    }

    if (opts.isVerifiedPaid) {
      order.verifiedAt = now
      order.verifiedBy = opts.paymentMethodLabel
      if (item.kind === 'course' && userRecord) {
        userRecord.progress = userRecord.progress || {}
        if (userRecord.progress[item.id] === undefined) userRecord.progress[item.id] = 0
      }
      if (item.kind === 'question_subscription') {
        if (order.amount > 0) {
          activateQuestionSubscription(db, order)
        } else {
          // 100% promo edge case
          const start = Date.now()
          order.subscriptionStartsAt = new Date(start).toISOString()
          order.subscriptionExpiresAt = new Date(
            start + (order.subscriptionDurationDays || 365) * 86400000
          ).toISOString()
        }
      }
      if (item.kind === 'service_center') {
        syncServiceRequestFromOrder(db, order, opts.paymentMethodLabel)
      }
    }

    db.orders = db.orders || []
    db.orders.unshift(order)
    createdOrders.push(order)
  }

  // Increment promo code usage on verified instant payment
  if (opts.isVerifiedPaid && quote.appliedDiscountCode) {
    const discount = (db.discountCodes || []).find(
      (d: any) =>
        String(d.code || '').trim().toUpperCase() === quote.appliedDiscountCode?.toUpperCase()
    )
    if (discount) discount.usedCount = Number(discount.usedCount || 0) + 1
  }

  db.notifications = db.notifications || []
  const titlesSummary =
    createdOrders.length === 1
      ? `«${createdOrders[0].serviceTitle}»`
      : `${createdOrders.length} آیتم آموزشی و خدماتی`
  const hasSub = quote.items.some((i) => i.kind === 'question_subscription')
  const hasShop = quote.items.some((i) => i.kind === 'product')
  const hasService = quote.items.some((i) => i.kind === 'service_center')

  const targetLink =
    hasService && createdOrders.length === 1
      ? `/services/track/${quote.items[0].meta.serviceRequestId}`
      : hasSub && createdOrders.length === 1
        ? '/dashboard?tab=subscriptions'
        : hasShop && createdOrders.length === 1
          ? '/dashboard?tab=downloads'
          : '/dashboard'

  db.notifications.unshift({
    id: `notif-${crypto.randomUUID()}`,
    userId: user.id,
    title: opts.isVerifiedPaid
      ? 'پرداخت آنلاین تأیید و دسترسی شما فعال شد'
      : 'سفارش و رسید پرداخت شما ثبت شد',
    message: opts.isVerifiedPaid
      ? `پرداخت شما برای ${titlesSummary} (کد رهگیری ${opts.refId}) با موفقیت تأیید شد و دسترسی در پنل کاربری فعال گردید.`
      : `سفارش شما برای ${titlesSummary} با کد پیگیری ${opts.refId} در صف بررسی کارشناسان مالی ثبت شد.`,
    type: 'order_status',
    link: targetLink,
    read: false,
    createdAt: now,
  })

  return createdOrders
}

const txVerifyInFlight = new Set<string>()

export function registerPaymentGateway(
  app: any,
  { readDb, writeDb, getAuthUser, addAuditLog, rateLimiter }: any
) {
  const auth = (req: any, res: any, next: any) => {
    const u = getAuthUser(req)
    if (!u || u.disabled) return res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' })
    req.user = u
    next()
  }
  const owner = (req: any, res: any, next: any) => {
    const u = getAuthUser(req)
    if (!u || u.role !== 'superadmin') {
      return res.status(u ? 403 : 401).json({ error: 'فقط مدیرکل به پیکربندی درگاه پرداخت دسترسی دارد.' })
    }
    req.user = u
    next()
  }

  // Public gateway status (never exposes secrets)
  app.get('/api/payments/gateway/status', (_req: any, res: any) => {
    const db = readDb()
    const cfg = resolvePaymentGatewayConfig(db)
    const canInstantPay =
      cfg.enabled && (cfg.useLocalSandboxSimulator || cfg.hasLiveCreds)
    res.setHeader('Cache-Control', 'no-store')
    return res.json({
      enabled: canInstantPay,
      configuredEnabled: cfg.enabled,
      provider: cfg.provider,
      providerLabel: cfg.providerLabel,
      sandbox: cfg.useLocalSandboxSimulator || cfg.sandbox,
      liveConfigured: cfg.hasLiveCreds && !cfg.sandbox,
      bundleDiscountPercent: cfg.bundleDiscountPercent,
      cardTransferAvailable: true,
    })
  })

  // Superadmin payment integration management
  app.get('/api/admin/integrations/payment', owner, (_req: any, res: any) => {
    const db = readDb()
    const cfg = resolvePaymentGatewayConfig(db)
    const txList = (db.paymentTransactions || []).slice(0, 20).map((t: any) => ({
      id: t.id,
      userName: t.userName,
      amountToman: t.amountToman,
      provider: t.provider,
      sandbox: Boolean(t.sandbox),
      status: t.status,
      refId: t.refId || '',
      itemCount: t.quoteSnapshot?.items?.length || 1,
      createdAt: t.createdAt,
      verifiedAt: t.verifiedAt || null,
    }))
    return res.json({
      source: cfg.source,
      config: {
        enabled: cfg.enabled,
        provider: cfg.provider,
        merchantIdMasked: maskSecret(cfg.merchantId),
        hasMerchantId: Boolean(cfg.merchantId),
        apiKeyMasked: maskSecret(cfg.apiKey),
        hasApiKey: Boolean(cfg.apiKey),
        sandbox: cfg.sandbox,
        callbackBase: cfg.callbackBase,
        bundleDiscountPercent: cfg.bundleDiscountPercent,
        updatedAt: cfg.updatedAt,
        updatedBy: cfg.updatedBy,
      },
      status: {
        canInstantPay: cfg.enabled && (cfg.useLocalSandboxSimulator || cfg.hasLiveCreds),
        hasLiveCreds: cfg.hasLiveCreds,
        useLocalSandboxSimulator: cfg.useLocalSandboxSimulator,
        providerLabel: cfg.providerLabel,
      },
      recentTransactions: txList,
    })
  })

  app.put('/api/admin/integrations/payment', owner, (req: any, res: any) => {
    const body = req.body || {}
    const db = readDb()
    const prev: StoredPaymentIntegration = db.integrations?.payment || {}

    const provider = ['sandbox', 'zarinpal', 'idpay'].includes(String(body.provider || ''))
      ? (String(body.provider) as GatewayProvider)
      : prev.provider || 'sandbox'
    const enabled =
      typeof body.enabled === 'boolean' ? body.enabled : prev.enabled ?? true
    const sandbox =
      typeof body.sandbox === 'boolean' ? body.sandbox : prev.sandbox ?? (provider === 'sandbox')

    const callbackBase = String(body.callbackBase ?? prev.callbackBase ?? '').trim()
    if (callbackBase && !isSafeHttpsApiUrl(callbackBase)) {
      return res.status(400).json({
        error: 'نشانی پایه بازگشت (Callback URL) باید HTTPS و روی دامنه عمومی معتبر باشد.',
      })
    }

    const bundleRaw =
      body.bundleDiscountPercent !== undefined
        ? Number(body.bundleDiscountPercent)
        : prev.bundleDiscountPercent ?? 10
    if (!Number.isInteger(bundleRaw) || bundleRaw < 0 || bundleRaw > 50) {
      return res.status(400).json({
        error: 'درصد تخفیف خرید گروهی (سبد چندآیتمی) باید عدد صحیح بین ۰ تا ۵۰ باشد.',
      })
    }

    let nextMerchantId = prev.merchantId || ''
    if (body.clearMerchantId) {
      nextMerchantId = ''
    } else if (typeof body.merchantId === 'string' && body.merchantId.trim()) {
      const m = body.merchantId.trim()
      if (m.length < 8 || m.length > 120) {
        return res.status(400).json({ error: 'شناسه پذیرنده (Merchant ID) معتبر نیست.' })
      }
      nextMerchantId = m
    }

    let nextApiKey = prev.apiKey || ''
    if (body.clearApiKey) {
      nextApiKey = ''
    } else if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
      const k = body.apiKey.trim()
      if (k.length < 8 || k.length > 200) {
        return res.status(400).json({ error: 'کلید API درگاه معتبر نیست.' })
      }
      nextApiKey = k
    }

    db.integrations = db.integrations || {}
    db.integrations.payment = {
      enabled,
      provider,
      merchantId: nextMerchantId,
      apiKey: nextApiKey,
      sandbox,
      callbackBase: callbackBase.replace(/\/+$/, ''),
      bundleDiscountPercent: bundleRaw,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.name || req.user.email,
    }
    writeDb(db)
    addAuditLog(
      'UPDATE_PAYMENT_GATEWAY',
      req.user.name || 'مدیرکل',
      `به‌روزرسانی درگاه پرداخت (${provider} · ${sandbox ? 'آزمایشی' : 'عملیاتی'})`,
      req
    )
    const cfg = resolvePaymentGatewayConfig(db)
    return res.json({
      success: true,
      config: {
        enabled: cfg.enabled,
        provider: cfg.provider,
        merchantIdMasked: maskSecret(cfg.merchantId),
        hasMerchantId: Boolean(cfg.merchantId),
        apiKeyMasked: maskSecret(cfg.apiKey),
        hasApiKey: Boolean(cfg.apiKey),
        sandbox: cfg.sandbox,
        callbackBase: cfg.callbackBase,
        bundleDiscountPercent: cfg.bundleDiscountPercent,
      },
      status: {
        canInstantPay: cfg.enabled && (cfg.useLocalSandboxSimulator || cfg.hasLiveCreds),
        hasLiveCreds: cfg.hasLiveCreds,
        useLocalSandboxSimulator: cfg.useLocalSandboxSimulator,
        providerLabel: cfg.providerLabel,
      },
    })
  })

  app.post('/api/admin/integrations/payment/test', owner, async (req: any, res: any) => {
    const db = readDb()
    const cfg = resolvePaymentGatewayConfig(db)
    const started = Date.now()
    if (!cfg.enabled) {
      return res.status(400).json({
        ok: false,
        provider: cfg.provider,
        message: 'درگاه پرداخت آنلاین در حال حاضر غیرفعال است.',
      })
    }
    if (cfg.useLocalSandboxSimulator) {
      return res.json({
        ok: true,
        provider: cfg.provider,
        providerLabel: cfg.providerLabel,
        sandbox: true,
        latencyMs: Math.max(1, Date.now() - started),
        message:
          cfg.provider === 'sandbox'
            ? 'حالت شبیه‌ساز آزمایشی (Sandbox) فعال و آماده است. برای دریافت وجه واقعی، شناسه پذیرنده یا کلید API درگاه را ثبت کنید.'
            : 'درگاه در حالت شبیه‌ساز آزمایشی پاسخ‌گو است (هنوز شناسه پذیرنده زنده وارد نشده است).',
      })
    }

    const origin = normalizeCallbackOrigin(req, cfg.callbackBase)
    const callbackUrl = `${origin}/api/payments/gateway/callback?tx=diagnostic`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10000)

    try {
      if (cfg.provider === 'zarinpal') {
        const baseApi = cfg.sandbox
          ? 'https://sandbox.zarinpal.com'
          : 'https://payment.zarinpal.com'
        const pspRes = await fetch(`${baseApi}/pg/v4/payment/request.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            merchant_id: cfg.merchantId,
            amount: 10000,
            callback_url: callbackUrl,
            description: 'تست اتصال فنی درگاه بایونوا',
          }),
        })
        const pspData: any = await pspRes.json().catch(() => ({}))
        const authority = String(pspData?.data?.authority || '')
        const ok = pspRes.ok && Number(pspData?.data?.code) === 100 && Boolean(authority)
        return res.status(ok ? 200 : 502).json({
          ok,
          provider: 'zarinpal',
          providerLabel: cfg.providerLabel,
          sandbox: cfg.sandbox,
          latencyMs: Date.now() - started,
          message: ok
            ? `اتصال به زرین‌پال (${cfg.sandbox ? 'سندباکس' : 'عملیاتی'}) با موفقیت برقرار شد.`
            : 'زرین‌پال درخواست آزمایشی را نپذیرفت؛ شناسه پذیرنده (Merchant ID) و وضعیت سندباکس را بررسی کنید.',
        })
      }

      if (cfg.provider === 'idpay') {
        const pspRes = await fetch('https://api.idpay.ir/v1.1/payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-KEY': cfg.apiKey,
            ...(cfg.sandbox ? { 'X-SANDBOX': '1' } : {}),
          },
          signal: controller.signal,
          body: JSON.stringify({
            order_id: `diag-${Date.now()}`,
            amount: 10000,
            name: 'تست فنی بایونوا',
            desc: 'آزمایش اتصال درگاه آیدی‌پی',
            callback: callbackUrl,
          }),
        })
        const pspData: any = await pspRes.json().catch(() => ({}))
        const authority = String(pspData?.id || '')
        const ok = pspRes.ok && Boolean(authority)
        return res.status(ok ? 200 : 502).json({
          ok,
          provider: 'idpay',
          providerLabel: cfg.providerLabel,
          sandbox: cfg.sandbox,
          latencyMs: Date.now() - started,
          message: ok
            ? `اتصال به آیدی‌پی (${cfg.sandbox ? 'آزمایشی' : 'عملیاتی'}) با موفقیت تأیید شد.`
            : 'آیدی‌پی کلید API یا آی‌پی سرور را تأیید نکرد؛ تنظیمات پذیرنده را بررسی کنید.',
        })
      }

      return res.status(400).json({ ok: false, message: 'درگاه پشتیبانی نمی‌شود.' })
    } catch {
      return res.status(504).json({
        ok: false,
        provider: cfg.provider,
        providerLabel: cfg.providerLabel,
        sandbox: cfg.sandbox,
        latencyMs: Date.now() - started,
        message: 'پاسخی از سرور درگاه پرداخت دریافت نشد (Timeout یا خطای شبکه).',
      })
    } finally {
      clearTimeout(timer)
    }
  })

  // Authoritative quote preview for single item or multi-item cart
  app.post('/api/checkout/quote', (req: any, res: any) => {
    try {
      const db = readDb()
      const user = getAuthUser(req)
      const quote = computeCheckoutQuote(
        db,
        user,
        req.body?.items,
        req.body?.discountCode
      )
      return res.json(quote)
    } catch (err: any) {
      return res.status(err?.status || 400).json({ error: err?.message || 'محاسبه فاکتور ناموفق بود.' })
    }
  })

  // Multi-item cart Card-to-Card submission
  app.post(
    '/api/checkout/card-transfer',
    auth,
    rateLimiter('checkout-card', 20, 10 * 60 * 1000),
    (req: any, res: any) => {
      try {
        const db = readDb()
        const body = req.body || {}
        const quote = computeCheckoutQuote(db, req.user, body.items, body.discountCode)

        let delivery: { recipient: string; phone: string; address: string } | undefined
        if (quote.requiresDelivery) {
          delivery = {
            recipient: String(body.delivery?.recipient || body.payerName || '').trim(),
            phone: String(body.delivery?.phone || body.payerPhone || '').trim(),
            address: String(body.delivery?.address || '').trim(),
          }
          if (!delivery.recipient || !/^09\d{9}$/.test(delivery.phone) || delivery.address.length < 8) {
            return res.status(400).json({
              error: 'برای اقلام چاپی، نام گیرنده، شماره موبایل معتبر (09...) و نشانی کامل پستی الزامی است.',
            })
          }
        }

        const isFree = quote.finalTotalToman === 0
        const trackingCode = String(body.trackingCode || '').trim()
        const receiptImageUrl = typeof body.receiptImageUrl === 'string' ? body.receiptImageUrl : ''

        if (!isFree && !trackingCode && !receiptImageUrl) {
          return res.status(400).json({ error: 'شماره پیگیری تراکنش یا تصویر رسید الزامی است.' })
        }
        if (
          !isFree &&
          trackingCode &&
          (db.orders || []).some(
            (o: any) =>
              String(o.receipt?.trackingCode || '').trim().toUpperCase() ===
              trackingCode.toUpperCase()
          )
        ) {
          return res.status(409).json({ error: 'این شماره پیگیری بانکی قبلاً در سامانه ثبت شده است.' })
        }

        const orders = settleQuoteOrders(db, req.user, quote, {
          refId: isFree ? trackingCode || `FREE-${Date.now().toString().slice(-6)}` : trackingCode || 'بدون کد',
          paymentMethodLabel: isFree ? 'ثبت‌نام رایگان' : 'کارت‌به‌کارت',
          status: isFree ? 'تأیید و پرداخت شد' : 'در انتظار تأیید رسید',
          delivery,
          payerName: String(body.payerName || req.user.name || '').trim().slice(0, 120),
          payerPhone: String(body.payerPhone || req.user.phone || '').trim().slice(0, 30),
          payerEmail: String(body.payerEmail || req.user.email || '').trim().slice(0, 120),
          payerCardEnd: String(body.payerCardEnd || '').replace(/\D/g, '').slice(-4),
          receiptImageUrl,
          note: String(body.notes || '').trim().slice(0, 500),
          isVerifiedPaid: isFree,
        })

        writeDb(db)
        addAuditLog(
          isFree ? 'FREE_CHECKOUT' : 'CART_CARD_TRANSFER',
          req.user.name || req.user.email,
          `${orders.length} آیتم · مبلغ ${quote.finalTotalToman.toLocaleString('fa-IR')} تومان`,
          req
        )
        return res.status(201).json({
          success: true,
          settledImmediately: isFree,
          orders,
          quote,
        })
      } catch (err: any) {
        return res.status(err?.status || 400).json({ error: err?.message || 'ثبت سفارش ناموفق بود.' })
      }
    }
  )

  // Instant Online Payment Gateway Initiation
  app.post(
    '/api/payments/gateway/initiate',
    auth,
    rateLimiter('gateway-initiate', 25, 10 * 60 * 1000),
    async (req: any, res: any) => {
      try {
        const db = readDb()
        const body = req.body || {}
        const quote = computeCheckoutQuote(db, req.user, body.items, body.discountCode)

        let delivery: { recipient: string; phone: string; address: string } | undefined
        if (quote.requiresDelivery) {
          delivery = {
            recipient: String(body.delivery?.recipient || body.payerName || '').trim(),
            phone: String(body.delivery?.phone || body.payerPhone || '').trim(),
            address: String(body.delivery?.address || '').trim(),
          }
          if (!delivery.recipient || !/^09\d{9}$/.test(delivery.phone) || delivery.address.length < 8) {
            return res.status(400).json({
              error: 'برای اقلام چاپی، نام گیرنده، موبایل معتبر و نشانی کامل پستی الزامی است.',
            })
          }
        }

        // Zero-amount cart (e.g. free courses / 100% valid coupon) settles cleanly right away
        if (quote.finalTotalToman === 0) {
          const orders = settleQuoteOrders(db, req.user, quote, {
            refId: `FREE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
            paymentMethodLabel: 'ثبت‌نام رایگان / تخفیف کامل',
            status: 'تأیید و پرداخت شد',
            delivery,
            payerName: String(body.payerName || req.user.name || '').trim().slice(0, 120),
            payerPhone: String(body.payerPhone || req.user.phone || '').trim().slice(0, 30),
            payerEmail: String(body.payerEmail || req.user.email || '').trim().slice(0, 120),
            note: String(body.notes || '').trim().slice(0, 500),
            isVerifiedPaid: true,
          })
          writeDb(db)
          return res.json({
            settledImmediately: true,
            orders,
            quote,
          })
        }

        const cfg = resolvePaymentGatewayConfig(db)
        if (!cfg.enabled || (!cfg.useLocalSandboxSimulator && !cfg.hasLiveCreds)) {
          return res.status(503).json({
            error:
              'درگاه پرداخت آنلاین هنوز فعال یا پیکربندی نشده است. لطفاً از روش کارت‌به‌کارت استفاده کنید یا در پنل مدیریت کل درگاه را فعال نمایید.',
          })
        }

        const txId = `pgw-${crypto.randomUUID()}`
        const now = Date.now()
        const origin = normalizeCallbackOrigin(req, cfg.callbackBase)
        const callbackUrl = `${origin}/api/payments/gateway/callback?tx=${encodeURIComponent(txId)}`
        const description =
          quote.items.length === 1
            ? `پرداخت بایونوا: ${quote.items[0].title}`.slice(0, 200)
            : `پرداخت سبد خرید بایونوا (${quote.items.length} آیتم)`.slice(0, 200)

        let authority = ''
        let paymentUrl = ''
        let sandboxToken = ''
        const mode: 'sandbox' | 'live' =
          cfg.useLocalSandboxSimulator || cfg.sandbox ? 'sandbox' : 'live'

        if (cfg.useLocalSandboxSimulator) {
          authority = `SBX-${crypto.randomBytes(8).toString('hex').toUpperCase()}`
          sandboxToken = crypto.randomBytes(24).toString('hex')
          paymentUrl = `/checkout/sandbox?tx=${encodeURIComponent(txId)}`
        } else if (cfg.provider === 'zarinpal') {
          const baseApi = cfg.sandbox
            ? 'https://sandbox.zarinpal.com'
            : 'https://payment.zarinpal.com'
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 12000)
          try {
            const pspRes = await fetch(`${baseApi}/pg/v4/payment/request.json`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                merchant_id: cfg.merchantId,
                amount: quote.finalTotalRial,
                callback_url: callbackUrl,
                description,
                metadata: {
                  mobile: String(body.payerPhone || req.user.phone || '').trim() || undefined,
                  email: String(body.payerEmail || req.user.email || '').trim() || undefined,
                },
              }),
            })
            const pspData: any = await pspRes.json().catch(() => ({}))
            authority = String(pspData?.data?.authority || '')
            if (!pspRes.ok || Number(pspData?.data?.code) !== 100 || !authority) {
              return res.status(502).json({
                error: 'اتصال به درگاه زرین‌پال برقرار نشد. لطفاً تنظیمات پذیرنده را بررسی کنید یا از کارت‌به‌کارت استفاده کنید.',
              })
            }
            paymentUrl = `${baseApi}/pg/StartPay/${encodeURIComponent(authority)}`
          } finally {
            clearTimeout(timer)
          }
        } else if (cfg.provider === 'idpay') {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 12000)
          try {
            const pspRes = await fetch('https://api.idpay.ir/v1.1/payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-API-KEY': cfg.apiKey,
                ...(cfg.sandbox ? { 'X-SANDBOX': '1' } : {}),
              },
              signal: controller.signal,
              body: JSON.stringify({
                order_id: txId,
                amount: quote.finalTotalRial,
                name: String(body.payerName || req.user.name || '').slice(0, 120),
                phone: String(body.payerPhone || req.user.phone || '').slice(0, 20),
                mail: String(body.payerEmail || req.user.email || '').slice(0, 120),
                desc: description,
                callback: callbackUrl,
              }),
            })
            const pspData: any = await pspRes.json().catch(() => ({}))
            authority = String(pspData?.id || '')
            const link = String(pspData?.link || '')
            if (!pspRes.ok || !authority || !isSafeHttpsApiUrl(link)) {
              return res.status(502).json({
                error: 'اتصال به درگاه آیدی‌پی ناموفق بود. لطفاً کلید API را بررسی کنید.',
              })
            }
            paymentUrl = link
          } finally {
            clearTimeout(timer)
          }
        }

        const txRecord = {
          id: txId,
          userId: req.user.id,
          userName: req.user.name || req.user.email,
          provider: cfg.useLocalSandboxSimulator ? 'sandbox' : cfg.provider,
          sandbox: mode === 'sandbox',
          useLocalSandboxSimulator: cfg.useLocalSandboxSimulator,
          status: 'pending',
          authority,
          sandboxToken: sandboxToken || undefined,
          amountToman: quote.finalTotalToman,
          amountRial: quote.finalTotalRial,
          subtotalBeforeTaxToman: quote.subtotalBeforeTaxToman,
          taxRatePercent: quote.taxRatePercent,
          taxAmountToman: quote.taxAmountToman,
          taxAmountRial: quote.taxAmountRial,
          quoteSnapshot: quote,
          delivery,
          payerName: String(body.payerName || req.user.name || '').trim().slice(0, 120),
          payerPhone: String(body.payerPhone || req.user.phone || '').trim().slice(0, 30),
          payerEmail: String(body.payerEmail || req.user.email || '').trim().slice(0, 120),
          note: String(body.notes || '').trim().slice(0, 500),
          createdAt: new Date(now).toISOString(),
          expiresAt: new Date(now + 25 * 60 * 1000).toISOString(),
        }

        db.paymentTransactions = db.paymentTransactions || []
        db.paymentTransactions.unshift(txRecord)
        if (db.paymentTransactions.length > 500) {
          db.paymentTransactions = db.paymentTransactions.slice(0, 500)
        }
        writeDb(db)

        return res.json({
          settledImmediately: false,
          txId,
          mode,
          provider: txRecord.provider,
          paymentUrl,
          subtotalBeforeTaxToman: txRecord.subtotalBeforeTaxToman,
          taxRatePercent: txRecord.taxRatePercent,
          taxAmountToman: txRecord.taxAmountToman,
          taxAmountRial: txRecord.taxAmountRial,
          amountToman: txRecord.amountToman,
          amountRial: txRecord.amountRial,
        })
      } catch (err: any) {
        return res
          .status(err?.status || 500)
          .json({ error: err?.message || 'شروع تراکنش آنلاین ناموفق بود.' })
      }
    }
  )

  // Read sanitized pending/verified transaction metadata for UI / Sandbox page
  app.get('/api/payments/gateway/tx/:id', auth, (req: any, res: any) => {
    const db = readDb()
    const tx = (db.paymentTransactions || []).find((t: any) => t.id === req.params.id)
    if (!tx) return res.status(404).json({ error: 'تراکنش یافت نشد.' })
    if (tx.userId !== req.user.id && req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'مجوز مشاهده این تراکنش را ندارید.' })
    }
    return res.json({
      id: tx.id,
      provider: tx.provider,
      sandbox: Boolean(tx.sandbox),
      useLocalSandboxSimulator: Boolean(tx.useLocalSandboxSimulator),
      status: tx.status,
      subtotalBeforeTaxToman: tx.subtotalBeforeTaxToman ?? tx.quoteSnapshot?.subtotalBeforeTaxToman ?? tx.amountToman,
      taxRatePercent: tx.taxRatePercent ?? tx.quoteSnapshot?.taxRatePercent ?? 0,
      taxAmountToman: tx.taxAmountToman ?? tx.quoteSnapshot?.taxAmountToman ?? 0,
      taxAmountRial: tx.taxAmountRial ?? tx.quoteSnapshot?.taxAmountRial ?? 0,
      amountToman: tx.amountToman,
      amountRial: tx.amountRial,
      authority: tx.authority,
      sandboxToken:
        tx.status === 'pending' && tx.useLocalSandboxSimulator && tx.userId === req.user.id
          ? tx.sandboxToken
          : undefined,
      refId: tx.refId || null,
      items: (tx.quoteSnapshot?.items || []).map((i: any) => ({
        kind: i.kind,
        id: i.id,
        title: i.title,
        quantity: i.quantity,
        deliveryMode: i.deliveryMode,
        allocatedSubtotalToman: i.allocatedSubtotalToman ?? i.allocatedToman,
        taxAmountToman: i.taxAmountToman ?? 0,
        allocatedToman: i.allocatedToman,
      })),
      createdAt: tx.createdAt,
      expiresAt: tx.expiresAt,
      verifiedAt: tx.verifiedAt || null,
      settledOrderIds: tx.settledOrderIds || [],
    })
  })

  // PSP browser GET callback redirector (does NOT mutate DB; hands off to frontend /checkout/callback)
  app.all('/api/payments/gateway/callback', (req: any, res: any) => {
    const txId = String(req.query?.tx || req.body?.order_id || '').trim()
    const authority = String(
      req.query?.Authority || req.body?.id || req.query?.id || ''
    ).trim()
    const status = String(
      req.query?.Status || req.body?.status || req.query?.status || ''
    ).trim()
    const params = new URLSearchParams()
    if (txId) params.set('tx', txId)
    if (authority) params.set('Authority', authority)
    if (status) params.set('Status', status)
    return res.redirect(302, `/checkout/callback?${params.toString()}`)
  })

  // Gateway verification (idempotent, atomic, server-side verified)
  app.post(
    '/api/payments/gateway/verify',
    auth,
    rateLimiter('gateway-verify', 30, 10 * 60 * 1000),
    async (req: any, res: any) => {
      const txId = String(req.body?.txId || '').trim()
      if (!txId) return res.status(404).json({ error: 'تراکنش پرداخت یافت نشد.' })
      if (txVerifyInFlight.has(txId)) {
        return res.status(409).json({ error: 'تأیید این تراکنش در حال انجام است؛ لطفاً چند لحظه صبر کنید.' })
      }
      txVerifyInFlight.add(txId)
      try {
        const db = readDb()
        const body = req.body || {}
        const tx = (db.paymentTransactions || []).find((t: any) => t.id === txId)
        if (!tx) return res.status(404).json({ error: 'تراکنش پرداخت یافت نشد.' })
        if (tx.userId !== req.user.id) {
          return res.status(403).json({ error: 'این تراکنش متعلق به حساب شما نیست.' })
        }

        // Idempotent replay handling
        if (tx.status === 'verified') {
          const existingOrders = (db.orders || []).filter((o: any) =>
            (tx.settledOrderIds || []).includes(o.id)
          )
          return res.json({
            verified: true,
            alreadyVerified: true,
            txId: tx.id,
            refId: tx.refId,
            amountToman: tx.amountToman,
            orders: existingOrders,
          })
        }

        if (tx.status === 'cancelled' || tx.status === 'failed') {
          return res.status(409).json({ error: 'این تراکنش قبلاً لغو یا ناموفق ثبت شده است.' })
        }
        if (Date.now() > Date.parse(tx.expiresAt || '')) {
          tx.status = 'expired'
          writeDb(db)
          return res.status(410).json({ error: 'مهلت زمانی این تراکنش به پایان رسیده است.' })
        }

        const rawStatus = String(body.status || '').trim().toUpperCase()
        if (!['OK', '100', '10'].includes(rawStatus)) {
          tx.status = 'cancelled'
          tx.cancelledAt = new Date().toISOString()
          writeDb(db)
          return res.json({
            verified: false,
            cancelled: true,
            txId: tx.id,
            message: 'پرداخت توسط کاربر در درگاه لغو شد.',
          })
        }

        const cfg = resolvePaymentGatewayConfig(db)
        let refId = ''

        if (tx.useLocalSandboxSimulator) {
          const submittedAuthority = String(body.authority || '').trim()
          const submittedSandboxToken = String(body.sandboxToken || '').trim()
          if (
            !timingSafeMatch(submittedAuthority, tx.authority || '') ||
            !timingSafeMatch(submittedSandboxToken, tx.sandboxToken || '')
          ) {
            return res.status(403).json({ error: 'توکن تأیید شبیه‌ساز درگاه معتبر نیست.' })
          }
          refId = `SBX-${crypto.randomInt(10000000, 99999999)}`
        } else if (tx.provider === 'zarinpal') {
          const submittedAuthority = String(body.authority || '').trim()
          if (!timingSafeMatch(submittedAuthority, tx.authority || '')) {
            return res.status(400).json({ error: 'کد Authority با تراکنش مطابقت ندارد.' })
          }
          const baseApi = tx.sandbox
            ? 'https://sandbox.zarinpal.com'
            : 'https://payment.zarinpal.com'
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 12000)
          try {
            const verifyRes = await fetch(`${baseApi}/pg/v4/payment/verify.json`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                merchant_id: cfg.merchantId,
                amount: tx.amountRial,
                authority: tx.authority,
              }),
            })
            const verifyData: any = await verifyRes.json().catch(() => ({}))
            const code = Number(verifyData?.data?.code)
            if (!verifyRes.ok || (code !== 100 && code !== 101) || !verifyData?.data?.ref_id) {
              tx.status = 'failed'
              writeDb(db)
              return res.status(400).json({ error: 'تراکنش توسط زرین‌پال تأیید نشد.' })
            }
            refId = String(verifyData.data.ref_id)
          } finally {
            clearTimeout(timer)
          }
        } else if (tx.provider === 'idpay') {
          const submittedId = String(body.authority || '').trim()
          if (!timingSafeMatch(submittedId, tx.authority || '')) {
            return res.status(400).json({ error: 'شناسه تراکنش آیدی‌پی مطابقت ندارد.' })
          }
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 12000)
          try {
            const verifyRes = await fetch('https://api.idpay.ir/v1.1/payment/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-API-KEY': cfg.apiKey,
                ...(tx.sandbox ? { 'X-SANDBOX': '1' } : {}),
              },
              signal: controller.signal,
              body: JSON.stringify({
                id: tx.authority,
                order_id: tx.id,
              }),
            })
            const verifyData: any = await verifyRes.json().catch(() => ({}))
            const st = Number(verifyData?.status)
            if (
              !verifyRes.ok ||
              (st !== 100 && st !== 101) ||
              Number(verifyData?.amount) !== tx.amountRial
            ) {
              tx.status = 'failed'
              writeDb(db)
              return res.status(400).json({ error: 'تراکنش توسط آیدی‌پی تأیید نشد.' })
            }
            refId = String(verifyData.track_id || tx.authority)
          } finally {
            clearTimeout(timer)
          }
        } else {
          return res.status(400).json({ error: 'درگاه نامعتبر است.' })
        }

        // Atomic commit: re-read fresh DB after external verification to avoid clobbering concurrent writes or double-settling
        const latestDb = readDb()
        const latestTx = (latestDb.paymentTransactions || []).find((t: any) => t.id === tx.id)
        if (!latestTx) return res.status(404).json({ error: 'تراکنش پرداخت یافت نشد.' })
        if (latestTx.status === 'verified') {
          const existingOrders = (latestDb.orders || []).filter((o: any) =>
            (latestTx.settledOrderIds || []).includes(o.id)
          )
          return res.json({
            verified: true,
            alreadyVerified: true,
            txId: latestTx.id,
            refId: latestTx.refId,
            amountToman: latestTx.amountToman,
            orders: existingOrders,
          })
        }
        latestTx.status = 'verified'
        latestTx.refId = refId
        latestTx.verifiedAt = new Date().toISOString()
        delete latestTx.sandboxToken

        const orders = settleQuoteOrders(latestDb, req.user, latestTx.quoteSnapshot, {
          txId: latestTx.id,
          provider: latestTx.provider,
          refId,
          paymentMethodLabel: latestTx.useLocalSandboxSimulator
            ? 'درگاه آزمایشی آنلاین (Sandbox)'
            : `درگاه آنلاین (${latestTx.provider})`,
          status: 'تأیید و پرداخت شد',
          delivery: latestTx.delivery,
          payerName: latestTx.payerName,
          payerPhone: latestTx.payerPhone,
          payerEmail: latestTx.payerEmail,
          note: latestTx.note,
          isVerifiedPaid: true,
        })
        latestTx.settledOrderIds = orders.map((o: any) => o.id)

        writeDb(latestDb)
        addAuditLog(
          'ONLINE_PAYMENT_VERIFIED',
          req.user.name || req.user.email,
          `پرداخت آنلاین تأیید شد (${latestTx.provider}) · کد رهگیری: ${refId} · ${latestTx.amountToman.toLocaleString('fa-IR')} تومان`,
          req
        )

        return res.json({
          verified: true,
          txId: latestTx.id,
          refId,
          amountToman: latestTx.amountToman,
          orders,
        })
      } catch (err: any) {
        return res
          .status(err?.status || 500)
          .json({ error: err?.message || 'تأیید تراکنش پرداخت انجام نشد.' })
      } finally {
        txVerifyInFlight.delete(txId)
      }
    }
  )
}
