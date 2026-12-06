import {
  archiveCategoryLabel,
  countAlbumMedia,
  getAlbumCover,
  resolveMediaCaption,
  type ArchiveAlbum,
} from '@/lib/archives'
import type { Department } from '@/lib/content'
import type { DepartmentResource } from '@/lib/departmentResources'

const BRAND_NAME = 'بایونوا | bionova'
const LEGAL_COMPANY = 'آینده‌سازان زیست‌پژوه'
const DEFAULT_SITE_ORIGIN = 'https://bionovaac.ir'
const DEFAULT_OG_IMAGE = '/favicon.svg'
export const SEO_OPTIMIZER_JSONLD_ID = 'bionova-seo-optimizer-jsonld'

export interface SeoStructuredData {
  '@context': 'https://schema.org'
  '@graph'?: Record<string, unknown>[]
  [key: string]: unknown
}

export interface SeoOptimizationPayload {
  title: string
  description: string
  canonicalPath: string
  ogType?: 'website' | 'article'
  ogImage?: string
  ogImageAlt?: string
  keywords?: string[]
  robots?: string
  updatedTime?: string
  structuredData?: SeoStructuredData | null
}

export interface DepartmentExamSeoSummary {
  id: string
  title: string
  description?: string
}

function getSiteOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return window.location.origin.replace(/\/+$/, '')
  }
  return DEFAULT_SITE_ORIGIN
}

function normalizePath(path: string): string {
  const clean = String(path || '/').split(/[?#]/)[0].trim() || '/'
  return clean.startsWith('/') ? clean : `/${clean}`
}

function clampMetaText(text: string, maxLen: number): string {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLen) return normalized
  return `${normalized.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`
}

function isSafeUrlCandidate(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//')
  return /^https?:\/\//i.test(trimmed)
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string | null) {
  if (typeof document === 'undefined') return
  const selector = `meta[${attr}="${key}"]`
  const existing = document.querySelector(selector) as HTMLMetaElement | null
  if (!content) {
    if (existing) existing.remove()
    return
  }
  const el = existing || document.createElement('meta')
  el.setAttribute(attr, key)
  el.setAttribute('content', content)
  if (!existing) document.head.appendChild(el)
}

function upsertCanonicalLink(href: string) {
  if (typeof document === 'undefined') return
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

function safeJsonLdStringify(data: Record<string, unknown>): string {
  // Prevent closing </script> tags or HTML comment injection inside JSON-LD blocks
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

function upsertStructuredDataScript(id: string, data: Record<string, unknown> | null) {
  if (typeof document === 'undefined') return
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
  script.textContent = safeJsonLdStringify(data)
}

function buildOrganizationSchema(origin: string): Record<string, unknown> {
  return {
    '@type': 'EducationalOrganization',
    '@id': `${origin}/#organization`,
    name: `بایونوا (${LEGAL_COMPANY})`,
    alternateName: 'BIONOVA',
    url: `${origin}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}${DEFAULT_OG_IMAGE}`,
    },
  }
}

function buildBreadcrumbList(
  origin: string,
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path === '/' ? `${origin}/` : `${origin}${normalizePath(item.path)}`,
    })),
  }
}

