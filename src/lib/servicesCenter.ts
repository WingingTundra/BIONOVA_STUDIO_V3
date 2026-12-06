// BioNOVA Scientific, Research & Digital Services Center — Shared Types, Seed Catalog & Pricing Engine

export type ServiceCategoryId =
  | 'research_advisory'
  | 'data_statistics'
  | 'translation_language'
  | 'scientific_design'
  | 'web_software'
  | 'python_bots_automation'
  | 'education_corporate'
  | string

export type PricingModel =
  | 'fixed'
  | 'from_price'
  | 'range'
  | 'hourly'
  | 'unit'
  | 'quote_required'

export type ServicePublishStatus = 'published' | 'draft' | 'paused'
export type ServiceCapacityStatus = 'open' | 'limited' | 'paused'

export type ServiceFormProfile =
  | 'research'
  | 'statistics'
  | 'translation'
  | 'design'
  | 'web'
  | 'automation'
  | 'education'

export type ServiceRequestStatus =
  | 'draft'
  | 'submitted'
  | 'initial_review'
  | 'needs_info'
  | 'expert_review'
  | 'quote_sent'
  | 'quote_accepted'
  | 'in_progress'
  | 'internal_qa'
  | 'delivered'
  | 'revision_requested'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'paused'
  | 'disputed'

export type ServiceFinancialStatus =
  | 'unbilled'
  | 'awaiting_payment'
  | 'receipt_pending'
  | 'partially_paid'
  | 'paid'
  | 'refund_requested'
  | 'refunded'

export type ModerationStatus = 'pending' | 'approved' | 'rejected' | 'revision_requested'

export const MODERATION_STATUS_LABELS: Record<ModerationStatus, string> = {
  pending: 'در انتظار بررسی',
  approved: 'تأییدشده',
  rejected: 'ردشده',
  revision_requested: 'نیازمند اصلاح'
}

export interface ServiceAddonOption {
  id: string
  label: string
  description?: string
  priceToman: number
  /** Services or addons in the same exclusiveGroup cannot be double-counted together */
  exclusiveGroup?: string
  /** If parent service is in one of these bundle IDs, this addon is already included */
  includedInServiceIds?: string[]
}

export interface ServiceFaqItem {
  q: string
  a: string
}

export interface ServiceAuthorizedSample {
  id: string
  title: string
  summary: string
  categoryLabel?: string
  permissionConfirmed: boolean
}

export interface ServiceCategory {
  id: ServiceCategoryId
  title: string
  shortTitle: string
  subtitle: string
  description: string
  icon: string
  order: number
  published: boolean
}

export interface ServiceCatalogItem {
  id: string
  slug: string
  categoryId: ServiceCategoryId
  title: string
  shortScope: string
  overview: string
  targetAudience: string
  formProfile: ServiceFormProfile
  status: ServicePublishStatus
  capacityStatus: ServiceCapacityStatus
  maxActiveOrders?: number
  order: number
  priceVersion: number
  pricingModel: PricingModel
  unitLabel: string
  baseVolumeLabel: string
  estimatedHoursMin?: number
  estimatedHoursMax?: number
  /** Internal hourly rate in Toman — NEVER exposed publicly unless publishHourlyRate === true */
  internalHourlyRateToman?: number
  publishHourlyRate?: boolean
  basePriceToman?: number | null
  maxPriceToman?: number | null
  estimatedDaysMin: number
  estimatedDaysMax: number
  timelineStartCondition: string
  deliverables: string[]
  outputFormats: string[]
  includedItems: string[]
  excludedItems: string[]
  requiredInputs: string[]
  pricingFactors: string[]
  revisionCount: number
  revisionScope: string
  rushAvailable: boolean
  rushMultiplier?: number
  rushConditions?: string
  ownershipTerms: string
  supportDuration: string
  ethicalNotice: string
  requiresResearchEthics?: boolean
  /** Prevents overlapping selections (e.g., Prism chart bundle vs. single Prism charts) */
  overlapGroup?: string
  bundleCoversIds?: string[]
  addons?: ServiceAddonOption[]
  faqs: ServiceFaqItem[]
  authorizedSamples?: ServiceAuthorizedSample[]
  relatedServiceIds?: string[]
  /** Marks rows directly imported from the initial tariff table */
  fromInitialTariffSheet?: boolean
  updatedAt: string
}

export interface ServiceEstimateInput {
  serviceId: string
  quantity?: number
  complexity?: 'standard' | 'advanced' | 'complex'
  urgency?: 'normal' | 'urgent'
  selectedAddonIds?: string[]
  selectedCompanionServiceIds?: string[]
  discipline?: string
  degreeLevel?: string
  wordCount?: number
  pageCount?: number
  figureCount?: number
  slideCount?: number
  hypothesisCount?: number
  languagePair?: string
}

export interface EstimateLineItem {
  code: string
  label: string
  minToman: number
  maxToman: number
  note?: string
}

export interface ServiceEstimateResult {
  serviceId: string
  serviceTitle: string
  pricingModel: PricingModel
  isInitialEstimate: true
  requiresExpertQuote: boolean
  reasonIfQuoteRequired?: string
  estimatedMinToman: number | null
  estimatedMaxToman: number | null
  estimatedDaysMin: number
  estimatedDaysMax: number
  breakdown: EstimateLineItem[]
  assumptions: string[]
  overlapNotices: string[]
  tariffValidUntil: string
}

export interface QuotePaymentMilestone {
  index: number
  title: string
  percent: number
  amountToman: number
  dueCondition: string
  paidAt?: string | null
  orderId?: string | null
}

export interface ServiceQuote {
  version: number
  scope: string
  deliverables: string[]
  timelineDays: number
  baseAmountToman: number
  discountToman: number
  netAmountToman: number
  validUntil: string
  revisionCount: number
  revisionScope: string
  paymentSchedule: QuotePaymentMilestone[]
  cancellationTerms: string
  isSupplementalScope?: boolean
  notes?: string
  status: 'sent' | 'accepted' | 'rejected' | 'superseded'
  createdAt: string
  createdBy: string
  acceptedAt?: string | null
  acceptedByUserId?: string | null
  rejectedAt?: string | null
  rejectionNote?: string | null
}

export interface ServicePrivateFile {
  id: string
  storedName: string
  originalName: string
  mimeType: string
  sizeBytes: number
  uploadedByUserId: string
  uploadedByName: string
  uploadedByRole: string
  purpose: 'brief' | 'deliverable' | 'revision' | 'message' | 'receipt'
  deliveryVersion?: number | null
  moderationStatus?: ModerationStatus
  moderationNote?: string
  moderatedByName?: string
  moderatedAt?: string
  createdAt: string
}

export interface ServiceDelivery {
  version: number
  summary: string
  fileIds: string[]
  qaStatus: 'pending_qa' | 'approved' | 'needs_fix'
  qaNotes?: string
  deliveredByUserId: string
  deliveredByName: string
  createdAt: string
  releasedToClientAt?: string | null
}

export interface ServiceRevisionRequest {
  id: string
  deliveryVersion: number
  details: string
  fileIds: string[]
  status: 'open' | 'in_progress' | 'resolved' | 'out_of_scope'
  requestedByUserId: string
  requestedAt: string
  resolvedAt?: string | null
  resolutionNote?: string
}

export interface ServiceRequestMessage {
  id: string
  senderId: string
  senderName: string
  senderRole: string
  visibility: 'public' | 'internal'
  body: string
  fileIds?: string[]
  moderationStatus?: ModerationStatus
  moderationNote?: string
  moderatedByName?: string
  moderatedAt?: string
  createdAt: string
}

export interface ServiceStatusEvent {
  id: string
  fromStatus: ServiceRequestStatus | null
  toStatus: ServiceRequestStatus
  actorId: string
  actorName: string
  actorRole: string
  note: string
  createdAt: string
}

