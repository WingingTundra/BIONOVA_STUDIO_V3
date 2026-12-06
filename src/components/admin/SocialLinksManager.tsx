import { apiFetch } from '@/lib/api'
import React, { useState, useEffect } from 'react'
import {
  Share2,
  Plus,
  Trash2,
  Edit,
  ExternalLink,
  CheckCircle2,
  X,
  Globe,
  Send,
  Video,
  Sparkles,
  Save
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import type { SocialMediaLink } from '@/lib/content'

export function SocialLinksManager() {
  const [links, setLinks] = useState<SocialMediaLink[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  // Form fields
  const [title, setTitle] = useState('')
  const [platform, setPlatform] = useState<string>('telegram')
  const [url, setUrl] = useState('')
  const [icon, setIcon] = useState('Send')
  const [showInHeader, setShowInHeader] = useState(true)
  const [showInFooter, setShowInFooter] = useState(true)
  const [active, setActive] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchLinks = () => {
    setLoading(true)
    apiFetch('/api/social-links')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setLinks(data)
        }
      })
      .catch(() => toast.error('خطا در دریافت شبکه‌های اجتماعی'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchLinks()
  }, [])

  const handleApplyPreset = (type: string) => {
    if (type === 'eitaa') {
      setTitle('کانال ایتا')
      setPlatform('eitaa')
      setUrl('https://eitaa.com/bionova_ac')
      setIcon('Send')
    } else if (type === 'bale') {
      setTitle('کانال بله')
      setPlatform('bale')
      setUrl('https://ble.ir/bionova_ac')
      setIcon('Send')
    } else if (type === 'aparat') {
      setTitle('کانال ویدیوهای آپارات')
      setPlatform('aparat')
      setUrl('https://www.aparat.com/bionova_ac')
      setIcon('Video')
    } else if (type === 'twitter') {
      setTitle('حساب توییتر / X')
      setPlatform('twitter')
      setUrl('https://x.com/bionova_ac')
      setIcon('Globe')
    } else if (type === 'discord') {
      setTitle('سرور دیسکورد دانشجویان')
      setPlatform('other')
      setUrl('https://discord.gg/bionova')
      setIcon('Globe')
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !url.trim()) {
      toast.error('عنوان و آدرس اینترنتی (URL) الزامی است.')
      return
    }

    setIsSubmitting(true)
    try {
      if (editingId) {
        // Edit existing
        const res = await apiFetch(`/api/social-links/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            platform,
            url: url.trim(),
            icon,
            showInHeader,
            showInFooter,
            active
          })
        })
        if (res.ok) {
          toast.success('شبکه اجتماعی با موفقیت به‌روزرسانی شد.')
          resetForm()
          fetchLinks()
        }
      } else {
        // Add new
        const res = await apiFetch('/api/social-links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            platform,
            url: url.trim(),
            icon,
            showInHeader,
            showInFooter,
            active
          })
        })
        if (res.ok) {
          toast.success('پلتفرم اجتماعی جدید با موفقیت اضافه شد.')
          resetForm()
          fetchLinks()
        }
      }
    } catch {
      toast.error('خطای شبکه در ذخیره اطلاعات')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (link: SocialMediaLink) => {
    setEditingId(link.id)
    setTitle(link.title)
    setPlatform(link.platform)
    setUrl(link.url)
    setIcon(link.icon || 'Globe')
    setShowInHeader(link.showInHeader ?? true)
    setShowInFooter(link.showInFooter ?? true)
    setActive(link.active)
    setShowAddForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!(await confirmAction('آیا از حذف این شبکه اجتماعی اطمینان دارید؟', { title: 'حذف شبکه اجتماعی', confirmLabel: 'بله، حذف شود' }))) return
    try {
      const res = await apiFetch(`/api/social-links/${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('پلتفرم با موفقیت حذف شد.')
        fetchLinks()
      }
    } catch {
      toast.error('خطای شبکه')
    }
  }

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setPlatform('telegram')
    setUrl('')
    setIcon('Send')
    setShowAddForm(false)
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-pink-500 to-indigo-600 text-white shadow-md">
              <Share2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-navy dark:text-white">
                مدیریت شبکه‌ها و کانال‌های اجتماعی (Social Media Platforms)
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                افزودن نامحدود پلتفرم‌های جدید (تلگرام، ایتا، بله، آپارات، یوتیوب، اینستاگرام، لینکدین و...) و کنترل نمایش در هدر و فوتر سایت
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => {
              resetForm()
              setShowAddForm(!showAddForm)
            }}
            className="gap-2 bg-navy font-extrabold text-white hover:bg-navy/90 shadow"
          >
            <Plus className="h-4 w-4" />
            {showAddForm ? 'بستن فرم' : 'افزودن پلتفرم جدید'}
          </Button>
        </div>
      </div>

      {/* Add / Edit Form Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-purple-200 bg-purple-50/40 p-6 shadow-md dark:border-purple-900/50 dark:bg-purple-950/20 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-purple-100 dark:border-purple-900/50 pb-3">
            <h3 className="font-extrabold text-sm text-navy dark:text-white flex items-center gap-2">
              <Share2 className="h-4 w-4 text-primary" />
              {editingId ? 'ویرایش پلتفرم اجتماعی' : 'ثبت پلتفرم یا شبکه اجتماعی جدید'}
            </h3>

            {/* Presets */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 text-[11px]">پلتفرم‌های پیشنهادی:</span>
              <button
                type="button"
                onClick={() => handleApplyPreset('eitaa')}
                className="rounded bg-white px-2 py-0.5 font-bold text-amber-700 shadow-xs border text-[11px]"
              >
                ایتا
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('bale')}
                className="rounded bg-white px-2 py-0.5 font-bold text-emerald-700 shadow-xs border text-[11px]"
              >
                بله
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('aparat')}
                className="rounded bg-white px-2 py-0.5 font-bold text-rose-700 shadow-xs border text-[11px]"
              >
                آپارات
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('twitter')}
                className="rounded bg-white px-2 py-0.5 font-bold text-slate-800 shadow-xs border text-[11px]"
              >
                توییتر / X
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                نام نمایشی پلتفرم:
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: کانال رسمی تلگرام بایونوا"
                className="bg-white text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">نوع پلتفرم:</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="telegram">تلگرام (Telegram)</option>
                <option value="instagram">اینستاگرام (Instagram)</option>
                <option value="linkedin">لینکدین (LinkedIn)</option>
                <option value="youtube">یوتیوب (YouTube)</option>
                <option value="aparat">آپارات (Aparat)</option>
                <option value="bale">پیام‌رسان بله (Bale)</option>
                <option value="eitaa">پیام‌رسان ایتا (Eitaa)</option>
                <option value="twitter">توییتر / X</option>
                <option value="other">سایر پلتفرم‌ها</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                آدرس اینترنتی کامل (URL):
              </label>
              <Input
                dir="ltr"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://t.me/bionova_ac"
                className="bg-white text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs border-t border-purple-100 dark:border-purple-900/50 pt-3">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showInHeader}
                onChange={(e) => setShowInHeader(e.target.checked)}
                className="rounded text-primary"
              />
              نمایش در هدر و منوی بالای سایت
            </label>

            <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showInFooter}
                onChange={(e) => setShowInFooter(e.target.checked)}
                className="rounded text-primary"
              />
              نمایش در پاورقی (فوتر) سایت
            </label>

            <label className="flex items-center gap-2 cursor-pointer font-bold text-emerald-700 dark:text-emerald-400">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="rounded text-emerald-600"
              />
              وضعیت فعال
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={resetForm}>
              انصراف
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-2 bg-emerald-600 font-extrabold text-white hover:bg-emerald-700"
            >
              {isSubmitting ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'افزودن پلتفرم'}
            </Button>
          </div>
        </form>
      )}

      {/* Social Links Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {links.map((link) => (
          <div
            key={link.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition-all hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary dark:text-violet-300">
                  {link.platform.toUpperCase()}
                </span>

                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    link.active
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {link.active ? 'فعال' : 'غیرفعال'}
                </span>
              </div>

              <h3 className="mt-3 text-sm font-extrabold text-navy dark:text-white">{link.title}</h3>

              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="mt-1 block font-mono text-xs text-slate-500 hover:text-primary transition-colors truncate"
              >
                {link.url}
              </a>

              <div className="mt-4 flex items-center gap-2 text-[11px] text-muted-foreground">
                {link.showInHeader && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium dark:bg-slate-800">
                    ✓ هدر
                  </span>
                )}
                {link.showInFooter && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium dark:bg-slate-800">
                    ✓ فوتر
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
              <Button
                asChild
                size="sm"
                variant="ghost"
                className="text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5 ml-1" />
                  مشاهده لینک
                </a>
              </Button>

              <div className="flex items-center gap-1">
                <Button size="sm" variant="outline" onClick={() => handleEdit(link)} className="text-xs font-bold">
                  <Edit className="h-3.5 w-3.5 ml-1" />
                  ویرایش
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDelete(link.id)}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
