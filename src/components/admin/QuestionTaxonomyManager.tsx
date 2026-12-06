import { useEffect, useState, useCallback } from 'react'
import { apiFetch, apiJson } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import {
  configureQuestionTaxonomy,
  departmentExams,
  questionDepartments,
  questionOrgans,
} from '@/lib/questionBank'
import {
  Plus,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  Check,
  X,
  FolderTree,
  AlertTriangle,
} from 'lucide-react'
import { toast } from 'sonner'

type Kind = 'departments' | 'topics' | 'exams'

export function QuestionTaxonomyManager({ initialExpanded = false }: { initialExpanded?: boolean } = {}) {
  const { reloadCms } = useContent()
  const [kind, setKind] = useState<Kind>('exams')
  const [expanded, setExpanded] = useState(initialExpanded)
  const [label, setLabel] = useState('')
  const [slug, setSlug] = useState('')
  const [department, setDepartment] = useState('nursing')
  const [counts, setCounts] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [editDepartment, setEditDepartment] = useState('')

  // Safe delete reassignment state
  const [reassignTarget, setReassignTarget] = useState<{
    kind: Kind
    id: string
    name: string
    references: any
    replacementId: string
  } | null>(null)

  const syncFromServer = useCallback(async () => {
    try {
      const data = await apiJson<any>('/api/question-taxonomy?includeCounts=1')
      configureQuestionTaxonomy(data, true)
      if (data.counts) setCounts(data.counts)
      setTick((v) => v + 1)
    } catch {
      // Ignore transient error
    }
  }, [])

  useEffect(() => {
    syncFromServer()
  }, [syncFromServer])

  const broadcastUpdate = async (data: any) => {
    configureQuestionTaxonomy(data, true)
    if (data.counts) setCounts(data.counts)
    setTick((v) => v + 1)
    window.dispatchEvent(new Event('question-taxonomy'))
    if (kind === 'departments') {
      await reloadCms().catch(() => {})
    }
  }

  const handleCreate = async () => {
    if (!label.trim()) return
    setBusy(true)
    try {
      const data = await apiJson<any>('/api/admin/question-taxonomy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          label: label.trim(),
          slug: kind === 'departments' ? slug.trim() || undefined : undefined,
          department: kind === 'exams' ? department : undefined,
        }),
      })
      await broadcastUpdate(data)
      setLabel('')
      setSlug('')
      toast.success('مورد جدید به دسته‌بندی اضافه شد.')
    } catch (e: any) {
      toast.error(e.message || 'ثبت ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveEdit = async (id: string) => {
    if (!editLabel.trim()) return
    setBusy(true)
    try {
      const data = await apiJson<any>(`/api/admin/question-taxonomy/${kind}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: editLabel.trim(),
          title: editLabel.trim(),
          department: kind === 'exams' ? editDepartment : undefined,
        }),
      })
      await broadcastUpdate(data)
      setEditingId(null)
      toast.success('تغییرات دسته‌بندی ذخیره شد.')
    } catch (e: any) {
      toast.error(e.message || 'ویرایش ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const handleToggleArchive = async (id: string, archived: boolean) => {
    setBusy(true)
    try {
      const data = await apiJson<any>(
        `/api/admin/question-taxonomy/${kind}/${encodeURIComponent(id)}/archive`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ archived }),
        }
      )
      await broadcastUpdate(data)
      toast.success(archived ? 'مورد بایگانی شد و در گزینه‌های جدید نمایش داده نمی‌شود.' : 'مورد از بایگانی بازیابی شد.')
    } catch (e: any) {
      toast.error(e.message || 'تغییر وضعیت بایگانی ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (id: string, name: string, replacementId = '') => {
    setBusy(true)
    try {
      const r = await apiFetch(`/api/admin/question-taxonomy/${kind}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(replacementId ? { replacementId } : {}),
      })
      const data = await r.json().catch(() => ({}))
      if (r.status === 409 && data.inUse) {
        const candidates = currentItems.filter((item: any) => item.id !== id && !item.archived)
        setReassignTarget({
          kind,
          id,
          name,
          references: data.references,
          replacementId: candidates[0]?.id || '',
        })
        return
      }
      if (!r.ok) {
        toast.error(data.error || 'حذف ناموفق بود.')
        return
      }
      setReassignTarget(null)
      await broadcastUpdate(data)
      toast.success(replacementId ? 'سوابق به جایگزین منتقل شد و مورد حذف گردید.' : 'مورد با موفقیت حذف شد.')
    } finally {
      setBusy(false)
    }
  }

  void tick
  const currentItems: any[] =
    kind === 'departments' ? questionDepartments : kind === 'topics' ? questionOrgans : departmentExams
  const activeDepartments = questionDepartments.filter((d) => !d.archived)

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FolderTree className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-extrabold">مدیریت دسته‌بندی‌ها (رشته‌ها، مباحث و آزمون‌ها)</h2>
          <span className="text-xs text-slate-500">
            ({questionDepartments.length} رشته · {questionOrgans.length} مبحث · {departmentExams.length} آزمون)
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          {expanded ? 'بستن مدیریت دسته‌بندی' : 'باز کردن مدیریت کامل دسته‌بندی‌ها'}
        </button>
      </div>

      {/* Quick Create Row (always accessible) */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as Kind)
            setEditingId(null)
            setReassignTarget(null)
          }}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-bold"
        >
          <option value="topics">عضو / مبحث</option>
          <option value="exams">آزمون دپارتمان</option>
          <option value="departments">رشته / دپارتمان</option>
        </select>

        {kind === 'exams' && (
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          >
            {activeDepartments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        )}

        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={
            kind === 'departments'
              ? 'عنوان رشته جدید (مثلاً: فیزیوتراپی)...'
              : kind === 'topics'
                ? 'عنوان مبحث جدید (مثلاً: ایمونولوژی بالینی)...'
                : 'عنوان آزمون جدید (مثلاً: آزمون جامع داروسازی)...'
          }
          className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
        />

        {kind === 'departments' && (
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug انگلیسی (اختیاری)"
            dir="ltr"
            className="w-40 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
        )}

        <button
          type="button"
          disabled={busy || !label.trim()}
          onClick={handleCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          افزودن
        </button>
      </div>

      {/* Safe Delete / Reassignment Confirmation Panel */}
      {reassignTarget && (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              «{reassignTarget.name}» در سیستم در حال استفاده است ({reassignTarget.references.questions} سؤال
              {reassignTarget.references.exams ? ` · ${reassignTarget.references.exams} آزمون` : ''}
              {reassignTarget.references.resources ? ` · ${reassignTarget.references.resources} منبع` : ''})
            </div>
            <button
              type="button"
              onClick={() => setReassignTarget(null)}
              className="text-slate-500 hover:text-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-amber-900">
            برای جلوگیری از آسیب به داده‌های موجود، می‌توانید این مورد را <b>بایگانی</b> کنید یا تمام ارجاعات آن را به یک مورد فعال دیگر منتقل کرده و سپس حذف نمایید:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={reassignTarget.replacementId}
              onChange={(e) => setReassignTarget({ ...reassignTarget, replacementId: e.target.value })}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold"
            >
              {currentItems
                .filter((item: any) => item.id !== reassignTarget.id && !item.archived)
                .map((item: any) => (
                  <option key={item.id} value={item.id}>
                    انتقال به: {item.label || item.title}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={busy || !reassignTarget.replacementId}
              onClick={() =>
                handleDelete(reassignTarget.id, reassignTarget.name, reassignTarget.replacementId)
              }
              className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-700 disabled:opacity-40"
            >
              انتقال سوابق و حذف ایمن
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const targetId = reassignTarget.id
                setReassignTarget(null)
                handleToggleArchive(targetId, true)
              }}
              className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-100"
            >
              بایگانی به‌جای حذف
            </button>
          </div>
        </div>
      )}

      {/* Expanded Editable Table */}
      {expanded && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {currentItems.map((item: any) => {
              const name = item.label || item.title
              const isEditing = editingId === item.id
              const itemCounts = counts?.[kind]?.[item.id]
              const deptLabel =
                kind === 'exams'
                  ? questionDepartments.find((d) => d.id === item.department)?.label || item.department
                  : null
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                    item.archived ? 'bg-slate-50/80 dark:bg-slate-950/60 opacity-70' : ''
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        className="flex-1 min-w-[160px] rounded-lg border border-primary bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                        autoFocus
                      />
                      {kind === 'exams' && (
                        <select
                          value={editDepartment}
                          onChange={(e) => setEditDepartment(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {questionDepartments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveEdit(item.id)}
                        className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                        title="ذخیره"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg bg-slate-200 p-1.5 text-slate-700"
                        title="انصراف"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{name}</span>
                        {deptLabel && (
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] text-slate-600">
                            {deptLabel}
                          </span>
                        )}
                        {item.archived && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            بایگانی‌شده
                          </span>
                        )}
                        {itemCounts && (
                          <span className="text-[11px] text-slate-400">
                            {itemCounts.questions} سؤال
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id)
                            setEditLabel(name)
                            setEditDepartment(item.department || 'nursing')
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="ویرایش نام"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleArchive(item.id, !item.archived)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                          title={item.archived ? 'بازیابی از بایگانی' : 'بایگانی کردن'}
                        >
                          {item.archived ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(item.id, name)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="حذف ایمن"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