export interface ServiceRequest {
  id: string
  trackingCode: string
  idempotencyKey?: string
  userId: string
  userName: string
  userEmail: string
  userPhone: string
  contactMethod: 'portal' | 'phone' | 'email' | 'sms'
  serviceId: string
  serviceTitleSnapshot: string
  categoryId: ServiceCategoryId
  servicePriceVersionSnapshot: number
  status: ServiceRequestStatus
  financialStatus: ServiceFinancialStatus
  title: string
  description: string
  desiredDeadline?: string
  formData: Record<string, any>
  ethicalConfirmations: {
    ownsSourceOrAuthorized: boolean
    noGhostwritingOrFraud: boolean
    noPatientPiiUploaded: boolean
    understandsNoAcceptanceGuarantee: boolean
  }
  initialEstimate?: ServiceEstimateResult | null
  quotes: ServiceQuote[]
  acceptedQuoteVersion?: number | null
  agreedAmountToman?: number | null
  linkedOrderIds: string[]
  assignedSpecialistId?: string | null
  assignedSpecialistName?: string | null
  assignedAt?: string | null
  timeline: {
    prerequisitesCompletedAt?: string | null
    dueAt?: string | null
    clientDelayDays: number
    pausedAt?: string | null
    totalPausedDays: number
    deliveredAt?: string | null
    completedAt?: string | null
  }
  files: ServicePrivateFile[]
  deliveries: ServiceDelivery[]
  revisions: ServiceRevisionRequest[]
  messages: ServiceRequestMessage[]
  events: ServiceStatusEvent[]
  rejectionReason?: string | null
  suggestedAlternativeServiceId?: string | null
  suggestedAlternativeTitle?: string | null
  disputeNote?: string | null
  refundNote?: string | null
  moderationStatus?: ModerationStatus
  moderationNote?: string | null
  moderatedByName?: string | null
  moderatedAt?: string | null
  firstStaffResponseAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface ServicesCenterState {
  schemaVersion: number
  tariffValidUntil: string
  tariffPolicyNote: string
  categories: ServiceCategory[]
  services: ServiceCatalogItem[]
  requests: ServiceRequest[]
}

// ---------------------------------------------------------------------------
// Configurable Research Attributes (no duplicate pages per discipline/degree)
// ---------------------------------------------------------------------------
export const RESEARCH_DISCIPLINES = [
  { id: 'medicine', label: 'پزشکی' },
  { id: 'nursing', label: 'پرستاری' },
  { id: 'midwifery', label: 'مامایی' },
  { id: 'pharmacy', label: 'داروسازی' },
  { id: 'dentistry', label: 'دندان‌پزشکی' },
  { id: 'allied_health', label: 'سایر علوم پزشکی و زیست‌پزشکی' }
] as const

export const RESEARCH_DEGREES = [
  { id: 'msc', label: 'کارشناسی ارشد' },
  { id: 'phd', label: 'دکتری تخصصی (PhD)' },
  { id: 'md_pharmd_dds', label: 'دکتری حرفه‌ای (پزشکی / داروسازی / دندان‌پزشکی)' },
  { id: 'faculty_researcher', label: 'پژوهشگر مستقل / هیئت علمی' },
  { id: 'bsc', label: 'کارشناسی' }
] as const

export const ETHICAL_CHARTER_POINTS = [
  'خدمات پژوهشی بایونوا در قالب آموزش، مشاوره روش‌شناسی، تحلیل علمی، ویرایش و همکاری شفاف تعریف می‌شود.',
  'نگارش پنهانی برای ارائه اثر به نام فردی که در آن مشارکت نکرده، انجام تکلیف یا آزمون به جای دانشجو، جعل داده، منبع‌سازی، دستکاری نتایج و فروش جایگاه نویسندگی عرضه نمی‌شود.',
  'بازنویسی صرفاً برای ارتقای وضوح بیان علمی با حفظ کامل ارجاع انجام می‌شود؛ هیچ وعده‌ای برای دور زدن سامانه‌های تشخیص مشابهت یا تشخیص هوش مصنوعی داده نمی‌شود.',
  'سهم همکاران و پژوهشگر مسئول بر اساس معیارهای شفاف علمی و قدردانی یا نویسندگی متناسب با مشارکت واقعی مشخص می‌شود.',
  'هیچ تضمینی برای پذیرش یا چاپ مقاله، نمره دانشگاهی، نتیجه آماری معنادار یا استخراج قطعی مقاله ارائه نمی‌شود.',
  'داده‌های پژوهشی باید با مجوز قانونی و به‌صورت بی‌نام‌شده ارسال شوند؛ فرم عمومی محل ثبت اطلاعات هویتی بیماران نیست.',
  'تعهدهای بایونوا شامل دامنه خروجی، زمان پاسخ، تعداد اصلاحات توافق‌شده و مدت پشتیبانی پس از تحویل است که به‌صورت مکتوب در پیشنهاد ثبت می‌شود.'
] as const

// ---------------------------------------------------------------------------
// Labels & Formatting (Toman everywhere; single Rial bridge for financial orders)
// ---------------------------------------------------------------------------
export const PRICING_MODEL_LABELS: Record<PricingModel, string> = {
  fixed: 'تعرفه ثابت',
  from_price: 'از مبلغ پایه',
  range: 'بازه‌ای',
  hourly: 'ساعتی',
  unit: 'واحدی',
  quote_required: 'نیازمند برآورد'
}

export const SERVICE_PUBLISH_LABELS: Record<ServicePublishStatus, string> = {
  published: 'منتشرشده',
  draft: 'پیش‌نویس (نیازمند تأیید مدیر)',
  paused: 'متوقف موقت'
}

export const SERVICE_CAPACITY_LABELS: Record<ServiceCapacityStatus, string> = {
  open: 'پذیرش فعال',
  limited: 'ظرفیت محدود',
  paused: 'توقف پذیرش'
}

export const REQUEST_STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ثبت درخواست',
  initial_review: 'بررسی اولیه',
  needs_info: 'نیاز به اطلاعات تکمیلی',
  expert_review: 'بررسی کارشناسی',
  quote_sent: 'ارسال پیشنهاد قیمت',
  quote_accepted: 'پذیرش پیشنهاد توسط مشتری',
  in_progress: 'در حال اجرا',
  internal_qa: 'بازبینی داخلی و کنترل کیفیت',
  delivered: 'تحویل‌شده',
  revision_requested: 'اصلاحات توافق‌شده',
  completed: 'تکمیل‌شده',
  rejected: 'ردشده',
  cancelled: 'انصراف / لغو',
  paused: 'متوقف موقت',
  disputed: 'در حال رسیدگی به اختلاف'
}

export const FINANCIAL_STATUS_LABELS: Record<ServiceFinancialStatus, string> = {
  unbilled: 'پیش از پیشنهاد مالی',
  awaiting_payment: 'در انتظار پرداخت',
  receipt_pending: 'رسید در انتظار تأیید مالی',
  partially_paid: 'پرداخت مرحله‌ای انجام‌شده',
  paid: 'تسویه‌شده',
  refund_requested: 'درخواست بازپرداخت',
  refunded: 'بازپرداخت‌شده'
}

export const ALLOWED_STATUS_TRANSITIONS: Record<ServiceRequestStatus, ServiceRequestStatus[]> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['initial_review', 'needs_info', 'expert_review', 'quote_sent', 'rejected', 'cancelled'],
  initial_review: ['needs_info', 'expert_review', 'quote_sent', 'rejected', 'cancelled'],
  needs_info: ['initial_review', 'expert_review', 'quote_sent', 'rejected', 'cancelled'],
  expert_review: ['needs_info', 'quote_sent', 'rejected', 'cancelled'],
  quote_sent: ['quote_accepted', 'expert_review', 'needs_info', 'rejected', 'cancelled'],
  quote_accepted: ['in_progress', 'paused', 'cancelled', 'disputed'],
  in_progress: ['internal_qa', 'delivered', 'paused', 'disputed', 'cancelled'],
  internal_qa: ['in_progress', 'delivered', 'paused', 'disputed'],
  delivered: ['revision_requested', 'completed', 'disputed'],
  revision_requested: ['in_progress', 'internal_qa', 'delivered', 'paused', 'disputed'],
  completed: ['disputed'],
  paused: ['in_progress', 'internal_qa', 'cancelled', 'disputed'],
  disputed: ['in_progress', 'delivered', 'completed', 'cancelled'],
  rejected: [],
  cancelled: []
}

export function formatToman(amount?: number | null): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return 'نیازمند برآورد'
  }
  return `${Math.round(Number(amount)).toLocaleString('fa-IR')} تومان`
}

export function formatServicePriceDisplay(service: Pick<ServiceCatalogItem, 'pricingModel' | 'basePriceToman' | 'maxPriceToman'>): string {
  if (service.pricingModel === 'quote_required' || !service.basePriceToman) {
    return 'نیازمند برآورد کارشناسی'
  }
  if (service.pricingModel === 'range' && service.maxPriceToman && service.maxPriceToman > service.basePriceToman) {
    return `${Math.round(service.basePriceToman).toLocaleString('fa-IR')} تا ${Math.round(service.maxPriceToman).toLocaleString('fa-IR')} تومان`
  }
  if (service.pricingModel === 'from_price') {
    return `از ${formatToman(service.basePriceToman)}`
  }
  if (service.pricingModel === 'hourly') {
    return `${formatToman(service.basePriceToman)} / ساعت`
  }
  return formatToman(service.basePriceToman)
}

export function formatDeliveryWindow(minDays: number, maxDays: number): string {
  const a = Math.max(1, Math.round(minDays || 1))
  const b = Math.max(a, Math.round(maxDays || a))
  if (a === b) return `${a.toLocaleString('fa-IR')} روز کاری`
  return `${a.toLocaleString('fa-IR')} تا ${b.toLocaleString('fa-IR')} روز کاری`
}

/** Single authoritative conversion point from Toman (UI/Service Center) to Rial (legacy db.orders amount field). */
export function tomanToRial(toman: number): number {
  return Math.max(0, Math.round(Number(toman) || 0) * 10)
}

export function rialToToman(rial: number): number {
  return Math.max(0, Math.round((Number(rial) || 0) / 10))
}

