import { apiFetch } from '@/lib/api'
import { site } from '@/data/site'
import { notes } from '@/data/novanotes'
import { courses } from '@/data/courses'

import { INITIAL_DEPARTMENT_RESOURCES, type DepartmentResource } from '@/lib/departmentResources'

export type Department = {
  id: string
  title: string
  titleEn?: string
  slug: string
  description: string
  image?: string
  icon?: string
  visible?: boolean
  archived?: boolean
  order?: number
  systemCount?: number
  resourceCount?: number
}
import type {TeamMember} from './team'
export type {TeamMember} from './team'
export type ManagedMedia = {
  durationMinutes?: number
  presenter?: string
  coverUrl?: string
  episodeNumber?: number
  id: string
  type: 'podcast' | 'news'
  title: string
  description: string
  fileName: string
  fileSize: number
  createdAt: string
  category?: string
  season?: string
  podcastKind?: 'research' | 'educational'
  sourceUrl?: string
  copyright?: string
  tags?: string[]
  bannerUrl?: string
  avatarUrl?: string
  audioUrl?: string
  published: boolean
}
export type DeliveryFormat = 'online' | 'physical' | 'hybrid'

export type EventSessionFile = {
  id: string
  sessionNumber?: number
  sessionTitle?: string
  title: string
  fileType: 'pdf' | 'pptx' | 'docx' | 'zip' | 'other'
  fileName: string
  fileSize?: string
  fileUrl: string
  releaseTiming: 'before_event' | 'during_session' | 'after_event'
  uploadedAt: string
}

export type ManagedCourse = {
  imageUrl?: string
  bannerUrl?: string
  recordings?: {id:string;title:string;url:string;platform?:string;notes?:string;storageStatus?:string}[]
  startsAt?: string
  endsAt?: string
  cancelled?: boolean
  capacity?: number
  isDemo?: boolean
  id: string
  title: string
  level: string
  duration: string
  format: string
  description: string
  price: string
  priceAmount: number
  status: string
  seasons: string[]
  deliveryFormat?: DeliveryFormat
  physicalCapacity?: number
  onlineCapacity?: number
  physicalPrice?: number
  onlinePrice?: number
  onlinePlatform?: string
  onlineAccessUrl?: string
  onlineLinkReleased?: boolean
  releaseTimingNotes?: string
  physicalAddress?: string
  locationNotes?: string
  sessionFiles?: EventSessionFile[]
}

export type EventReview = {
  id: string
  eventId: string
  eventTitle: string
  userId: string
  userName: string
  userAvatar?: string
  rating: number
  comment: string
  createdAt: string
  status: 'approved' | 'pending' | 'hidden'
  adminReply?: string | null
}

export type SocialMediaLink = {
  id: string
  platform: 'instagram' | 'telegram' | 'linkedin' | 'youtube' | 'aparat' | 'bale' | 'eitaa' | 'twitter' | 'other'
  title: string
  url: string
  icon?: string
  active: boolean
  showInHeader?: boolean
  showInFooter?: boolean
}

export type AbandonedCheckout = {
  id: string
  userId: string
  userName: string
  userPhone: string
  userEmail: string
  courseId: string
  courseTitle: string
  stepReached: string
  amount: number
  timestamp: string
  status: 'abandoned' | 'followed_up' | 'converted'
  followUpNote?: string | null
}

export type ManagedNote = {
  id: string
  title: string
  subject: string
  pages: number
  level: string
  description: string
  fileName: string
  fileUrl?: string
  fileSize: number
  free: boolean
  type?: string
}
export type ManagedQuestion = {
  id: string
  field: string
  department?: string
  bodySystem?: string
  reference?: string
  difficulty?: string
  tags: string[]
  q: string
  question?: string
  options: string[]
  answer: number
  correctAnswer?: number
  explanation: string
  price: number
  published: boolean
}
export type DiscountCode = { id: string; code: string; percent: number; expiresAt: string; active: boolean }
export type TelegramLead = {
  id: string
  telegramUserId?: string
  name: string
  email: string
  phone: string
  education: string
  semester: string
  field: string
  source?: 'telegram' | 'web'
  createdAt: string
}

export type CmsState = {
  site: typeof site
  team: TeamMember[]
  departments: Department[]
  departmentResources: DepartmentResource[]
  media: ManagedMedia[]
  courses: ManagedCourse[]
  notes: ManagedNote[]
  questions: ManagedQuestion[]
  discountCodes: DiscountCode[]
  telegramLeads: TelegramLead[]
  researchArticles?: any[]
}

const CMS_KEY = 'bionova_cms_production_v2'

