export type ArchiveCategory =
  | 'seminar'
  | 'workshop'
  | 'conference'
  | 'gathering'
  | 'behind_scenes'
  | 'other'

export type ArchiveMediaType = 'photo' | 'video'

export interface ArchiveMediaItem {
  id: string
  type: ArchiveMediaType
  mediaUrl: string
  posterUrl?: string
  caption: string
  credit?: string
  sortOrder: number
  createdAt: string
}

export interface ArchiveAlbum {
  id: string
  slug: string
  title: string
  subtitle?: string
  description?: string
  category: ArchiveCategory
  eventDate?: string
  location?: string
  linkedEventId?: string
  linkedEventTitle?: string
  coverImageUrl?: string
  featured: boolean
  published: boolean
  sortOrder: number
  tags: string[]
  items: ArchiveMediaItem[]
  viewsCount: number
  createdAt: string
  updatedAt: string
  createdByName?: string
}

export interface ArchiveHighlightMediaItem extends ArchiveMediaItem {
  albumId: string
  albumSlug: string
  albumTitle: string
  albumCategory: ArchiveCategory
  eventDate?: string
  location?: string
}

export const ARCHIVE_CATEGORIES: Array<{
  id: ArchiveCategory
  label: string
  shortLabel: string
}> = [
  { id: 'seminar', label: 'سمینار و نشست علمی', shortLabel: 'سمینارها' },
  { id: 'workshop', label: 'کارگاه و دوره آموزشی', shortLabel: 'کارگاه‌ها' },
  { id: 'conference', label: 'همایش و کنگره', shortLabel: 'همایش‌ها' },
  { id: 'gathering', label: 'دورهمی و رویداد تیمی', shortLabel: 'دورهمی‌ها' },
  { id: 'behind_scenes', label: 'پشت‌صحنه و فضای کاری', shortLabel: 'پشت‌صحنه' },
  { id: 'other', label: 'سایر رویدادها', shortLabel: 'سایر' }
]

export function archiveCategoryLabel(category: string | undefined): string {
  return (
    ARCHIVE_CATEGORIES.find((c) => c.id === category)?.label || 'رویداد بایونوا'
  )
}

export function archiveCategoryShortLabel(category: string | undefined): string {
  return (
    ARCHIVE_CATEGORIES.find((c) => c.id === category)?.shortLabel || 'رویداد'
  )
}

export function getAlbumCover(album: Pick<ArchiveAlbum, 'coverImageUrl' | 'items'>): string {
  if (album.coverImageUrl) return album.coverImageUrl
  const firstPhoto = (album.items || []).find((i) => i.type === 'photo' && i.mediaUrl)
  if (firstPhoto) return firstPhoto.mediaUrl
  const firstVideoPoster = (album.items || []).find((i) => i.type === 'video' && i.posterUrl)
  if (firstVideoPoster?.posterUrl) return firstVideoPoster.posterUrl
  return ''
}

export function countAlbumMedia(album: Pick<ArchiveAlbum, 'items'>): {
  photos: number
  videos: number
  total: number
} {
  const items = Array.isArray(album.items) ? album.items : []
  let photos = 0
  let videos = 0
  for (const item of items) {
    if (item.type === 'video') videos += 1
    else photos += 1
  }
  return { photos, videos, total: items.length }
}

export function resolveMediaCaption(
  item: { type: ArchiveMediaType; caption?: string },
  index?: number,
  albumTitle?: string
): string {
  const manual = (item.caption || '').trim()
  if (manual) return manual
  const kindLabel = item.type === 'video' ? 'ویدیو' : 'تصویر'
  const num = typeof index === 'number' && index >= 0 ? ` ${(index + 1).toLocaleString('fa-IR')}` : ''
  const title = (albumTitle || '').trim()
  return title ? `${kindLabel}${num} — ${title}` : `${kindLabel}${num} از آرشیو رویدادهای بایونوا`
}

export function deriveCaptionFromFilename(
  fileName: string,
  albumTitle: string,
  index: number
): string {
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
  const looksGeneric =
    !base ||
    /^(img|dsc|pxl|photo|image|pic|whatsapp|telegram|screenshot|snap|vid|mov|mp4)[\s0-9]*$/i.test(base) ||
    /^[0-9\s]+$/.test(base)
  if (!looksGeneric && base.length >= 3 && base.length <= 120) {
    return base
  }
  const cleanAlbum = (albumTitle || 'رویداد بایونوا').trim()
  return `${cleanAlbum} — تصویر ${(index + 1).toLocaleString('fa-IR')}`
}