// ---------------------------------------------------------------------------
// Deterministic Estimate Calculator (Runs on Server; Client May Preview)
// ---------------------------------------------------------------------------
export function calculateServiceEstimate(
  service: ServiceCatalogItem,
  input: ServiceEstimateInput,
  allServices: ServiceCatalogItem[],
  tariffValidUntil: string
): ServiceEstimateResult {
  const breakdown: EstimateLineItem[] = []
  const assumptions: string[] = []
  const overlapNotices: string[] = []

  if (service.pricingModel === 'quote_required' || !service.basePriceToman) {
    return {
      serviceId: service.id,
      serviceTitle: service.title,
      pricingModel: service.pricingModel,
      isInitialEstimate: true,
      requiresExpertQuote: true,
      reasonIfQuoteRequired:
        'تعرفه این خدمت بر اساس مشخصات دقیق پروژه، دامنه فنی و بررسی کارشناسی تعیین می‌شود و مبلغ قطعی در قالب پیشنهاد رسمی ارسال خواهد شد.',
      estimatedMinToman: null,
      estimatedMaxToman: null,
      estimatedDaysMin: service.estimatedDaysMin,
      estimatedDaysMax: service.estimatedDaysMax,
      breakdown: [],
      assumptions: [
        'تا زمان بررسی فایل‌ها و دامنه پروژه، مبلغ اولیه عددی نمایش داده نمی‌شود تا از برآورد غیردقیق جلوگیری شود.'
      ],
      overlapNotices: [],
      tariffValidUntil
    }
  }

  // Determine quantity scaling cleanly from relevant domain units
  let qty = Math.max(1, Math.min(100, Number(input.quantity) || 1))
  if (service.id === 'srv-ethical-rewrite' && input.wordCount && input.wordCount > 0) {
    qty = Math.max(1, Math.ceil(input.wordCount / 1000))
    assumptions.push(`مبنای محاسبه: هر ۱٬۰۰۰ کلمه یک واحد (برآورد برای ${input.wordCount.toLocaleString('fa-IR')} کلمه = ${qty.toLocaleString('fa-IR')} واحد).`)
  } else if (service.id === 'srv-literary-editing' && input.pageCount && input.pageCount > 0) {
    qty = Math.max(1, Math.ceil(input.pageCount / 10))
    assumptions.push(`مبنای محاسبه: هر ۱۰ صفحه (حدود ۲٬۵۰۰ کلمه) یک واحد (برای ${input.pageCount.toLocaleString('fa-IR')} صفحه).`)
  } else if (service.formProfile === 'design' && input.figureCount && input.figureCount > 0 && service.id !== 'srv-prism-bundle') {
    qty = Math.max(1, Math.min(50, Math.round(input.figureCount)))
    assumptions.push(`تعداد واحد انتخابی: ${qty.toLocaleString('fa-IR')} مورد.`)
  } else if (service.id === 'srv-spss-stata' && input.hypothesisCount && input.hypothesisCount > 5) {
    const extraGroups = Math.ceil((input.hypothesisCount - 5) / 5)
    qty = 1 + extraGroups * 0.5
    assumptions.push(`مبنای پایه تا ۵ فرضیه است؛ برای ${input.hypothesisCount.toLocaleString('fa-IR')} فرضیه ضریب حجم اعمال شده است.`)
  } else {
    assumptions.push(`حجم مبنا: ${service.baseVolumeLabel}`)
  }

  const baseMin = Math.round(service.basePriceToman * qty)
  const baseMax = Math.round((service.maxPriceToman || service.basePriceToman) * qty)
  breakdown.push({
    code: 'base',
    label: `${service.title} (${qty === 1 ? service.baseVolumeLabel : `${qty.toLocaleString('fa-IR')} واحد مبنا`})`,
    minToman: baseMin,
    maxToman: baseMax
  })

  let totalMin = baseMin
  let totalMax = baseMax

  // Complexity factor (only when explicitly above standard)
  const complexity = input.complexity || 'standard'
  if (complexity === 'advanced') {
    const addMin = Math.round(baseMin * 0.15)
    const addMax = Math.round(baseMax * 0.2)
    totalMin += addMin
    totalMax += addMax
    breakdown.push({
      code: 'complexity',
      label: 'ضریب پیچیدگی تخصصی (پیشرفته)',
      minToman: addMin,
      maxToman: addMax,
      note: '۱۵ تا ۲۰ درصد بابت پیچیدگی علمی یا فنی بالاتر از حالت معیار'
    })
    assumptions.push('سطح پیچیدگی «پیشرفته» در برآورد لحاظ شده است.')
  } else if (complexity === 'complex') {
    const addMin = Math.round(baseMin * 0.3)
    const addMax = Math.round(baseMax * 0.35)
    totalMin += addMin
    totalMax += addMax
    breakdown.push({
      code: 'complexity',
      label: 'ضریب پیچیدگی ویژه (بسیار تخصصی)',
      minToman: addMin,
      maxToman: addMax,
      note: '۳۰ تا ۳۵ درصد بابت تحلیل یا طراحی چندلایه'
    })
    assumptions.push('سطح پیچیدگی «ویژه» در برآورد لحاظ شده است.')
  }

  // Add-ons with strict overlap prevention
  const selectedAddonIds = Array.isArray(input.selectedAddonIds) ? [...new Set(input.selectedAddonIds)] : []
  const usedExclusiveGroups = new Set<string>()
  if (service.overlapGroup) usedExclusiveGroups.add(service.overlapGroup)

  for (const addonId of selectedAddonIds) {
    const addon = (service.addons || []).find((a) => a.id === addonId)
    if (!addon) continue
    if (addon.includedInServiceIds?.includes(service.id)) {
      overlapNotices.push(`خدمت تکمیلی «${addon.label}» از قبل در بسته «${service.title}» پوشش داده شده و دوباره محاسبه نشد.`)
      continue
    }
    if (addon.exclusiveGroup && usedExclusiveGroups.has(addon.exclusiveGroup)) {
      overlapNotices.push(`مورد همپوشان «${addon.label}» برای جلوگیری از محاسبه مضاعف حذف شد.`)
      continue
    }
    if (addon.exclusiveGroup) usedExclusiveGroups.add(addon.exclusiveGroup)
    totalMin += addon.priceToman
    totalMax += addon.priceToman
    breakdown.push({
      code: `addon:${addon.id}`,
      label: `خدمت تکمیلی: ${addon.label}`,
      minToman: addon.priceToman,
      maxToman: addon.priceToman
    })
  }

  // Companion services with bundle overlap protection (e.g., Prism bundle vs single Prism chart/table)
  const companionIds = Array.isArray(input.selectedCompanionServiceIds)
    ? [...new Set(input.selectedCompanionServiceIds)].filter((id) => id !== service.id)
    : []

  const coveredIds = new Set<string>(service.bundleCoversIds || [])
  for (const cid of companionIds) {
    const companion = allServices.find((s) => s.id === cid)
    if (!companion) continue
    if (coveredIds.has(companion.id) || companion.bundleCoversIds?.includes(service.id)) {
      overlapNotices.push(
        `خدمت «${companion.title}» با «${service.title}» همپوشانی دارد و برای جلوگیری از جمع‌شدن تکراری، فقط بسته جامع محاسبه شد.`
      )
      continue
    }
    if (companion.pricingModel !== 'quote_required' && companion.basePriceToman) {
      const cMin = companion.basePriceToman
      const cMax = companion.maxPriceToman || companion.basePriceToman
      totalMin += cMin
      totalMax += cMax
      breakdown.push({
        code: `companion:${companion.id}`,
        label: `خدمت همراه: ${companion.title}`,
        minToman: cMin,
        maxToman: cMax
      })
    } else {
      assumptions.push(`خدمت همراه «${companion.title}» نیازمند برآورد کارشناسی جداگانه است.`)
    }
  }

  // Urgency / Rush surcharge (only when service allows rush)
  let estDaysMin = service.estimatedDaysMin
  let estDaysMax = service.estimatedDaysMax
  if (input.urgency === 'urgent') {
    if (service.rushAvailable) {
      const rushFactor = Math.max(0.15, (service.rushMultiplier || 1.3) - 1)
      const rushMin = Math.round(totalMin * rushFactor)
      const rushMax = Math.round(totalMax * rushFactor)
      totalMin += rushMin
      totalMax += rushMax
      estDaysMin = Math.max(1, Math.ceil(estDaysMin * 0.6))
      estDaysMax = Math.max(estDaysMin, Math.ceil(estDaysMax * 0.65))
      breakdown.push({
        code: 'urgency',
        label: 'تعرفه اولویت فوری (مشروط به ظرفیت کارشناس)',
        minToman: rushMin,
        maxToman: rushMax,
        note: service.rushConditions || 'زمان تحویل فشرده‌تر با تأیید ظرفیت'
      })
      assumptions.push('گزینه فوری انتخاب شده است؛ اجرای فوری پس از تأیید ظرفیت کارشناس قطعی می‌شود.')
    } else {
      assumptions.push('برای این خدمت سفارش فوری به‌صورت عمومی فعال نیست و زمان استاندارد اعمال شد.')
    }
  }

  assumptions.push('این عدد صرفاً «برآورد اولیه» است؛ مبلغ قطعی و زمان‌بندی نهایی پس از بررسی مستندات در پیشنهاد رسمی ثبت می‌شود.')

  return {
    serviceId: service.id,
    serviceTitle: service.title,
    pricingModel: service.pricingModel,
    isInitialEstimate: true,
    requiresExpertQuote: false,
    estimatedMinToman: totalMin,
    estimatedMaxToman: totalMax,
    estimatedDaysMin: estDaysMin,
    estimatedDaysMax: estDaysMax,
    breakdown,
    assumptions,
    overlapNotices,
    tariffValidUntil
  }
}

// ---------------------------------------------------------------------------
// Initial Seed Categories (All 7 Domains)
// ---------------------------------------------------------------------------
const SEED_TIMESTAMP = '2026-04-01T00:00:00.000Z'

export const INITIAL_SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'research_advisory',
    title: 'مشاوره و پشتیبانی پژوهشی',
    shortTitle: 'مشاوره پژوهشی',
    subtitle: 'آموزش، راهنمایی روش‌شناسی، بازبینی علمی و همراهی شفاف پژوهشگر',
    description:
      'مشاوره انتخاب موضوع و امکان‌سنجی، تدوین پروپوزال، جست‌وجوی نظام‌مند منابع، طراحی ابزار و همراهی شفاف در نگارش، ویرایش و پاسخ به داوران — ویژه رشته‌ها و مقاطع مختلف علوم پزشکی.',
    icon: 'microscope',
    order: 1,
    published: true
  },
  {
    id: 'data_statistics',
    title: 'تحلیل داده و آمار',
    shortTitle: 'تحلیل و آمار',
    subtitle: 'آماده‌سازی داده، SPSS، STATA، R، Python، متاآنالیز و گزارش‌دهی علمی',
    description:
      'پاکسازی و مستندسازی داده‌ها، مشاوره انتخاب آزمون و بررسی پیش‌فرض‌ها، تحلیل‌های استنباطی، رگرسیون، تحلیل کیفی، متاآنالیز، تحویل Syntax و طراحی داشبورد داده.',
    icon: 'bar-chart-3',
    order: 2,
    published: true
  },
  {
    id: 'translation_language',
    title: 'ترجمه و خدمات زبان',
    shortTitle: 'ترجمه و ویرایش',
    subtitle: 'ترجمه تخصصی انگلیسی و فارسی، ویرایش علمی و یکدست‌سازی اصطلاحات',
    description:
      'ترجمه تخصصی مقالات، چکیده، پروپوزال، متون آموزشی و مستندات نرم‌افزار، ویرایش زبانی و نگارشی فارسی و انگلیسی، و ترجمه/بازبینی زیرنویس و پیاده‌سازی صوت با مجوز صاحب محتوا.',
    icon: 'languages',
    order: 3,
    published: true
  },
  {
    id: 'scientific_design',
    title: 'طراحی علمی و ارائه',
    shortTitle: 'طراحی علمی و ارائه',
    subtitle: 'BioRender، GraphPad Prism، Illustrator، گرافیکال ابسترکت، پوستر و پاورپوینت',
    description:
      'طراحی شکل‌های علمی و مسیرهای سیگنالینگ، نمودار و جدول در Prism، آراستگی با Illustrator، گرافیکال ابسترکت، پوستر علمی، پاورپوینت دفاع و فرمت‌بندی Word/LaTeX.',
    icon: 'palette',
    order: 4,
    published: true
  },
  {
    id: 'web_software',
    title: 'طراحی سایت و نرم‌افزار',
    shortTitle: 'سایت و نرم‌افزار',
    subtitle: 'طراحی UI/UX، توسعه فرانت‌اند و بک‌اند، سامانه‌های آموزشی، SEO فنی و Docker',
    description:
      'طراحی و توسعه وب‌سایت معرفی، شرکتی، آموزشی و فروشگاهی، پنل مدیریت، اتصال سرویس‌های مجاز پرداخت و پیامک، بهینه‌سازی سرعت، استقرار Docker روی لینوکس و قرارداد نگهداری.',
    icon: 'globe',
    order: 5,
    published: true
  },
  {
    id: 'python_bots_automation',
    title: 'Python، ربات و اتوماسیون',
    shortTitle: 'ربات و اتوماسیون',
    subtitle: 'اسکریپت‌های پردازش داده، ربات تلگرام و بله، گردش کار و هوش مصنوعی مجاز',
    description:
      'توسعه اسکریپت‌های Python برای پردازش Excel و گزارش‌سازی، ربات تلگرام و بله متصل به سایت، اتوماسیون گردش کار و ابزارهای جست‌وجو در اسناد با رعایت کامل API رسمی و محرمانگی.',
    icon: 'bot',
    order: 6,
    published: true
  },
  {
    id: 'education_corporate',
    title: 'خدمات آموزشی و سازمانی',
    shortTitle: 'آموزش و سازمانی',
    subtitle: 'آموزش فردی و گروهی ابزارهای علمی، کارگاه‌ها و پروژه‌های سازمانی',
    description:
      'آموزش خصوصی و گروهی نرم‌افزارهای آماری، پژوهشی و برنامه‌نویسی، برگزاری کارگاه‌های تخصصی نگارش علمی و تحلیل داده، تولید محتوای سلامت و اجرای پروژه‌های سازمانی.',
    icon: 'graduation-cap',
    order: 7,
    published: true
  }
]