export class SEOOptimizer {
  static resolveAbsoluteUrl(pathOrUrl?: string | null): string {
    const origin = getSiteOrigin()
    const raw = String(pathOrUrl || '').trim()
    if (!raw || !isSafeUrlCandidate(raw)) {
      return `${origin}${DEFAULT_OG_IMAGE}`
    }
    if (/^https?:\/\//i.test(raw)) return raw
    return `${origin}${raw.startsWith('/') ? raw : `/${raw}`}`
  }

  static buildCanonicalUrl(path: string): string {
    const origin = getSiteOrigin()
    const cleanPath = normalizePath(path)
    return cleanPath === '/' ? `${origin}/` : `${origin}${cleanPath}`
  }

  static apply(payload: SeoOptimizationPayload): void {
    if (typeof document === 'undefined') return

    const canonicalUrl = SEOOptimizer.buildCanonicalUrl(payload.canonicalPath)
    const title = clampMetaText(payload.title, 72)
    const description = clampMetaText(payload.description, 160)
    const ogType = payload.ogType || 'website'
    const ogImageUrl = payload.ogImage
      ? SEOOptimizer.resolveAbsoluteUrl(payload.ogImage)
      : SEOOptimizer.resolveAbsoluteUrl(DEFAULT_OG_IMAGE)
    const ogImageAlt = clampMetaText(payload.ogImageAlt || title, 120)

    document.title = title
    upsertMetaTag('name', 'description', description)
    upsertMetaTag('name', 'robots', payload.robots || 'index, follow')
    upsertMetaTag(
      'name',
      'keywords',
      payload.keywords && payload.keywords.length > 0
        ? payload.keywords.map((k) => k.trim()).filter(Boolean).slice(0, 12).join(', ')
        : null
    )

    upsertMetaTag('property', 'og:title', title)
    upsertMetaTag('property', 'og:description', description)
    upsertMetaTag('property', 'og:type', ogType)
    upsertMetaTag('property', 'og:site_name', BRAND_NAME)
    upsertMetaTag('property', 'og:locale', 'fa_IR')
    upsertMetaTag('property', 'og:url', canonicalUrl)
    upsertMetaTag('property', 'og:image', ogImageUrl)
    upsertMetaTag('property', 'og:image:alt', ogImageAlt)
    upsertMetaTag('property', 'og:updated_time', payload.updatedTime || null)

    upsertMetaTag('name', 'twitter:card', 'summary_large_image')
    upsertMetaTag('name', 'twitter:title', title)
    upsertMetaTag('name', 'twitter:description', description)
    upsertMetaTag('name', 'twitter:image', ogImageUrl)
    upsertMetaTag('name', 'twitter:image:alt', ogImageAlt)

    upsertCanonicalLink(canonicalUrl)
    upsertStructuredDataScript(
      SEO_OPTIMIZER_JSONLD_ID,
      payload.structuredData ? (payload.structuredData as Record<string, unknown>) : null
    )
  }

  static clearStructuredData(): void {
    upsertStructuredDataScript(SEO_OPTIMIZER_JSONLD_ID, null)
  }

  static optimizeArchivesIndex(
    albums: ArchiveAlbum[],
    counts?: { albums: number; photos: number; videos: number }
  ): SeoOptimizationPayload {
    const origin = getSiteOrigin()
    const publishedAlbums = albums.filter((album) => album.published !== false)
    const totalAlbums = counts?.albums ?? publishedAlbums.length
    const totalPhotos =
      counts?.photos ??
      publishedAlbums.reduce((sum, album) => sum + countAlbumMedia(album).photos, 0)
    const totalVideos =
      counts?.videos ??
      publishedAlbums.reduce((sum, album) => sum + countAlbumMedia(album).videos, 0)

    const featuredAlbum = publishedAlbums.find((a) => a.featured) || publishedAlbums[0]
    const featuredCover = featuredAlbum ? getAlbumCover(featuredAlbum) : ''

    const title = `آرشیو رویدادها و گالری تصاویر | ${BRAND_NAME}`
    const description =
      totalAlbums > 0
        ? `گالری رسمی ${totalAlbums.toLocaleString('fa-IR')} رویداد، سمینار و کارگاه علمی بایونوا شامل ${totalPhotos.toLocaleString('fa-IR')} تصویر و ${totalVideos.toLocaleString('fa-IR')} ویدیوی مستند (${LEGAL_COMPANY}).`
        : `گالری تصاویر، ویدیوها و مستندات سمینارها، کارگاه‌ها و رویدادهای علمی برگزارشده توسط بایونوا (${LEGAL_COMPANY}).`

    const keywords = Array.from(
      new Set([
        'آرشیو رویدادهای بایونوا',
        'گالری تصاویر سمینارهای علمی',
        'کارگاه‌های علوم پزشکی',
        'ویدیو رویدادهای بایونوا',
        ...publishedAlbums.slice(0, 6).map((a) => a.title),
      ])
    )

    const itemListElements = publishedAlbums.slice(0, 24).map((album, idx) => {
      const cover = getAlbumCover(album)
      const albumUrl = `${origin}/archives/${encodeURIComponent(album.slug)}`
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: albumUrl,
        item: {
          '@type': 'ImageGallery',
          name: album.title,
          description: clampMetaText(
            album.description || album.subtitle || archiveCategoryLabel(album.category),
            200
          ),
          url: albumUrl,
          ...(cover ? { image: SEOOptimizer.resolveAbsoluteUrl(cover) } : {}),
          ...(album.eventDate ? { dateCreated: album.eventDate } : {}),
          ...(album.location
            ? {
                contentLocation: {
                  '@type': 'Place',
                  name: album.location,
                },
              }
            : {}),
        },
      }
    })

    const structuredData: SeoStructuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(origin),
        buildBreadcrumbList(origin, [
          { name: 'خانه', path: '/' },
          { name: 'آرشیو رویدادها و گالری تصاویر', path: '/archives' },
        ]),
        {
          '@type': 'CollectionPage',
          '@id': `${origin}/archives#collection`,
          name: 'آرشیو رویدادها و گالری تصاویر بایونوا',
          description,
          url: `${origin}/archives`,
          inLanguage: 'fa-IR',
          isPartOf: {
            '@type': 'WebSite',
            name: BRAND_NAME,
            url: `${origin}/`,
          },
          publisher: { '@id': `${origin}/#organization` },
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: publishedAlbums.length,
            itemListElement: itemListElements,
          },
        },
      ],
    }

    const payload: SeoOptimizationPayload = {
      title,
      description,
      canonicalPath: '/archives',
      ogType: 'website',
      ogImage: featuredCover || DEFAULT_OG_IMAGE,
      ogImageAlt: featuredAlbum ? `${featuredAlbum.title} — آرشیو بایونوا` : title,
      keywords,
      structuredData,
    }

    SEOOptimizer.apply(payload)
    return payload
  }

  static optimizeArchiveAlbum(album: ArchiveAlbum): SeoOptimizationPayload {
    const origin = getSiteOrigin()
    const albumPath = `/archives/${encodeURIComponent(album.slug)}`
    const albumUrl = `${origin}${albumPath}`
    const cover = getAlbumCover(album)
    const stats = countAlbumMedia(album)
    const categoryText = archiveCategoryLabel(album.category)

    const title = `${album.title} | آرشیو رویدادها | ${BRAND_NAME}`
    const fallbackDesc = [
      album.subtitle,
      `${categoryText} با ${stats.photos.toLocaleString('fa-IR')} تصویر${stats.videos > 0 ? ` و ${stats.videos.toLocaleString('fa-IR')} ویدیو` : ''}`,
      album.location ? `محل برگزاری: ${album.location}` : '',
      album.eventDate ? `تاریخ: ${album.eventDate}` : '',
    ]
      .filter(Boolean)
      .join(' — ')
    const description = clampMetaText(album.description || fallbackDesc, 160)

    const associatedMedia = (album.items || []).slice(0, 30).map((item, idx) => {
      const caption = resolveMediaCaption(item, idx, album.title)
      if (item.type === 'video') {
        return {
          '@type': 'VideoObject',
          name: caption,
          description: caption,
          contentUrl: SEOOptimizer.resolveAbsoluteUrl(item.mediaUrl),
          ...(item.posterUrl ? { thumbnailUrl: SEOOptimizer.resolveAbsoluteUrl(item.posterUrl) } : {}),
          ...(item.createdAt ? { uploadDate: item.createdAt } : {}),
          ...(item.credit ? { creator: { '@type': 'Person', name: item.credit } } : {}),
        }
      }
      return {
        '@type': 'ImageObject',
        name: caption,
        caption,
        contentUrl: SEOOptimizer.resolveAbsoluteUrl(item.mediaUrl),
        ...(item.createdAt ? { datePublished: item.createdAt } : {}),
        ...(item.credit ? { creator: { '@type': 'Person', name: item.credit } } : {}),
      }
    })

    const keywords = Array.from(
      new Set([
        album.title,
        categoryText,
        'آرشیو رویدادهای بایونوا',
        ...(album.tags || []),
        ...(album.location ? [album.location] : []),
      ])
    )

    const structuredData: SeoStructuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(origin),
        buildBreadcrumbList(origin, [
          { name: 'خانه', path: '/' },
          { name: 'آرشیو رویدادها', path: '/archives' },
          { name: album.title, path: albumPath },
        ]),
        {
          '@type': 'ImageGallery',
          '@id': `${albumUrl}#gallery`,
          name: album.title,
          headline: album.subtitle || album.title,
          description: album.description || fallbackDesc,
          url: albumUrl,
          inLanguage: 'fa-IR',
          ...(cover ? { image: SEOOptimizer.resolveAbsoluteUrl(cover) } : {}),
          ...(album.createdAt ? { datePublished: album.createdAt } : {}),
          ...(album.updatedAt ? { dateModified: album.updatedAt } : {}),
          ...(keywords.length > 0 ? { keywords: keywords.join(', ') } : {}),
          publisher: { '@id': `${origin}/#organization` },
          about: {
            '@type': 'Event',
            name: album.linkedEventTitle || album.title,
            ...(album.eventDate ? { startDate: album.eventDate } : {}),
            ...(album.location
              ? {
                  location: {
                    '@type': 'Place',
                    name: album.location,
                  },
                }
              : {}),
            organizer: { '@id': `${origin}/#organization` },
          },
          ...(associatedMedia.length > 0 ? { associatedMedia } : {}),
        },
      ],
    }

    const payload: SeoOptimizationPayload = {
      title,
      description,
      canonicalPath: albumPath,
      ogType: 'article',
      ogImage: cover || DEFAULT_OG_IMAGE,
      ogImageAlt: album.title,
      keywords,
      updatedTime: album.updatedAt || album.createdAt,
      structuredData,
    }

    SEOOptimizer.apply(payload)
    return payload
  }

  static optimizeDepartmentsIndex(
    departments: Department[],
    publishedResourcesCount = 0
  ): SeoOptimizationPayload {
    const origin = getSiteOrigin()
    const visibleDepartments = departments.filter((d) => !d.archived && d.visible !== false)

    const title = `دپارتمان‌های تخصصی و بالینی | ${BRAND_NAME}`
    const deptNames = visibleDepartments.slice(0, 4).map((d) => d.title).join('، ')
    const description =
      visibleDepartments.length > 0
        ? `آموزش تخصصی دپارتمان‌های ${deptNames} با ${publishedResourcesCount > 0 ? `${publishedResourcesCount.toLocaleString('fa-IR')} منبع بالینی، ` : ''}بانک سؤال و آزمون‌های شبیه‌ساز در بایونوا.`
        : 'آموزش تخصصی علوم پزشکی، پرستاری، داروسازی و علوم زیستی به همراه بانک سؤال و آزمون‌های تمرینی بایونوا.'

    const itemListElements = visibleDepartments.map((dept, idx) => {
      const deptUrl = `${origin}/departments/${encodeURIComponent(dept.slug)}`
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: deptUrl,
        item: {
          '@type': 'Course',
          name: `دپارتمان ${dept.title}`,
          ...(dept.titleEn ? { alternateName: dept.titleEn } : {}),
          description: clampMetaText(dept.description || `آموزش تخصصی دپارتمان ${dept.title}`, 200),
          url: deptUrl,
          inLanguage: 'fa-IR',
          provider: { '@id': `${origin}/#organization` },
        },
      }
    })

    const keywords = Array.from(
      new Set([
        'دپارتمان‌های تخصصی بایونوا',
        'آموزش بالینی علوم پزشکی',
        'بانک سؤال پرستاری و پزشکی',
        'برونر و سودارث',
        ...visibleDepartments.map((d) => d.title),
      ])
    )

    const structuredData: SeoStructuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(origin),
        buildBreadcrumbList(origin, [
          { name: 'خانه', path: '/' },
          { name: 'دپارتمان‌های تخصصی و بالینی', path: '/departments' },
        ]),
        {
          '@type': 'CollectionPage',
          '@id': `${origin}/departments#collection`,
          name: 'دپارتمان‌های تخصصی و بالینی بایونوا',
          description,
          url: `${origin}/departments`,
          inLanguage: 'fa-IR',
          isPartOf: {
            '@type': 'WebSite',
            name: BRAND_NAME,
            url: `${origin}/`,
          },
          publisher: { '@id': `${origin}/#organization` },
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: visibleDepartments.length,
            itemListElement: itemListElements,
          },
        },
      ],
    }

    const payload: SeoOptimizationPayload = {
      title,
      description,
      canonicalPath: '/departments',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: 'دپارتمان‌های تخصصی و بالینی بایونوا',
      keywords,
      structuredData,
    }

    SEOOptimizer.apply(payload)
    return payload
  }

  static optimizeDepartmentDetail(
    department: Department,
    resources: DepartmentResource[] = [],
    exams: DepartmentExamSeoSummary[] = []
  ): SeoOptimizationPayload {
    const origin = getSiteOrigin()
    const deptPath = `/departments/${encodeURIComponent(department.slug)}`
    const deptUrl = `${origin}${deptPath}`

    const title = `دپارتمان ${department.title} | ${BRAND_NAME}`
    const description = clampMetaText(
      department.description ||
        `منابع تخصصی، درسنامه‌ها، بانک سؤال و آزمون‌های تمرینی دپارتمان ${department.title} در پلتفرم علمی بایونوا (${LEGAL_COMPANY}).`,
      160
    )

    const pickResourceImage = (res: DepartmentResource): string =>
      res.attachments?.find((att) => att.image && att.fileUrl)?.fileUrl || ''

    const firstResourceImage = resources.map(pickResourceImage).find(Boolean) || ''
    const hasPartResources = resources.slice(0, 20).map((res) => {
      const resourceImage = pickResourceImage(res)
      return {
        '@type': 'LearningResource',
        name: res.title,
        description: clampMetaText(res.summary || res.subtitle || res.title, 180),
        url: `${origin}/departments/${encodeURIComponent(department.slug)}/resources/${encodeURIComponent(res.slug || res.id)}`,
        inLanguage: 'fa-IR',
        ...(resourceImage ? { image: SEOOptimizer.resolveAbsoluteUrl(resourceImage) } : {}),
        ...(res.updatedAt ? { dateModified: res.updatedAt } : {}),
        ...(res.tags && res.tags.length > 0 ? { keywords: res.tags.join(', ') } : {}),
      }
    })

    const hasPartExams = exams.slice(0, 10).map((exam) => ({
      '@type': 'Quiz',
      name: exam.title,
      ...(exam.description ? { description: clampMetaText(exam.description, 160) } : {}),
      url: `${origin}/departments/${encodeURIComponent(department.slug)}/exams/${encodeURIComponent(exam.id)}`,
      inLanguage: 'fa-IR',
    }))

    const keywords = Array.from(
      new Set([
        `دپارتمان ${department.title}`,
        department.title,
        ...(department.titleEn ? [department.titleEn] : []),
        'بانک سؤال بایونوا',
        'آموزش بالینی',
        ...resources.flatMap((r) => r.tags || []).slice(0, 6),
      ])
    )

    const structuredData: SeoStructuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(origin),
        buildBreadcrumbList(origin, [
          { name: 'خانه', path: '/' },
          { name: 'دپارتمان‌های بالینی', path: '/departments' },
          { name: `دپارتمان ${department.title}`, path: deptPath },
        ]),
        {
          '@type': 'Course',
          '@id': `${deptUrl}#department`,
          name: `دپارتمان ${department.title}`,
          ...(department.titleEn ? { alternateName: department.titleEn } : {}),
          description: department.description || description,
          url: deptUrl,
          inLanguage: 'fa-IR',
          ...(firstResourceImage
            ? { image: SEOOptimizer.resolveAbsoluteUrl(firstResourceImage) }
            : {}),
          provider: { '@id': `${origin}/#organization` },
          hasPart: [...hasPartResources, ...hasPartExams],
        },
      ],
    }

    const payload: SeoOptimizationPayload = {
      title,
      description,
      canonicalPath: deptPath,
      ogType: 'website',
      ogImage: firstResourceImage || DEFAULT_OG_IMAGE,
      ogImageAlt: `دپارتمان ${department.title} — بایونوا`,
      keywords,
      structuredData,
    }

    SEOOptimizer.apply(payload)
    return payload
  }
}