const defaults: CmsState = {
  site,
  team: site.team.map((item, index) => ({ ...item, id: `team-${index + 1}` })),
  departments: [
    {
      id: 'nursing',
      title: 'پرستاری و مراقبت‌های بالینی',
      slug: 'nursing',
      description: 'آموزش نظام‌مند بر پایه ۱۲ دستگاه فیزیولوژیک بدن انسان؛ منطبق بر ساختار فصول مرجع داخلی-جراحی برونر و سودارث (Brunner & Suddarth).',
      systemCount: 12
    },
    {
      id: 'medicine',
      title: 'پزشکی و تخصص‌های بالینی',
      slug: 'medicine',
      description: 'مسیر جامع آموزشی بالینی به تفکیک دستگاه‌های ارگانیک، تخصص‌های ماژور قلب، ریه، گوارش، کلیه، غدد، اعصاب و طب اورژانس.',
      systemCount: 10
    },
    {
      id: 'pharmacy',
      title: 'داروسازی و فارماکوتراپی',
      slug: 'pharmacy',
      description: 'مسیر علمی دارو از مبانی فارماکولوژی و فارماکوکینتیک تا فارماکو‌تراپی مبتنی بر شواهد، تداخلات دارویی و پایش ایمنی بالینی.'
    },
    {
      id: 'dentistry',
      title: 'دندان‌پزشکی و جراحی دهان',
      slug: 'dentistry',
      description: 'آموزش علوم دندان‌پزشکی شامل پاتولوژی دهان، تشخیص، پریودنتولوژی، ترمیمی، اندودانتیکس و جراحی فک و صورت.'
    },
    {
      id: 'allied-health',
      title: 'پیراپزشکی و مامایی',
      slug: 'allied-health',
      description: 'مراقبت‌های بالینی مامایی، هوشبری، اتاق عمل، فوریت‌های پزشکی و علوم آزمایشگاهی بالینی.'
    },
    {
      id: 'basic-sciences',
      title: 'علوم پایه پزشکی و ژنتیک',
      slug: 'basic-sciences',
      description: 'فیزیولوژی پایه، بیوشیمی بالینی، ژنتیک پزشکی، ایمونولوژی و آناتومی ارگان‌های بدن.'
    }
  ],
  departmentResources: INITIAL_DEPARTMENT_RESOURCES,
  media: [],
  courses: courses.map((item: any) => ({
    ...item,
    level: item.level as string,
    format: item.format as string,
    status: item.status as string,
    priceAmount: item.priceAmount || 42000000,
    seasons: item.seasons || []
  })),
  notes: [],
  questions: [],
  discountCodes: [],
  telegramLeads: []
}

const read = (): CmsState => {
  try {
    const stored = localStorage.getItem(CMS_KEY)
    if (!stored) return defaults
    const parsed = JSON.parse(stored) as Partial<CmsState>
    return {
      ...defaults,
      ...parsed,
      site: { ...site, ...(parsed.site ?? {}), nav: site.nav },
      team: parsed.team ?? defaults.team,
      departments: parsed.departments ?? defaults.departments,
      departmentResources: parsed.departmentResources ?? defaults.departmentResources,
      media: parsed.media ?? defaults.media,
      courses: parsed.courses ?? defaults.courses,
      notes: parsed.notes ?? defaults.notes,
      questions: parsed.questions ?? defaults.questions,
      discountCodes: parsed.discountCodes ?? defaults.discountCodes,
      telegramLeads: parsed.telegramLeads ?? defaults.telegramLeads
    }
  } catch {
    return defaults
  }
}

const write = (value: CmsState) => {
  try {
    localStorage.setItem(CMS_KEY, JSON.stringify(value))
  } catch {
    // ignore
  }
}

export const cacheCms = write
export const getCms = () => read()

const update = (patch: Partial<CmsState>) => {
  const next = { ...read(), ...patch }
  write(next)
  return next
}

export const updateCmsSite = (patch: Partial<typeof site>) => update({ site: { ...read().site, ...patch } })
export const updateCmsTeam = (team: TeamMember[]) => {
  apiFetch('/api/cms/team', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(team)
  }).catch(() => {})
  return update({ team })
}
export const updateCmsDepartments = (departments: Department[]) => {
  apiFetch('/api/cms/departments', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(departments)
  }).catch(() => {})
  return update({ departments })
}
export const updateCmsMedia = (media: ManagedMedia[]) => update({ media })
export const updateCmsCourses = (coursesValue: ManagedCourse[]) => update({ courses: coursesValue })
export const updateCmsNotes = (notesValue: ManagedNote[]) => update({ notes: notesValue })
export const updateCmsQuestions = (questions: ManagedQuestion[]) => update({ questions })
export const updateCmsDiscounts = (discountCodes: DiscountCode[]) => update({ discountCodes })
export const updateCmsDepartmentResources = (departmentResources: DepartmentResource[]) => {
  apiFetch('/api/resources', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(departmentResources)
  }).catch(() => {})
  return update({ departmentResources })
}

export const saveManagedMedia = (media: Omit<ManagedMedia, 'id' | 'createdAt'>) => {
  const newMedia = { ...media, id: crypto.randomUUID(), createdAt: new Date().toISOString() }
  if (media.type === 'news') {
    apiFetch('/api/cms/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMedia)
    }).catch(() => {})
  } else {
    apiFetch('/api/cms/podcasts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMedia)
    }).catch(() => {})
  }
  return update({ media: [newMedia, ...read().media] })
}

// Fetch all data from server if available
export async function syncFromServer(): Promise<CmsState> {
  try {
    const res = await apiFetch('/api/cms/all')
    if (res.ok) {
      const data = await res.json()
      const current = read()
      const merged: CmsState = {
        ...current,
        site: { ...current.site, ...(data.site || {}), nav: site.nav },
        media: [ ...(Array.isArray(data.news) ? data.news.map((item: any) => ({ ...item, type: 'news', description: item.summary || item.description || item.subtitle || '', published: item.status === 'published' || item.published === true })) : []), ...(Array.isArray(data.podcasts) ? data.podcasts.map((item: any) => ({ ...item, type: 'podcast', published: item.published !== false })) : []) ],
        departments: Array.isArray(data.departments) ? data.departments : current.departments,
        departmentResources: Array.isArray(data.departmentResources) ? data.departmentResources : current.departmentResources,
        team: Array.isArray(data.team) ? data.team : current.team,
        courses: Array.isArray(data.courses) ? data.courses : current.courses,
        notes: Array.isArray(data.notes) ? data.notes : current.notes,
        questions: Array.isArray(data.questions) ? data.questions : current.questions,
        discountCodes: Array.isArray(data.discountCodes) ? data.discountCodes : current.discountCodes,
        telegramLeads: Array.isArray(data.telegramLeads) ? data.telegramLeads : current.telegramLeads
      }
      write(merged)
      return merged
    }
  } catch {
    // fallback
  }
  return read()
}

