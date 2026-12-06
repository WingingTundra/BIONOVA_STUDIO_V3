import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  GripVertical,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { apiFetch, apiJson } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import { configureQuestionTaxonomy, type DepartmentChangeLogEntry } from '@/lib/questionBank'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export interface ManagedMajorRecord {
  id: string
  title: string
  titleEn?: string
  slug: string
  description: string
  visible: boolean
  archived: boolean
  order: number
  updatedAt?: string
  updatedBy?: string
  history?: DepartmentChangeLogEntry[]
  counts?: {
    questions: number
    resources: number
    exams: number
  }
}

type FilterMode = 'all' | 'core' | 'specialized' | 'archived'

const EMPTY_FORM = {
  id: '',
  title: '',
  titleEn: '',
  slug: '',
  description: '',
  order: 20,
  visible: true,
}

const ACTION_LABELS: Record<string, string> = {
  create: 'ایجاد',
  update: 'ویرایش',
  reorder: 'تغییر ترتیب',
  archive: 'بایگانی',
  restore: 'بازیابی',
  delete: 'حذف',
}

const slugify = (raw: string) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')

const isSpecializedTitle = (item: Pick<ManagedMajorRecord, 'id' | 'title'>) =>
  item.id.startsWith('dept-') || item.title.trim().length > 14

