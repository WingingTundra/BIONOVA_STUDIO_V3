import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch, apiJson } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import { configureQuestionTaxonomy } from '@/lib/questionBank'
import { AssetUpload } from '@/components/AssetUpload'
import {
  Plus,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  Eye,
  EyeOff,
  ExternalLink,
  Save,
  X,
  Building2,
  AlertTriangle,
} from 'lucide-react'
import { toast } from 'sonner'

type AdminDepartmentItem = {
  id: string
  title: string
  titleEn?: string
  slug: string
  description: string
  image?: string
  icon?: string
  visible: boolean
  archived: boolean
  order: number
  counts?: { questions: number; resources: number; exams: number }
}

const emptyForm = {
  id: '',
  title: '',
  titleEn: '',
  slug: '',
  description: '',
  image: '',
  visible: true,
  order: 10,
}

const slugify = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')

export function AdminDepartmentsManager() {
  const { reloadCms } = useContent()
  const [items, setItems] = useState<AdminDepartmentItem[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [slugTouched, setSlugTouched] = useState(false)
  const [reassignTarget, setReassignTarget] = useState<{
    id: string
    title: string
    references: any
    replacementId: string
  } | null>(null)

  const loadDepartments = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiJson<{ items: AdminDepartmentItem[] }>('/api/admin/departments')
      setItems(data.items || [])
    } catch (e: any) {
      toast.error(e.message || 'دریافت فهرست دپارتمان‌ها ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDepartments()
  }, [loadDepartments])

  const syncAll = async (taxonomy?: any, nextItems?: AdminDepartmentItem[]) => {
    if (taxonomy) {
      configureQuestionTaxonomy(taxonomy, true)
      window.dispatchEvent(new Event('question-taxonomy'))
    }
    if (nextItems) setItems(nextItems)
    await reloadCms().catch(() => {})
  }

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error('عنوان فارسی دپارتمان یا رشته تخصصی الزامی است.')
      return
    }
    const cleanSlug = slugify(form.slug || form.titleEn)
    if (form.id && (!cleanSlug || cleanSlug.length < 2)) {
      toast.error('نشانی انگلیسی (slug) معتبر مانند pharmacy یا physiotherapy وارد کنید.')
      return
    }
    setBusy(true)
    try {
      const isEdit = Boolean(form.id)
      const data = await apiJson<any>(
        isEdit ? `/api/admin/departments/${encodeURIComponent(form.id)}` : '/api/admin/departments',
        {
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: form.title.trim(),
            titleEn: form.titleEn.trim(),
            slug: cleanSlug || undefined,
            description: form.description.trim(),
            image: form.image.trim(),
            visible: form.visible,
            order: Number(form.order) || 10,
          }),
        }
      )
      await syncAll(data.taxonomy, data.items)
      setForm({ ...emptyForm, order: (data.items?.length || items.length) + 1 })
      setSlugTouched(false)
      toast.success(
        isEdit
          ? 'دپارتمان با موفقیت ویرایش شد و در تمام بخش‌های سایت به‌روز گردید.'
          : 'دپارتمان جدید ایجاد شد و بلافاصله در صفحه دپارتمان‌ها، بانک سؤال و آزمون‌ها در دسترس است.'
      )
    } catch (e: any) {
      toast.error(e.message || 'ذخیره دپارتمان ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const handleEdit = (dep: AdminDepartmentItem) => {
    setForm({
      id: dep.id,
      title: dep.title,
      titleEn: dep.titleEn || '',
      slug: dep.slug || dep.id,
      description: dep.description || '',
      image: dep.image || '',
      visible: dep.visible !== false,
      order: dep.order ?? 10,
    })
    setSlugTouched(true)
  }

  const handleToggleVisible = async (dep: AdminDepartmentItem) => {
    setBusy(true)
    try {
      const data = await apiJson<any>(`/api/admin/departments/${encodeURIComponent(dep.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: !dep.visible }),
      })
      await syncAll(data.taxonomy, data.items)
      toast.success(dep.visible ? 'دپارتمان از فهرست عمومی مخفی شد.' : 'دپارتمان در فهرست عمومی نمایش داده می‌شود.')
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const handleToggleArchive = async (dep: AdminDepartmentItem) => {
    setBusy(true)
    try {
      const data = await apiJson<any>(`/api/admin/departments/${encodeURIComponent(dep.id)}/archive`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: !dep.archived }),
      })
      await syncAll(data.taxonomy, data.items)
      toast.success(dep.archived ? 'دپارتمان بازیابی شد.' : 'دپارتمان بایگانی شد.')
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (dep: AdminDepartmentItem, replacementId = '') => {
    setBusy(true)
    try {
      const r = await apiFetch(`/api/admin/departments/${encodeURIComponent(dep.id)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(replacementId ? { replacementId } : {}),
      })
      const data = await r.json().catch(() => ({}))
      if (r.status === 409 && data.inUse) {
        const candidates = items.filter((d) => d.id !== dep.id && !d.archived)
        setReassignTarget({
          id: dep.id,
          title: dep.title,
          references: data.references,
          replacementId: candidates[0]?.id || '',
        })
        return
      }
      if (!r.ok) {
        toast.error(data.error || 'حذف دپارتمان ناموفق بود.')
        return
      }
      setReassignTarget(null)
      if (form.id === dep.id) setForm(emptyForm)
      await syncAll(data.taxonomy, data.items)
      toast.success(replacementId ? 'سوابق منتقل شد و دپارتمان با ایمنی حذف گردید.' : 'دپارتمان حذف شد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-emerald-600" />
              {form.id ? `ویرایش رشته / دپارتمان: ${form.title}` : 'افزودن رشته تخصصی یا دپارتمان جدید'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              هر رشته تخصصی جدید به‌صورت خودکار در باکس فیلتر رشته‌ها، صفحه دپارتمان‌ها، بانک سؤال و آزمون‌ها اضافه می‌شود (اگر نشانی انگلیسی خالی بماند، به‌صورت خودکار ساخته می‌شود).
            </p>
          </div>
          {form.id && (
            <button
              type="button"
              onClick={() => {
                setForm(emptyForm)
                setSlugTouched(false)
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              انصراف از ویرایش
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان فارسی رشته یا دپارتمان تخصصی *</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="مثلاً: فیزیوتراپی و توانبخشی بالینی"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان انگلیسی (اختیاری)</label>
            <input
              value={form.titleEn}
              onChange={(e) => {
                const val = e.target.value
                setForm((prev) => ({
                  ...prev,
                  titleEn: val,
                  slug: !slugTouched && !prev.id ? slugify(val) : prev.slug,
                }))
              }}
              placeholder="e.g. Physiotherapy & Rehabilitation"
              dir="ltr"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نشانی یکتا (URL Slug — اختیاری)</label>
            <input
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true)
                setForm({ ...form, slug: e.target.value })
              }}
              placeholder="خودکار ساخته می‌شود (مثلاً physiotherapy)"
              dir="ltr"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">توضیحات دپارتمان</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="معرفی علمی و حوزه‌های تخصصی این دپارتمان..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ترتیب نمایش</label>
              <input
                type="number"
                min={1}
                max={999}
                value={form.order}
                onChange={(e) => setForm({ ...form, order: Number(e.target.value) || 1 })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) => setForm({ ...form, visible: e.target.checked })}
              />
              نمایش عمومی در صفحه دپارتمان‌ها
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-600">تصویر دپارتمان (اختیاری):</span>
            <AssetUpload accept=".png,.jpg,.jpeg,.webp" onUploaded={(f) => setForm({ ...form, image: f.url })} />
            {form.image && (
              <button
                type="button"
                onClick={() => setForm({ ...form, image: '' })}
                className="text-xs text-rose-600 font-bold"
              >
                حذف تصویر
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {form.id ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {form.id ? 'ذخیره تغییرات دپارتمان' : 'ایجاد دپارتمان جدید'}
          </button>
        </div>
      </div>

      {/* Safe Delete Reassignment Box */}
      {reassignTarget && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div className="font-bold text-amber-950 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              دپارتمان «{reassignTarget.title}» دارای محتوای وابسته است ({reassignTarget.references.questions} سؤال،{' '}
              {reassignTarget.references.exams} آزمون، {reassignTarget.references.resources} منبع)
            </div>
            <button onClick={() => setReassignTarget(null)} className="text-slate-500">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-amber-900">
            به‌جای حذف مخرب، می‌توانید این دپارتمان را بایگانی کنید یا تمام سؤالات، آزمون‌ها و منابع آن را به دپارتمان دیگری منتقل نمایید:
          </p>
          <div className="flex flex-wrap gap-2">
            <select
              value={reassignTarget.replacementId}
              onChange={(e) => setReassignTarget({ ...reassignTarget, replacementId: e.target.value })}
              className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold"
            >
              {items
                .filter((d) => d.id !== reassignTarget.id && !d.archived)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    انتقال محتوا به: {d.title}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={busy || !reassignTarget.replacementId}
              onClick={() => {
                const dep = items.find((d) => d.id === reassignTarget.id)
                if (dep) handleDelete(dep, reassignTarget.replacementId)
              }}
              className="rounded-xl bg-rose-600 px-3.5 py-1.5 font-bold text-white hover:bg-rose-700"
            >
              انتقال سوابق و حذف ایمن
            </button>
          </div>
        </div>
      )}

      {/* Departments Grid */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900">فهرست دپارتمان‌های تخصصی ({items.length})</h4>
        </div>

        {loading && !items.length ? (
          <div className="py-8 text-center text-xs text-slate-500">در حال بارگذاری دپارتمان‌ها...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((dep) => (
              <div
                key={dep.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  dep.archived
                    ? 'border-slate-200 bg-slate-50 opacity-75'
                    : dep.visible === false
                      ? 'border-amber-200 bg-amber-50/30'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-[10px] font-bold text-white">
                          {dep.order}
                        </span>
                        <h5 className="font-black text-sm text-slate-900">{dep.title}</h5>
                        {dep.titleEn && <span className="text-[11px] text-slate-500 font-mono">({dep.titleEn})</span>}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">/departments/{dep.slug}</div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {dep.archived ? (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          بایگانی
                        </span>
                      ) : dep.visible === false ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          مخفی
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          عمومی
                        </span>
                      )}
                    </div>
                  </div>

                  {dep.description && (
                    <p className="text-xs text-slate-600 line-clamp-2 leading-6">{dep.description}</p>
                  )}

                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 pt-1">
                    <span>سؤالات: <b>{dep.counts?.questions ?? 0}</b></span>
                    <span>آزمون‌ها: <b>{dep.counts?.exams ?? 0}</b></span>
                    <span>منابع: <b>{dep.counts?.resources ?? 0}</b></span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleEdit(dep)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    ویرایش
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleVisible(dep)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {dep.visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {dep.visible ? 'مخفی‌سازی' : 'نمایش عمومی'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleArchive(dep)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                  >
                    {dep.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    {dep.archived ? 'بازیابی' : 'بایگانی'}
                  </button>
                  <Link
                    to={`/departments/${dep.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                  >
                    صفحه
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(dep)}
                    className="mr-auto rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    title="حذف ایمن"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
