import crypto from 'node:crypto'
import type { Express, Request, Response } from 'express'
import { canAdmin } from '../src/lib/adminPermissions.ts'
import {
  ARCHIVE_CATEGORIES,
  type ArchiveAlbum,
  type ArchiveCategory,
  type ArchiveHighlightMediaItem,
  type ArchiveMediaItem
} from '../src/lib/archives.ts'
import { resolveSafeMediaImageUrl, resolveShowcaseVideo } from '../src/lib/videoEmbed.ts'
import { localAsset } from './storage.ts'

export interface ArchivesRouteDeps {
  readDb: () => any
  writeDb: (db: any) => void
  getAuthUser: (req: Request, db?: any) => any
  addAuditLog: (action: string, performedBy: string, target: string, req?: Request) => void
  root: string
}

const VALID_CATEGORIES = new Set<string>(ARCHIVE_CATEGORIES.map((c) => c.id))

export function ensureArchives(db: any): ArchiveAlbum[] {
  if (!Array.isArray(db.archives)) {
    db.archives = []
  }
  return db.archives
}

function isArchiveManager(user: any): boolean {
  if (!user || user.disabled) return false
  if (user.role === 'superadmin') return true
  if (user.role === 'admin') {
    return canAdmin(user, 'events') || canAdmin(user, 'content')
  }
  return false
}

function cleanText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .trim()
    .slice(0, maxLen)
}

function normalizeCategory(val: unknown): ArchiveCategory {
  const s = String(val ?? '').trim()
  return VALID_CATEGORIES.has(s) ? (s as ArchiveCategory) : 'other'
}

function makeSlug(title: string, existingSlugs: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || `event-${Date.now()}`

  let candidate = base
  let counter = 2
  while (existingSlugs.has(candidate)) {
    candidate = `${base}-${counter}`
    counter += 1
  }
  return candidate
}

function validateImageUrl(raw: unknown, root: string): { ok: boolean; value: string; error?: string } {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return { ok: true, value: '' }
  const safe = resolveSafeMediaImageUrl(trimmed)
  if (!safe) {
    return {
      ok: false,
      value: '',
      error: 'نشانی تصویر معتبر نیست. لطفاً تصویر را روی سرور بارگذاری کنید یا لینک امن HTTPS وارد نمایید.'
    }
  }
  if (safe.startsWith('/') && !localAsset(root, safe)) {
    return {
      ok: false,
      value: '',
      error: 'فایل تصویر انتخاب‌شده روی سرور یافت نشد.'
    }
  }
  return { ok: true, value: safe }
}

function validateVideoUrl(raw: unknown, root: string): { ok: boolean; value: string; error?: string } {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) {
    return { ok: false, value: '', error: 'نشانی ویدیو الزامی است.' }
  }
  const resolved = resolveShowcaseVideo(trimmed)
  if (!resolved) {
    return {
      ok: false,
      value: '',
      error: 'نشانی ویدیو مجاز نیست. فایل ویدیویی بارگذاری‌شده (MP4/WebM/OGG) یا لینک معتبر آپارات، یوتیوب یا ویمیو وارد کنید.'
    }
  }
  if (resolved.kind === 'file' && trimmed.startsWith('/') && !localAsset(root, trimmed)) {
    return {
      ok: false,
      value: '',
      error: 'فایل ویدیویی انتخاب‌شده روی سرور یافت نشد.'
    }
  }
  return { ok: true, value: trimmed }
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((t) => cleanText(t, 40)).filter(Boolean))
    ).slice(0, 12)
  }
  if (typeof raw === 'string') {
    return Array.from(
      new Set(
        raw
          .split(/[,،\n]+/)
          .map((t) => cleanText(t, 40))
          .filter(Boolean)
      )
    ).slice(0, 12)
  }
  return []
}

function sortAlbums(albums: ArchiveAlbum[]): ArchiveAlbum[] {
  return [...albums].sort((a, b) => {
    if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1
    if ((a.sortOrder ?? 100) !== (b.sortOrder ?? 100)) {
      return (a.sortOrder ?? 100) - (b.sortOrder ?? 100)
    }
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  })
}

