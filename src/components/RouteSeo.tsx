import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useContent } from '@/context/ContentContext'
import { normalizeDeliveryFormat } from '@/lib/eventsV5'
import { SEOOptimizer } from '@/lib/seoOptimizer'

const BRAND_NAME = 'بایونوا | bionova'
const LEGAL_COMPANY = 'آینده‌سازان زیست‌پژوه'
const DEFAULT_DESCRIPTION =
  'بایونوا، نام تجاری شرکت آینده‌سازان زیست‌پژوه؛ آموزش سلامت، آموزش تخصصی و توانمندسازی پژوهشی'

const PRIVATE_PREFIXES = [
  '/admin',
  '/superadmin',
  '/dashboard',
  '/account',
  '/login',
  '/register',
  '/forgot-password',
  '/checkout',
  '/attendance',
  '/service-order',
  '/403',
  '/500',
  '/503',
  '/error',
]

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

function upsertJsonLd(id: string, data: Record<string, unknown> | null) {
  const existing = document.getElementById(id)
  if (!data) {
    if (existing) existing.remove()
    return
  }
  let script = existing as HTMLScriptElement | null
  if (!script) {
    script = document.createElement('script')
    script.type = 'application/ld+json'
    script.id = id
    document.head.appendChild(script)
  }
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
}

