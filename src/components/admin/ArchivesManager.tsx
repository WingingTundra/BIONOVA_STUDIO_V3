import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  Upload
} from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import {
  ARCHIVE_CATEGORIES,
  archiveCategoryLabel,
  countAlbumMedia,
  deriveCaptionFromFilename,
  getAlbumCover,
  resolveMediaCaption,
  type ArchiveAlbum,
  type ArchiveCategory,
  type ArchiveMediaItem
} from '@/lib/archives'
import { resolveSafeMediaImageUrl, resolveShowcaseVideo } from '@/lib/videoEmbed'
import { AssetUpload } from '@/components/AssetUpload'
import {
  ArchiveMediaLightbox,
  type LightboxMediaEntry
} from '@/components/ArchiveMediaLightbox'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface LinkableEvent {
  id: string
  title: string
  date?: string
}

interface ArchiveSummary {
  totalAlbums: number
  publishedAlbums: number
  draftAlbums: number
  featuredAlbums: number
  totalPhotos: number
  totalVideos: number
}

const emptyAlbumForm = {
  title: '',
  subtitle: '',
  description: '',
  category: 'seminar' as ArchiveCategory,
  eventDate: '',
  location: '',
  linkedEventId: '',
  coverImageUrl: '',
  tags: '',
  featured: true,
  published: true
}

