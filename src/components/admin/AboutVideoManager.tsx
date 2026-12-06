import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Film, Image as ImageIcon, Play, Save, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { resolveSafePosterUrl, resolveShowcaseVideo } from '@/lib/videoEmbed'
import { AssetUpload } from '@/components/AssetUpload'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useSiteContent } from '@/context/SiteContentContext'

export function AboutVideoManager() {
  const { reloadContent } = useSiteContent()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [videoUrl, setVideoUrl] = useState('')
  const [posterUrl, setPosterUrl] = useState('')
  const [videoTitle, setVideoTitle] = useState('آشنایی با تیم و فضای علمی بایونوا')
  const [videoCaption, setVideoCaption] = useState(
    'نگاهی کوتاه به اعضای تیم، فرهنگ پژوهشی و مسیر ساخت آکادمی بایونوا.'
  )
  const [enabled, setEnabled] = useState(true)

  useEffect(() => {
    let active = true
    apiFetch('/api/site/content')
      .then((res) => (res.ok ? res.json() : {}))
      .then((rawData: Record<string, unknown>) => {
        if (!active || !rawData || typeof rawData !== 'object') return
        setVideoUrl(String(rawData.about_video_url || ''))
        setPosterUrl(String(rawData.about_video_poster || ''))
        if (rawData.about_video_title) setVideoTitle(String(rawData.about_video_title))
        if (rawData.about_video_caption) setVideoCaption(String(rawData.about_video_caption))
        setEnabled(rawData.about_video_enabled !== 'false')
      })
      .catch(() => {
        // non-blocking
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const resolvedVideo = useMemo(() => resolveShowcaseVideo(videoUrl), [videoUrl])
  const safePoster = useMemo(() => resolveSafePosterUrl(posterUrl), [posterUrl])
  const hasInvalidUrl = Boolean(videoUrl.trim() && !resolvedVideo)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (hasInvalidUrl) {
      toast.error('نشانی ویدیو معتبر نیست. فایل ویدیویی بارگذاری‌شده یا لینک آپارات، یوتیوب یا ویمیو وارد کنید.')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/site/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: {
            about_video_url: videoUrl.trim(),
            about_video_poster: posterUrl.trim(),
            about_video_title: videoTitle.trim() || 'آشنایی با تیم و فضای علمی بایونوا',
            about_video_caption: videoCaption.trim(),
            about_video_enabled: enabled ? 'true' : 'false'
          }
        })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'ذخیره تنظیمات ویدیوی درباره ما ناموفق بود.')
      await reloadContent()
      toast.success('تنظیمات ویدیوی معرفی صفحه «درباره ما» ذخیره شد.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ذخیره ویدیو.')
    } finally {
      setSaving(false)
    }
  }

  const handleClearVideo = async () => {
    setSaving(true)
    try {
      const res = await apiFetch('/api/site/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: {
            about_video_url: '',
            about_video_poster: '',
            about_video_enabled: 'true'
          }
        })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'حذف ویدیو ناموفق بود.')
      setVideoUrl('')
      setPosterUrl('')
      setEnabled(true)
      await reloadContent()
      toast.success('ویدیو حذف شد و جایگاه بالای صفحه «درباره ما» به حالت معرفی استودیو بازگشت.')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در حذف ویدیو.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      dir="rtl"
      aria-label="مدیریت ویدیوی معرفی بالای صفحه درباره ما"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="h-4 w-4 text-primary" />
            <span>ویدیوی معرفی تیم (نمایش در بالای صفحه «درباره ما»)</span>
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            می‌توانید فایل ویدیویی (MP4 / WebM) را مستقیم روی سرور بارگذاری کنید یا لینک آپارات، یوتیوب یا ویمیو را وارد کنید تا در بخش اول صفحه «درباره ما» نمایش داده شود.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button asChild size="sm" variant="outline" className="h-8 text-xs font-semibold gap-1.5">
            <Link to="/admin?tab=archives">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>مدیریت گالری و آرشیو</span>
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="h-8 text-xs font-semibold gap-1.5">
            <Link to="/about">
              <span>مشاهده صفحه درباره ما</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-4">در حال بارگذاری تنظیمات ویدیوی درباره ما...</p>
      ) : (
        <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
          {/* Left: Form Inputs */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold">۱. بارگذاری فایل ویدیو (MP4 / WebM / OGG) یا وارد کردن لینک</Label>
              <AssetUpload
                accept=".mp4,.webm,.ogg"
                maxSizeMB={100}
                purpose="about_video"
                onUploaded={(file) => setVideoUrl(file.url)}
              />
              <Input
                dir="ltr"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="/uploads/...mp4 یا https://www.aparat.com/v/... یا https://youtu.be/..."
                className="text-left text-xs font-mono"
              />
              {hasInvalidUrl && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  این نشانی پشتیبانی نمی‌شود. از فایل بارگذاری‌شده یا لینک معتبر آپارات، یوتیوب، ویمیو یا فایل مستقیم HTTPS استفاده کنید.
                </p>
              )}
              {resolvedVideo && (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  منبع معتبر شناسایی شد · {resolvedVideo.providerLabel}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-slate-500" />
                <span>۲. تصویر کاور پیش‌نمایش ویدیو (اختیاری)</span>
              </Label>
              <div className="grid sm:grid-cols-2 gap-2.5 items-center">
                <AssetUpload
                  accept=".jpg,.jpeg,.png,.webp"
                  maxSizeMB={5}
                  purpose="about_video_poster"
                  onUploaded={(file) => setPosterUrl(file.url)}
                />
                <Input
                  dir="ltr"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="/uploads/poster.jpg"
                  className="text-left text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">عنوان روی بخش ویدیو</Label>
                <Input
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  maxLength={140}
                  className="text-xs"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>نمایش بخش ویدیو در بالای صفحه «درباره ما»</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">توضیح کوتاه زیر عنوان ویدیو</Label>
              <Textarea
                rows={2}
                value={videoCaption}
                onChange={(e) => setVideoCaption(e.target.value)}
                maxLength={400}
                className="text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                type="submit"
                disabled={saving || hasInvalidUrl}
                className="gap-1.5 text-xs font-bold bg-primary text-white hover:bg-primary/90"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات ویدیو'}</span>
              </Button>

              {videoUrl && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void handleClearVideo()}
                  className="gap-1.5 text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف ویدیو</span>
                </Button>
              )}
            </div>
          </div>

          {/* Right: Live 16:9 Preview */}
          <div className="lg:col-span-5 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">پیش‌نمایش زنده کادر ویدیو (۱۶:۹)</p>
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 relative">
              {resolvedVideo?.kind === 'file' ? (
                <video
                  key={resolvedVideo.src}
                  src={resolvedVideo.src}
                  poster={safePoster || undefined}
                  controls
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : resolvedVideo?.kind === 'iframe' ? (
                <iframe
                  key={resolvedVideo.src}
                  src={resolvedVideo.src}
                  title={videoTitle || 'پیش‌نمایش ویدیوی بایونوا'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-slate-300 bg-gradient-to-br from-slate-950 via-navy to-slate-900">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white mb-3">
                    <Play className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-bold text-white">هنوز ویدیویی ثبت نشده است</p>
                  <p className="mt-1 text-[11px] text-slate-400 leading-5">
                    تا زمان بارگذاری ویدیو، جایگاه استودیویی «به‌زودی» در بالای صفحه درباره ما نمایش داده می‌شود.
                  </p>
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {enabled
                ? 'وضعیت نمایش: فعال در بالای صفحه درباره ما'
                : 'وضعیت نمایش: غیرفعال (بخش ویدیو در صفحه درباره ما مخفی است)'}
            </p>
          </div>
        </form>
      )}
    </section>
  )
}