// Helper to keep seed items complete, crisp, and DRY while preserving unique specifics
function buildSeedService(
  item: Partial<ServiceCatalogItem> &
    Pick<
      ServiceCatalogItem,
      | 'id'
      | 'categoryId'
      | 'title'
      | 'shortScope'
      | 'formProfile'
      | 'status'
      | 'pricingModel'
      | 'unitLabel'
      | 'baseVolumeLabel'
      | 'estimatedDaysMin'
      | 'estimatedDaysMax'
      | 'order'
    >
): ServiceCatalogItem {
  const isResearch = item.categoryId === 'research_advisory' || item.requiresResearchEthics
  return {
    slug: item.slug || item.id,
    overview:
      item.overview ||
      `${item.shortScope}. این خدمت با تعریف شفاف دامنه، تحویل مرحله‌ای و مستندسازی کامل در مرکز خدمات بایونوا اجرا می‌شود.`,
    targetAudience:
      item.targetAudience ||
      (isResearch
        ? 'دانشجویان کارشناسی ارشد، دکتری تخصصی و حرفه‌ای علوم پزشکی و پژوهشگران'
        : 'پژوهشگران، مراکز علمی، کلینیک‌ها، تیم‌های آموزشی و کسب‌وکارهای سلامت'),
    capacityStatus: item.capacityStatus || (item.status === 'paused' ? 'paused' : 'open'),
    maxActiveOrders: item.maxActiveOrders ?? 10,
    priceVersion: 1,
    publishHourlyRate: false,
    timelineStartCondition:
      item.timelineStartCondition ||
      'شمارش زمان تحویل پس از تأیید پیشنهاد قیمت، تکمیل فایل‌ها و اطلاعات پیش‌نیاز توسط مشتری و تأیید پرداخت مرحله اول آغاز می‌شود.',
    deliverables: item.deliverables || ['فایل نهایی مطابق دامنه توافق‌شده در پیشنهاد رسمی', 'گزارش کوتاه اقدامات انجام‌شده و راهنمای استفاده'],
    outputFormats: item.outputFormats || ['PDF', 'DOCX'],
    includedItems: item.includedItems || [
      'بررسی اولیه مستندات و شفاف‌سازی دامنه پیش از شروع',
      'بازبینی داخلی کیفیت پیش از تحویل به مشتری',
      'اعمال اصلاحات در چارچوب دامنه توافق‌شده'
    ],
    excludedItems: item.excludedItems || (
      isResearch
        ? [
            'تضمین پذیرش مقاله، چاپ در مجله یا نمره دانشگاهی',
            'جعل داده، منبع‌سازی، دستکاری نتایج یا فروش نام نویسندگی',
            'تغییر بنیادین موضوع یا افزایش دامنه خارج از پیشنهاد پذیرفته‌شده (نیازمند پیشنهاد تکمیلی)'
          ]
        : [
            'موارد خارج از دامنه توافق‌شده در پیشنهاد رسمی (نیازمند پیشنهاد تکمیلی)',
            'هزینه خرید اشتراک یا مجوزهای جانبی شخص ثالث مگر در صورت درج صریح در قرارداد'
          ]
    ),
    requiredInputs: item.requiredInputs || [
      'توضیح روشن هدف و دامنه مورد انتظار',
      'فایل‌های مرجع یا داده‌های اولیه (بدون اطلاعات هویتی بیماران)',
      'تاریخ هدف و محدودیت‌های قالب یا دستورالعمل'
    ],
    pricingFactors: item.pricingFactors || [
      'حجم کار (تعداد کلمات، صفحات، شکل‌ها، فرضیه‌ها یا امکانات فنی)',
      'میزان پیچیدگی تخصصی و کیفیت فایل‌های ورودی',
      'نیاز به خدمات تکمیلی یا اولویت زمان‌بندی فوری'
    ],
    revisionCount: item.revisionCount ?? 2,
    revisionScope:
      item.revisionScope ||
      'اصلاحات منطبق بر دامنه توافق‌شده در پیشنهاد قیمت؛ درخواست‌های جدید خارج از دامنه اولیه از طریق پیشنهاد تکمیلی بررسی می‌شوند.',
    rushAvailable: item.rushAvailable ?? true,
    rushMultiplier: item.rushMultiplier ?? 1.3,
    rushConditions:
      item.rushConditions || 'اجرای فوری منوط به تأیید ظرفیت کارشناس در مرحله بررسی اولیه است.',
    ownershipTerms:
      item.ownershipTerms ||
      'مالکیت خروجی نهایی پس از تسویه کامل متعلق به سفارش‌دهنده است. ابزارها و کدهای دارای مجوز اختصاصی مطابق شرایط قرارداد تحویل می‌شوند.',
    supportDuration: item.supportDuration || '۷ روز کاری پشتیبانی رفع ابهام پس از تحویل نهایی',
    ethicalNotice:
      item.ethicalNotice ||
      (isResearch
        ? 'این خدمت صرفاً در چارچوب آموزش، مشاوره، ویرایش و همکاری شفاف علمی ارائه می‌شود. مسئولیت علمی اثر و تصمیم نهایی انتشار بر عهده پژوهشگر است و تضمینی برای پذیرش یا نمره ارائه نمی‌شود.'
        : 'تمامی داده‌ها و فایل‌های مشتری محرمانه نگهداری شده و استفاده از محتوا منوط به مجوز قانونی صاحب اثر است.'),
    faqs: item.faqs || [
      {
        q: 'آیا مبلغ نمایش‌داده‌شده در فرم، هزینه قطعی نهایی است؟',
        a: 'خیر؛ مبلغ محاسبه‌شده در مرحله ثبت درخواست صرفاً «برآورد اولیه» است. پس از بررسی مستندات توسط کارشناس، پیشنهاد رسمی با مبلغ، زمان و دامنه دقیق برای تأیید شما ارسال می‌شود.'
      },
      {
        q: 'تغییر تعرفه عمومی سایت چه اثری روی سفارش من دارد؟',
        a: 'هیچ اثری ندارد؛ پس از پذیرش پیشنهاد قیمت توسط شما، مبلغ و نسخه پیشنهاد قفل می‌شود و تغییرات بعدی تعرفه عمومی روی سفارش شما اعمال نمی‌شود.'
      }
    ],
    authorizedSamples: item.authorizedSamples || [],
    relatedServiceIds: item.relatedServiceIds || [],
    updatedAt: SEED_TIMESTAMP,
    ...item
  }
}