export function ArchivesManager() {
  const [albums, setAlbums] = useState<ArchiveAlbum[]>([])
  const [events, setEvents] = useState<LinkableEvent[]>([])
  const [summary, setSummary] = useState<ArchiveSummary>({
    totalAlbums: 0,
    publishedAlbums: 0,
    draftAlbums: 0,
    featuredAlbums: 0,
    totalPhotos: 0,
    totalVideos: 0
  })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Selected album or creating new
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creatingNew, setCreatingNew] = useState(false)
  const [albumForm, setAlbumForm] = useState(emptyAlbumForm)
  const [savingAlbum, setSavingAlbum] = useState(false)
  const [confirmDeleteAlbumId, setConfirmDeleteAlbumId] = useState<string | null>(null)

  // Multi-photo batch upload state
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [batchCaption, setBatchCaption] = useState('')
  const [batchCredit, setBatchCredit] = useState('')
  const [dragActive, setDragActive] = useState(false)

  // Add video state
  const [videoUrl, setVideoUrl] = useState('')
  const [videoPosterUrl, setVideoPosterUrl] = useState('')
  const [videoCaption, setVideoCaption] = useState('')
  const [videoCredit, setVideoCredit] = useState('')
  const [addingVideo, setAddingVideo] = useState(false)

  // Inline item caption/poster editing
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editCaption, setEditCaption] = useState('')
  const [editCredit, setEditCredit] = useState('')
  const [editPosterUrl, setEditPosterUrl] = useState('')
  const [savingItem, setSavingItem] = useState(false)

  // Lightbox preview inside admin
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const loadArchives = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/admin/archives')
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'خطا در دریافت لیست آرشیو.')
      setAlbums(Array.isArray(data.albums) ? data.albums : [])
      setEvents(Array.isArray(data.events) ? data.events : [])
      if (data.summary) setSummary(data.summary)
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری آرشیو رویدادها.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadArchives()
  }, [loadArchives])

  const selectedAlbum = useMemo(
    () => albums.find((a) => a.id === selectedId) || null,
    [albums, selectedId]
  )

  const openAlbumEditor = (album: ArchiveAlbum) => {
    setCreatingNew(false)
    setSelectedId(album.id)
    setAlbumForm({
      title: album.title || '',
      subtitle: album.subtitle || '',
      description: album.description || '',
      category: album.category || 'seminar',
      eventDate: album.eventDate || '',
      location: album.location || '',
      linkedEventId: album.linkedEventId || '',
      coverImageUrl: album.coverImageUrl || '',
      tags: (album.tags || []).join('، '),
      featured: Boolean(album.featured),
      published: album.published !== false
    })
    setEditingItemId(null)
  }

  const openNewAlbumForm = () => {
    setSelectedId(null)
    setCreatingNew(true)
    setAlbumForm(emptyAlbumForm)
  }

  const handleSaveAlbum = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!albumForm.title.trim()) {
      toast.error('عنوان آلبوم رویداد را وارد کنید.')
      return
    }
    setSavingAlbum(true)
    try {
      const isCreate = creatingNew || !selectedId
      const url = isCreate ? '/api/admin/archives' : `/api/admin/archives/${selectedId}`
      const method = isCreate ? 'POST' : 'PUT'
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(albumForm)
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'ذخیره آلبوم ناموفق بود.')
      await loadArchives()
      if (data.album) {
        openAlbumEditor(data.album)
      }
      toast.success(
        isCreate
          ? 'آلبوم ایجاد شد! حالا می‌توانید تصاویر و ویدیوهای رویداد را بارگذاری کنید.'
          : 'تغییرات آلبوم ذخیره شد.'
      )
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ذخیره آلبوم.')
    } finally {
      setSavingAlbum(false)
    }
  }

  const handleQuickToggle = async (
    album: ArchiveAlbum,
    field: 'published' | 'featured'
  ) => {
    try {
      const res = await apiFetch(`/api/admin/archives/${album.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: !album[field] })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'به‌روزرسانی ناموفق بود.')
      await loadArchives()
      toast.success(
        field === 'published'
          ? !album.published
            ? 'آلبوم منتشر شد.'
            : 'آلبوم به حالت پیش‌نویس رفت.'
          : !album.featured
            ? 'آلبوم برای نمایش ویژه در صفحه درباره ما فعال شد.'
            : 'نمایش ویژه غیرفعال شد.'
      )
    } catch (err: any) {
      toast.error(err?.message || 'خطا در تغییر وضعیت آلبوم.')
    }
  }

  const handleDeleteAlbum = async (albumId: string) => {
    try {
      const res = await apiFetch(`/api/admin/archives/${albumId}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'حذف آلبوم ناموفق بود.')
      if (selectedId === albumId) {
        setSelectedId(null)
        setCreatingNew(false)
      }
      setConfirmDeleteAlbumId(null)
      await loadArchives()
      toast.success('آلبوم از آرشیو حذف شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در حذف آلبوم.')
    }
  }

  // Multi-photo batch upload directly to /api/uploads/file then attach to album
  const handleBatchPhotoUpload = async (files: FileList | null) => {
    if (!selectedAlbum || !files || files.length === 0) return
    const list = Array.from(files).slice(0, 30)
    setUploadingPhotos(true)
    const uploadedItems: Array<{ type: 'photo'; mediaUrl: string; caption: string; credit?: string }> = []
    let failedCount = 0

    try {
      for (let i = 0; i < list.length; i += 1) {
        const file = list[i]
        setUploadProgress(
          `در حال بارگذاری تصویر ${(i + 1).toLocaleString('fa-IR')} از ${list.length.toLocaleString('fa-IR')}...`
        )
        if (file.size > 20 * 1024 * 1024) {
          failedCount += 1
          continue
        }
        const upRes = await apiFetch(
          `/api/uploads/file?name=${encodeURIComponent(file.name)}&purpose=archive_photo`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: file
          }
        )
        const upData = await upRes.json().catch(() => ({}))
        if (!upRes.ok || !upData.url) {
          failedCount += 1
          continue
        }
        const baseIndex = (selectedAlbum.items?.length || 0) + uploadedItems.length
        const autoCaption = batchCaption.trim()
          ? list.length > 1
            ? `${batchCaption.trim()} (${(uploadedItems.length + 1).toLocaleString('fa-IR')})`
            : batchCaption.trim()
          : deriveCaptionFromFilename(file.name, selectedAlbum.title, baseIndex)
        uploadedItems.push({
          type: 'photo',
          mediaUrl: upData.url,
          caption: autoCaption,
          credit: batchCredit.trim() || undefined
        })
      }

      if (uploadedItems.length > 0) {
        const attachRes = await apiFetch(`/api/admin/archives/${selectedAlbum.id}/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: uploadedItems })
        })
        const attachData = await attachRes.json().catch(() => ({}))
        if (!attachRes.ok) throw new Error(attachData.error || 'ثبت تصاویر در آلبوم ناموفق بود.')
        await loadArchives()
        if (attachData.album) {
          setAlbumForm((prev) => ({
            ...prev,
            coverImageUrl: attachData.album.coverImageUrl || prev.coverImageUrl
          }))
        }
        toast.success(
          `${uploadedItems.length.toLocaleString('fa-IR')} تصویر با موفقیت به آلبوم اضافه شد.${
            failedCount > 0 ? ` (${failedCount} فایل نامعتبر رد شد)` : ''
          }`
        )
      } else {
        toast.error('هیچ تصویر معتبری بارگذاری نشد. فقط PNG، JPG، WebP یا GIF تا ۲۰ مگابایت مجاز است.')
      }
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری تصاویر.')
    } finally {
      setUploadingPhotos(false)
      setUploadProgress('')
    }
  }

  const resolvedNewVideo = useMemo(() => resolveShowcaseVideo(videoUrl), [videoUrl])

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedAlbum) return
    if (!resolvedNewVideo) {
      toast.error('فایل ویدیو (MP4/WebM/OGG) بارگذاری کنید یا لینک معتبر آپارات، یوتیوب یا ویمیو وارد نمایید.')
      return
    }
    setAddingVideo(true)
    try {
      const res = await apiFetch(`/api/admin/archives/${selectedAlbum.id}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'video',
          mediaUrl: videoUrl.trim(),
          posterUrl: videoPosterUrl.trim() || undefined,
          caption:
            videoCaption.trim() ||
            `${selectedAlbum.title} — ویدیو ${((selectedAlbum.items || []).filter((i) => i.type === 'video').length + 1).toLocaleString('fa-IR')}`,
          credit: videoCredit.trim() || undefined
        })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'افزودن ویدیو ناموفق بود.')
      setVideoUrl('')
      setVideoPosterUrl('')
      setVideoCaption('')
      setVideoCredit('')
      await loadArchives()
      toast.success('ویدیو به آلبوم رویداد اضافه شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در افزودن ویدیو.')
    } finally {
      setAddingVideo(false)
    }
  }

  const handleSaveItemMeta = async (itemId: string, isVideo: boolean) => {
    if (!selectedAlbum) return
    setSavingItem(true)
    try {
      const payload: Record<string, string> = {
        caption: editCaption.trim(),
        credit: editCredit.trim()
      }
      if (isVideo) {
        payload.posterUrl = editPosterUrl.trim()
      }
      const res = await apiFetch(`/api/admin/archives/${selectedAlbum.id}/items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'ذخیره شرح ناموفق بود.')
      setEditingItemId(null)
      await loadArchives()
      toast.success('توضیحات رسانه ذخیره شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ویرایش رسانه.')
    } finally {
      setSavingItem(false)
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    if (!selectedAlbum) return
    try {
      const res = await apiFetch(`/api/admin/archives/${selectedAlbum.id}/items/${itemId}`, {
        method: 'DELETE'
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'حذف رسانه ناموفق بود.')
      await loadArchives()
      toast.success('رسانه از آلبوم حذف شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در حذف رسانه.')
    }
  }

  const handleSetAsCover = async (url: string) => {
    if (!selectedAlbum) return
    try {
      const res = await apiFetch(`/api/admin/archives/${selectedAlbum.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverImageUrl: url })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'تغییر کاور ناموفق بود.')
      setAlbumForm((prev) => ({ ...prev, coverImageUrl: url }))
      await loadArchives()
      toast.success('تصویر کاور آلبوم به‌روزرسانی شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در تنظیم کاور.')
    }
  }

  const handleMoveItem = async (index: number, direction: -1 | 1) => {
    if (!selectedAlbum) return
    const items = [...(selectedAlbum.items || [])]
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const [moved] = items.splice(index, 1)
    items.splice(target, 0, moved)

    try {
      const res = await apiFetch(`/api/admin/archives/${selectedAlbum.id}/items/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemIds: items.map((i) => i.id) })
      })
      if (!res.ok) throw new Error('تغییر ترتیب ناموفق بود.')
      await loadArchives()
    } catch (err: any) {
      toast.error(err?.message || 'خطا در تغییر ترتیب.')
    }
  }

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase()
    return albums.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false
      if (!q) return true
      return [a.title, a.subtitle, a.location, a.eventDate, ...(a.tags || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [albums, search, categoryFilter])

  const editorLightboxEntries: LightboxMediaEntry[] = useMemo(() => {
    if (!selectedAlbum) return []
    return (selectedAlbum.items || []).map((item) => ({
      ...item,
      albumTitle: selectedAlbum.title,
      albumSlug: selectedAlbum.slug,
      eventDate: selectedAlbum.eventDate,
      location: selectedAlbum.location
    }))
  }, [selectedAlbum])

  return (
    <div dir="rtl" className="space-y-6">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'کل آلبوم‌های رویداد', value: summary.totalAlbums, sub: `${summary.publishedAlbums.toLocaleString('fa-IR')} منتشرشده` },
          { label: 'آلبوم‌های ویژه درباره ما', value: summary.featuredAlbums, sub: 'نمایش در گالری درباره ما' },
          { label: 'کل تصاویر ثبت‌شده', value: summary.totalPhotos, sub: 'گالری عکس رویدادها' },
          { label: 'کل ویدیوهای آرشیو', value: summary.totalVideos, sub: 'ویدیوی سرور یا آپارات/یوتیوب' }
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p className="mt-1 font-mono text-2xl font-black tabular-nums text-navy dark:text-white">
              {kpi.value.toLocaleString('fa-IR')}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی آلبوم، مکان یا تاریخ..."
              className="ps-9 h-9 text-xs"
            />
          </div>
          <select
            aria-label="فیلتر دسته‌بندی آرشیو"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">همه دسته‌ها</option>
            {ARCHIVE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline" className="h-9 text-xs font-bold gap-1.5">
            <Link to="/archives">
              <span>مشاهده صفحه عمومی آرشیو</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openNewAlbumForm}
            className="h-9 bg-primary hover:bg-primary/90 text-white text-xs font-bold gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>ایجاد آلبوم رویداد جدید</span>
          </Button>
        </div>
      </div>

      {/* Main Split Workspace: Albums List + Active Editor */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left/Right List Column (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
              در حال بارگذاری آلبوم‌های آرشیو...
            </div>
          ) : filteredAlbums.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <Camera className="h-8 w-8 mx-auto text-slate-400" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                هنوز آلبومی ثبت نشده است
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-5">
                روی «ایجاد آلبوم رویداد جدید» بزنید تا تصاویر و ویدیوهای سمینارها، کارگاه‌ها و رویدادهای برگزارشده را بارگذاری کنید.
              </p>
              <Button type="button" size="sm" onClick={openNewAlbumForm} className="bg-primary text-white text-xs font-bold gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                <span>ساخت اولین آلبوم</span>
              </Button>
            </div>
          ) : (
            filteredAlbums.map((album) => {
              const cover = getAlbumCover(album)
              const counts = countAlbumMedia(album)
              const active = !creatingNew && selectedId === album.id
              return (
                <div
                  key={album.id}
                  className={`rounded-xl border bg-white dark:bg-slate-900 p-3.5 transition-all ${
                    active
                      ? 'border-primary ring-1 ring-primary/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => openAlbumEditor(album)}
                      className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-900 border border-slate-200 dark:border-slate-800"
                    >
                      {cover ? (
                        <img
                          src={cover}
                          alt={album.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <Camera className="h-5 w-5" />
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => openAlbumEditor(album)}
                        className="block w-full text-right text-xs font-extrabold text-navy dark:text-white hover:text-primary truncate"
                      >
                        {album.title}
                      </button>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {archiveCategoryLabel(album.category)}
                        {album.eventDate ? ` · ${album.eventDate}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{counts.photos.toLocaleString('fa-IR')} عکس</span>
                        <span aria-hidden="true">·</span>
                        <span>{counts.videos.toLocaleString('fa-IR')} ویدیو</span>
                        <span aria-hidden="true">·</span>
                        <span className={album.published ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 font-bold'}>
                          {album.published ? 'منتشرشده' : 'پیش‌نویس'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions Row */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openAlbumEditor(album)}
                        className="rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        مدیریت و رسانه
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickToggle(album, 'featured')}
                        title={album.featured ? 'حذف از نمایش ویژه در صفحه درباره ما' : 'نمایش ویژه در صفحه درباره ما'}
                        className={`rounded-lg p-1.5 transition-colors ${
                          album.featured
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${album.featured ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickToggle(album, 'published')}
                        title={album.published ? 'تبدیل به پیش‌نویس' : 'انتشار عمومی'}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {album.published ? <Eye className="h-3.5 w-3.5 text-emerald-600" /> : <EyeOff className="h-3.5 w-3.5 text-amber-600" />}
                      </button>
                    </div>

                    {confirmDeleteAlbumId === album.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDeleteAlbum(album.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          تأیید حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAlbumId(null)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-bold"
                        >
                          انصراف
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAlbumId(album.id)}
                        aria-label={`حذف آلبوم ${album.title}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Editor & Media Uploader Column (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {!creatingNew && !selectedAlbum ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <Layers className="h-9 w-9 mx-auto text-slate-400" />
              <h3 className="text-sm font-extrabold text-navy dark:text-white">
                یک آلبوم را برای مدیریت انتخاب کنید یا آلبوم جدید بسازید
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-6">
                در این بخش می‌توانید برای هر سمینار، کارگاه یا گردهمایی یک آلبوم بسازید، عکس‌ها را به‌صورت گروهی بارگذاری کنید و ویدیوها (فایل سرور یا آپارات/یوتیوب) را اضافه نمایید.
              </p>
              <Button type="button" onClick={openNewAlbumForm} className="bg-primary text-white text-xs font-bold gap-1.5">
                <Plus className="h-4 w-4" />
                <span>ایجاد آلبوم رویداد جدید</span>
              </Button>
            </div>
          ) : (
            <>
              {/* A. Album Metadata Form */}
              <form
                onSubmit={handleSaveAlbum}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-navy dark:text-white">
                      {creatingNew ? 'ایجاد آلبوم رویداد جدید' : `ویرایش مشخصات: ${selectedAlbum?.title}`}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      اطلاعات رویداد، دسته‌بندی، تصویر کاور و تنظیمات نمایش عمومی
                    </p>
                  </div>
                  {selectedAlbum && (
                    <Link
                      to={`/archives/${encodeURIComponent(selectedAlbum.slug)}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <span>مشاهده آلبوم</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">عنوان رویداد / آلبوم *</Label>
                    <Input
                      required
                      value={albumForm.title}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="مثلاً: سمینار پژوهش بالینی پاییز ۱۴۰۵ — مشهد"
                      maxLength={160}
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">دسته‌بندی رویداد</Label>
                    <select
                      value={albumForm.category}
                      onChange={(e) =>
                        setAlbumForm((f) => ({ ...f, category: e.target.value as ArchiveCategory }))
                      }
                      className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {ARCHIVE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">تاریخ برگزاری (نمایشی)</Label>
                    <Input
                      value={albumForm.eventDate}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, eventDate: e.target.value }))}
                      placeholder="مثلاً: آذر ۱۴۰۵"
                      maxLength={80}
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">محل برگزاری</Label>
                    <Input
                      value={albumForm.location}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, location: e.target.value }))}
                      placeholder="مثلاً: تالار ابن‌سینا، دانشگاه علوم پزشکی مشهد"
                      maxLength={160}
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">اتصال به رویداد/دوره در سامانه (اختیاری)</Label>
                    <select
                      value={albumForm.linkedEventId}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, linkedEventId: e.target.value }))}
                      className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="">بدون اتصال به دوره خاص</option>
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">زیرعنوان کوتاه</Label>
                    <Input
                      value={albumForm.subtitle}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, subtitle: e.target.value }))}
                      placeholder="یک جمله کوتاه درباره حال‌وهوای این رویداد..."
                      maxLength={220}
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">گزارش و شرح کامل رویداد</Label>
                    <Textarea
                      rows={3}
                      value={albumForm.description}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="خلاصه برنامه، سخنرانان و نکات برجسته این رویداد..."
                      maxLength={2500}
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">تصویر کاور آلبوم (یا به‌طور خودکار از اولین عکس انتخاب می‌شود)</Label>
                    <div className="grid sm:grid-cols-2 gap-2.5 items-center">
                      <AssetUpload
                        accept=".jpg,.jpeg,.png,.webp"
                        maxSizeMB={15}
                        purpose="archive_cover"
                        onUploaded={(file) =>
                          setAlbumForm((f) => ({ ...f, coverImageUrl: file.url }))
                        }
                      />
                      <Input
                        dir="ltr"
                        value={albumForm.coverImageUrl}
                        onChange={(e) =>
                          setAlbumForm((f) => ({ ...f, coverImageUrl: e.target.value }))
                        }
                        placeholder="/uploads/..."
                        className="text-left text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">برچسب‌ها (با ویرگول جدا کنید)</Label>
                    <Input
                      value={albumForm.tags}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, tags: e.target.value }))}
                      placeholder="سمینار، پژوهش بالینی، مشهد، کارگاه"
                      className="text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={albumForm.published}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, published: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>انتشار عمومی در صفحه آرشیو</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={albumForm.featured}
                      onChange={(e) => setAlbumForm((f) => ({ ...f, featured: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>نمایش ویژه در گالری صفحه «درباره ما»</span>
                  </label>
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={savingAlbum}
                    className="bg-primary hover:bg-primary/90 text-white text-xs font-bold gap-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {savingAlbum
                        ? 'در حال ذخیره...'
                        : creatingNew
                          ? 'ایجاد آلبوم و رفتن به بارگذاری رسانه'
                          : 'ذخیره تغییرات آلبوم'}
                    </span>
                  </Button>
                </div>
              </form>

              {/* B. Media Uploaders & Gallery Manager (only once album exists) */}
              {selectedAlbum && !creatingNew && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                        <Camera className="h-4 w-4 text-primary" />
                        <span>تصاویر و ویدیوهای آلبوم ({(selectedAlbum.items || []).length.toLocaleString('fa-IR')})</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        می‌توانید چند عکس را همزمان انتخاب و بارگذاری کنید یا ویدیو اضافه نمایید.
                      </p>
                    </div>
                  </div>

                  {/* 1. Batch Multi-Photo Drag-and-Drop Uploader */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      if (!uploadingPhotos) setDragActive(true)
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragActive(false)
                      if (!uploadingPhotos && e.dataTransfer.files?.length) {
                        void handleBatchPhotoUpload(e.dataTransfer.files)
                      }
                    }}
                    className={`rounded-xl border-2 border-dashed p-4 space-y-3 transition-colors ${
                      dragActive
                        ? 'border-primary bg-primary/15'
                        : 'border-primary/40 bg-primary/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-primary flex items-center gap-1.5">
                        <Upload className="h-4 w-4" />
                        <span>بارگذاری گروهی تصاویر رویداد (بکشید و رها کنید یا انتخاب نمایید)</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          value={batchCaption}
                          onChange={(e) => setBatchCaption(e.target.value)}
                          placeholder="عنوان / کپشن پیش‌فرض (اختیاری)"
                          className="h-8 w-52 text-[11px] bg-white dark:bg-slate-950"
                        />
                        <Input
                          value={batchCredit}
                          onChange={(e) => setBatchCredit(e.target.value)}
                          placeholder="نام عکاس (اختیاری)"
                          className="h-8 w-40 text-[11px] bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>

                    <label className="block cursor-pointer">
                      <input
                        type="file"
                        multiple
                        accept=".jpg,.jpeg,.png,.webp,.gif"
                        disabled={uploadingPhotos}
                        onChange={(e) => {
                          void handleBatchPhotoUpload(e.target.files)
                          e.target.value = ''
                        }}
                        className="block w-full text-xs text-slate-600 dark:text-slate-300 file:ml-3 file:rounded-lg file:border-0 file:bg-primary file:px-3.5 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-primary/90"
                      />
                    </label>

                    {uploadProgress && (
                      <p className="text-xs font-bold text-primary">{uploadProgress}</p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      فرمت‌های مجاز: JPG، PNG، WebP، GIF (تا ۲۰ مگابایت برای هر تصویر، تا ۳۰ تصویر در هر نوبت)
                    </p>
                  </div>

                  {/* 2. Add Video Panel */}
                  <form
                    onSubmit={handleAddVideo}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
                  >
                    <p className="text-xs font-extrabold text-navy dark:text-white flex items-center gap-1.5">
                      <Film className="h-4 w-4 text-primary" />
                      <span>افزودن ویدیوی رویداد (آپلود فایل یا لینک آپارات / یوتیوب / ویمیو)</span>
                    </p>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-2 sm:col-span-2">
                        <AssetUpload
                          accept=".mp4,.webm,.ogg"
                          maxSizeMB={100}
                          purpose="archive_video"
                          onUploaded={(file) => setVideoUrl(file.url)}
                        />
                        <Input
                          dir="ltr"
                          value={videoUrl}
                          onChange={(e) => setVideoUrl(e.target.value)}
                          placeholder="/uploads/...mp4 یا https://www.aparat.com/v/... یا https://youtu.be/..."
                          className="text-left text-xs font-mono bg-white dark:bg-slate-900"
                        />
                        {videoUrl.trim() && !resolvedNewVideo && (
                          <p className="text-[11px] font-semibold text-rose-600">
                            نشانی ویدیو معتبر نیست. فایل بارگذاری‌شده یا لینک آپارات، یوتیوب یا ویمیو وارد کنید.
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-bold">کاور ویدیو (اختیاری)</Label>
                        <AssetUpload
                          accept=".jpg,.jpeg,.png,.webp"
                          maxSizeMB={10}
                          purpose="archive_video_poster"
                          onUploaded={(file) => setVideoPosterUrl(file.url)}
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] font-bold">عنوان / شرح ویدیو</Label>
                          <Input
                            value={videoCaption}
                            onChange={(e) => setVideoCaption(e.target.value)}
                            placeholder="مثلاً: گزارش کوتاه افتتاحیه سمینار"
                            className="text-xs bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] font-bold">فیلم‌بردار / منبع (اختیاری)</Label>
                          <Input
                            value={videoCredit}
                            onChange={(e) => setVideoCredit(e.target.value)}
                            placeholder="تیم رسانه بایونوا"
                            className="text-xs bg-white dark:bg-slate-900"
                          />
                        </div>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="sm"
                      disabled={addingVideo || !resolvedNewVideo}
                      className="bg-navy hover:bg-navy/90 dark:bg-primary text-white text-xs font-bold gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{addingVideo ? 'در حال ثبت ویدیو...' : 'افزودن ویدیو به آلبوم'}</span>
                    </Button>
                  </form>

                  {/* 3. Existing Media Items Grid */}
                  {(selectedAlbum.items || []).length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      هنوز تصویر یا ویدیویی به این آلبوم اضافه نشده است.
                    </p>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {(selectedAlbum.items || []).map((item: ArchiveMediaItem, idx: number) => {
                        const isCover = selectedAlbum.coverImageUrl === item.mediaUrl
                        const thumb =
                          item.type === 'video'
                            ? resolveSafeMediaImageUrl(item.posterUrl || '')
                            : resolveSafeMediaImageUrl(item.mediaUrl)
                        const isEditing = editingItemId === item.id

                        return (
                          <div
                            key={item.id}
                            className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex flex-col"
                          >
                            <button
                              type="button"
                              onClick={() => setLightboxIndex(idx)}
                              className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900"
                            >
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={item.caption || 'پیش‌نمایش رسانه'}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-white/75">
                                  {item.type === 'video' ? (
                                    <Film className="h-7 w-7 text-violet-300" />
                                  ) : (
                                    <ImageIcon className="h-7 w-7 text-violet-300" />
                                  )}
                                </div>
                              )}
                              <div className="absolute top-2 right-2 flex items-center gap-1.5">
                                <span className="rounded-md bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-white">
                                  {item.type === 'video' ? 'ویدیو' : 'تصویر'}
                                </span>
                                {isCover && (
                                  <span className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-bold text-white">
                                    کاور آلبوم
                                  </span>
                                )}
                              </div>
                            </button>

                            <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <Input
                                    value={editCaption}
                                    onChange={(e) => setEditCaption(e.target.value)}
                                    placeholder="کپشن یا توضیح این تصویر/ویدیو..."
                                    className="h-8 text-xs bg-white dark:bg-slate-900"
                                  />
                                  <Input
                                    value={editCredit}
                                    onChange={(e) => setEditCredit(e.target.value)}
                                    placeholder="نام عکاس یا ثبت‌کننده..."
                                    className="h-8 text-xs bg-white dark:bg-slate-900"
                                  />
                                  {item.type === 'video' && (
                                    <div className="space-y-1.5">
                                      <AssetUpload
                                        accept=".jpg,.jpeg,.png,.webp"
                                        maxSizeMB={10}
                                        purpose="archive_video_poster"
                                        onUploaded={(file) => setEditPosterUrl(file.url)}
                                      />
                                      <Input
                                        dir="ltr"
                                        value={editPosterUrl}
                                        onChange={(e) => setEditPosterUrl(e.target.value)}
                                        placeholder="نشانی تصویر کاور ویدیو (اختیاری)"
                                        className="h-8 text-left text-[11px] font-mono bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                  )}
                                  <div className="flex items-center gap-1.5">
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={savingItem}
                                      onClick={() => void handleSaveItemMeta(item.id, item.type === 'video')}
                                      className="h-7 bg-primary text-white text-[11px] font-bold gap-1 px-2.5"
                                    >
                                      <Check className="h-3 w-3" />
                                      <span>ذخیره</span>
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setEditingItemId(null)}
                                      className="h-7 text-[11px]"
                                    >
                                      انصراف
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2">
                                    {resolveMediaCaption(item, idx, selectedAlbum.title)}
                                  </p>
                                  {!item.caption?.trim() && (
                                    <p className="text-[10px] text-amber-600 dark:text-amber-400">
                                      کپشن خودکار (برای توضیح دقیق‌تر «ویرایش» را بزنید)
                                    </p>
                                  )}
                                  {item.credit && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">ثبت: {item.credit}</p>
                                  )}
                                </div>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => void handleMoveItem(idx, -1)}
                                    title="انتقال به قبل"
                                    className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-30"
                                  >
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === (selectedAlbum.items || []).length - 1}
                                    onClick={() => void handleMoveItem(idx, 1)}
                                    title="انتقال به بعد"
                                    className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-30"
                                  >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                  </button>
                                  {!isEditing && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingItemId(item.id)
                                        setEditCaption(item.caption || '')
                                        setEditCredit(item.credit || '')
                                        setEditPosterUrl(item.posterUrl || '')
                                      }}
                                      className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                                    >
                                      ویرایش
                                    </button>
                                  )}
                                  {item.type === 'photo' && !isCover && (
                                    <button
                                      type="button"
                                      onClick={() => void handleSetAsCover(item.mediaUrl)}
                                      className="rounded-md px-2 py-1 text-[11px] font-bold text-primary hover:bg-primary/10"
                                    >
                                      انتخاب کاور
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => void handleDeleteItem(item.id)}
                                  aria-label="حذف رسانه"
                                  className="rounded-md p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ArchiveMediaLightbox
        items={editorLightboxEntries}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </div>
  )
}
