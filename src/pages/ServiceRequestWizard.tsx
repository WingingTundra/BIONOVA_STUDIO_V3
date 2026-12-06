import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  FileUp,
  Info,
  Lock,
  Save,
  Send,
  ShieldCheck,
  X
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import {
  PRICING_MODEL_LABELS,
  RESEARCH_DEGREES,
  RESEARCH_DISCIPLINES,
  formatDeliveryWindow,
  formatServicePriceDisplay,
  formatToman,
  type ServiceCatalogItem,
  type ServiceCategory,
  type ServiceEstimateResult
} from '@/lib/servicesCenter'

interface CatalogData {
  tariffValidUntil: string
  categories: ServiceCategory[]
  services: ServiceCatalogItem[]
}

export default function ServiceRequestWizard() {
  const { serviceId: routeServiceId } = useParams<{ serviceId?: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [catalog, setCatalog] = useState<CatalogData | null>(null)
  const [loadingCatalog, setLoadingCatalog] = useState(true)

  const [selectedServiceId, setSelectedServiceId] = useState<string>(routeServiceId || '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [desiredDeadline, setDesiredDeadline] = useState('')
  const [contactPhone, setContactPhone] = useState(user?.phone || '')
  const [contactMethod, setContactMethod] = useState<'portal' | 'phone' | 'email' | 'sms'>('portal')

  // Dynamic category-specific form state
  const [formData, setFormData] = useState<Record<string, any>>({
    quantity: 1,
    complexity: 'standard',
    urgency: 'normal',
    discipline: searchParams.get('discipline') || '',
    degreeLevel: searchParams.get('degree') || '',
    selectedAddonIds: [] as string[],
    selectedCompanionServiceIds: [] as string[]
  })

  const [ethical, setEthical] = useState({
    ownsSourceOrAuthorized: false,
    noGhostwritingOrFraud: false,
    noPatientPiiUploaded: false,
    understandsNoAcceptanceGuarantee: false
  })

  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [estimate, setEstimate] = useState<ServiceEstimateResult | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Stable idempotency key per form submission session
  const idempotencyKeyRef = useRef<string>(
    `sreq-key-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  )

  useEffect(() => {
    if (user?.phone && !contactPhone) setContactPhone(user.phone)
  }, [user?.phone])

  useEffect(() => {
    let active = true
    apiFetch('/api/services-center/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CatalogData | null) => {
        if (!active || !data) return
        setCatalog(data)
        const initialId =
          routeServiceId && data.services.some((s) => s.id === routeServiceId || s.slug === routeServiceId)
            ? data.services.find((s) => s.id === routeServiceId || s.slug === routeServiceId)!.id
            : data.services[0]?.id || ''
        setSelectedServiceId(initialId)
      })
      .catch(() => {
        toast.error('امکان دریافت فهرست خدمات وجود ندارد.')
      })
      .finally(() => {
        if (active) setLoadingCatalog(false)
      })
    return () => {
      active = false
    }
  }, [routeServiceId])

  const services = catalog?.services || []
  const categories = catalog?.categories || []
  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  )

  const companionCandidates = useMemo(() => {
    if (!selectedService) return []
    return services.filter(
      (s) =>
        s.id !== selectedService.id &&
        (s.categoryId === selectedService.categoryId ||
          (selectedService.relatedServiceIds || []).includes(s.id))
    )
  }, [services, selectedService])

  // Server-backed live estimate (debounced)
  useEffect(() => {
    if (!selectedService) {
      setEstimate(null)
      return
    }
    const timer = setTimeout(() => {
      setEstimating(true)
      apiFetch('/api/services-center/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: selectedService.id,
          quantity: Number(formData.quantity) || 1,
          complexity: formData.complexity || 'standard',
          urgency: formData.urgency || 'normal',
          selectedAddonIds: formData.selectedAddonIds || [],
          selectedCompanionServiceIds: formData.selectedCompanionServiceIds || [],
          wordCount: Number(formData.wordCount) || undefined,
          pageCount: Number(formData.pageCount) || undefined,
          figureCount: Number(formData.figureCount) || undefined,
          slideCount: Number(formData.slideCount) || undefined,
          hypothesisCount: Number(formData.hypothesisCount) || undefined,
          discipline: formData.discipline || undefined,
          degreeLevel: formData.degreeLevel || undefined
        })
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.estimate) setEstimate(data.estimate)
        })
        .catch(() => {})
        .finally(() => setEstimating(false))
    }, 240)

    return () => clearTimeout(timer)
  }, [
    selectedService?.id,
    formData.quantity,
    formData.complexity,
    formData.urgency,
    formData.wordCount,
    formData.pageCount,
    formData.figureCount,
    formData.slideCount,
    formData.hypothesisCount,
    JSON.stringify(formData.selectedAddonIds || []),
    JSON.stringify(formData.selectedCompanionServiceIds || [])
  ])

  const updateField = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
  }

  const toggleListValue = (key: 'selectedAddonIds' | 'selectedCompanionServiceIds', id: string) => {
    setFormData((prev) => {
      const current: string[] = Array.isArray(prev[key]) ? prev[key] : []
      const exists = current.includes(id)
      return {
        ...prev,
        [key]: exists ? current.filter((x) => x !== id) : [...current, id]
      }
    })
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || [])
    if (!picked.length) return
    const valid: File[] = []
    for (const file of picked) {
      if (file.size > 25 * 1024 * 1024) {
        toast.error(`فایل «${file.name}» از سقف مجاز ۲۵ مگابایت بزرگ‌تر است.`)
        continue
      }
      valid.push(file)
    }
    setPendingFiles((prev) => [...prev, ...valid].slice(0, 10))
    e.target.value = ''
  }

  const uploadAttachedFiles = async (requestId: string) => {
    for (const file of pendingFiles) {
      const buf = await file.arrayBuffer()
      const res = await apiFetch(`/api/services-center/requests/${encodeURIComponent(requestId)}/files`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-file-name': encodeURIComponent(file.name),
          'x-file-purpose': 'brief'
        },
        body: buf
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        toast.warning(`فایل «${file.name}» بارگذاری نشد: ${errBody?.error || 'خطا'}`)
      }
    }
  }

  const handleSubmit = async (saveAsDraft: boolean) => {
    if (!user) {
      toast.error('برای ثبت درخواست و پیگیری پرونده ابتدا وارد حساب کاربری شوید.')
      navigate('/login')
      return
    }
    if (!selectedService) {
      toast.error('لطفاً یک خدمت انتخاب کنید.')
      return
    }
    if (!saveAsDraft) {
      if (title.trim().length < 4) {
        toast.error('لطفاً عنوان روشن و حداقل ۴ کاراکتری برای درخواست وارد کنید.')
        return
      }
      if (description.trim().length < 15) {
        toast.error('لطفاً شرح دامنه و نیاز پروژه را با جزئیات کافی (حداقل ۱۵ کاراکتر) بنویسید.')
        return
      }
      if (!ethical.ownsSourceOrAuthorized || !ethical.noGhostwritingOrFraud || !ethical.noPatientPiiUploaded) {
        toast.error('تأیید تعهدات اخلاقی و محرمانگی داده‌ها الزامی است.')
        return
      }
      if (selectedService.requiresResearchEthics && !ethical.understandsNoAcceptanceGuarantee) {
        toast.error('تأیید آگاهی از نبود تضمین چاپ/نمره برای خدمات پژوهشی الزامی است.')
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await apiFetch('/api/services-center/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: selectedService.id,
          idempotencyKey: idempotencyKeyRef.current,
          saveAsDraft,
          title: title.trim() || selectedService.title,
          description: description.trim(),
          desiredDeadline: desiredDeadline.trim(),
          contactPhone: contactPhone.trim(),
          contactMethod,
          formData,
          ethicalConfirmations: ethical
        })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.error || 'ثبت درخواست ناموفق بود.')
      }

      const created = body.request
      if (created?.id && pendingFiles.length > 0) {
        await uploadAttachedFiles(created.id)
      }

      toast.success(
        saveAsDraft
          ? `پیش‌نویس با کد ${created.trackingCode} ذخیره شد.`
          : `درخواست شما با کد رهگیری ${created.trackingCode} ثبت شد.`
      )
      navigate(`/services/track/${created.id}`)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت درخواست.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950" dir="rtl">
      {/* Quick Back & Track Bar */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="container-x py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link to="/services" className="inline-flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300 hover:text-primary transition">
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت به مرکز خدمات و جدول تعرفه‌ها</span>
          </Link>
          <Link to="/services/track" className="font-bold text-primary hover:underline">
            پیگیری درخواست‌های قبلی
          </Link>
        </div>
      </div>

      <div className="container-x py-8">
        {!user && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                می‌توانید همین حالا برآورد اولیه را محاسبه کنید؛ برای ثبت نهایی پرونده، بارگذاری فایل‌های خصوصی و دریافت پیشنهاد رسمی ورود به حساب کاربری لازم است.
              </span>
            </div>
            <Link to="/login">
              <Button size="sm" variant="outline" className="h-8 text-xs font-bold">
                ورود / ایجاد حساب کاربری
              </Button>
            </Link>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Main Form */}
          <div className="lg:col-span-8 space-y-6">
            {/* Step 1: Service Selection */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg font-extrabold text-navy dark:text-white">
                  ۱. انتخاب خدمت اصلی و مشخصات درخواست
                </h1>
                {selectedService && (
                  <Link
                    to={`/services/${selectedService.id}`}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    مشاهده صفحه مشخصات خدمت
                  </Link>
                )}
              </div>

              {loadingCatalog ? (
                <p className="text-xs text-slate-500">در حال بارگذاری خدمات...</p>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="service-select" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      خدمت مورد نظر
                    </label>
                    <select
                      id="service-select"
                      value={selectedServiceId}
                      onChange={(e) => {
                        setSelectedServiceId(e.target.value)
                        setFormData((prev) => ({
                          ...prev,
                          selectedAddonIds: [],
                          selectedCompanionServiceIds: []
                        }))
                      }}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {categories.map((cat) => {
                        const catServices = services.filter((s) => s.categoryId === cat.id)
                        if (!catServices.length) return null
                        return (
                          <optgroup key={cat.id} label={cat.title}>
                            {catServices.map((srv) => (
                              <option key={srv.id} value={srv.id}>
                                {srv.title} — {formatServicePriceDisplay(srv)}
                              </option>
                            ))}
                          </optgroup>
                        )
                      })}
                    </select>
                  </div>

                  {selectedService && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-navy dark:text-white">{selectedService.shortScope}</span>
                        <span className="text-[11px] font-semibold text-primary">
                          {PRICING_MODEL_LABELS[selectedService.pricingModel]}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400">
                        واحد پایه: {selectedService.unitLabel} ({selectedService.baseVolumeLabel}) · زمان تقریبی:{' '}
                        {formatDeliveryWindow(selectedService.estimatedDaysMin, selectedService.estimatedDaysMax)}
                      </p>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="req-title" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        عنوان کوتاه پروژه یا درخواست *
                      </label>
                      <input
                        id="req-title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="مثلاً: تحلیل آماری SPSS پایان‌نامه پرستاری با ۳ فرضیه اصلی"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="req-desc" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        شرح دقیق دامنه، اهداف و خروجی مورد انتظار *
                      </label>
                      <textarea
                        id="req-desc"
                        rows={4}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="لطفاً وضعیت فعلی پروژه، ابزار یا قالب موردنیاز و نکات کلیدی را بنویسید. اطلاعات هویتی بیماران یا رمز عبور حساب‌ها را اینجا وارد نکنید."
                        className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 leading-6 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Step 2: Dynamic Category-Specific Parameters */}
            {selectedService && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-extrabold text-navy dark:text-white">
                  ۲. جزئیات تخصصی بر اساس نوع خدمت
                </h2>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      تعداد / حجم ({selectedService.unitLabel})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={formData.quantity ?? 1}
                      onChange={(e) => updateField('quantity', Math.max(1, Number(e.target.value) || 1))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      سطح پیچیدگی
                    </label>
                    <select
                      value={formData.complexity || 'standard'}
                      onChange={(e) => updateField('complexity', e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="standard">استاندارد</option>
                      <option value="advanced">پیشرفته (+۲۰٪ برآورد)</option>
                      <option value="complex">پیچیده / چندلایه (+۴۰٪ برآورد)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      فوریت اجرا
                    </label>
                    <select
                      value={formData.urgency || 'normal'}
                      onChange={(e) => updateField('urgency', e.target.value)}
                      disabled={!selectedService.rushAvailable}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="normal">بازه زمانی استاندارد</option>
                      {selectedService.rushAvailable && (
                        <option value="urgent">تحویل فوری (در صورت ظرفیت آزاد)</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Profile: Research */}
                {selectedService.formProfile === 'research' && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">رشته علمی</label>
                      <select
                        value={formData.discipline || ''}
                        onChange={(e) => updateField('discipline', e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="">انتخاب رشته...</option>
                        {RESEARCH_DISCIPLINES.map((d) => (
                          <option key={d.id} value={d.id}>{d.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">مقطع / جایگاه</label>
                      <select
                        value={formData.degreeLevel || ''}
                        onChange={(e) => updateField('degreeLevel', e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="">انتخاب مقطع...</option>
                        {RESEARCH_DEGREES.map((d) => (
                          <option key={d.id} value={d.id}>{d.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">مرحله فعلی پژوهش</label>
                      <select
                        value={formData.researchStage || ''}
                        onChange={(e) => updateField('researchStage', e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="">انتخاب کنید...</option>
                        <option value="ideation">ایده‌پردازی و تعریف سؤال پژوهش</option>
                        <option value="proposal">طراحی پروپوزال و روش‌شناسی</option>
                        <option value="data_ready">داده‌ها گردآوری و بی‌نام‌سازی شده‌اند</option>
                        <option value="draft_ready">پیش‌نویس اولیه آماده بازبینی/ویرایش است</option>
                        <option value="revision">پاسخ به داوری مجله یا اصلاح پس از دفاع</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">وضعیت کد اخلاق / مالکیت داده</label>
                      <input
                        type="text"
                        value={formData.ethicsStatus || ''}
                        onChange={(e) => updateField('ethicsStatus', e.target.value)}
                        placeholder="مثلاً: مطالعه مروری / دارای کد اخلاق دانشگاهی"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Profile: Statistics */}
                {selectedService.formProfile === 'statistics' && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">نوع مطالعه</label>
                      <input
                        type="text"
                        value={formData.studyType || ''}
                        onChange={(e) => updateField('studyType', e.target.value)}
                        placeholder="مثلاً: کارآزمایی بالینی، هم‌گروهی، مقطعی"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">حجم نمونه تقریبی</label>
                      <input
                        type="number"
                        min={1}
                        value={formData.sampleSize || ''}
                        onChange={(e) => updateField('sampleSize', Number(e.target.value) || '')}
                        placeholder="مثلاً: ۱۲۰"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تعداد فرضیه‌ها یا متغیرهای کلیدی</label>
                      <input
                        type="number"
                        min={1}
                        value={formData.hypothesisCount || ''}
                        onChange={(e) => updateField('hypothesisCount', Number(e.target.value) || '')}
                        placeholder="مثلاً: ۴"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">نرم‌افزار مدنظر</label>
                      <input
                        type="text"
                        value={formData.preferredTool || ''}
                        onChange={(e) => updateField('preferredTool', e.target.value)}
                        placeholder="SPSS / GraphPad Prism / R / Stata"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Profile: Translation */}
                {selectedService.formProfile === 'translation' && (
                  <div className="grid gap-4 sm:grid-cols-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">جفت زبان</label>
                      <select
                        value={formData.languagePair || 'fa_to_en'}
                        onChange={(e) => updateField('languagePair', e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="fa_to_en">فارسی به انگلیسی</option>
                        <option value="en_to_fa">انگلیسی به فارسی</option>
                        <option value="en_editing">ویرایش تخصصی انگلیسی</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تعداد کلمات تقریبی</label>
                      <input
                        type="number"
                        min={100}
                        step={100}
                        value={formData.wordCount || ''}
                        onChange={(e) => updateField('wordCount', Number(e.target.value) || '')}
                        placeholder="مثلاً: ۳۵۰۰"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">حوزه تخصصی متن</label>
                      <input
                        type="text"
                        value={formData.subjectField || ''}
                        onChange={(e) => updateField('subjectField', e.target.value)}
                        placeholder="مثلاً: ایمونولوژی / پرستاری ویژه"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Profile: Design */}
                {selectedService.formProfile === 'design' && (
                  <div className="grid gap-4 sm:grid-cols-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تعداد نمودار / تصویر</label>
                      <input
                        type="number"
                        min={1}
                        value={formData.figureCount || ''}
                        onChange={(e) => updateField('figureCount', Number(e.target.value) || '')}
                        placeholder="مثلاً: ۵"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تعداد اسلاید / صفحه</label>
                      <input
                        type="number"
                        min={1}
                        value={formData.slideCount || ''}
                        onChange={(e) => updateField('slideCount', Number(e.target.value) || '')}
                        placeholder="مثلاً: ۲۰"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">فرمت خروجی مدنظر</label>
                      <input
                        type="text"
                        value={formData.desiredFormat || ''}
                        onChange={(e) => updateField('desiredFormat', e.target.value)}
                        placeholder="TIFF 300dpi / PDF / PPTX"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Profile: Web */}
                {selectedService.formProfile === 'web' && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">نوع سامانه / وب‌سایت</label>
                      <select
                        value={formData.siteType || ''}
                        onChange={(e) => updateField('siteType', e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="">انتخاب کنید...</option>
                        <option value="academic_personal">وب‌سایت علمی / رزومه استاد یا پژوهشگر</option>
                        <option value="clinic_company">وب‌سایت شرکتی / کلینیک / مرکز آموزشی</option>
                        <option value="ecommerce">فروشگاه فایل یا محصول</option>
                        <option value="web_app">اپلیکیشن تحت وب و پنل اختصاصی</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تعداد صفحات تقریبی</label>
                      <input
                        type="number"
                        min={1}
                        value={formData.pageCount || ''}
                        onChange={(e) => updateField('pageCount', Number(e.target.value) || '')}
                        placeholder="مثلاً: ۸"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        قابلیت‌ها، اتصالات و وضعیت دامنه/هاست
                      </label>
                      <input
                        type="text"
                        value={formData.webIntegrations || ''}
                        onChange={(e) => updateField('webIntegrations', e.target.value)}
                        placeholder="مثلاً: فرم تماس، پنل مدیریت، اتصال درگاه پرداخت، دامنه .ir خریداری شده"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Profile: Automation (Strict No-Password / Official API Rule) */}
                {selectedService.formProfile === 'automation' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        اتوماسیون‌ها صرفاً از طریق API رسمی و با مالکیت و رضایت قانونی اجرا می‌شوند. هرگز رمز عبور، توکن خصوصی یا کلید دسترسی حساب‌های خود را در این فرم وارد نکنید.
                      </span>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">پلتفرم / محیط اجرا</label>
                        <input
                          type="text"
                          value={formData.automationPlatform || ''}
                          onChange={(e) => updateField('automationPlatform', e.target.value)}
                          placeholder="مثلاً: Telegram Bot API / Python / Meta Official API"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">وضعیت سرور و مالکیت API</label>
                        <input
                          type="text"
                          value={formData.hostingStatus || ''}
                          onChange={(e) => updateField('hostingStatus', e.target.value)}
                          placeholder="مثلاً: دارای حساب رسمی کسب‌وکار و سرور لینوکس"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Profile: Education / Corporate */}
                {selectedService.formProfile === 'education' && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">نوع آموزش</label>
                      <select
                        value={formData.trainingMode || 'individual'}
                        onChange={(e) => updateField('trainingMode', e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="individual">آموزش خصوصی یک‌به‌یک</option>
                        <option value="team">کارگاه گروهی / انجمن علمی</option>
                        <option value="organization">دوره سازمانی / بیمارستانی</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تعداد شرکت‌کنندگان / جلسات پیشنهادی</label>
                      <input
                        type="text"
                        value={formData.audienceDetails || ''}
                        onChange={(e) => updateField('audienceDetails', e.target.value)}
                        placeholder="مثلاً: ۲۰ دانشجو، ۳ جلسه ۲ ساعته"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Add-ons */}
                {selectedService.addons && selectedService.addons.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      افزونه‌های اختیاری برای این خدمت
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {selectedService.addons.map((addon) => {
                        const checked = (formData.selectedAddonIds || []).includes(addon.id)
                        return (
                          <label
                            key={addon.id}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs cursor-pointer transition ${
                              checked
                                ? 'border-primary bg-primary/5 dark:bg-primary/10'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleListValue('selectedAddonIds', addon.id)}
                              className="mt-0.5 rounded border-slate-300"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-slate-900 dark:text-white">{addon.label}</div>
                              <div className="text-[11px] text-primary font-bold tabular-nums mt-0.5">
                                {addon.priceToman > 0 ? `+ ${formatToman(addon.priceToman)}` : 'برآورد کارشناسی'}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Companion Services (with server overlap detection) */}
                {companionCandidates.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      افزودن خدمت مکمل در همین پرونده (هم‌پوشانی‌ها خودکار بررسی و حذف می‌شوند)
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {companionCandidates.slice(0, 6).map((comp) => {
                        const checked = (formData.selectedCompanionServiceIds || []).includes(comp.id)
                        return (
                          <label
                            key={comp.id}
                            className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs cursor-pointer transition ${
                              checked
                                ? 'border-primary bg-primary/5 dark:bg-primary/10'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleListValue('selectedCompanionServiceIds', comp.id)}
                              className="mt-0.5 rounded border-slate-300"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">{comp.title}</div>
                              <div className="text-[11px] text-slate-500 tabular-nums">
                                {formatServicePriceDisplay(comp)}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Step 3: Deadline, Contact, Private Files & Ethics */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-extrabold text-navy dark:text-white">
                ۳. زمان‌بندی، فایل‌های پیوست و تأیید تعهدات اخلاقی
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    موعد پیشنهادی شما (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={desiredDeadline}
                    onChange={(e) => setDesiredDeadline(e.target.value)}
                    placeholder="مثلاً: ۱۵ دی ۱۴۰۵"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    شماره تماس هماهنگی
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="0912xxxxxxx"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-left tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    روش ترجیحی ارتباط
                  </label>
                  <select
                    value={contactMethod}
                    onChange={(e) => setContactMethod(e.target.value as any)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="portal">پنل پیگیری بایونوا (پیشنهادی)</option>
                    <option value="phone">تماس تلفنی</option>
                    <option value="email">ایمیل</option>
                    <option value="sms">پیامک</option>
                  </select>
                </div>
              </div>

              {/* Private File Attachments */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  فایل‌های پیوست خصوصی (اختیاری — ذخیره امن خارج از دسترس عمومی، حداکثر ۲۵ مگابایت برای هر فایل)
                </label>
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 bg-slate-50/70 dark:bg-slate-950/50">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-primary hover:underline">
                    <FileUp className="h-4 w-4" />
                    <span>انتخاب فایل‌های PDF، Word، Excel، CSV، ZIP یا تصویر</span>
                    <input
                      type="file"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                      accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.zip,.png,.jpg,.jpeg,.webp,.csv,.txt,.json,.ris,.bib,.sav,.dta,.pzfx,.r,.py"
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-slate-500">
                    توجه: پیش از بارگذاری فایل‌های پژوهشی، نام و کد ملی یا هرگونه شناسه هویتی بیماران را حذف نمایید.
                  </p>
                  {pendingFiles.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {pendingFiles.map((f, idx) => (
                        <li
                          key={`${f.name}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {f.name} ({Math.max(1, Math.round(f.size / 1024)).toLocaleString('fa-IR')} KB)
                          </span>
                          <button
                            type="button"
                            onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="حذف فایل"
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Mandatory Ethical Checkboxes */}
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>تعهدات اخلاقی و فنی الزامی پیش از ثبت نهایی</span>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer leading-5">
                  <input
                    type="checkbox"
                    checked={ethical.ownsSourceOrAuthorized}
                    onChange={(e) => setEthical((p) => ({ ...p, ownsSourceOrAuthorized: e.target.checked }))}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>تأیید می‌کنم مالک قانونی فایل‌ها و داده‌های ارسالی هستم یا مجوز معتبر استفاده از آن‌ها را دارم.</span>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer leading-5">
                  <input
                    type="checkbox"
                    checked={ethical.noGhostwritingOrFraud}
                    onChange={(e) => setEthical((p) => ({ ...p, noGhostwritingOrFraud: e.target.checked }))}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    آگاهم که بایونوا خدماتی مانند نگارش نیابتی بدون مشارکت پژوهشگر، جعل داده، خرید جایگاه نویسندگی، دور زدن سامانه‌های مشابهت‌یاب یا ارسال پیامک/پیام انبوه بدون رضایت ارائه نمی‌دهد.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer leading-5">
                  <input
                    type="checkbox"
                    checked={ethical.noPatientPiiUploaded}
                    onChange={(e) => setEthical((p) => ({ ...p, noPatientPiiUploaded: e.target.checked }))}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>تأیید می‌کنم فایل‌ها و توضیحات ارسالی فاقد اطلاعات هویتی بیماران و رمزهای عبور خصوصی است.</span>
                </label>

                {selectedService?.requiresResearchEthics && (
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer leading-5">
                    <input
                      type="checkbox"
                      checked={ethical.understandsNoAcceptanceGuarantee}
                      onChange={(e) =>
                        setEthical((p) => ({ ...p, understandsNoAcceptanceGuarantee: e.target.checked }))
                      }
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>
                      آگاهم که تعهد بایونوا بر کیفیت علمی، زمان‌بندی و اصلاحات توافق‌شده است و هیچ تضمینی برای پذیرش مجله، نمره یا نتیجه آماری معنادار ارائه نمی‌شود.
                    </span>
                  </label>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void handleSubmit(true)}
                  className="h-11 gap-2 text-xs font-bold"
                >
                  <Save className="h-4 w-4" />
                  <span>ذخیره به‌عنوان پیش‌نویس</span>
                </Button>
                <Button
                  type="button"
                  disabled={submitting || !selectedService}
                  onClick={() => void handleSubmit(false)}
                  className="h-11 px-6 gap-2 text-sm font-bold bg-navy hover:bg-navy/90 text-white dark:bg-primary dark:hover:bg-primary/90"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'در حال ثبت درخواست...' : 'ثبت نهایی درخواست و دریافت پیشنهاد'}</span>
                </Button>
              </div>
            </section>
          </div>

          {/* Sticky Server-Computed Estimate Panel */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-primary" />
                  <span>برآوردگر هوشمند (سرور)</span>
                </h2>
                {estimating && <span className="text-[11px] text-slate-400">در حال محاسبه...</span>}
              </div>

              {!estimate ? (
                <p className="text-xs text-slate-500">خدمتی را انتخاب کنید تا برآورد اولیه محاسبه شود.</p>
              ) : (
                <>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {estimate.requiresExpertQuote ? 'وضعیت قیمت‌گذاری' : 'برآورد اولیه بازه هزینه'}
                    </div>
                    <div className="text-lg font-extrabold text-navy dark:text-white tabular-nums">
                      {estimate.requiresExpertQuote || estimate.estimatedMinToman === null
                        ? 'نیازمند برآورد کارشناسی'
                        : estimate.estimatedMinToman === estimate.estimatedMaxToman
                          ? formatToman(estimate.estimatedMinToman)
                          : `${estimate.estimatedMinToman.toLocaleString('fa-IR')} تا ${(estimate.estimatedMaxToman || estimate.estimatedMinToman).toLocaleString('fa-IR')} تومان`}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums pt-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        زمان تقریبی: {formatDeliveryWindow(estimate.estimatedDaysMin, estimate.estimatedDaysMax)}
                      </span>
                    </div>
                  </div>

                  {estimate.reasonIfQuoteRequired && (
                    <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-3 text-[11px] text-blue-900 dark:text-blue-200 leading-5 flex items-start gap-2">
                      <Info className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{estimate.reasonIfQuoteRequired}</span>
                    </div>
                  )}

                  {/* Overlap Prevention Notices */}
                  {estimate.overlapNotices.length > 0 && (
                    <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 space-y-1.5 text-[11px] text-emerald-900 dark:text-emerald-200">
                      <div className="font-extrabold flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>جلوگیری از محاسبه تکراری</span>
                      </div>
                      {estimate.overlapNotices.map((notice, idx) => (
                        <p key={idx} className="leading-5">{notice}</p>
                      ))}
                    </div>
                  )}

                  {/* Itemized Breakdown */}
                  {estimate.breakdown.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">ریز اقلام برآورد:</div>
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {estimate.breakdown.map((line, i) => (
                          <li key={`${line.code}-${i}`} className="py-2 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">{line.label}</div>
                              {line.note && <div className="text-[11px] text-slate-500">{line.note}</div>}
                            </div>
                            <div className="shrink-0 font-bold text-navy dark:text-sky-300 tabular-nums text-left">
                              {line.minToman === 0 && line.maxToman === 0
                                ? 'برآورد کارشناسی'
                                : line.minToman === line.maxToman
                                  ? formatToman(line.minToman)
                                  : `${line.minToman.toLocaleString('fa-IR')}–${line.maxToman.toLocaleString('fa-IR')} ت`}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Assumptions */}
                  {estimate.assumptions.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <div className="font-bold text-slate-700 dark:text-slate-300">پیش‌فرض‌های محاسبه:</div>
                      <ul className="list-disc ps-4 space-y-1 leading-5">
                        {estimate.assumptions.map((a, idx) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-[11px] text-slate-600 dark:text-slate-400 leading-5">
                    این عدد <strong>برآورد اولیه</strong> است. قیمت قطعی و زمان دقیق پس از بررسی کارشناسی فایل‌ها در قالب پیشنهاد رسمی ارسال می‌شود و با تأیید شما قفل خواهد شد.
                  </div>
                </>
              )}
            </div>

            <Link
              to="/services"
              className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-600 hover:text-primary dark:text-slate-400"
            >
              <span>بازگشت به جدول تعرفه‌های مرکز خدمات</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </aside>
        </div>
      </div>
    </div>
  )
}