// ---------------------------------------------------------------------------
// Complete Seed Catalog: ALL 24 Tariff Sheet Rows (Exact Toman Values) + All 7 Categories
// ---------------------------------------------------------------------------
export const INITIAL_SERVICES_CATALOG: ServiceCatalogItem[] = [
  // =========================================================================
  // 24 EXACT TARIFF SHEET ITEMS (از فایل «جدول قیمت.docx» — همگی به تومان)
  // =========================================================================

  // Row 1 — بازنویسی علمی اصیل با حفظ ارجاع (Research/Writing -> draft pending manager approval)
  buildSeedService({
    id: 'srv-ethical-rewrite',
    categoryId: 'research_advisory',
    title: 'بازنویسی علمی اصیل با حفظ ارجاع',
    shortScope: 'بازنویسی شفاف برای ارتقای بیان علمی، خوانایی و حفظ دقیق استنادها بدون وعده دور زدن سامانه‌های مشابهت‌یاب',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'unit',
    unitLabel: 'هر ۱٬۰۰۰ کلمه',
    baseVolumeLabel: '۱٬۰۰۰ کلمه',
    estimatedHoursMin: 2.5,
    estimatedHoursMax: 2.5,
    internalHourlyRateToman: 250_000,
    basePriceToman: 625_000,
    maxPriceToman: 625_000,
    estimatedDaysMin: 2,
    estimatedDaysMax: 3,
    order: 1,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    deliverables: [
      'نسخه بازنویسی‌شده با ساختار علمی شفاف و حفظ کامل ارجاعات اصلی',
      'نسخه Track Changes جهت مشاهده دقیق تغییرات انجام‌شده'
    ],
    outputFormats: ['DOCX (Clean + Track Changes)'],
    excludedItems: [
      'وعده یا تضمین دور زدن سامانه‌های تشخیص سرقت علمی یا تشخیص هوش مصنوعی',
      'تولید متن بدون منبع یا تغییر معنای یافته‌های علمی پژوهشگر'
    ],
    relatedServiceIds: ['srv-literary-editing', 'srv-reference-formatting', 'srv-journal-formatting']
  }),

  // Row 2 — ویرایش ادبی و نگارشی
  buildSeedService({
    id: 'srv-literary-editing',
    categoryId: 'translation_language',
    title: 'ویرایش ادبی و نگارشی',
    shortScope: 'اصلاح دستور زبان، انسجام جملات، علائم نگارشی و یکدست‌سازی اصطلاحات علمی متن',
    formProfile: 'translation',
    status: 'published',
    pricingModel: 'unit',
    unitLabel: 'هر ۱۰ صفحه (۲٬۵۰۰ کلمه)',
    baseVolumeLabel: '۱۰ صفحه، معادل ۲٬۵۰۰ کلمه',
    estimatedHoursMin: 2,
    estimatedHoursMax: 2,
    internalHourlyRateToman: 350_000,
    basePriceToman: 700_000,
    maxPriceToman: 700_000,
    estimatedDaysMin: 2,
    estimatedDaysMax: 3,
    order: 1,
    fromInitialTariffSheet: true,
    deliverables: [
      'فایل ویرایش‌شده نهایی با انسجام نگارشی و علمی',
      'فایل مقایسه تغییرات (Track Changes) و یادداشت‌های ویراستار'
    ],
    outputFormats: ['DOCX', 'PDF'],
    relatedServiceIds: ['srv-specialized-translation', 'srv-journal-formatting']
  }),

  // Row 3 — تحلیل SPSS یا STATA
  buildSeedService({
    id: 'srv-spss-stata',
    categoryId: 'data_statistics',
    title: 'تحلیل SPSS یا STATA',
    shortScope: 'بررسی پیش‌فرض‌ها، اجرای آزمون‌های توصیفی و استنباطی تا ۵ فرضیه، جداول و تفسیر علمی نتایج',
    formProfile: 'statistics',
    status: 'published',
    pricingModel: 'from_price',
    unitLabel: 'پروژه تا ۵ فرضیه',
    baseVolumeLabel: 'پروژه تا ۵ فرضیه',
    estimatedHoursMin: 8,
    estimatedHoursMax: 8,
    internalHourlyRateToman: 350_000,
    basePriceToman: 2_800_000,
    maxPriceToman: 2_800_000,
    estimatedDaysMin: 3,
    estimatedDaysMax: 5,
    order: 1,
    fromInitialTariffSheet: true,
    deliverables: [
      'گزارش کامل نتایج آماری همراه با جداول استاندارد و تفسیر علمی',
      'خروجی نرم‌افزار (Output) و فایل Syntax/Do-file مطابق قرارداد',
      'فهرست آزمون‌های انتخاب‌شده و نتایج بررسی پیش‌فرض‌ها'
    ],
    outputFormats: ['DOCX', 'PDF', 'SAV/DTA', 'SPS/DO Syntax'],
    requiredInputs: [
      'فایل داده بی‌نام‌شده (Excel، SPSS یا STATA بدون مشخصات هویتی بیماران)',
      'اهداف، فرضیه‌ها و فهرست متغیرها یا پرسشنامه مطالعه'
    ],
    addons: [
      {
        id: 'addon-data-cleaning',
        label: 'پاکسازی، کدگذاری و مستندسازی اولیه فایل داده',
        priceToman: 700_000
      },
      {
        id: 'addon-syntax-walkthrough',
        label: 'جلسه آنلاین ۴۵ دقیقه‌ای توضیح نتایج و آموزش خواندن خروجی',
        priceToman: 550_000
      }
    ],
    relatedServiceIds: ['srv-advanced-r-python-stats', 'srv-meta-analysis', 'srv-prism-chart-analysis']
  }),

  // Row 4 — آموزش و همراهی تدوین پروپوزال (Research -> draft)
  buildSeedService({
    id: 'srv-proposal-guidance',
    categoryId: 'research_advisory',
    title: 'آموزش و همراهی تدوین پروپوزال',
    shortScope: 'راهنمایی گام‌به‌گام بیان مسئله، مرور پیشینه، اهداف، روش‌شناسی، حجم نمونه و قالب دانشگاهی',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'پروژه (حدود ۵٬۰۰۰ کلمه)',
    baseVolumeLabel: 'حدود ۵٬۰۰۰ کلمه',
    estimatedHoursMin: 18,
    estimatedHoursMax: 18,
    internalHourlyRateToman: 350_000,
    basePriceToman: 6_300_000,
    maxPriceToman: 6_300_000,
    estimatedDaysMin: 7,
    estimatedDaysMax: 12,
    order: 2,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    deliverables: [
      'نقشه راه ساختاری، چارچوب روش تحقیق و بازبینی مرحله‌ای پیش‌نویس پروپوزال پژوهشگر',
      'بررسی فرمول حجم نمونه و تطابق با آیین‌نامه اخلاق در پژوهش'
    ],
    outputFormats: ['DOCX', 'PDF', 'فایل منابع EndNote/Zotero'],
    relatedServiceIds: ['srv-topic-feasibility', 'srv-reference-formatting', 'srv-spss-stata']
  }),

  // Row 5 — همکاری شفاف در تدوین مقالهٔ مروری یا کنفرانسی (Research -> draft)
  buildSeedService({
    id: 'srv-review-article-collab',
    categoryId: 'research_advisory',
    title: 'همکاری شفاف در تدوین مقالهٔ مروری یا کنفرانسی',
    shortScope: 'همراهی تخصصی در راهبرد جست‌وجو، ساختاردهی، بازبینی علمی و آماده‌سازی مقاله مروری با شفافیت سهم همکاران',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'پروژه (حدود ۴٬۰۰۰ کلمه)',
    baseVolumeLabel: 'حدود ۴٬۰۰۰ کلمه',
    estimatedHoursMin: 20,
    estimatedHoursMax: 20,
    internalHourlyRateToman: 450_000,
    basePriceToman: 9_000_000,
    maxPriceToman: 9_000_000,
    estimatedDaysMin: 10,
    estimatedDaysMax: 18,
    order: 3,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    deliverables: [
      'مستند راهبرد جست‌وجو و جدول غربالگری منابع',
      'بازبینی علمی، ساختاردهی بخش‌های مقاله و کنترل ارجاعات مطابق استاندارد مجله هدف'
    ],
    outputFormats: ['DOCX', 'PDF', 'RIS/ENL'],
    relatedServiceIds: ['srv-systematic-review-advisory', 'srv-journal-formatting', 'srv-reference-formatting']
  }),

  // Row 6 — همراهی استخراج مقاله از پایان‌نامهٔ خود پژوهشگر (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-to-article',
    categoryId: 'research_advisory',
    title: 'همراهی استخراج مقاله از پایان‌نامهٔ خود پژوهشگر',
    shortScope: 'آموزش و همراهی در تلخیص علمی، بازتنظیم جداول و تطبیق ساختار پایان‌نامه متعلق به سفارش‌دهنده به قالب مقاله',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'پروژه (حدود ۴٬۰۰۰ کلمه)',
    baseVolumeLabel: 'حدود ۴٬۰۰۰ کلمه',
    estimatedHoursMin: 12,
    estimatedHoursMax: 12,
    internalHourlyRateToman: 500_000,
    basePriceToman: 6_000_000,
    maxPriceToman: 6_000_000,
    estimatedDaysMin: 7,
    estimatedDaysMax: 12,
    order: 4,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    deliverables: [
      'نسخه ساختاربندی‌شده مقاله بر پایه داده‌ها و پایان‌نامه خود پژوهشگر',
      'راهنمای تنظیم نامه همراه (Cover Letter) و چک‌لیست انطباق با مجله بدون تضمین پذیرش'
    ],
    outputFormats: ['DOCX', 'PDF'],
    relatedServiceIds: ['srv-journal-formatting', 'srv-literary-editing', 'srv-prism-bundle']
  }),

  // Row 7 — قالب‌بندی و مدیریت منابع
  buildSeedService({
    id: 'srv-reference-formatting',
    categoryId: 'scientific_design',
    title: 'قالب‌بندی و مدیریت منابع',
    shortScope: 'تنظیم دقیق استنادهای درون‌متنی و فهرست منابع در EndNote، Zotero یا Mendeley مطابق سبک مجله یا دانشگاه',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'unit',
    unitLabel: 'هر ۱۰۰ رفرنس',
    baseVolumeLabel: '۱۰۰ رفرنس',
    estimatedHoursMin: 5,
    estimatedHoursMax: 5,
    internalHourlyRateToman: 300_000,
    basePriceToman: 1_500_000,
    maxPriceToman: 1_500_000,
    estimatedDaysMin: 2,
    estimatedDaysMax: 4,
    order: 8,
    fromInitialTariffSheet: true,
    deliverables: [
      'سند با استناددهی پویا و یکدست (Vancouver، APA، Harvard و غیره)',
      'فایل کتابخانه منابع (ENL / RIS / BIB)'
    ],
    outputFormats: ['DOCX', 'RIS', 'BIB', 'ENL'],
    relatedServiceIds: ['srv-journal-formatting', 'srv-literary-editing']
  }),

  // Row 8 — شکل علمی BioRender
  buildSeedService({
    id: 'srv-biorender-figure',
    categoryId: 'scientific_design',
    title: 'شکل علمی BioRender',
    shortScope: 'طراحی شکل علمی و شماتیک استاندارد برای مقاله، پایان‌نامه یا ارائه با وضوح مناسب چاپ',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'range',
    unitLabel: 'یک شکل',
    baseVolumeLabel: 'یک شکل',
    estimatedHoursMin: 2,
    estimatedHoursMax: 4,
    internalHourlyRateToman: 350_000,
    basePriceToman: 700_000,
    maxPriceToman: 1_400_000,
    estimatedDaysMin: 2,
    estimatedDaysMax: 4,
    order: 1,
    fromInitialTariffSheet: true,
    deliverables: [
      'تصویر با وضوح بالا (300 تا 600 DPI) مناسب ارسال به مجله',
      'نسخه قابل ویرایش یا لایه‌بندی‌شده مطابق شرایط ابزار و قرارداد'
    ],
    outputFormats: ['PNG (300-600 DPI)', 'TIFF', 'PDF'],
    addons: [
      {
        id: 'addon-illustrator-polish',
        label: 'تنظیم نهایی تایپوگرافی و چیدمان ژورنالی در Illustrator',
        priceToman: 300_000,
        exclusiveGroup: 'illustrator_polish'
      }
    ],
    relatedServiceIds: ['srv-signaling-pathway', 'srv-illustrator-polish', 'srv-scientific-poster']
  }),

  // Row 9 — شکل پیچیده یا مسیر سیگنالینگ
  buildSeedService({
    id: 'srv-signaling-pathway',
    categoryId: 'scientific_design',
    title: 'شکل پیچیده یا مسیر سیگنالینگ',
    shortScope: 'طراحی تخصصی مسیرهای مولکولی، مکانیسم‌های سلولی، گرافیکال ابسترکت و دیاگرام‌های چندلایه',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'range',
    unitLabel: 'یک شکل پیچیده',
    baseVolumeLabel: 'یک شکل',
    estimatedHoursMin: 5,
    estimatedHoursMax: 8,
    internalHourlyRateToman: 400_000,
    basePriceToman: 2_000_000,
    maxPriceToman: 3_200_000,
    estimatedDaysMin: 3,
    estimatedDaysMax: 6,
    order: 2,
    fromInitialTariffSheet: true,
    deliverables: [
      'طراحی کامل مسیر سیگنالینگ یا مکانیسم بر پایه مستند علمی پژوهشگر',
      'فایل نهایی چاپ و نسخه باکیفیت مناسب مجلات Q1/Q2'
    ],
    outputFormats: ['TIFF', 'PNG (600 DPI)', 'PDF', 'EPS/AI (مطابق قرارداد)'],
    relatedServiceIds: ['srv-biorender-figure', 'srv-illustrator-polish']
  }),

  // Row 10 — جدول Prism بدون تحلیل
  buildSeedService({
    id: 'srv-prism-table',
    categoryId: 'scientific_design',
    title: 'جدول Prism بدون تحلیل',
    shortScope: 'آماده‌سازی و صفحه‌آرایی استاندارد یک جدول علمی در GraphPad Prism بر پایه داده‌های آماده',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'unit',
    unitLabel: 'یک جدول',
    baseVolumeLabel: 'یک جدول',
    estimatedHoursMin: 1,
    estimatedHoursMax: 1,
    internalHourlyRateToman: 250_000,
    basePriceToman: 250_000,
    maxPriceToman: 250_000,
    estimatedDaysMin: 1,
    estimatedDaysMax: 2,
    order: 3,
    fromInitialTariffSheet: true,
    overlapGroup: 'prism_individual_items',
    deliverables: ['فایل خروجی جدول استاندارد مناسب درج در مقاله یا پایان‌نامه', 'فایل پروژه PZFX در صورت شمول قرارداد'],
    outputFormats: ['PNG/TIFF', 'PDF', 'PZFX'],
    relatedServiceIds: ['srv-prism-chart-analysis', 'srv-prism-bundle']
  }),

  // Row 11 — نمودار Prism همراه تحلیل
  buildSeedService({
    id: 'srv-prism-chart-analysis',
    categoryId: 'scientific_design',
    title: 'نمودار Prism همراه تحلیل',
    shortScope: 'اجرای آزمون آماری مرتبط و رسم یک نمودار استاندارد ژورنالی در GraphPad Prism با علامت‌گذاری معناداری',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'range',
    unitLabel: 'یک نمودار',
    baseVolumeLabel: 'یک نمودار',
    estimatedHoursMin: 1.5,
    estimatedHoursMax: 2,
    internalHourlyRateToman: 300_000,
    basePriceToman: 450_000,
    maxPriceToman: 600_000,
    estimatedDaysMin: 1,
    estimatedDaysMax: 3,
    order: 4,
    fromInitialTariffSheet: true,
    overlapGroup: 'prism_individual_items',
    deliverables: [
      'نمودار ژورنالی با وضوح چاپ به همراه نمایش دقیق خطا و P-value',
      'فایل پروژه GraphPad Prism جهت ویرایش‌های بعدی'
    ],
    outputFormats: ['TIFF (600 DPI)', 'PDF', 'PZFX'],
    relatedServiceIds: ['srv-prism-bundle', 'srv-spss-stata']
  }),

  // Row 12 — مجموعه نمودارهای مقاله (Bundle — prevents double-counting single Prism tables/charts!)
  buildSeedService({
    id: 'srv-prism-bundle',
    categoryId: 'scientific_design',
    title: 'مجموعه نمودارهای مقاله',
    shortScope: 'بسته یکپارچه طراحی ۵ تا ۸ نمودار استاندارد با هویت بصری یکسان، رنگ‌بندی علمی و چیدمان پنل‌ها',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'fixed',
    unitLabel: 'بسته ۵ تا ۸ نمودار',
    baseVolumeLabel: '۵ تا ۸ نمودار',
    estimatedHoursMin: 10,
    estimatedHoursMax: 10,
    internalHourlyRateToman: 350_000,
    basePriceToman: 3_500_000,
    maxPriceToman: 3_500_000,
    estimatedDaysMin: 4,
    estimatedDaysMax: 6,
    order: 5,
    fromInitialTariffSheet: true,
    overlapGroup: 'prism_bundle_group',
    bundleCoversIds: ['srv-prism-table', 'srv-prism-chart-analysis'],
    addons: [
      {
        id: 'addon-single-prism-chart',
        label: 'نمودار تکی Prism (مشمول بسته ۵ تا ۸ نمودار)',
        priceToman: 450_000,
        includedInServiceIds: ['srv-prism-bundle']
      },
      {
        id: 'addon-panel-layout',
        label: 'چیدمان چندپنلی (Figure A/B/C/D) و هماهنگ‌سازی فونت مجله در Illustrator',
        priceToman: 600_000,
        exclusiveGroup: 'illustrator_polish'
      }
    ],
    deliverables: [
      '۵ تا ۸ نمودار هماهنگ از نظر رنگ، فونت و ابعاد مطابق استاندارد مجله',
      'فایل‌های خروجی چاپ و فایل‌های قابل ویرایش پروژه'
    ],
    outputFormats: ['TIFF (600 DPI)', 'PDF', 'EPS', 'PZFX'],
    relatedServiceIds: ['srv-illustrator-polish', 'srv-spss-stata']
  }),

  // Row 13 — آراستگی شکل با Illustrator
  buildSeedService({
    id: 'srv-illustrator-polish',
    categoryId: 'scientific_design',
    title: 'آراستگی شکل با Illustrator',
    shortScope: 'بهبود خوانایی، ترازبندی، برچسب‌گذاری، ترکیب چند پنل و آماده‌سازی برداری شکل برای چاپ مجله',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'range',
    unitLabel: 'یک شکل',
    baseVolumeLabel: 'یک شکل',
    estimatedHoursMin: 1,
    estimatedHoursMax: 2,
    internalHourlyRateToman: 300_000,
    basePriceToman: 300_000,
    maxPriceToman: 600_000,
    estimatedDaysMin: 1,
    estimatedDaysMax: 2,
    order: 6,
    fromInitialTariffSheet: true,
    deliverables: ['فایل برداری و خروجی چاپی تراز و خوانا مطابق راهنمای مجله'],
    outputFormats: ['AI', 'EPS', 'PDF', 'TIFF (600 DPI)'],
    relatedServiceIds: ['srv-biorender-figure', 'srv-prism-bundle']
  }),

  // Row 14 — آموزش و همراهی تدوین فصل اول (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-ch1',
    categoryId: 'research_advisory',
    title: 'آموزش و همراهی تدوین فصل اول',
    shortScope: 'راهنمایی ساختار و بازبینی فصل کلیات (مقدمه، بیان مسئله، اهمیت، اهداف و فرضیه‌ها)',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'حدود ۱۵ صفحه',
    baseVolumeLabel: 'حدود ۱۵ صفحه',
    estimatedHoursMin: 10,
    estimatedHoursMax: 10,
    internalHourlyRateToman: 350_000,
    basePriceToman: 3_500_000,
    maxPriceToman: 3_500_000,
    estimatedDaysMin: 5,
    estimatedDaysMax: 8,
    order: 5,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    relatedServiceIds: ['srv-proposal-guidance', 'srv-thesis-ch2']
  }),

  // Row 15 — آموزش و همراهی تدوین فصل دوم (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-ch2',
    categoryId: 'research_advisory',
    title: 'آموزش و همراهی تدوین فصل دوم',
    shortScope: 'آموزش و همراهی در ساختاردهی مرور متون، دسته‌بندی شواهد علمی و ارجاع‌دهی مستند',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'حدود ۳۰ صفحه',
    baseVolumeLabel: 'حدود ۳۰ صفحه',
    estimatedHoursMin: 20,
    estimatedHoursMax: 20,
    internalHourlyRateToman: 350_000,
    basePriceToman: 7_000_000,
    maxPriceToman: 7_000_000,
    estimatedDaysMin: 8,
    estimatedDaysMax: 14,
    order: 6,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    relatedServiceIds: ['srv-thesis-ch1', 'srv-reference-formatting']
  }),

  // Row 16 — آموزش و همراهی تدوین فصل سوم (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-ch3',
    categoryId: 'research_advisory',
    title: 'آموزش و همراهی تدوین فصل سوم',
    shortScope: 'راهنمایی نگارش دقیق روش‌شناسی، معیارهای ورود و خروج، ابزارها، ملاحظات اخلاقی و روش تحلیل',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'حدود ۲۰ صفحه',
    baseVolumeLabel: 'حدود ۲۰ صفحه',
    estimatedHoursMin: 12,
    estimatedHoursMax: 12,
    internalHourlyRateToman: 350_000,
    basePriceToman: 4_200_000,
    maxPriceToman: 4_200_000,
    estimatedDaysMin: 5,
    estimatedDaysMax: 9,
    order: 7,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    relatedServiceIds: ['srv-thesis-ch2', 'srv-spss-stata']
  }),

  // Row 17 — همراهی گزارش یافته‌های واقعی در فصل چهارم (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-ch4',
    categoryId: 'research_advisory',
    title: 'همراهی گزارش یافته‌های واقعی در فصل چهارم',
    shortScope: 'راهنمایی گزارش استاندارد یافته‌های واقعی پژوهش، تنظیم جداول و نمودارها بدون دستکاری نتایج',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'حدود ۲۰ صفحه و نمودارها',
    baseVolumeLabel: 'حدود ۲۰ صفحه و نمودارها',
    estimatedHoursMin: 14,
    estimatedHoursMax: 14,
    internalHourlyRateToman: 350_000,
    basePriceToman: 4_900_000,
    maxPriceToman: 4_900_000,
    estimatedDaysMin: 6,
    estimatedDaysMax: 10,
    order: 8,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    relatedServiceIds: ['srv-spss-stata', 'srv-thesis-ch5']
  }),

  // Row 18 — آموزش و همراهی تدوین بحث و نتیجه‌گیری (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-ch5',
    categoryId: 'research_advisory',
    title: 'آموزش و همراهی تدوین بحث و نتیجه‌گیری',
    shortScope: 'همراهی در مقایسه منطقی یافته‌های واقعی با مطالعات پیشین، محدودیت‌ها و پیشنهادهای کاربردی',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'حدود ۱۵ صفحه',
    baseVolumeLabel: 'حدود ۱۵ صفحه',
    estimatedHoursMin: 10,
    estimatedHoursMax: 10,
    internalHourlyRateToman: 350_000,
    basePriceToman: 3_500_000,
    maxPriceToman: 3_500_000,
    estimatedDaysMin: 5,
    estimatedDaysMax: 8,
    order: 9,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    relatedServiceIds: ['srv-thesis-ch4', 'srv-ppt-msc']
  }),

  // Row 19 — همراهی تدوین یک فصل انتخابی (Research -> draft)
  buildSeedService({
    id: 'srv-thesis-custom-chapter',
    categoryId: 'research_advisory',
    title: 'همراهی تدوین یک فصل انتخابی',
    shortScope: 'آموزش، بازبینی ساختاری و همراهی تخصصی بر روی یک فصل منتخب از پایان‌نامه یا گزارش پژوهش',
    formProfile: 'research',
    status: 'draft',
    pricingModel: 'from_price',
    unitLabel: 'حدود ۲۰ صفحه',
    baseVolumeLabel: 'حدود ۲۰ صفحه',
    estimatedHoursMin: 14,
    estimatedHoursMax: 14,
    internalHourlyRateToman: 350_000,
    basePriceToman: 4_900_000,
    maxPriceToman: 4_900_000,
    estimatedDaysMin: 6,
    estimatedDaysMax: 10,
    order: 10,
    fromInitialTariffSheet: true,
    requiresResearchEthics: true,
    relatedServiceIds: ['srv-proposal-guidance', 'srv-literary-editing']
  }),

  // Row 20 — پاورپوینت دفاع ارشد
  buildSeedService({
    id: 'srv-ppt-msc',
    categoryId: 'scientific_design',
    title: 'پاورپوینت دفاع ارشد',
    shortScope: 'طراحی حرفه‌ای ۱۵ تا ۲۰ اسلاید دفاع کارشناسی ارشد با چیدمان بصری منظم، نمودار خوانا و قالب اختصاصی',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'fixed',
    unitLabel: '۱۵ تا ۲۰ اسلاید',
    baseVolumeLabel: '۱۵ تا ۲۰ اسلاید',
    estimatedHoursMin: 8,
    estimatedHoursMax: 8,
    internalHourlyRateToman: 350_000,
    basePriceToman: 2_800_000,
    maxPriceToman: 2_800_000,
    estimatedDaysMin: 3,
    estimatedDaysMax: 5,
    order: 9,
    fromInitialTariffSheet: true,
    deliverables: ['فایل قابل ویرایش PPTX با فونت استاندارد و نسخه PDF آماده نمایش'],
    outputFormats: ['PPTX', 'PDF'],
    relatedServiceIds: ['srv-ppt-phd', 'srv-ppt-conference']
  }),

  // Row 21 — پاورپوینت دفاع دکتری
  buildSeedService({
    id: 'srv-ppt-phd',
    categoryId: 'scientific_design',
    title: 'پاورپوینت دفاع دکتری',
    shortScope: 'طراحی تخصصی ۲۰ تا ۳۰ اسلاید دفاع رساله دکتری شامل دیاگرام‌های علمی، جداول خلاصه و انیمیشن‌های دقیق',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'fixed',
    unitLabel: '۲۰ تا ۳۰ اسلاید',
    baseVolumeLabel: '۲۰ تا ۳۰ اسلاید',
    estimatedHoursMin: 12,
    estimatedHoursMax: 12,
    internalHourlyRateToman: 400_000,
    basePriceToman: 4_800_000,
    maxPriceToman: 4_800_000,
    estimatedDaysMin: 4,
    estimatedDaysMax: 7,
    order: 10,
    fromInitialTariffSheet: true,
    deliverables: ['فایل قابل ویرایش PPTX + نسخه PDF + پکیج فونت‌های استاندارد'],
    outputFormats: ['PPTX', 'PDF'],
    relatedServiceIds: ['srv-ppt-msc', 'srv-biorender-figure']
  }),

  // Row 22 — پاورپوینت کنفرانس یا سمینار
  buildSeedService({
    id: 'srv-ppt-conference',
    categoryId: 'scientific_design',
    title: 'پاورپوینت کنفرانس یا سمینار',
    shortScope: 'طراحی ۱۰ تا ۱۵ اسلاید موجز و علمی برای ارائه در همایش‌ها، ژورنال کلاب و سمینارهای تخصصی',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'fixed',
    unitLabel: '۱۰ تا ۱۵ اسلاید',
    baseVolumeLabel: '۱۰ تا ۱۵ اسلاید',
    estimatedHoursMin: 6,
    estimatedHoursMax: 6,
    internalHourlyRateToman: 350_000,
    basePriceToman: 2_100_000,
    maxPriceToman: 2_100_000,
    estimatedDaysMin: 2,
    estimatedDaysMax: 4,
    order: 11,
    fromInitialTariffSheet: true,
    deliverables: ['فایل PPTX قابل ویرایش + فایل PDF آماده اجرا'],
    outputFormats: ['PPTX', 'PDF'],
    relatedServiceIds: ['srv-scientific-poster', 'srv-ppt-msc']
  }),

  // Row 23 — پوستر علمی
  buildSeedService({
    id: 'srv-scientific-poster',
    categoryId: 'scientific_design',
    title: 'پوستر علمی',
    shortScope: 'طراحی یک پوستر علمی استاندارد کنفرانسی با سلسله‌مراتب بصری روشن و خروجی آماده چاپ در ابعاد دلخواه',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'fixed',
    unitLabel: 'یک پوستر',
    baseVolumeLabel: 'یک پوستر',
    estimatedHoursMin: 6,
    estimatedHoursMax: 6,
    internalHourlyRateToman: 350_000,
    basePriceToman: 2_100_000,
    maxPriceToman: 2_100_000,
    estimatedDaysMin: 3,
    estimatedDaysMax: 5,
    order: 12,
    fromInitialTariffSheet: true,
    deliverables: ['فایل چاپی CMYK با وضوح بالا و نسخه دیجیتال قابل ارائه'],
    outputFormats: ['PDF (Print Ready)', 'PNG/TIFF', 'AI/PPTX مطابق قرارداد'],
    relatedServiceIds: ['srv-ppt-conference', 'srv-biorender-figure']
  }),

  // Row 24 — فرمت‌بندی مقاله مطابق مجله
  buildSeedService({
    id: 'srv-journal-formatting',
    categoryId: 'scientific_design',
    title: 'فرمت‌بندی مقاله مطابق مجله',
    shortScope: 'تنظیم کامل قالب مقاله، عنوان‌ها، جداول، زیرنویس شکل‌ها و ساختار استناددهی مطابق Guide for Authors مجله هدف',
    formProfile: 'design',
    status: 'published',
    pricingModel: 'from_price',
    unitLabel: 'تا ۶٬۰۰۰ کلمه',
    baseVolumeLabel: 'تا ۶٬۰۰۰ کلمه',
    estimatedHoursMin: 4,
    estimatedHoursMax: 4,
    internalHourlyRateToman: 300_000,
    basePriceToman: 1_200_000,
    maxPriceToman: 1_200_000,
    estimatedDaysMin: 2,
    estimatedDaysMax: 4,
    order: 7,
    fromInitialTariffSheet: true,
    deliverables: [
      'فایل مقاله فرمت‌بندی‌شده در Word یا LaTeX مطابق راهنمای نویسندگان مجله',
      'چک‌لیست فایل‌های لازم برای ارسال (Title Page، Highlights، Cover Letter template)'
    ],
    outputFormats: ['DOCX', 'LaTeX (.tex + PDF)'],
    relatedServiceIds: ['srv-reference-formatting', 'srv-literary-editing']
  }),

  // =========================================================================
  // ADDITIONAL SERVICES COVERING ALL 7 CATEGORIES (Quote Required — NO Fabricated Prices!)
  // =========================================================================

  // Category A — Research Advisory (Published Ethical Advisory Services)
  buildSeedService({
    id: 'srv-topic-feasibility',
    categoryId: 'research_advisory',
    title: 'مشاوره انتخاب موضوع، امکان‌سنجی و طراحی مطالعه',
    shortScope: 'جلسه مشاوره تخصصی برای تعیین سؤال پژوهش، بررسی شکاف علمی، انتخاب نوع مطالعه، نمونه‌گیری و حجم نمونه',
    formProfile: 'research',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'جلسه / بسته مشاوره',
    baseVolumeLabel: 'بر اساس مقطع و گستره طرح',
    estimatedDaysMin: 2,
    estimatedDaysMax: 5,
    order: 11,
    requiresResearchEthics: true,
    deliverables: ['صورت‌جلسه مکتوب مشاوره، ارزیابی امکان‌سنجی و چارچوب پیشنهادی روش‌شناسی و حجم نمونه'],
    outputFormats: ['PDF', 'DOCX']
  }),
  buildSeedService({
    id: 'srv-systematic-review-advisory',
    categoryId: 'research_advisory',
    title: 'مشاوره و همراهی مرور نظام‌مند، دامنه‌ای و جست‌وجوی منابع',
    shortScope: 'طراحی راهبرد جست‌وجوی پایگاه‌های معتبر (PubMed، Scopus، WoS)، مدیریت منابع و راهنمایی مراحل PRISMA',
    formProfile: 'research',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه مشاوره‌ای',
    baseVolumeLabel: 'بر اساس تعداد پایگاه‌ها و دامنه مرور',
    estimatedDaysMin: 5,
    estimatedDaysMax: 12,
    order: 12,
    requiresResearchEthics: true,
    deliverables: ['مستند کامل Search Strategy، فایل نتایج جست‌وجو و راهنمای غربالگری و ارزیابی کیفیت']
  }),
  buildSeedService({
    id: 'srv-questionnaire-validity',
    categoryId: 'research_advisory',
    title: 'طراحی پرسشنامه و مشاوره روایی و پایایی',
    shortScope: 'مشاوره طراحی فرم جمع‌آوری داده، روایی صوری/محتوایی (CVR/CVI) و آزمون پایایی ابزار',
    formProfile: 'research',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه مشاوره‌ای',
    baseVolumeLabel: 'بر اساس تعداد گویه‌ها و مراحل اعتبارسنجی',
    estimatedDaysMin: 4,
    estimatedDaysMax: 8,
    order: 13,
    requiresResearchEthics: true
  }),
  buildSeedService({
    id: 'srv-reviewer-response-journal',
    categoryId: 'research_advisory',
    title: 'مشاوره انتخاب مجله و پاسخ مستند به نظر داوران',
    shortScope: 'معرفی مجلات متناسب با موضوع (بدون تضمین پذیرش)، بررسی چک‌لیست ارسال و راهنمایی نگارش پاسخ علمی به داوران',
    formProfile: 'research',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه مشاوره‌ای',
    baseVolumeLabel: 'بر اساس تعداد کامنت‌های داوران و حوزه موضوعی',
    estimatedDaysMin: 3,
    estimatedDaysMax: 6,
    order: 14,
    requiresResearchEthics: true
  }),

  // Category B — Data & Statistics (Additional Services)
  buildSeedService({
    id: 'srv-advanced-r-python-stats',
    categoryId: 'data_statistics',
    title: 'تحلیل پیشرفته داده با R یا Python و داشبورد قابل به‌روزرسانی',
    shortScope: 'مدل‌سازی آماری پیشرفته، داده‌های تکرارشونده، رگرسیون چندمتغیره، تحلیل بقا و تحویل اسکریپت تکرارپذیر',
    formProfile: 'statistics',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه تحلیلی',
    baseVolumeLabel: 'بر اساس حجم داده و پیچیدگی مدل‌ها',
    estimatedDaysMin: 5,
    estimatedDaysMax: 12,
    order: 2,
    outputFormats: ['HTML/PDF Report', 'R / Python Script', 'CSV/XLSX']
  }),
  buildSeedService({
    id: 'srv-meta-analysis',
    categoryId: 'data_statistics',
    title: 'متاآنالیز، تحلیل کیفی و کدگذاری متون',
    shortScope: 'اجرای متاآنالیز، نمودار Forest/Funnel، بررسی ناهمگنی و سوگیری انتشار یا کدگذاری ساختاری داده‌های کیفی',
    formProfile: 'statistics',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه تحلیلی',
    baseVolumeLabel: 'بر اساس تعداد مطالعات یا مصاحبه‌ها',
    estimatedDaysMin: 5,
    estimatedDaysMax: 10,
    order: 3
  }),

  // Category C — Translation & Language
  buildSeedService({
    id: 'srv-specialized-translation',
    categoryId: 'translation_language',
    title: 'ترجمه تخصصی انگلیسی و فارسی (علمی، آموزشی و مستندات)',
    shortScope: 'ترجمه دقیق مقاله، چکیده، پروپوزال، متن آموزشی، وب‌سایت و مستندات نرم‌افزار بر اساس تعداد کلمات و تخصص',
    formProfile: 'translation',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'بر اساس تعداد کلمات و جفت زبان',
    baseVolumeLabel: 'تعیین بر اساس کلمه، تخصص و فوریت',
    estimatedDaysMin: 2,
    estimatedDaysMax: 7,
    order: 2,
    deliverables: ['فایل ترجمه نهایی یکدست از نظر اصطلاحات تخصصی', 'واژه‌نامه اصطلاحات کلیدی در صورت نیاز']
  }),
  buildSeedService({
    id: 'srv-subtitle-transcript',
    categoryId: 'translation_language',
    title: 'ترجمه زیرنویس و پیاده‌سازی صوت آموزشی (با مجوز صاحب اثر)',
    shortScope: 'تایپ، ویرایش، زمان‌بندی زیرنویس (SRT) و ترجمه محتوای صوتی و ویدیویی صرفاً با تأیید مالکیت یا مجوز محتوا',
    formProfile: 'translation',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'بر اساس دقیقه و زبان',
    baseVolumeLabel: 'بر اساس مدت فایل و کیفیت صدا',
    estimatedDaysMin: 2,
    estimatedDaysMax: 5,
    order: 3,
    outputFormats: ['SRT', 'VTT', 'DOCX']
  }),
  buildSeedService({
    id: 'srv-official-translation',
    categoryId: 'translation_language',
    title: 'ترجمه رسمی مدارک (منوط به فعال‌سازی همکار دارالترجمه رسمی)',
    shortScope: 'این خدمت تنها در صورت تکمیل قرارداد همکاری با مترجم رسمی قوه قضاییه و فرایند واقعی تحویل فعال خواهد شد',
    formProfile: 'translation',
    status: 'draft',
    capacityStatus: 'paused',
    pricingModel: 'quote_required',
    unitLabel: 'هر سند رسمی',
    baseVolumeLabel: 'در انتظار تکمیل فرایند همکاری رسمی',
    estimatedDaysMin: 5,
    estimatedDaysMax: 10,
    order: 4
  }),

  // Category E — Web & Software Engineering
  buildSeedService({
    id: 'srv-web-platform-dev',
    categoryId: 'web_software',
    title: 'طراحی و توسعه وب‌سایت و سامانه تحت وب اختصاصی',
    shortScope: 'طراحی UI/UX، فرانت‌اند، بک‌اند، API، پنل مدیریت، سامانه سفارش/دوره/آزمون و اتصال سرویس‌های مجاز پرداخت و پیامک',
    formProfile: 'web',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه (فازبندی مکتوب)',
    baseVolumeLabel: 'بر اساس تعداد صفحات، ماژول‌ها و اتصالات',
    estimatedDaysMin: 14,
    estimatedDaysMax: 45,
    order: 1,
    deliverables: [
      'طرح رابط کاربری و سند دامنه فنی تأییدشده',
      'کد منبع تمیز، استقرار روی سرور مشتری، مستندات فنی و آموزش کاربری پنل'
    ],
    outputFormats: ['کد منبع Git', 'مستندات استقرار Docker', 'راهنمای کاربری'],
    supportDuration: '۳۰ روز پشتیبانی فنی رفع اشکال پس از تحویل نهایی (قابل تمدید با قرارداد نگهداری)'
  }),
  buildSeedService({
    id: 'srv-web-seo-devops',
    categoryId: 'web_software',
    title: 'بهبود سرعت، SEO فنی، رفع اشکال و استقرار Docker روی لینوکس',
    shortScope: 'ممیزی فنی وب‌سایت، بهبود سرعت بارگذاری و دسترس‌پذیری، پیکربندی Docker، SSL، پشتیبان‌گیری و نگهداری دوره‌ای',
    formProfile: 'web',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه / قرارداد نگهداری',
    baseVolumeLabel: 'بر اساس معماری فعلی و نیازهای زیرساختی',
    estimatedDaysMin: 3,
    estimatedDaysMax: 10,
    order: 2,
    deliverables: ['گزارش فنی قبل و بعد از بهینه‌سازی', 'پیکربندی Docker/Nginx و دستورالعمل پشتیبان‌گیری و بازیابی']
  }),

  // Category F — Python, Bots & Automation
  buildSeedService({
    id: 'srv-python-data-scripts',
    categoryId: 'python_bots_automation',
    title: 'اسکریپت‌های Python برای پردازش فایل، Excel و گزارش‌سازی',
    shortScope: 'خودکارسازی پردازش داده‌های جدولی، تبدیل فرمت‌ها، تولید گزارش‌های دوره‌ای و یکپارچه‌سازی فایل‌های سازمانی',
    formProfile: 'automation',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه نرم‌افزاری',
    baseVolumeLabel: 'بر اساس پیچیدگی منطق پردازش و فرمت‌ها',
    estimatedDaysMin: 3,
    estimatedDaysMax: 10,
    order: 1,
    outputFormats: ['Python Source', 'Requirements/Docker', 'راهنمای اجرا']
  }),
  buildSeedService({
    id: 'srv-telegram-bale-bot',
    categoryId: 'python_bots_automation',
    title: 'ربات تلگرام و بله و اتوماسیون گردش کار',
    shortScope: 'ساخت ربات ثبت درخواست، پشتیبانی، اعلان، آموزش و اتصال امن به وب‌سایت و سرویس‌های مجاز',
    formProfile: 'automation',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه ربات و اتصال',
    baseVolumeLabel: 'بر اساس پلتفرم، تعداد سناریوها و میزبانی',
    estimatedDaysMin: 5,
    estimatedDaysMax: 15,
    order: 2,
    excludedItems: [
      'ارسال انبوه بدون رضایت (اسپم)، خرید دنبال‌کننده یا دور زدن محدودیت‌های پلتفرم',
      'استخراج غیرمجاز اطلاعات یا دریافت رمز عبور حساب کاربری در فرم عمومی'
    ],
    ethicalNotice:
      'تمامی ربات‌ها و اتوماسیون‌ها صرفاً از طریق API رسمی پلتفرم‌ها و با توکن و دسترسی مجاز مالک حساب پیاده‌سازی می‌شوند.'
  }),
  buildSeedService({
    id: 'srv-authorized-ai-ig-workflow',
    categoryId: 'python_bots_automation',
    title: 'دستیار جست‌وجو در اسناد، هوش مصنوعی مجاز و یکپارچه‌سازی API رسمی اینستاگرام',
    shortScope: 'طراحی دستیار دانش روی اسناد سازمانی با رعایت محرمانگی یا اتصال قابلیت‌های مجاز API رسمی اینستاگرام پس از بررسی پیش‌نیازها',
    formProfile: 'automation',
    status: 'draft',
    capacityStatus: 'limited',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه اختصاصی',
    baseVolumeLabel: 'نیازمند بررسی دقیق شرایط API و مجوز حساب',
    estimatedDaysMin: 7,
    estimatedDaysMax: 21,
    order: 3,
    excludedItems: [
      'هرگونه قابلیت خارج از API رسمی Meta/Instagram، اسپم، ارسال انبوه یا درخواست رمز عبور حساب',
      'ارسال داده‌های محرمانه یا هویتی بیماران به سرویس‌های عمومی بدون قرارداد محرمانگی'
    ]
  }),

  // Category G — Education & Corporate Services
  buildSeedService({
    id: 'srv-private-group-training',
    categoryId: 'education_corporate',
    title: 'آموزش فردی و گروهی ابزارهای آماری، پژوهشی و برنامه‌نویسی',
    shortScope: 'جلسات آموزش عملی SPSS، R، Python، BioRender، Prism، روش تحقیق و نگارش علمی متناسب با سطح شرکت‌کنندگان',
    formProfile: 'education',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'جلسه / دوره اختصاصی',
    baseVolumeLabel: 'بر اساس تعداد جلسات، سرفصل و تعداد نفرات',
    estimatedDaysMin: 2,
    estimatedDaysMax: 14,
    order: 1,
    deliverables: ['سرفصل آموزشی توافق‌شده، فایل‌های تمرینی و جزوه خلاصه جلسه']
  }),
  buildSeedService({
    id: 'srv-corporate-health-content',
    categoryId: 'education_corporate',
    title: 'طراحی محتوای آموزشی، منابع سلامت و پروژه‌های سازمانی',
    shortScope: 'تولید محتوای علمی و آموزش بیمار با بازبینی متخصص مربوط، برگزاری کارگاه سازمانی و اجرای پروژه‌های آموزشی با خروجی روشن',
    formProfile: 'education',
    status: 'published',
    pricingModel: 'quote_required',
    unitLabel: 'پروژه سازمانی',
    baseVolumeLabel: 'بر اساس دامنه، حجم محتوا و تیم بازبینی تخصصی',
    estimatedDaysMin: 7,
    estimatedDaysMax: 21,
    order: 2
  })
]

export function createInitialServicesCenterState(): ServicesCenterState {
  const validUntil = new Date()
  validUntil.setDate(validUntil.getDate() + 90)
  return {
    schemaVersion: 1,
    tariffValidUntil: validUntil.toISOString().slice(0, 10),
    tariffPolicyNote:
      'تمامی مبالغ به تومان نمایش داده می‌شوند و تا پیش از بررسی کارشناسی و ارسال پیشنهاد رسمی، «برآورد اولیه» محسوب می‌شوند.',
    categories: structuredClone(INITIAL_SERVICE_CATEGORIES),
    services: structuredClone(INITIAL_SERVICES_CATALOG),
    requests: []
  }
}