function enrichAlbum(album: ArchiveAlbum, db: any): ArchiveAlbum {
  const linked = album.linkedEventId
    ? (db.courses || []).find((c: any) => String(c.id) === String(album.linkedEventId))
    : null
  const items = [...(album.items || [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  )
  return {
    ...album,
    items,
    linkedEventTitle: linked?.title || album.linkedEventTitle || undefined
  }
}

export function registerArchivesRoutes(app: Express, deps: ArchivesRouteDeps) {
  const { readDb, writeDb, getAuthUser, addAuditLog, root } = deps

  // ─────────────────────────────────────────────
  // PUBLIC ARCHIVES API
  // ─────────────────────────────────────────────

  // Featured & recent photos/videos across published albums (for About page gallery strip & all-media view)
  app.get('/api/archives/highlights/media', (req: Request, res: Response) => {
    const db = readDb()
    const albums = sortAlbums(
      ensureArchives(db).filter((a: any) => !a.deletedAt && a.published !== false)
    )
    const limit = Math.min(Math.max(Number(req.query.limit) || 16, 1), 60)
    const typeFilter = String(req.query.type || '').trim()
    const featuredOnly = req.query.featured === '1' || req.query.featured === 'true'

    const pool = featuredOnly ? albums.filter((a) => a.featured) : albums
    const source = pool.length > 0 ? pool : albums

    const collected: ArchiveHighlightMediaItem[] = []
    for (const album of source) {
      const sortedItems = [...(album.items || [])].sort(
        (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
      )
      for (const item of sortedItems) {
        if (typeFilter === 'photo' && item.type !== 'photo') continue
        if (typeFilter === 'video' && item.type !== 'video') continue
        collected.push({
          ...item,
          albumId: album.id,
          albumSlug: album.slug,
          albumTitle: album.title,
          albumCategory: album.category,
          eventDate: album.eventDate,
          location: album.location
        })
        if (collected.length >= limit) break
      }
      if (collected.length >= limit) break
    }

    return res.json({
      items: collected,
      totalAlbums: albums.length
    })
  })

  // Public list of published albums
  app.get('/api/archives', (req: Request, res: Response) => {
    const db = readDb()
    const allPublished = sortAlbums(
      ensureArchives(db)
        .filter((a: any) => !a.deletedAt && a.published !== false)
        .map((a) => enrichAlbum(a, db))
    )

    const category = String(req.query.category || '').trim()
    const eventId = String(req.query.eventId || '').trim()
    const q = String(req.query.q || '').trim().toLowerCase()
    const featuredOnly = req.query.featured === '1' || req.query.featured === 'true'

    const filtered = allPublished.filter((album) => {
      if (category && category !== 'all' && album.category !== category) return false
      if (eventId && String(album.linkedEventId || '') !== eventId) return false
      if (featuredOnly && !album.featured) return false
      if (q) {
        const hay = [
          album.title,
          album.subtitle,
          album.description,
          album.location,
          album.eventDate,
          album.linkedEventTitle,
          ...(album.tags || [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    const categoryCounts: Record<string, number> = { all: allPublished.length }
    for (const cat of ARCHIVE_CATEGORIES) {
      categoryCounts[cat.id] = allPublished.filter((a) => a.category === cat.id).length
    }

    const totalPhotos = allPublished.reduce(
      (sum, a) => sum + (a.items || []).filter((i) => i.type === 'photo').length,
      0
    )
    const totalVideos = allPublished.reduce(
      (sum, a) => sum + (a.items || []).filter((i) => i.type === 'video').length,
      0
    )

    return res.json({
      albums: filtered,
      counts: {
        albums: allPublished.length,
        photos: totalPhotos,
        videos: totalVideos,
        byCategory: categoryCounts
      }
    })
  })

  // Public single album detail by id or slug
  app.get('/api/archives/:idOrSlug', (req: Request, res: Response) => {
    const db = readDb()
    const user = getAuthUser(req, db)
    const key = decodeURIComponent(String(req.params.idOrSlug || '')).trim()
    const albums = ensureArchives(db)
    const album = albums.find(
      (a: any) => !a.deletedAt && (a.id === key || a.slug === key)
    )
    if (!album) {
      return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })
    }
    if (album.published === false && !isArchiveManager(user)) {
      return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })
    }

    if (album.published !== false) {
      album.viewsCount = Number(album.viewsCount || 0) + 1
      writeDb(db)
    }

    return res.json({ album: enrichAlbum(album, db) })
  })

  // ─────────────────────────────────────────────
  // ADMIN-ONLY ARCHIVES MANAGEMENT API
  // ─────────────────────────────────────────────

  const requireManager = (req: Request, res: Response) => {
    const db = readDb()
    const user = getAuthUser(req, db)
    if (!user) {
      res.status(401).json({ error: 'برای مدیریت آرشیو ابتدا وارد حساب مدیریت شوید.' })
      return null
    }
    if (!isArchiveManager(user)) {
      res.status(403).json({ error: 'شما مجوز مدیریت آرشیو رویدادها را ندارید.' })
      return null
    }
    return { db, user }
  }

  // List all albums (published + drafts) + linkable events
  app.get('/api/admin/archives', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db } = auth
    const albums = sortAlbums(
      ensureArchives(db)
        .filter((a: any) => !a.deletedAt)
        .map((a) => enrichAlbum(a, db))
    )

    const summary = {
      totalAlbums: albums.length,
      publishedAlbums: albums.filter((a) => a.published !== false).length,
      draftAlbums: albums.filter((a) => a.published === false).length,
      featuredAlbums: albums.filter((a) => a.featured).length,
      totalPhotos: albums.reduce(
        (sum, a) => sum + (a.items || []).filter((i) => i.type === 'photo').length,
        0
      ),
      totalVideos: albums.reduce(
        (sum, a) => sum + (a.items || []).filter((i) => i.type === 'video').length,
        0
      )
    }

    const events = (db.courses || [])
      .filter((c: any) => !c.deletedAt)
      .map((c: any) => ({
        id: String(c.id),
        title: String(c.title || ''),
        date: String(c.date || c.startsAt || '')
      }))

    return res.json({ albums, summary, events })
  })

  // Create new archive album
  app.post('/api/admin/archives', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const title = cleanText(req.body?.title, 160)
    if (!title) {
      return res.status(400).json({ error: 'عنوان آلبوم رویداد الزامی است.' })
    }

    const coverCheck = validateImageUrl(req.body?.coverImageUrl, root)
    if (!coverCheck.ok) {
      return res.status(400).json({ error: coverCheck.error })
    }

    const albums = ensureArchives(db)
    const existingSlugs = new Set<string>(albums.map((a) => String(a.slug || '')))
    const now = new Date().toISOString()

    const linkedEventId = cleanText(req.body?.linkedEventId, 80) || undefined
    const linkedEvent = linkedEventId
      ? (db.courses || []).find((c: any) => String(c.id) === linkedEventId)
      : null

    const newAlbum: ArchiveAlbum = {
      id: `arch-${crypto.randomUUID().slice(0, 10)}`,
      slug: makeSlug(cleanText(req.body?.slug, 80) || title, existingSlugs),
      title,
      subtitle: cleanText(req.body?.subtitle, 220) || undefined,
      description: cleanText(req.body?.description, 2500) || undefined,
      category: normalizeCategory(req.body?.category),
      eventDate: cleanText(req.body?.eventDate, 80) || undefined,
      location: cleanText(req.body?.location, 160) || undefined,
      linkedEventId: linkedEvent ? String(linkedEvent.id) : undefined,
      linkedEventTitle: linkedEvent ? String(linkedEvent.title) : undefined,
      coverImageUrl: coverCheck.value || undefined,
      featured: Boolean(req.body?.featured),
      published: req.body?.published !== false,
      sortOrder: Number.isFinite(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : 100,
      tags: parseTags(req.body?.tags),
      items: [],
      viewsCount: 0,
      createdAt: now,
      updatedAt: now,
      createdByName: user.name || user.email
    }

    albums.unshift(newAlbum)
    writeDb(db)
    addAuditLog('archive_album_created', user.email, `ایجاد آلبوم آرشیو: ${newAlbum.title} (${newAlbum.id})`, req)

    return res.status(201).json({ album: enrichAlbum(newAlbum, db) })
  })

  // Update archive album metadata
  app.put('/api/admin/archives/:id', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const albums = ensureArchives(db)
    const album = albums.find((a: any) => !a.deletedAt && a.id === req.params.id)
    if (!album) {
      return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })
    }

    if (req.body?.title !== undefined) {
      const nextTitle = cleanText(req.body.title, 160)
      if (!nextTitle) return res.status(400).json({ error: 'عنوان آلبوم نمی‌تواند خالی باشد.' })
      album.title = nextTitle
    }
    if (req.body?.subtitle !== undefined) {
      album.subtitle = cleanText(req.body.subtitle, 220) || undefined
    }
    if (req.body?.description !== undefined) {
      album.description = cleanText(req.body.description, 2500) || undefined
    }
    if (req.body?.category !== undefined) {
      album.category = normalizeCategory(req.body.category)
    }
    if (req.body?.eventDate !== undefined) {
      album.eventDate = cleanText(req.body.eventDate, 80) || undefined
    }
    if (req.body?.location !== undefined) {
      album.location = cleanText(req.body.location, 160) || undefined
    }
    if (req.body?.linkedEventId !== undefined) {
      const linkedEventId = cleanText(req.body.linkedEventId, 80)
      if (!linkedEventId) {
        album.linkedEventId = undefined
        album.linkedEventTitle = undefined
      } else {
        const linked = (db.courses || []).find((c: any) => String(c.id) === linkedEventId)
        album.linkedEventId = linked ? String(linked.id) : undefined
        album.linkedEventTitle = linked ? String(linked.title) : undefined
      }
    }
    if (req.body?.coverImageUrl !== undefined) {
      const coverCheck = validateImageUrl(req.body.coverImageUrl, root)
      if (!coverCheck.ok) return res.status(400).json({ error: coverCheck.error })
      album.coverImageUrl = coverCheck.value || undefined
    }
    if (req.body?.featured !== undefined) {
      album.featured = Boolean(req.body.featured)
    }
    if (req.body?.published !== undefined) {
      album.published = Boolean(req.body.published)
    }
    if (req.body?.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))) {
      album.sortOrder = Number(req.body.sortOrder)
    }
    if (req.body?.tags !== undefined) {
      album.tags = parseTags(req.body.tags)
    }

    album.updatedAt = new Date().toISOString()
    writeDb(db)
    addAuditLog('archive_album_updated', user.email, `ویرایش آلبوم آرشیو: ${album.title} (${album.id})`, req)

    return res.json({ album: enrichAlbum(album, db) })
  })

  // Delete archive album
  app.delete('/api/admin/archives/:id', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const albums = ensureArchives(db)
    const idx = albums.findIndex((a: any) => !a.deletedAt && a.id === req.params.id)
    if (idx === -1) {
      return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })
    }
    const [removed] = albums.splice(idx, 1)
    writeDb(db)
    addAuditLog('archive_album_deleted', user.email, `حذف آلبوم آرشیو: ${removed.title} (${removed.id})`, req)

    return res.json({ success: true })
  })

  // Add one or multiple media items (photos / videos) to an album
  app.post('/api/admin/archives/:id/items', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const albums = ensureArchives(db)
    const album = albums.find((a: any) => !a.deletedAt && a.id === req.params.id)
    if (!album) {
      return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [req.body]
    if (rawItems.length === 0 || rawItems.length > 40) {
      return res.status(400).json({ error: 'تعداد فایل‌های ارسالی باید بین ۱ تا ۴۰ مورد باشد.' })
    }

    if (!Array.isArray(album.items)) album.items = []
    let nextOrder =
      album.items.reduce((max, i) => Math.max(max, Number(i.sortOrder || 0)), 0) + 1
    const created: ArchiveMediaItem[] = []
    const now = new Date().toISOString()

    for (const raw of rawItems) {
      const type = raw?.type === 'video' ? 'video' : 'photo'
      let validMediaUrl = ''
      let validPosterUrl = ''

      if (type === 'video') {
        const vCheck = validateVideoUrl(raw?.mediaUrl, root)
        if (!vCheck.ok) return res.status(400).json({ error: vCheck.error })
        validMediaUrl = vCheck.value
        if (raw?.posterUrl) {
          const pCheck = validateImageUrl(raw.posterUrl, root)
          if (!pCheck.ok) return res.status(400).json({ error: pCheck.error })
          validPosterUrl = pCheck.value
        }
      } else {
        const iCheck = validateImageUrl(raw?.mediaUrl, root)
        if (!iCheck.ok || !iCheck.value) {
          return res.status(400).json({ error: iCheck.error || 'نشانی تصویر الزامی است.' })
        }
        validMediaUrl = iCheck.value
      }

      const item: ArchiveMediaItem = {
        id: `med-${crypto.randomUUID().slice(0, 10)}`,
        type,
        mediaUrl: validMediaUrl,
        posterUrl: validPosterUrl || undefined,
        caption: cleanText(raw?.caption, 280),
        credit: cleanText(raw?.credit, 120) || undefined,
        sortOrder: nextOrder++,
        createdAt: now
      }
      album.items.push(item)
      created.push(item)

      if (!album.coverImageUrl && type === 'photo') {
        album.coverImageUrl = validMediaUrl
      } else if (!album.coverImageUrl && type === 'video' && validPosterUrl) {
        album.coverImageUrl = validPosterUrl
      }
    }

    album.updatedAt = now
    writeDb(db)
    addAuditLog(
      'archive_items_added',
      user.email,
      `افزودن ${created.length} رسانه به آلبوم «${album.title}» (${album.id})`,
      req
    )

    return res.status(201).json({ items: created, album: enrichAlbum(album, db) })
  })

  // Update a media item inside an album
  app.put('/api/admin/archives/:id/items/:itemId', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const albums = ensureArchives(db)
    const album = albums.find((a: any) => !a.deletedAt && a.id === req.params.id)
    if (!album) return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })

    const item = (album.items || []).find((i) => i.id === req.params.itemId)
    if (!item) return res.status(404).json({ error: 'رسانه مورد نظر یافت نشد.' })

    if (req.body?.caption !== undefined) {
      item.caption = cleanText(req.body.caption, 280)
    }
    if (req.body?.credit !== undefined) {
      item.credit = cleanText(req.body.credit, 120) || undefined
    }
    if (req.body?.posterUrl !== undefined) {
      const pCheck = validateImageUrl(req.body.posterUrl, root)
      if (!pCheck.ok) return res.status(400).json({ error: pCheck.error })
      item.posterUrl = pCheck.value || undefined
    }
    if (req.body?.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))) {
      item.sortOrder = Number(req.body.sortOrder)
    }

    album.updatedAt = new Date().toISOString()
    writeDb(db)
    addAuditLog('archive_item_updated', user.email, `ویرایش رسانه در آلبوم «${album.title}»`, req)

    return res.json({ item, album: enrichAlbum(album, db) })
  })

  // Delete a media item from an album
  app.delete('/api/admin/archives/:id/items/:itemId', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const albums = ensureArchives(db)
    const album = albums.find((a: any) => !a.deletedAt && a.id === req.params.id)
    if (!album) return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })

    const before = (album.items || []).length
    const removed = (album.items || []).find((i) => i.id === req.params.itemId)
    album.items = (album.items || []).filter((i) => i.id !== req.params.itemId)
    if (album.items.length === before) {
      return res.status(404).json({ error: 'رسانه مورد نظر یافت نشد.' })
    }

    // If removed item was the album cover, promote next available photo
    if (removed && album.coverImageUrl === removed.mediaUrl) {
      const nextPhoto = album.items.find((i) => i.type === 'photo')
      album.coverImageUrl = nextPhoto?.mediaUrl || undefined
    }

    album.updatedAt = new Date().toISOString()
    writeDb(db)
    addAuditLog('archive_item_deleted', user.email, `حذف رسانه از آلبوم «${album.title}»`, req)

    return res.json({ success: true, album: enrichAlbum(album, db) })
  })

  // Reorder media items inside an album
  app.post('/api/admin/archives/:id/items/reorder', (req: Request, res: Response) => {
    const auth = requireManager(req, res)
    if (!auth) return
    const { db, user } = auth

    const albums = ensureArchives(db)
    const album = albums.find((a: any) => !a.deletedAt && a.id === req.params.id)
    if (!album) return res.status(404).json({ error: 'آلبوم مورد نظر یافت نشد.' })

    const itemIds: string[] = Array.isArray(req.body?.itemIds)
      ? req.body.itemIds.map((v: unknown) => String(v))
      : []
    const orderMap = new Map<string, number>()
    itemIds.forEach((id: string, index: number) => orderMap.set(id, index + 1))

    let tail = itemIds.length + 1
    for (const item of album.items || []) {
      item.sortOrder = orderMap.has(item.id) ? orderMap.get(item.id)! : tail++
    }
    album.items.sort((a, b) => a.sortOrder - b.sortOrder)
    album.updatedAt = new Date().toISOString()
    writeDb(db)
    addAuditLog('archive_items_reordered', user.email, `تغییر ترتیب رسانه‌های آلبوم «${album.title}»`, req)

    return res.json({ album: enrichAlbum(album, db) })
  })
}
