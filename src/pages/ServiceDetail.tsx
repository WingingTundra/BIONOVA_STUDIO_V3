import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  HelpCircle,
  Layers,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'
import { useBreadcrumbTitle } from '@/context/BreadcrumbContext'
import {
  PRICING_MODEL_LABELS,
  SERVICE_CAPACITY_LABELS,
  formatDeliveryWindow,
  formatServicePriceDisplay,
  formatToman,
  type ServiceCatalogItem,
  type ServiceCategory
} from '@/lib/servicesCenter'

interface ServiceDetailResponse {
  service: ServiceCatalogItem
  category: ServiceCategory | null
  tariffValidUntil: string
  tariffPolicyNote: string
  related: ServiceCatalogItem[]
}

export default function ServiceDetail() {
  const { serviceId } = useParams<{ serviceId: string }>()
  const [data, setData] = useState<ServiceDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useBreadcrumbTitle(data?.service?.title)

  useEffect(() => {
    if (!serviceId) return
    let active = true
    setLoading(true)
    apiFetch(`/api/services-center/services/${encodeURIComponent(serviceId)}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body?.error || 'خدمت موردنظر یافت نشد.')
        return body as ServiceDetailResponse
      })
      .then((payload) => {
        if (!active) return
        setData(payload)
        setError('')
      })
      .catch((err: any) => {
        if (!active) return
        setError(err?.message || 'خطا در دریافت جزئیات خدمت.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [serviceId])

  if (loading) {
    return (
      <div className="min-h-[60vh] container-x py-16 text-center text-sm text-slate-500" dir="rtl">
        در حال بارگذاری مشخصات خدمت...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-[60vh] container-x py-16 text-center space-y-4" dir="rtl">
        <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
        <h1 className="text-lg font-extrabold text-navy dark:text-white">
          {error || 'خدمت درخواستی در دسترس نیست.'}
        </h1>
        <Link to="/services">
          <Button variant="outline" className="gap-2">
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت به مرکز خدمات و تعرفه‌ها</span>
          </Button>
        </Link>
      </div>
    )
  }

  const { service, category, related, tariffValidUntil } = data
  const rushPercent = service.rushMultiplier ? Math.round((service.rushMultiplier - 1) * 100) : 30
  const authorizedSamples = (service.authorizedSamples || []).filter((s) => s.permissionConfirmed)

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20 dark:bg-slate-950" dir="rtl">
      <div className="container-x py-8 grid gap-6 lg:grid-cols-12 items-start">
        {/* Main Specification Column */}
        <main className="lg:col-span-8 space-y-6">
          {/* Header Block */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {category && (
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-bold text-slate-700 dark:text-slate-300">
                  {category.title}
                </span>
              )}
              <span className="rounded-md bg-primary/10 px-2.5 py-1 font-bold text-primary">
                {PRICING_MODEL_LABELS[service.pricingModel]}
              </span>
              <span className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold text-slate-600 dark:text-slate-300">
                {SERVICE_CAPACITY_LABELS[service.capacityStatus]}
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white leading-snug">
              {service.title}
            </h1>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-7">
              {service.overview}
            </p>

            {service.targetAudience && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 text-xs leading-6">
                <span className="font-extrabold text-navy dark:text-white block mb-1">
                  مناسب برای چه کسانی است؟
                </span>
                <span className="text-slate-600 dark:text-slate-300">{service.targetAudience}</span>
              </div>
            )}

            {service.ethicalNotice && (
              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900 p-4 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200 leading-6">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{service.ethicalNotice}</span>
              </div>
            )}
          </section>

          {/* Included vs Excluded & Deliverables */}
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                <span>خروجی‌های قابل تحویل و موارد شامل خدمت</span>
              </h2>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {service.deliverables.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 leading-6">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {service.includedItems.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">موارد شامل در دامنه پایه:</div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc ps-4">
                    {service.includedItems.map((inc, i) => (
                      <li key={i}>{inc}</li>
                    ))}
                  </ul>
                </div>
              )}
              {service.outputFormats.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="font-bold text-slate-600 dark:text-slate-400">فرمت‌های خروجی: </span>
                  <span className="font-semibold text-navy dark:text-white">
                    {service.outputFormats.join('، ')}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                <XCircle className="h-4 w-4 text-rose-500" />
                <span>موارد خارج از دامنه پایه</span>
              </h2>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {service.excludedItems.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 leading-6">
                    <span className="text-rose-500 font-bold mt-0.5">×</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Required Inputs & Pricing Factors */}
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white">
                اطلاعات و فایل‌های موردنیاز از شما
              </h2>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc ps-4 leading-6">
                {service.requiredInputs.map((inp, i) => (
                  <li key={i}>{inp}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white">
                عوامل مؤثر بر هزینه و زمان نهایی
              </h2>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc ps-4 leading-6">
                {service.pricingFactors.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Add-ons (if any) */}
          {service.addons && service.addons.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <span>خدمات تکمیلی و افزونه‌های قابل انتخاب در فرم سفارش</span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {service.addons.map((addon) => (
                  <div
                    key={addon.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{addon.label}</span>
                      <span className="font-extrabold text-navy dark:text-sky-300 tabular-nums">
                        {addon.priceToman > 0 ? `+ ${formatToman(addon.priceToman)}` : 'برآورد کارشناسی'}
                      </span>
                    </div>
                    {addon.description && (
                      <p className="text-slate-500 dark:text-slate-400 leading-5">{addon.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SLA, Revisions, Rush, IP & Support */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-primary" />
              <span>قواعد زمان‌بندی، اصلاحات، مالکیت و پشتیبانی</span>
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4">
                <dt className="font-bold text-slate-900 dark:text-white">شروع محاسبه زمان تحویل</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-300 leading-6">
                  {service.timelineStartCondition}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4">
                <dt className="font-bold text-slate-900 dark:text-white">
                  اصلاحات مجاز ({service.revisionCount.toLocaleString('fa-IR')} نوبت)
                </dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-300 leading-6">
                  {service.revisionScope}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4">
                <dt className="font-bold text-slate-900 dark:text-white">تحویل فوری</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-300 leading-6">
                  {service.rushAvailable
                    ? service.rushConditions ||
                      `در صورت آزاد بودن ظرفیت با ضریب حدود +${rushPercent.toLocaleString('fa-IR')}٪ امکان‌پذیر است (پس از تأیید کارشناس).`
                    : 'برای حفظ دقت علمی/فنی، این خدمت فقط در بازه استاندارد اجرا می‌شود.'}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4">
                <dt className="font-bold text-slate-900 dark:text-white">مالکیت فایل‌ها و پشتیبانی پس از تحویل</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-300 leading-6">
                  {service.ownershipTerms}
                  {service.supportDuration ? ` · ${service.supportDuration}` : ''}
                </dd>
              </div>
            </dl>
          </section>

          {/* Authorized Samples (Only rendered if real samples with permissionConfirmed exist) */}
          {authorizedSamples.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white">نمونه‌کارهای مجاز</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {authorizedSamples.map((sample) => (
                  <div key={sample.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-1">
                    <div className="font-bold text-navy dark:text-white">{sample.title}</div>
                    <p className="text-slate-600 dark:text-slate-400 leading-5">{sample.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* FAQs */}
          {service.faqs && service.faqs.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" />
                <span>پرسش‌های متداول این خدمت</span>
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {service.faqs.map((faq, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{faq.q}</h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-6">{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>

        {/* Sticky Summary & CTA Column */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-1 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">تعرفه پایه / بازه برآورد</div>
              <div className="text-xl font-extrabold text-navy dark:text-white tabular-nums">
                {formatServicePriceDisplay(service)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                واحد محاسبه: {service.unitLabel} ({service.baseVolumeLabel})
              </div>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>زمان تقریبی تحویل</span>
                </dt>
                <dd className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatDeliveryWindow(service.estimatedDaysMin, service.estimatedDaysMax)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">نوبت اصلاحات مجاز</dt>
                <dd className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {service.revisionCount.toLocaleString('fa-IR')} نوبت
                </dd>
              </div>
              {tariffValidUntil && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">اعتبار جدول تعرفه</dt>
                  <dd className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    تا {tariffValidUntil}
                  </dd>
                </div>
              )}
            </dl>

            <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900 p-3 text-[11px] text-amber-900 dark:text-amber-200 leading-5">
              مبلغ نمایش‌داده‌شده «برآورد اولیه» است. پس از ثبت درخواست و بررسی فایل‌ها، پیشنهاد قیمت قطعی با زمان‌بندی دقیق در پنل شما ثبت می‌شود و هیچ مبلغی پیش از تأیید شما دریافت نمی‌گردد.
            </div>

            <Link to={`/services/request/${service.id}`} className="block">
              <Button
                disabled={service.capacityStatus === 'paused'}
                className="w-full h-11 text-sm font-bold bg-navy hover:bg-navy/90 text-white dark:bg-primary dark:hover:bg-primary/90 gap-2"
              >
                <span>
                  {service.capacityStatus === 'paused'
                    ? 'پذیرش موقتاً متوقف است'
                    : 'ثبت درخواست و دریافت پیشنهاد'}
                </span>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>

            <Link to="/services" className="block text-center text-xs font-bold text-slate-600 hover:text-primary dark:text-slate-400">
              بازگشت به فهرست همه خدمات و تعرفه‌ها
            </Link>
          </div>

          {/* Related Services */}
          {related.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-extrabold text-navy dark:text-white">خدمات مرتبط در این دسته</h3>
              <ul className="space-y-2.5">
                {related.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/services/${item.id}`}
                      className="block rounded-xl border border-slate-100 dark:border-slate-800 p-3 hover:border-primary/50 transition"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatServicePriceDisplay(item)} · {formatDeliveryWindow(item.estimatedDaysMin, item.estimatedDaysMax)}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