export function RouteSeo() {
  const { pathname } = useLocation()
  const { content } = useContent()

  useEffect(() => {
    const cleanPath = pathname || '/'
    const isPrivate = PRIVATE_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bionovaac.ir'
    const canonicalUrl = cleanPath === '/' ? `${origin}/` : `${origin}${cleanPath}`

    let title = BRAND_NAME
    let description = DEFAULT_DESCRIPTION
    let ogType = 'website'
    let eventJsonLd: Record<string, unknown> | null = null

    if (cleanPath === '/courses') {
      title = `دوره‌ها، کارگاه‌ها و رویدادها | ${BRAND_NAME}`
      description = 'فهرست کارگاه‌های تخصصی، وبینارهای زنده، تقویم رویدادهای علمی و آرشیو آموزشی بایونوا (شرکت آینده‌سازان زیست‌پژوه).'
    } else if (cleanPath.startsWith('/courses/') || cleanPath.startsWith('/events/')) {
      const id = cleanPath.split('/')[2]
      const course = content.courses.find((c) => String(c.id) === String(id))
      if (course) {
        title = `${course.title} | ${BRAND_NAME}`
        description = (course.description || DEFAULT_DESCRIPTION).slice(0, 160)
        ogType = 'article'

        const delivery = normalizeDeliveryFormat(course)
        const attendanceMode =
          delivery === 'online'
            ? 'https://schema.org/OnlineEventAttendanceMode'
            : delivery === 'physical'
            ? 'https://schema.org/OfflineEventAttendanceMode'
            : 'https://schema.org/MixedEventAttendanceMode'

        const eventStatus = course.cancelled
          ? 'https://schema.org/EventCancelled'
          : 'https://schema.org/EventScheduled'

        // Never expose private onlineAccessUrl in public JSON-LD
        const locationBlock: Record<string, unknown> =
          delivery === 'physical'
            ? {
                '@type': 'Place',
                name: course.physicalAddress || 'محل برگزاری رویداد بایونوا',
              }
            : {
                '@type': 'VirtualLocation',
                name: course.onlinePlatform || 'بستر آموزش آنلاین بایونوا',
              }

        eventJsonLd = {
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: course.title,
          description: course.description || DEFAULT_DESCRIPTION,
          eventAttendanceMode: attendanceMode,
          eventStatus,
          ...(course.startsAt ? { startDate: course.startsAt } : {}),
          ...(course.endsAt ? { endDate: course.endsAt } : {}),
          location: locationBlock,
          organizer: {
            '@type': 'EducationalOrganization',
            name: `بایونوا (${LEGAL_COMPANY})`,
            url: origin,
          },
          ...(course.priceAmount
            ? {
                offers: {
                  '@type': 'Offer',
                  price: course.priceAmount,
                  priceCurrency: 'IRR',
                  url: canonicalUrl,
                  availability: course.cancelled
                    ? 'https://schema.org/Discontinued'
                    : 'https://schema.org/InStock',
                },
              }
            : {}),
        }
      } else {
        title = `جزئیات رویداد | ${BRAND_NAME}`
      }
    } else if (cleanPath === '/departments/encyclopedia') {
      title = `دانشنامه بالینی | ${BRAND_NAME}`
      description = 'فهرست موضوعی مدخل‌ها و منابع تخصصی علوم پزشکی بایونوا.'
    } else if (cleanPath === '/departments/shop') {
      title = `فروشگاه پمفلت و فایل‌های آموزشی | ${BRAND_NAME}`
      description = `تهیه جزوات، کتابچه‌ها و منابع تخصصی آموزشی از بایونوا (${LEGAL_COMPANY}).`
    } else if (cleanPath === '/departments/exams' || cleanPath === '/departments/learn' || cleanPath === '/departments/timed-exam') {
      title = `آکادمی، بانک سؤال و آزمون زمان‌دار | ${BRAND_NAME}`
      description = 'شبیه‌ساز آزمون‌های بالینی و علوم پزشکی، برنامه مطالعه و مرور فاصله‌دار بایونوا.'
    } else if (cleanPath.startsWith('/departments')) {
      title = `دپارتمان‌های تخصصی و بانک سؤال | ${BRAND_NAME}`
      description = 'آموزش تخصصی علوم پزشکی، داروسازی و علوم زیستی به همراه بانک سؤال و آزمون‌های تمرینی بایونوا.'
    } else if (cleanPath === '/research-education') {
      title = `مرکز آموزش و خدمات پژوهشی | ${BRAND_NAME}`
      description = 'سامانه یکپارچه ریسرچ الرت، پادکست‌های علمی، نوانوت‌ها، کارگاه‌های تخصصی و خدمات پژوهشی بایونوا.'
    } else if (cleanPath.startsWith('/services')) {
      title = `مرکز خدمات علمی، پژوهشی و دیجیتال | ${BRAND_NAME}`
      description = `مشاهده تعرفه‌ها، برآورد هزینه، ثبت درخواست و پیگیری آنلاین خدمات پژوهشی، آماری، علمی و دیجیتال بایونوا (${LEGAL_COMPANY}).`
    } else if (cleanPath.startsWith('/research')) {
      title = `پژوهش و مقالات علمی | ${BRAND_NAME}`
      description = 'تازه‌های پژوهشی، مقالات تحلیلی و توانمندسازی تحقیقاتی در علوم زیستی و سلامت.'
    } else if (cleanPath.startsWith('/patient-education')) {
      title = `آموزش سلامت و خانواده | ${BRAND_NAME}`
      description = 'محتوای علمی و قابل فهم آموزش سلامت برای بیماران و خانواده‌ها از بایونوا.'
    } else if (cleanPath === '/podcasts') {
      title = `پادکست‌های علمی | ${BRAND_NAME}`
      description = 'گفتگوها و پادکست‌های تخصصی علوم زیستی، فناوری سلامت و پژوهش.'
    } else if (cleanPath === '/novanotes') {
      title = `نوانوت‌ها و جزوات علمی | ${BRAND_NAME}`
      description = 'جزوات، خلاصه‌نکات و راهنماهای علمی و پژوهشی بایونوا.'
    } else if (cleanPath === '/about') {
      title = `درباره بایونوا (${LEGAL_COMPANY}) | ${BRAND_NAME}`
      description = `آشنایی با مأموریت، تیم علمی و ساختار سازمانی بایونوا، نام تجاری شرکت ${LEGAL_COMPANY}.`
    } else if (cleanPath === '/archives' || cleanPath.startsWith('/archives/')) {
      title = `آرشیو رویدادها و گالری تصاویر | ${BRAND_NAME}`
      description = `گالری تصاویر، ویدیوها و خاطرات سمینارها، کارگاه‌ها و رویدادهای برگزارشده توسط بایونوا (${LEGAL_COMPANY}).`
    } else if (cleanPath === '/contact') {
      title = `تماس با ما | ${BRAND_NAME}`
      description = `راه‌های ارتباطی، مشاوره آموزشی و پشتیبانی شرکت ${LEGAL_COMPANY} (بایونوا).`
    } else if (cleanPath.startsWith('/verify-certificate')) {
      title = `استعلام و اصالت‌سنجی گواهی‌نامه | ${BRAND_NAME}`
      description = `بررسی آنلاین اصالت گواهی‌نامه‌ها و مدارک آموزشی صادرشده توسط بایونوا (${LEGAL_COMPANY}).`
    } else if (cleanPath === '/faq') {
      title = `پرسش‌های متداول | ${BRAND_NAME}`
      description = `پاسخ پرسش‌های رایج درباره ثبت‌نام، پرداخت، حضور و غیاب، آزمون‌ها و گواهی‌نامه‌های بایونوا.`
    } else if (cleanPath === '/terms') {
      title = `قوانین و مقررات استفاده | ${BRAND_NAME}`
      description = `شرایط و قوانین استفاده از خدمات آموزشی و پژوهشی بایونوا (شرکت ${LEGAL_COMPANY}).`
    } else if (cleanPath === '/privacy') {
      title = `حریم خصوصی و حفاظت از داده‌ها | ${BRAND_NAME}`
      description = `سیاست حفظ حریم خصوصی و امنیت اطلاعات کاربران در پلتفرم بایونوا (${LEGAL_COMPANY}).`
    } else if (cleanPath === '/403') {
      title = `دسترسی محدود | ${BRAND_NAME}`
    } else if (cleanPath === '/500' || cleanPath === '/error') {
      title = `خطای غیرمنتظره | ${BRAND_NAME}`
    } else if (cleanPath === '/503') {
      title = `عدم دسترسی موقت به سرور | ${BRAND_NAME}`
    } else if (cleanPath.startsWith('/admin') || cleanPath.startsWith('/superadmin')) {
      title = `پنل مدیریت | ${BRAND_NAME}`
    } else if (cleanPath === '/dashboard') {
      title = `پنل کاربری | ${BRAND_NAME}`
    }

    document.title = title
    upsertMeta('name', 'description', description)
    upsertMeta('name', 'robots', isPrivate ? 'noindex, nofollow' : 'index, follow')
    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('property', 'og:type', ogType)
    upsertMeta('property', 'og:site_name', BRAND_NAME)
    upsertMeta('property', 'og:locale', 'fa_IR')
    upsertMeta('property', 'og:url', canonicalUrl)
    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', title)
    upsertMeta('name', 'twitter:description', description)
    upsertCanonical(canonicalUrl)
    upsertJsonLd('bionova-route-jsonld', eventJsonLd)

    const isOptimizerManaged =
      cleanPath === '/archives' ||
      cleanPath.startsWith('/archives/') ||
      cleanPath === '/departments' ||
      (/^\/departments\/[^/]+$/.test(cleanPath) &&
        !['/departments/encyclopedia', '/departments/shop', '/departments/exams', '/departments/learn', '/departments/timed-exam'].includes(cleanPath))

    if (!isOptimizerManaged) {
      SEOOptimizer.clearStructuredData()
    }
  }, [pathname, content.courses])

  return null
}