const formatTimestamp = (iso?: string) => {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('fa-IR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Centralized Admin Dashboard component for adding, editing, reordering (drag-and-drop),
 * exporting JSON backups, inspecting per-entry change logs, and safely deleting
 * specialized majors and professional titles in the unified backend data service.
 */
export function SpecializedMajorsManager() {
  const { reloadCms } = useContent()
  const [items, setItems] = useState<ManagedMajorRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [reordering, setReordering] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const [slugTouched, setSlugTouched] = useState(false)
  const [search, setSearch] = useState('')
  const [filterMode, setFilterMode] = useState<FilterMode>('all')

  // Drag-and-drop state
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)

  // Per-entry change log drawer state
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null)
  const [historyCache, setHistoryCache] = useState<Record<string, DepartmentChangeLogEntry[]>>({})

  // Bulk selection & action state
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const selectAllRef = useRef<HTMLInputElement>(null)

  const [reassignTarget, setReassignTarget] = useState<{
    id: string
    title: string
    references: { questions: number; exams: number; resources: number }
    replacementId: string
  } | null>(null)

  const [bulkReassign, setBulkReassign] = useState<{
    ids: string[]
    references: { questions: number; exams: number; resources: number }
    blockedItems: Array<{ id: string; title: string }>
    replacementId: string
  } | null>(null)

  const loadMajors = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<{ items: ManagedMajorRecord[] }>('/api/admin/departments')
      const list = Array.isArray(data?.items) ? data.items : []
      setItems(list)
      setForm((prev) => (prev.id ? prev : { ...prev, order: list.length + 1 }))
    } catch (e: any) {
      setError(e.message || 'بارگذاری فهرست رشته‌ها و عناوین تخصصی ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadMajors()
  }, [loadMajors])

  const syncCentralizedStores = async (taxonomy?: any, nextItems?: ManagedMajorRecord[]) => {
    if (taxonomy) {
      configureQuestionTaxonomy(taxonomy, true)
      window.dispatchEvent(new Event('question-taxonomy'))
    }
    if (Array.isArray(nextItems)) {
      setItems(nextItems)
      const validIds = new Set(nextItems.map((it) => it.id))
      setSelectedIds((prev) => prev.filter((id) => validIds.has(id)))
      setHistoryCache((prev) => {
        const next = { ...prev }
        for (const it of nextItems) {
          if (Array.isArray(it.history)) next[it.id] = it.history
        }
        return next
      })
    }
    await reloadCms().catch(() => {})
  }

  const resetForm = (nextOrder?: number) => {
    setForm({ ...EMPTY_FORM, order: nextOrder ?? items.length + 1 })
    setSlugTouched(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanTitle = form.title.trim()
    if (!cleanTitle) {
      toast.error('وارد کردن عنوان فارسی رشته یا عنوان تخصصی الزامی است.')
      return
    }
    const cleanSlug = slugify(form.slug || form.titleEn)
    if (form.id && (!cleanSlug || cleanSlug.length < 2)) {
      toast.error('برای ویرایش، یک نشانی انگلیسی معتبر (حداقل ۲ کاراکتر) وارد کنید.')
      return
    }

    setSaving(true)
    try {
      const isEdit = Boolean(form.id)
      const data = await apiJson<any>(
        isEdit ? `/api/admin/departments/${encodeURIComponent(form.id)}` : '/api/admin/departments',
        {
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanTitle,
            titleEn: form.titleEn.trim(),
            slug: cleanSlug || undefined,
            description: form.description.trim(),
            order: Number(form.order) || items.length + 1,
            visible: form.visible,
          }),
        }
      )
      await syncCentralizedStores(data.taxonomy, data.items)
      resetForm((data.items?.length || items.length) + 1)
      toast.success(
        isEdit
          ? `عنوان «${cleanTitle}» به‌روزرسانی شد و در تمام بخش‌های سایت ذخیره گردید.`
          : `عنوان جدید «${cleanTitle}» اضافه شد و بلافاصله در فیلتر رشته‌ها و بانک سؤال فعال است.`
      )
    } catch (e: any) {
      toast.error(e.message || 'ذخیره اطلاعات در سرور ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const handleStartEdit = (item: ManagedMajorRecord) => {
    setForm({
      id: item.id,
      title: item.title,
      titleEn: item.titleEn || '',
      slug: item.slug || item.id,
      description: item.description || '',
      order: item.order ?? 10,
      visible: item.visible !== false,
    })
    setSlugTouched(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleToggleVisibility = async (item: ManagedMajorRecord) => {
    setBusyId(item.id)
    try {
      const data = await apiJson<any>(`/api/admin/departments/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: !item.visible }),
      })
      await syncCentralizedStores(data.taxonomy, data.items)
      toast.success(!item.visible ? 'این عنوان در صفحه عمومی نمایش داده می‌شود.' : 'این عنوان از نمایش عمومی مخفی شد.')
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت نمایش ناموفق بود.')
    } finally {
      setBusyId('')
    }
  }

  const handleToggleArchive = async (item: ManagedMajorRecord) => {
    setBusyId(item.id)
    try {
      const data = await apiJson<any>(
        `/api/admin/question-taxonomy/departments/${encodeURIComponent(item.id)}/archive`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ archived: !item.archived }),
        }
      )
      await syncCentralizedStores(data)
      await loadMajors()
      toast.success(!item.archived ? 'عنوان به بایگانی منتقل شد.' : 'عنوان از بایگانی بازیابی شد.')
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت بایگانی ناموفق بود.')
    } finally {
      setBusyId('')
    }
  }

  const handleDelete = async (item: ManagedMajorRecord, replacementId = '') => {
    setBusyId(item.id)
    try {
      const res = await apiFetch(`/api/admin/departments/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(replacementId ? { replacementId } : {}),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409 && data.inUse) {
        const candidates = items.filter((d) => d.id !== item.id && !d.archived)
        setReassignTarget({
          id: item.id,
          title: item.title,
          references: data.references || { questions: 0, exams: 0, resources: 0 },
          replacementId: candidates[0]?.id || '',
        })
        return
      }
      if (!res.ok) {
        toast.error(data.error || 'حذف عنوان ناموفق بود.')
        return
      }
      setReassignTarget(null)
      if (form.id === item.id) resetForm()
      await syncCentralizedStores(data.taxonomy, data.items)
      toast.success(
        replacementId
          ? `سوابق منتقل شد و عنوان «${item.title}» به‌صورت ایمن حذف گردید.`
          : `عنوان «${item.title}» با موفقیت حذف شد.`
      )
    } catch (e: any) {
      toast.error(e.message || 'حذف عنوان ناموفق بود.')
    } finally {
      setBusyId('')
    }
  }

  const handleBulkStatus = async (patch: { visible?: boolean; archived?: boolean }) => {
    if (selectedIds.length === 0 || bulkBusy) return
    setBulkBusy(true)
    setConfirmBulkDelete(false)
    try {
      const data = await apiJson<any>('/api/admin/departments/bulk-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds, ...patch }),
      })
      await syncCentralizedStores(data.taxonomy, data.items)
      setSelectedIds([])
      setBulkReassign(null)
      if (typeof patch.archived === 'boolean') {
        toast.success(
          patch.archived
            ? `${(data.updatedCount || selectedIds.length).toLocaleString('fa-IR')} عنوان به بایگانی منتقل شد.`
            : `${(data.updatedCount || selectedIds.length).toLocaleString('fa-IR')} عنوان از بایگانی بازیابی شد.`
        )
      } else {
        toast.success(
          patch.visible
            ? `نمایش عمومی برای ${(data.updatedCount || selectedIds.length).toLocaleString('fa-IR')} عنوان فعال شد.`
            : `${(data.updatedCount || selectedIds.length).toLocaleString('fa-IR')} عنوان از نمایش عمومی مخفی شد.`
        )
      }
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت دسته‌ای ناموفق بود.')
    } finally {
      setBulkBusy(false)
    }
  }

  const handleBulkDelete = async (replacementId = '') => {
    const targetIds = bulkReassign?.ids || selectedIds
    if (targetIds.length === 0 || bulkBusy) return
    setBulkBusy(true)
    try {
      const res = await apiFetch('/api/admin/departments/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: targetIds,
          ...(replacementId ? { replacementId } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409 && data.inUse) {
        const targetSet = new Set(targetIds)
        const candidates = items.filter((d) => !targetSet.has(d.id) && !d.archived)
        setConfirmBulkDelete(false)
        setBulkReassign({
          ids: targetIds,
          references: data.references || { questions: 0, exams: 0, resources: 0 },
          blockedItems: Array.isArray(data.blockedItems) ? data.blockedItems : [],
          replacementId: candidates[0]?.id || '',
        })
        return
      }
      if (!res.ok) {
        toast.error(data.error || 'حذف دسته‌ای عناوین ناموفق بود.')
        return
      }
      const deletedSet = new Set(targetIds)
      if (form.id && deletedSet.has(form.id)) resetForm()
      setBulkReassign(null)
      setConfirmBulkDelete(false)
      setSelectedIds([])
      await syncCentralizedStores(data.taxonomy, data.items)
      toast.success(
        replacementId
          ? `سوابق منتقل شد و ${(data.deletedCount || targetIds.length).toLocaleString('fa-IR')} عنوان به‌صورت ایمن حذف گردید.`
          : `${(data.deletedCount || targetIds.length).toLocaleString('fa-IR')} عنوان با موفقیت حذف شد.`
      )
    } catch (e: any) {
      toast.error(e.message || 'حذف دسته‌ای ناموفق بود.')
    } finally {
      setBulkBusy(false)
    }
  }

  const persistReorder = async (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId || reordering) return
    const fullSorted = [...items].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    const visibleIds = filteredItems.map((i) => i.id)
    const fromVisIdx = visibleIds.indexOf(sourceId)
    const toVisIdx = visibleIds.indexOf(targetId)
    if (fromVisIdx < 0 || toVisIdx < 0) return

    const reorderedVisible = [...visibleIds]
    const [moved] = reorderedVisible.splice(fromVisIdx, 1)
    reorderedVisible.splice(toVisIdx, 0, moved)

    // Place the reordered subset back into the exact positions occupied in the full sorted array
    const visibleSet = new Set(visibleIds)
    let ptr = 0
    const nextFullIds = fullSorted.map((item) => (visibleSet.has(item.id) ? reorderedVisible[ptr++] : item.id))

    const byId = new Map(fullSorted.map((i) => [i.id, i]))
    const optimistic = nextFullIds.map((id, idx) => ({
      ...byId.get(id)!,
      order: idx + 1,
    }))

    const previousItems = items
    setItems(optimistic)
    setReordering(true)
    try {
      const data = await apiJson<any>('/api/admin/departments/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: nextFullIds }),
      })
      await syncCentralizedStores(data.taxonomy, data.items)
      toast.success('ترتیب جدید رشته‌ها و عناوین تخصصی ذخیره شد.')
    } catch (e: any) {
      setItems(previousItems)
      toast.error(e.message || 'ذخیره ترتیب جدید ناموفق بود.')
    } finally {
      setReordering(false)
    }
  }

  const handleToggleHistory = async (item: ManagedMajorRecord) => {
    if (expandedHistoryId === item.id) {
      setExpandedHistoryId(null)
      return
    }
    setExpandedHistoryId(item.id)
    setHistoryLoadingId(item.id)
    try {
      const data = await apiJson<{ history?: DepartmentChangeLogEntry[] }>(
        `/api/admin/departments/${encodeURIComponent(item.id)}/history`
      )
      if (Array.isArray(data?.history)) {
        setHistoryCache((prev) => ({ ...prev, [item.id]: data.history! }))
      }
    } catch {
      // Fallback to inline history already loaded with /api/admin/departments
    } finally {
      setHistoryLoadingId(null)
    }
  }

  const handleExportJson = () => {
    const sorted = [...items].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    const payload = {
      schema: 'bionova.specialized_majors.v1',
      exportedAt: new Date().toISOString(),
      totalCount: sorted.length,
      coreCount: sorted.filter((i) => !isSpecializedTitle(i)).length,
      specializedCount: sorted.filter((i) => isSpecializedTitle(i)).length,
      items: sorted.map((item) => ({
        id: item.id,
        title: item.title,
        titleEn: item.titleEn || '',
        slug: item.slug,
        description: item.description || '',
        category: isSpecializedTitle(item) ? 'specialized' : 'core',
        order: item.order ?? 99,
        visible: item.visible !== false,
        archived: Boolean(item.archived),
        updatedAt: item.updatedAt || null,
        updatedBy: item.updatedBy || null,
        counts: item.counts || { questions: 0, resources: 0, exams: 0 },
        history: historyCache[item.id] || item.history || [],
      })),
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `bionova-specialized-majors-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success(`فایل پشتیبان JSON شامل ${sorted.length.toLocaleString('fa-IR')} رشته و عنوان تخصصی دانلود شد.`)
  }

  const stats = useMemo(() => {
    const active = items.filter((i) => !i.archived)
    const core = active.filter((i) => !isSpecializedTitle(i))
    const specialized = active.filter((i) => isSpecializedTitle(i))
    const visible = active.filter((i) => i.visible !== false)
    const archived = items.filter((i) => i.archived)
    return {
      total: items.length,
      coreCount: core.length,
      specializedCount: specialized.length,
      visibleCount: visible.length,
      archivedCount: archived.length,
    }
  }, [items])

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return items
      .filter((item) => {
        if (filterMode === 'archived') return item.archived
        if (item.archived && filterMode !== 'all') return false
        if (filterMode === 'core' && isSpecializedTitle(item)) return false
        if (filterMode === 'specialized' && !isSpecializedTitle(item)) return false
        if (!needle) return true
        return (
          item.title.toLowerCase().includes(needle) ||
          (item.titleEn || '').toLowerCase().includes(needle) ||
          item.slug.toLowerCase().includes(needle) ||
          item.id.toLowerCase().includes(needle) ||
          (item.description || '').toLowerCase().includes(needle) ||
          (item.updatedBy || '').toLowerCase().includes(needle)
        )
      })
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
  }, [items, search, filterMode])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const visibleSelectedCount = useMemo(
    () => filteredItems.filter((item) => selectedSet.has(item.id)).length,
    [filteredItems, selectedSet]
  )

  const allVisibleSelected = filteredItems.length > 0 && visibleSelectedCount === filteredItems.length
  const someVisibleSelected = visibleSelectedCount > 0 && !allVisibleSelected

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected
    }
  }, [someVisibleSelected])

  useEffect(() => {
    if (selectedIds.length === 0) setConfirmBulkDelete(false)
  }, [selectedIds.length])

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const toggleSelectVisible = () => {
    const visibleIds = filteredItems.map((i) => i.id)
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds)
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)))
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])])
    }
  }

  return (
    <div dir="rtl" className="space-y-6">
      {/* Header + Summary Metrics Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary shrink-0" />
              <span>مدیریت رشته‌های تخصصی و عناوین حرفه‌ای</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-6 max-w-2xl">
              تمامی رشته‌های پایه و عناوین تخصصی ثبت‌شده در این بخش به‌صورت متمرکز در پایگاه داده ذخیره شده و
              بلافاصله در اطلس سؤال، آزمون‌های دپارتمان، جست‌وجو و منوی سایت همگام‌سازی می‌شوند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || items.length === 0}
              onClick={handleExportJson}
              className="gap-1.5 text-xs font-bold whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              خروجی JSON (پشتیبان)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void loadMajors()}
              className="gap-1.5 text-xs font-bold whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              بروزرسانی فهرست
            </Button>
          </div>
        </div>

        {/* Clean Tabular Metrics Row (no nested card shadows or pills) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="border-l border-slate-100 dark:border-slate-800 pl-3 last:border-l-0">
            <p className="text-slate-500 dark:text-slate-400 font-semibold">کل عناوین ثبت‌شده</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {stats.total.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="border-l border-slate-100 dark:border-slate-800 pl-3 last:border-l-0">
            <p className="text-slate-500 dark:text-slate-400 font-semibold">رشته‌های پایه</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {stats.coreCount.toLocaleString('fa-IR')}
            </p>
          </div>
          <div className="border-l border-slate-100 dark:border-slate-800 pl-3 last:border-l-0">
            <p className="text-slate-500 dark:text-slate-400 font-semibold">گرایش‌ها و عناوین تخصصی</p>
            <p className="mt-1 text-xl font-extrabold text-primary tabular-nums">
              {stats.specializedCount.toLocaleString('fa-IR')}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400 font-semibold">فعال در نمایش عمومی</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {stats.visibleCount.toLocaleString('fa-IR')}
            </p>
          </div>
        </div>
      </section>

      {/* Add / Edit Specialized Major Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {form.id ? `ویرایش عنوان: ${form.title}` : 'افزودن رشته تخصصی یا عنوان حرفه‌ای جدید'}
          </h3>
          {form.id && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => resetForm()}
              className="gap-1 text-xs font-bold"
            >
              <X className="h-3.5 w-3.5" />
              انصراف از ویرایش
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              عنوان فارسی رشته یا تخصص *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="مثلاً: فیزیوتراپی و توانبخشی بالینی"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              عنوان انگلیسی (اختیاری)
            </label>
            <input
              value={form.titleEn}
              onChange={(e) => {
                const val = e.target.value
                setForm((p) => ({
                  ...p,
                  titleEn: val,
                  slug: !slugTouched && !p.id ? slugify(val) : p.slug,
                }))
              }}
              placeholder="e.g. Clinical Physiotherapy"
              dir="ltr"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              نشانی انگلیسی Slug (اختیاری)
            </label>
            <input
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true)
                setForm((p) => ({ ...p, slug: e.target.value }))
              }}
              placeholder="خودکار ساخته می‌شود"
              dir="ltr"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="md:col-span-8">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              توضیحات کوتاه تخصصی (اختیاری)
            </label>
            <input
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="معرفی کوتاه حوزه بالینی، پژوهشی یا آموزشی این عنوان..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              ترتیب نمایش
            </label>
            <input
              type="number"
              min={1}
              max={999}
              value={form.order}
              onChange={(e) => setForm((p) => ({ ...p, order: Number(e.target.value) || 1 }))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="md:col-span-2 flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) => setForm((p) => ({ ...p, visible: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <span>نمایش عمومی</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            عناوین جدید بدون حذف موارد موجود اضافه شده و با کشیدن ردیف‌ها (Drag &amp; Drop) می‌توانید ترتیب نمایش را تغییر دهید.
          </p>
          <Button
            type="submit"
            disabled={saving || !form.title.trim()}
            size="sm"
            className="gap-1.5 px-4 text-xs font-bold whitespace-nowrap"
          >
            {form.id ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{saving ? 'در حال ذخیره...' : form.id ? 'ذخیره تغییرات' : 'افزودن به سامانه'}</span>
          </Button>
        </div>
      </form>

      {/* Safe Delete Reassignment Banner */}
      {reassignTarget && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3 text-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 font-bold text-amber-950 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                عنوان «{reassignTarget.title}» دارای محتوای متصل است ({reassignTarget.references.questions.toLocaleString('fa-IR')} سؤال ·{' '}
                {reassignTarget.references.exams.toLocaleString('fa-IR')} آزمون ·{' '}
                {reassignTarget.references.resources.toLocaleString('fa-IR')} منبع). پیش از حذف، مقصد انتقال را مشخص کنید:
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReassignTarget(null)}
              aria-label="بستن"
              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={reassignTarget.replacementId}
              onChange={(e) => setReassignTarget({ ...reassignTarget, replacementId: e.target.value })}
              className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
            >
              {items
                .filter((d) => d.id !== reassignTarget.id && !d.archived)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    انتقال به: {d.title}
                  </option>
                ))}
            </select>
            <Button
              type="button"
              size="sm"
              disabled={busyId === reassignTarget.id || !reassignTarget.replacementId}
              onClick={() => {
                const targetItem = items.find((i) => i.id === reassignTarget.id)
                if (targetItem) void handleDelete(targetItem, reassignTarget.replacementId)
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              انتقال سوابق و حذف ایمن
            </Button>
          </div>
        </div>
      )}

      {/* Batch Safe Delete Reassignment Banner */}
      {bulkReassign && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3 text-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 font-bold text-amber-950 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>
                  حذف دسته‌ای {bulkReassign.ids.length.toLocaleString('fa-IR')} عنوان نیازمند انتقال محتوای متصل است (
                  {bulkReassign.references.questions.toLocaleString('fa-IR')} سؤال ·{' '}
                  {bulkReassign.references.exams.toLocaleString('fa-IR')} آزمون ·{' '}
                  {bulkReassign.references.resources.toLocaleString('fa-IR')} منبع).
                </p>
                {bulkReassign.blockedItems.length > 0 && (
                  <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    عناوین دارای سابقه: {bulkReassign.blockedItems.map((b) => b.title).join('، ')}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBulkReassign(null)}
              aria-label="بستن"
              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkReassign.replacementId}
              onChange={(e) => setBulkReassign({ ...bulkReassign, replacementId: e.target.value })}
              className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
            >
              {items
                .filter((d) => !bulkReassign.ids.includes(d.id) && !d.archived)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    انتقال سوابق به: {d.title}
                  </option>
                ))}
            </select>
            <Button
              type="button"
              size="sm"
              disabled={bulkBusy || !bulkReassign.replacementId}
              onClick={() => void handleBulkDelete(bulkReassign.replacementId)}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {bulkBusy ? 'در حال انتقال و حذف...' : 'انتقال سوابق و حذف دسته‌ای'}
            </Button>
          </div>
        </div>
      )}

      {/* Search, Segmented Filter & Drag-and-Drop Reorderable Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجو در عنوان، slug، توضیحات یا نام ویرایشگر..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 pr-9 pl-8 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {search && (
              <button
                type="button"
                aria-label="پاک کردن جست‌وجو"
                onClick={() => setSearch('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="فیلتر وضعیت عناوین"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-950 p-1"
          >
            {(
              [
                ['all', `همه (${stats.total.toLocaleString('fa-IR')})`],
                ['core', `رشته‌های پایه (${stats.coreCount.toLocaleString('fa-IR')})`],
                ['specialized', `عناوین تخصصی (${stats.specializedCount.toLocaleString('fa-IR')})`],
                ['archived', `بایگانی (${stats.archivedCount.toLocaleString('fa-IR')})`],
              ] as Array<[FilterMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={filterMode === mode}
                onClick={() => setFilterMode(mode)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                  filterMode === mode
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div
            role="region"
            aria-label="نوار عملیات دسته‌ای"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/[0.04] dark:bg-primary/10 px-3.5 py-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">
                {selectedIds.length.toLocaleString('fa-IR')} مورد انتخاب شده
              </span>
              {filteredItems.length > visibleSelectedCount && (
                <button
                  type="button"
                  onClick={toggleSelectVisible}
                  className="text-[11px] font-bold text-primary hover:underline"
                >
                  انتخاب کل فهرست نمایش ({filteredItems.length.toLocaleString('fa-IR')})
                </button>
              )}
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => {
                  setSelectedIds([])
                  setConfirmBulkDelete(false)
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 disabled:opacity-40"
              >
                لغو انتخاب
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus({ visible: true, archived: false })}
                className="h-8 gap-1 px-2.5 text-[11px] font-bold whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5 text-emerald-600" />
                نمایش عمومی
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus({ visible: false })}
                className="h-8 gap-1 px-2.5 text-[11px] font-bold whitespace-nowrap"
              >
                <EyeOff className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                مخفی‌سازی
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus({ archived: true })}
                className="h-8 gap-1 px-2.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap"
              >
                <Archive className="h-3.5 w-3.5" />
                بایگانی
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus({ archived: false })}
                className="h-8 gap-1 px-2.5 text-[11px] font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                بازیابی
              </Button>

              {!confirmBulkDelete ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkDelete(true)}
                  className="h-8 gap-1 px-2.5 text-[11px] font-bold border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف دسته‌ای
                </Button>
              ) : (
                <div className="inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5">
                  <Button
                    type="button"
                    size="sm"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkDelete()}
                    className="h-7 px-2.5 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white whitespace-nowrap"
                  >
                    {bulkBusy ? 'در حال حذف...' : `تأیید حذف (${selectedIds.length.toLocaleString('fa-IR')})`}
                  </Button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => setConfirmBulkDelete(false)}
                    className="px-1.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  >
                    انصراف
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {reordering && (
          <p className="text-[11px] font-semibold text-primary">
            در حال ذخیره ترتیب جدید در پایگاه داده...
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-2 py-2" aria-busy="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-11 w-full rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-10 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              موردی مطابق با جست‌وجو یا فیلتر انتخاب‌شده یافت نشد.
            </p>
            {(search || filterMode !== 'all') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setFilterMode('all')
                }}
                className="text-xs font-bold"
              >
                نمایش همه عناوین
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="px-2.5 py-2.5 w-10 text-center">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectVisible}
                      aria-label="انتخاب همه عناوین قابل مشاهده"
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-primary focus:ring-primary cursor-pointer"
                    />
                  </th>
                  <th className="px-2.5 py-2.5 font-semibold w-24">ترتیب / جابه‌جایی</th>
                  <th className="px-3 py-2.5 font-semibold">عنوان و توضیحات</th>
                  <th className="px-3 py-2.5 font-semibold">دسته</th>
                  <th className="px-3 py-2.5 font-semibold">شناسه / Slug</th>
                  <th className="px-3 py-2.5 font-semibold">محتوای متصل</th>
                  <th className="px-3 py-2.5 font-semibold">آخرین تغییر</th>
                  <th className="px-3 py-2.5 font-semibold">وضعیت</th>
                  <th className="px-3 py-2.5 font-semibold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item, idx) => {
                  const specialized = isSpecializedTitle(item)
                  const isBusy = busyId === item.id
                  const isDragging = draggedId === item.id
                  const isDropTarget = dragOverId === item.id && draggedId !== item.id
                  const isHistoryOpen = expandedHistoryId === item.id
                  const entries = historyCache[item.id] || item.history || []
                  const prevItem = idx > 0 ? filteredItems[idx - 1] : null
                  const nextItem = idx < filteredItems.length - 1 ? filteredItems[idx + 1] : null

                  const isSelected = selectedSet.has(item.id)

                  return (
                    <Fragment key={item.id}>
                      <tr
                        draggable={!reordering}
                        onDragStart={(e) => {
                          setDraggedId(item.id)
                          e.dataTransfer.effectAllowed = 'move'
                          e.dataTransfer.setData('text/plain', item.id)
                        }}
                        onDragOver={(e) => {
                          e.preventDefault()
                          e.dataTransfer.dropEffect = 'move'
                          if (dragOverId !== item.id) setDragOverId(item.id)
                        }}
                        onDrop={(e) => {
                          e.preventDefault()
                          const sourceId = draggedId || e.dataTransfer.getData('text/plain')
                          setDraggedId(null)
                          setDragOverId(null)
                          if (sourceId && sourceId !== item.id) {
                            void persistReorder(sourceId, item.id)
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedId(null)
                          setDragOverId(null)
                        }}
                        className={`transition-colors ${
                          item.archived ? 'opacity-65' : ''
                        } ${
                          isDragging
                            ? 'opacity-45 bg-slate-100 dark:bg-slate-800'
                            : isSelected
                              ? 'bg-primary/[0.04] dark:bg-primary/10'
                              : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                        } ${
                          isDropTarget ? 'ring-2 ring-inset ring-primary/60 bg-primary/5' : ''
                        }`}
                      >
                        <td className="px-2.5 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={bulkBusy}
                            onChange={() => toggleSelectOne(item.id)}
                            aria-label={`انتخاب ${item.title}`}
                            className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-primary focus:ring-primary cursor-pointer"
                          />
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              title="برای تغییر ترتیب بکشید و رها کنید"
                              className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5"
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 w-5 text-center">
                              {Number(item.order ?? idx + 1).toLocaleString('fa-IR')}
                            </span>
                            <div className="inline-flex flex-col">
                              <button
                                type="button"
                                disabled={!prevItem || reordering}
                                onClick={() => prevItem && void persistReorder(item.id, prevItem.id)}
                                title="انتقال به بالا"
                                aria-label={`انتقال ${item.title} به بالا`}
                                className="text-slate-400 hover:text-primary disabled:opacity-25 leading-none p-0.5"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={!nextItem || reordering}
                                onClick={() => nextItem && void persistReorder(item.id, nextItem.id)}
                                title="انتقال به پایین"
                                aria-label={`انتقال ${item.title} به پایین`}
                                className="text-slate-400 hover:text-primary disabled:opacity-25 leading-none p-0.5"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 min-w-[200px]">
                          <p className="font-bold text-slate-900 dark:text-white">{item.title}</p>
                          {(item.titleEn || item.description) && (
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {[item.titleEn, item.description].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium">
                          {specialized ? 'عنوان تخصصی' : 'رشته پایه'}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-500" dir="ltr">
                          <div>{item.slug}</div>
                          <div className="text-[10px] text-slate-400">{item.id}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                          {(item.counts?.questions ?? 0).toLocaleString('fa-IR')} سؤال ·{' '}
                          {(item.counts?.exams ?? 0).toLocaleString('fa-IR')} آزمون ·{' '}
                          {(item.counts?.resources ?? 0).toLocaleString('fa-IR')} منبع
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                          {item.updatedAt || item.updatedBy ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                                <User className="h-3 w-3 text-slate-400 shrink-0" />
                                <span>{item.updatedBy || 'مدیر سیستم'}</span>
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatTimestamp(item.updatedAt)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">پیکربندی پایه سامانه</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold">
                          {item.archived ? (
                            <span className="text-amber-700 dark:text-amber-400">بایگانی‌شده</span>
                          ) : item.visible !== false ? (
                            <span className="text-emerald-700 dark:text-emerald-400">فعال و عمومی</span>
                          ) : (
                            <span className="text-slate-500">مخفی</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-left">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-expanded={isHistoryOpen}
                              onClick={() => void handleToggleHistory(item)}
                              title="تاریخچه تغییرات"
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                                isHistoryOpen
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary hover:text-primary'
                              }`}
                            >
                              <History className="h-3.5 w-3.5" />
                              تاریخچه
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStartEdit(item)}
                              title="ویرایش عنوان"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary disabled:opacity-40"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              ویرایش
                            </button>
                            <button
                              type="button"
                              disabled={isBusy || item.archived}
                              onClick={() => void handleToggleVisibility(item)}
                              title={item.visible !== false ? 'مخفی کردن از نمایش عمومی' : 'نمایش عمومی'}
                              className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-primary hover:text-primary disabled:opacity-40"
                            >
                              {item.visible !== false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleArchive(item)}
                              title={item.archived ? 'بازیابی از بایگانی' : 'بایگانی کردن'}
                              className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-40"
                            >
                              {item.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(item)}
                              title="حذف ایمن"
                              className="inline-flex items-center justify-center rounded-md border border-rose-200 dark:border-rose-900 p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isHistoryOpen && (
                        <tr className="bg-slate-50/90 dark:bg-slate-950/70">
                          <td colSpan={9} className="px-4 py-3">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5 text-primary" />
                                  تاریخچه تغییرات «{item.title}»
                                </span>
                                {(item.updatedAt || item.updatedBy) && (
                                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                    آخرین ویرایش: {formatTimestamp(item.updatedAt)} · توسط{' '}
                                    <strong className="text-slate-700 dark:text-slate-200">
                                      {item.updatedBy || 'مدیر سیستم'}
                                    </strong>
                                  </span>
                                )}
                              </div>

                              {historyLoadingId === item.id ? (
                                <p className="text-[11px] text-slate-500 py-1">در حال دریافت تاریخچه از سرور...</p>
                              ) : entries.length === 0 ? (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 py-1">
                                  این عنوان از ابتدا در پیکربندی پایه سامانه ثبت شده و هنوز تغییری روی آن اعمال نشده است.
                                </p>
                              ) : (
                                <ul className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                                  {entries.map((entry) => (
                                    <li
                                      key={entry.id}
                                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px]"
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-primary">
                                          {ACTION_LABELS[entry.action] || entry.action}
                                        </span>
                                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                          ·
                                        </span>
                                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                                          {entry.summary}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 tabular-nums">
                                        <span>{entry.actorName}</span>
                                        <span aria-hidden="true">·</span>
                                        <span>{formatTimestamp(entry.timestamp)}</span>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
