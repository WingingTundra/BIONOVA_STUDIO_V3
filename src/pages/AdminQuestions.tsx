import { ScopedPlans } from '@/components/admin/ScopedPlans'
import { QuestionTaxonomyManager } from '@/components/admin/QuestionTaxonomyManager'
import { TagChipsInput } from '@/components/admin/TagChipsInput'
import { AssetUpload } from '@/components/AssetUpload'
import { QuestionPlansManager } from '@/components/questions/QuestionPlansManager'
import { useEffect, useRef, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import {
  Plus,
  Trash2,
  Save,
  Download,
  Upload,
  History,
  Search,
  ArrowRight,
  Sparkles,
  Edit3,
  X,
  CheckCircle2,
  Eye,
  BookOpen,
  FolderTree,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Layers,
  AlertCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { BionovaLoader } from '@/components/BionovaLoader'
import { useAuth } from '@/context/AuthContext'
import { apiFetch, apiJson } from '@/lib/api'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import {
  normalizeQuestion,
  inferClassification,
  validateQuestion,
  questionDepartments,
  questionOrgans,
  departmentExams,
  type BankQuestion,
  type QuestionPage,
} from '@/lib/questionBank'

const control =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm disabled:opacity-50 focus:border-primary focus:outline-none'
const previewText = "min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] [unicode-bidi:plaintext] text-start"
const button =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-bold disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-800 transition'

const blank = () =>
  normalizeQuestion({
    departments: [],
    bodySystems: [],
    examSources: [],
    tags: [],
    options: ['', '', '', ''],
    optionExplanations: ['', '', '', ''],
    published: false,
  })

export default function AdminQuestions({ embedded = false }: { embedded?: boolean }) {
  const { user, authReady } = useAuth()
  const canEdit = !!user && ['superadmin', 'admin'].includes(user.role)
  const [form, setForm] = useState<BankQuestion>(blank)
  const [dirty, setDirty] = useState(false)
  const [data, setData] = useState<QuestionPage | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [trash, setTrash] = useState(false)
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const [history, setHistory] = useState<any[] | null>(null)
  const [importData, setImportData] = useState<any>(null)
  const [preview, setPreview] = useState<{ ready: number; duplicates: number; errors: string[] } | null>(null)
  const [showStudentPreview, setShowStudentPreview] = useState(false)
  const [workspaceTab, setWorkspaceTab] = useState<'questions' | 'taxonomy' | 'subscriptions'>('questions')
  const [editorStep, setEditorStep] = useState<1 | 2 | 3>(1)
  const [showAllSteps, setShowAllSteps] = useState(false)
  const [viewingQuestion, setViewingQuestion] = useState<BankQuestion | null>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const refreshTax = () => setRefresh((v) => v + 1)
    window.addEventListener('question-taxonomy', refreshTax)
    return () => window.removeEventListener('question-taxonomy', refreshTax)
  }, [])

  const [recovered, setRecovered] = useState<{ form: BankQuestion } | null>(null)
  const draftKey = `bionova-question-draft-${user?.id || 'guest'}`
  useEffect(() => {
    if (!canEdit) return
    try {
      const raw = localStorage.getItem(draftKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed?.form) setRecovered(parsed)
      }
    } catch {}
  }, [canEdit, draftKey])

  useEffect(() => {
    if (dirty) {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ form }))
      } catch {}
    }
  }, [dirty, form, draftKey])

  const clearLocalDraft = () => {
    try {
      localStorage.removeItem(draftKey)
    } catch {}
    setRecovered(null)
  }

  const [pending, setPending] = useState<BankQuestion | 'new' | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BankQuestion | null>(null)

  useEffect(() => {
    if (!canEdit) return
    let live = true
    setListError('')
    const qs = new URLSearchParams({
      search: query,
      status,
      trash: String(trash),
      page: String(page),
      ...(departmentFilter ? { department: departmentFilter } : {}),
    })
    apiJson<QuestionPage>(`/api/admin/questions?${qs}`)
      .then((v) => {
        if (live) setData(v)
      })
      .catch((e) => {
        if (live) setListError(e.message)
      })
    return () => {
      live = false
    }
  }, [canEdit, query, status, departmentFilter, trash, page, refresh])

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  const patch = (v: Partial<BankQuestion>) => {
    setForm((f) => ({ ...f, ...v }))
    setDirty(true)
    setError('')
  }

  const load = (q: BankQuestion | 'new') => {
    clearLocalDraft()
    const next = q === 'new' ? blank() : structuredClone(q)
    setForm(next)
    setDirty(false)
    setError('')
    setHistory(null)
    setViewingQuestion(null)
    setWorkspaceTab('questions')
    setEditorStep(1)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const requestLoad = (q: BankQuestion | 'new') => {
    if (dirty) setPending(q)
    else load(q)
  }

  const suggestFromTags = () => {
    const suggested = inferClassification(form.tags)
    patch({
      departments: [...new Set([...form.departments, ...suggested.departments])],
      bodySystems: [...new Set([...form.bodySystems, ...suggested.bodySystems])],
      examSources: form.examSources.length ? form.examSources : suggested.examSources,
    })
    toast.success('پیشنهاد دسته‌بندی از برچسب‌ها اعمال شد؛ لطفاً بررسی کنید.')
  }

  const save = async (published: boolean) => {
    if (!form.departments.length) {
      setError('ابتدا حداقل یک رشته (دپارتمان) برای سؤال انتخاب کنید.')
      return
    }
    // Honor exact tags & classifications without silently re-adding removed items!
    const raw = {
      ...form,
      tags: [...new Set(form.tags.map((t) => t.trim()).filter(Boolean))],
      published,
    }
    const normalized = normalizeQuestion(raw, false)
    const errors = validateQuestion(normalized)
    if (errors.length) {
      setError(errors.join('\n'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const q = await apiJson<BankQuestion>(`/api/admin/questions${form.id ? `/${form.id}` : ''}`, {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(raw),
      })
      clearLocalDraft()
      setForm(q)
      setDirty(false)
      setRefresh((v) => v + 1)
      toast.success(
        form.id
          ? published
            ? 'ویرایش سؤال ذخیره و منتشر شد.'
            : 'ویرایش پیش‌نویس ذخیره شد.'
          : published
            ? 'سؤال جدید منتشر شد.'
            : 'پیش‌نویس در دیتابیس ذخیره شد.'
      )
      return q
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await apiJson(`/api/admin/questions/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: deleteTarget.version }),
      })
      if (form.id === deleteTarget.id) load('new')
      setDeleteTarget(null)
      setRefresh((v) => v + 1)
      toast.success('سؤال به سطل بازیافت منتقل شد.')
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const restore = async (q: BankQuestion) => {
    try {
      await apiJson(`/api/admin/questions/${q.id}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: q.version }),
      })
      setRefresh((v) => v + 1)
      toast.success('سؤال با موفقیت بازیابی شد.')
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const exportFile = async () => {
    try {
      const r = await apiFetch('/api/admin/questions/export')
      if (!r.ok) throw Error('دریافت پشتیبان ناموفق بود.')
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = `bionova-questions-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const readImport = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.size > 20 * 1024 * 1024) throw Error('حداکثر حجم فایل ۲۰ مگابایت است.')
      const raw = JSON.parse((await file.text()).replace(/^\uFEFF/, ''))
      const p = await apiJson<any>('/api/admin/questions/import/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(raw),
      })
      setImportData(raw)
      setPreview(p)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  if (!authReady && !user) return <BionovaLoader />
  if (!canEdit) return <Navigate to="/login" replace />

  const toggle = (key: 'departments' | 'bodySystems', id: string) =>
    patch({ [key]: form[key].includes(id) ? form[key].filter((x) => x !== id) : [...form[key], id] })

  const selectableDepartments = questionDepartments.filter((d) => !d.archived || form.departments.includes(d.id))
  const selectableOrgans = questionOrgans.filter((o) => !o.archived || form.bodySystems.includes(o.id))
  const selectableExams = departmentExams.filter(
    (e) => !e.archived || form.examSources.some((s) => s.examId === e.id)
  )

  return (
    <div dir="rtl" className={embedded ? 'space-y-6' : 'container-x py-10 space-y-6'}>
      <header className="flex flex-wrap gap-4 items-start justify-between">
        <div>
          <p className="text-xs text-primary font-bold mb-1">دیتاست مرکزی سؤال‌ها</p>
          <h1 className="text-2xl font-extrabold">مدیریت بانک سؤال</h1>
          <p className="text-sm text-muted-foreground mt-1 leading-7">
            سؤال‌ها را در بخش‌های مشخص ثبت یا ویرایش کنید؛ هر تغییر نسخه جدیدی ثبت کرده و در تمام مسیرهای آموزشی به‌روزرسانی می‌شود.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={button} to="/departments/exams">
            مشاهده سایت
          </Link>
          {!embedded && (
            <Link className={button} to="/admin">
              <ArrowRight className="w-4 h-4" />
              پنل مدیریت
            </Link>
          )}
          <button onClick={exportFile} className={button}>
            <Download className="w-4 h-4" />
            پشتیبان JSON
          </button>
          <button onClick={() => importRef.current?.click()} className={button}>
            <Upload className="w-4 h-4" />
            ورود فایل JSON
          </button>
          <input
            ref={importRef}
            className="hidden"
            aria-label="فایل دیتاست"
            type="file"
            accept="application/json,.json"
            onChange={(e) => readImport(e.target.files?.[0])}
          />
        </div>
      </header>

      {/* Clean Top Workspace Tabs */}
      <nav
        aria-label="بخش‌های مدیریت بانک سؤال و آزمون"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-xs"
      >
        <button
          type="button"
          onClick={() => setWorkspaceTab('questions')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold whitespace-nowrap transition-all ${
            workspaceTab === 'questions'
              ? 'bg-navy text-white shadow-xs dark:bg-primary'
              : 'text-slate-600 hover:bg-slate-50 hover:text-navy dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>۱. ثبت، مشاهده و ویرایش سؤالات</span>
          {data?.total !== undefined && (
            <span className="font-mono tabular-nums opacity-80">({data.total.toLocaleString('fa-IR')})</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setWorkspaceTab('taxonomy')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold whitespace-nowrap transition-all ${
            workspaceTab === 'taxonomy'
              ? 'bg-navy text-white shadow-xs dark:bg-primary'
              : 'text-slate-600 hover:bg-slate-50 hover:text-navy dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          }`}
        >
          <FolderTree className="h-4 w-4" />
          <span>۲. مدیریت آزمون‌ها، دپارتمان‌ها و مباحث</span>
          <span className="font-mono tabular-nums opacity-80">({departmentExams.length.toLocaleString('fa-IR')} آزمون)</span>
        </button>

        {user?.role === 'superadmin' && (
          <button
            type="button"
            onClick={() => setWorkspaceTab('subscriptions')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold whitespace-nowrap transition-all ${
              workspaceTab === 'subscriptions'
                ? 'bg-navy text-white shadow-xs dark:bg-primary'
                : 'text-slate-600 hover:bg-slate-50 hover:text-navy dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>۳. اشتراک‌ها و بسته‌های فروش</span>
          </button>
        )}
      </nav>

      {/* Tab 2: Taxonomy & Exams */}
      {workspaceTab === 'taxonomy' && (
        <div className="space-y-4">
          <QuestionTaxonomyManager initialExpanded />
        </div>
      )}

      {/* Tab 3: Superadmin Subscriptions & Scoped Plans */}
      {workspaceTab === 'subscriptions' && user?.role === 'superadmin' && (
        <div className="space-y-5">
          <ScopedPlans />
          <QuestionPlansManager />
        </div>
      )}

      {/* Draft Recovery */}
      {recovered && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 text-amber-950 p-4 text-xs leading-7">
          <p>یک پیش‌نویس ذخیره‌نشده از نشست قبلی روی همین مرورگر باقی مانده است.</p>
          <div className="flex gap-2 mt-2">
            <button
              className={button}
              onClick={() => {
                setForm(normalizeQuestion(recovered.form, false))
                setDirty(true)
                setRecovered(null)
              }}
            >
              بازیابی فرم
            </button>
            <button className={button} onClick={clearLocalDraft}>
              کنار گذاشتن
            </button>
          </div>
        </section>
      )}

      {/* Import Preview */}
      {preview && (
        <section className="rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-bold">پیش‌نمایش ورود دیتاست JSON</h2>
          <p className="text-sm">
            آماده ورود: {preview.ready} · شناسه تکراری و بدون تغییر: {preview.duplicates}
          </p>
          {preview.errors.length > 0 && (
            <div role="alert" className="max-h-48 overflow-auto text-xs text-rose-600 space-y-2">
              {preview.errors.map((e, i) => (
                <p key={i}>{e}</p>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button
              disabled={busy || !!preview.errors.length || !preview.ready}
              className={`${button} bg-primary text-white`}
              onClick={async () => {
                setBusy(true)
                try {
                  const r = await apiJson<any>('/api/admin/questions/import', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(importData),
                  })
                  toast.success(`${r.imported} سؤال وارد شد.`)
                  setPreview(null)
                  setImportData(null)
                  setRefresh((v) => v + 1)
                } catch (e: any) {
                  toast.error(e.message)
                } finally {
                  setBusy(false)
                }
              }}
            >
              ثبت {preview.ready} سؤال در دیتابیس
            </button>
            <button
              className={button}
              onClick={() => {
                setPreview(null)
                setImportData(null)
              }}
            >
              انصراف
            </button>
          </div>
        </section>
      )}

      {/* Main Editor + Question List Split (Tab 1) */}
      {workspaceTab === 'questions' && (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)] items-start">
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault()
            save(false)
          }}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 md:p-7 space-y-6 min-w-0 scroll-mt-28 shadow-xs"
        >
          {/* Edit Mode Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
              form.id
                ? 'border-indigo-200 bg-indigo-50/70 dark:bg-indigo-950/30 dark:border-indigo-800'
                : 'border-slate-200 bg-slate-50/70 dark:bg-slate-950/40 dark:border-slate-800'
            }`}
          >
            <div>
              <h2 className="font-extrabold text-base flex items-center gap-2">
                {form.id ? <Edit3 className="h-4 w-4 text-indigo-600" /> : <Plus className="h-4 w-4 text-primary" />}
                {form.id ? 'ویرایش سؤال موجود' : 'ثبت سؤال جدید'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {dirty
                  ? 'تغییرات جدیدی دارید که هنوز ذخیره نشده است'
                  : form.id
                    ? `نسخه ${form.version} · ${form.published ? 'منتشرشده در سایت' : 'پیش‌نویس'}`
                    : 'فرم آماده ثبت سؤال جدید است'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowStudentPreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  showStudentPreview
                    ? 'border-primary bg-primary text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {showStudentPreview ? 'بستن پیش‌نمایش دانشجو' : 'پیش‌نمایش دانشجو'}
              </button>
              {form.id && (
                <button
                  type="button"
                  onClick={() => requestLoad('new')}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                  خروج از ویرایش (سؤال جدید)
                </button>
              )}
              {form.id && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/40 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                  onClick={async () => {
                    try {
                      setHistory(await apiJson(`/api/admin/questions/${form.id}/history`))
                    } catch (e: any) {
                      toast.error(e.message)
                    }
                  }}
                >
                  <History className="w-3.5 h-3.5" />
                  سابقه نسخه‌ها
                </button>
              )}
            </div>
          </div>

          {/* 3-Step Guided Admin Workflow Bar */}
          {(() => {
            const step1Done = form.departments.length > 0
            const step2Done =
              form.q.trim().length >= 5 &&
              form.options.filter((o) => o.trim().length > 0).length >= 2 &&
              form.answer >= 0 &&
              form.answer < form.options.length
            const step3Ready = step1Done && step2Done && form.explanation.trim().length > 0
            const steps = [
              { id: 1 as const, title: 'گام ۱: دسته‌بندی و آزمون', subtitle: 'رشته، مبحث، آزمون و برچسب', done: step1Done },
              { id: 2 as const, title: 'گام ۲: متن سؤال و گزینه‌ها', subtitle: 'صورت سؤال، گزینه‌ها و پاسخ تشریحی', done: step2Done },
              { id: 3 as const, title: 'گام ۳: پیش‌نمایش و انتشار', subtitle: 'بررسی نهایی و ثبت در سایت', done: step3Ready },
            ]
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {steps.map((st) => {
                    const active = !showAllSteps && editorStep === st.id
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setShowAllSteps(false)
                          setEditorStep(st.id)
                        }}
                        aria-current={active ? "step" : undefined}
                        className={`flex min-w-0 flex-wrap items-start gap-2 rounded-xl border p-3 text-right transition-all ${
                          active
                            ? 'border-primary bg-primary/8 ring-1 ring-primary/25 dark:bg-primary/15'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-black font-mono ${
                            st.done
                              ? 'bg-emerald-600 text-white'
                              : active
                                ? 'bg-primary text-white'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {st.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : st.id.toLocaleString('fa-IR')}
                        </span>
                        <div className="min-w-0 flex-1 basis-20">
                          <div className="text-xs font-extrabold leading-5 text-slate-900 dark:text-white">{st.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-5 mt-0.5">{st.subtitle}</div>
                        </div>
                      </button>
                    )
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>برای سرعت بیشتر می‌توانید بین گام‌ها کلیک کنید یا حالت نمایش یکجا را فعال نمایید.</span>
                  <button
                    type="button"
                    onClick={() => setShowAllSteps((v) => !v)}
                    className="inline-flex items-center gap-1 font-bold text-primary hover:underline shrink-0"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {showAllSteps ? 'بازگشت به حالت گام‌به‌گام' : 'نمایش همه گام‌ها یکجا'}
                  </button>
                </div>
              </div>
            )
          })()}

          {(showStudentPreview || (!showAllSteps && editorStep === 3)) && (
            <div className="rounded-2xl border-2 border-primary/30 bg-slate-50 p-5 space-y-4 dark:bg-slate-950/70">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-primary">
                  <Eye className="h-4 w-4" />
                  نمای زنده دانشجو (پیش‌نمایش نهایی)
                </span>
                <span className="rounded-lg bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {form.difficulty === 'beginner' ? 'مقدماتی' : form.difficulty === 'advanced' ? 'پیشرفته' : 'متوسط'}
                </span>
              </div>
              <p dir="auto" className={`${previewText} text-base font-bold leading-8 text-slate-900 dark:text-white`}>
                {form.q?.trim() || 'هنوز متن صورت سؤال نوشته نشده است...'}
              </p>
              {form.imageUrl && (
                <img
                  src={form.imageUrl}
                  alt="تصویر ضمیمه سؤال"
                  className="max-h-56 rounded-xl border border-slate-200 dark:border-slate-800"
                />
              )}
              <div className="grid gap-2.5">
                {form.options.map((opt, idx) => {
                  const isCorrect = form.answer === idx
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 text-xs leading-6 ${
                        isCorrect
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100'
                          : 'border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="flex min-w-0 items-start gap-2 font-bold">
                          <span className="shrink-0">{(idx + 1).toLocaleString('fa-IR')}.</span>
                          <span dir="auto" className={previewText}>{opt?.trim() || 'متن گزینه خالی است'}</span>
                        </span>
                        {isCorrect && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <CheckCircle2 className="h-3 w-3" />
                            پاسخ صحیح
                          </span>
                        )}
                      </div>
                      {form.optionExplanations?.[idx]?.trim() && (
                        <p dir="auto" className={`${previewText} mt-2 border-t border-slate-200/70 pt-2 text-sm leading-7 text-slate-600 dark:border-slate-800 dark:text-slate-300`}>
                          {form.optionExplanations[idx]}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
              {form.explanation?.trim() && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs leading-7 text-indigo-950 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-100">
                  <strong className="block mb-1 font-black">پاسخ تشریحی:</strong>
                  <p dir="auto" className={previewText}>{form.explanation}</p>
                </div>
              )}
              {form.reference?.trim() && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <b>منبع علمی:</b> <bdi className="[overflow-wrap:anywhere]">{form.reference}</bdi>
                </p>
              )}
            </div>
          )}

          {/* STEP 1 WRAPPER: Department, Topics, Tags & Exam Metadata */}
          {(showAllSteps || editorStep === 1) && (
          <div className="space-y-5">
          {/* SECTION 1: Department & Topics */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 md:p-5">
            <legend className="px-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
              ۱. رشته و مباحث علمی
            </legend>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                دپارتمان / رشته‌های مرتبط (انتخاب حداقل یک رشته الزامی است)
              </p>
              <div className="flex flex-wrap gap-2">
                {selectableDepartments.map((d) => {
                  const selected = form.departments.includes(d.id)
                  return (
                    <label
                      key={d.id}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition ${
                        selected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="accent-violet-600"
                        checked={selected}
                        onChange={() => toggle('departments', d.id)}
                      />
                      <span>{d.label}</span>
                      {d.archived && <span className="text-[10px] text-amber-700">(بایگانی)</span>}
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                عضوها و مباحث علمی مرتبط (چند انتخاب)
              </p>
              <div className="flex flex-wrap gap-2">
                {selectableOrgans.map((o) => {
                  const selected = form.bodySystems.includes(o.id)
                  return (
                    <label
                      key={o.id}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs cursor-pointer transition ${
                        selected
                          ? 'border-primary bg-primary/10 font-bold text-primary'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="accent-violet-600"
                        checked={selected}
                        onChange={() => toggle('bodySystems', o.id)}
                      />
                      <span>{o.label}</span>
                      {o.archived && <span className="text-[10px] text-amber-700">(بایگانی)</span>}
                    </label>
                  )
                })}
              </div>
            </div>
          </fieldset>

          {/* SECTION 2: Interactive Tag Chips & Exam Metadata */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 md:p-5">
            <legend className="px-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
              ۲. برچسب‌ها و مشخصات آزمون
            </legend>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  برچسب‌های سؤال (Tag Chips)
                </label>
                {form.tags.length > 0 && (
                  <button
                    type="button"
                    onClick={suggestFromTags}
                    className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/10"
                  >
                    <Sparkles className="h-3 w-3" />
                    پیشنهاد دسته‌بندی از برچسب‌ها
                  </button>
                )}
              </div>
              <TagChipsInput key={form.id || "new"} tags={form.tags} onChange={(nextTags) => patch({ tags: nextTags })} />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex justify-between items-center gap-2">
                <h3 className="text-xs font-bold">آزمون و سال برگزاری (اختیاری برای سؤالات تألیفی)</h3>
                <button
                  type="button"
                  className="text-xs text-primary font-bold hover:underline"
                  onClick={() => patch({ examSources: [...form.examSources, { examId: '', year: null }] })}
                >
                  + افزودن آزمون
                </button>
              </div>
              {!form.examSources.length && (
                <p className="text-xs text-muted-foreground">
                  برای سؤال تألیفی بدون وابستگی به آزمون رسمی، این بخش را خالی بگذارید.
                </p>
              )}
              {form.examSources.map((s, i) => (
                <div key={i} className="grid grid-cols-[1fr_95px_75px_auto] max-sm:grid-cols-2 gap-2">
                  <select
                    aria-label={`آزمون ${i + 1}`}
                    className={control}
                    value={s.examId}
                    onChange={(e) =>
                      patch({
                        examSources: form.examSources.map((x, n) =>
                          n === i ? { ...x, examId: e.target.value } : x
                        ),
                      })
                    }
                  >
                    <option value="">انتخاب آزمون</option>
                    {selectableExams.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title} {e.archived ? '(بایگانی)' : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`سال آزمون ${i + 1}`}
                    className={control}
                    inputMode="numeric"
                    placeholder="۱۴۰۴"
                    value={s.year === null ? '' : String(s.year)}
                    onChange={(e) =>
                      patch({
                        examSources: form.examSources.map((x, n) =>
                          n === i ? { ...x, year: e.target.value as any } : x
                        ),
                      })
                    }
                  />
                  <input
                    aria-label={`شماره سؤال ${i + 1}`}
                    className={control}
                    placeholder="شماره"
                    value={s.questionNumber || ''}
                    onChange={(e) =>
                      patch({
                        examSources: form.examSources.map((x, n) =>
                          n === i ? { ...x, questionNumber: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={`حذف ردیف آزمون ${i + 1}`}
                    className="rounded-xl border border-rose-200 px-3 text-rose-600 hover:bg-rose-50"
                    onClick={() => patch({ examSources: form.examSources.filter((_, n) => n !== i) })}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <label className="text-xs space-y-1.5">
                <span className="font-bold">نوع سؤال</span>
                <select
                  className={control}
                  value={form.sourceKind}
                  onChange={(e) => patch({ sourceKind: e.target.value as any })}
                >
                  <option value="practice">تألیفی / تمرینی</option>
                  <option value="official">رسمی (با آزمون و سال)</option>
                  <option value="demo">نمونه عملکرد سایت</option>
                </select>
              </label>
              <label className="text-xs space-y-1.5">
                <span className="font-bold">سطح دشواری</span>
                <select
                  className={control}
                  value={form.difficulty}
                  onChange={(e) => patch({ difficulty: e.target.value })}
                >
                  <option value="beginner">مقدماتی</option>
                  <option value="intermediate">متوسط</option>
                  <option value="advanced">پیشرفته</option>
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs self-end cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!form.freePreview}
                  onChange={(e) => patch({ freePreview: e.target.checked })}
                />
                <span>پیش‌نمایش رایگان (حداکثر ۱۰ مورد)</span>
              </label>
            </div>
          </fieldset>

          {!showAllSteps && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setEditorStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary/90 transition"
              >
                <span>ادامه به گام ۲: نوشتن سؤال و گزینه‌ها</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}
          </div>
          )}

          {/* STEP 2 WRAPPER: Question Prompt, Options, Explanations & Reference */}
          {(showAllSteps || editorStep === 2) && (
          <div className="space-y-5">
          {/* SECTION 3: Question Prompt & Optional Image */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 md:p-5">
            <legend className="px-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
              ۳. صورت سؤال و تصویر اختیاری
            </legend>
            <label className="block text-xs space-y-2">
              <span className="font-bold">متن کامل سؤال</span>
              <textarea
                className={control}
                rows={4}
                placeholder="صورت سؤال را با نگارش علمی دقیق بنویسید..."
                value={form.q}
                onChange={(e) => patch({ q: e.target.value })}
              />
            </label>
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">تصویر ضمیمه سؤال (اختیاری)</p>
              <AssetUpload accept=".png,.jpg,.jpeg,.webp" onUploaded={(f) => patch({ imageUrl: f.url })} />
              {form.imageUrl && (
                <div className="flex items-start gap-3 pt-2">
                  <img src={form.imageUrl} alt="تصویر سؤال" className="max-h-48 rounded-xl border" />
                  <button
                    type="button"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600"
                    onClick={() => patch({ imageUrl: '' })}
                  >
                    حذف تصویر
                  </button>
                </div>
              )}
            </div>
          </fieldset>

          {/* SECTION 4: Options & Correct Answer */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 md:p-5">
            <legend className="px-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
              ۴. گزینه‌ها، پاسخ صحیح و تحلیل هر گزینه
            </legend>
            <div className="grid gap-3">
              {form.options.map((option, i) => {
                const isCorrect = form.answer === i
                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-4 space-y-3 transition ${
                      isCorrect
                        ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <label className="flex gap-2 items-center text-xs font-bold cursor-pointer">
                      <input
                        type="radio"
                        name="correct"
                        checked={isCorrect}
                        onChange={() => patch({ answer: i })}
                      />
                      <span>گزینه {i + 1}</span>
                      {isCorrect ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          پاسخ صحیح
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">· انتخاب به‌عنوان پاسخ صحیح</span>
                      )}
                    </label>
                    <input
                      aria-label={`متن گزینه ${i + 1}`}
                      className={control}
                      placeholder={`متن گزینه ${i + 1}`}
                      value={option}
                      onChange={(e) =>
                        patch({ options: form.options.map((x, n) => (n === i ? e.target.value : x)) })
                      }
                    />
                    <textarea
                      aria-label={`تحلیل گزینه ${i + 1}`}
                      className={control}
                      rows={2}
                      placeholder={
                        isCorrect
                          ? 'تحلیل آموزشی: چرا این گزینه پاسخ صحیح است؟'
                          : 'تحلیل آموزشی: چرا این گزینه نادرست است؟'
                      }
                      value={form.optionExplanations[i]}
                      onChange={(e) =>
                        patch({
                          optionExplanations: form.optionExplanations.map((x, n) =>
                            n === i ? e.target.value : x
                          ),
                        })
                      }
                    />
                  </div>
                )
              })}
            </div>
          </fieldset>

          {/* SECTION 5: Explanation & Reference */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 md:p-5">
            <legend className="px-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
              ۵. پاسخ تشریحی جامع و منبع علمی
            </legend>
            <label className="block text-xs space-y-2">
              <span className="font-bold">پاسخ تشریحی کامل و نکات کلیدی</span>
              <textarea
                className={control}
                rows={4}
                value={form.explanation}
                onChange={(e) => patch({ explanation: e.target.value })}
              />
            </label>
            <label className="block text-xs space-y-2">
              <span className="font-bold">منبع و ارجاع دقیق (نام کتاب، فصل، صفحه یا آزمون رسمی)</span>
              <textarea
                className={control}
                rows={2}
                value={form.reference}
                onChange={(e) => patch({ reference: e.target.value })}
              />
            </label>
          </fieldset>

          {!showAllSteps && (
            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditorStep(1)}
                className={button}
              >
                <ChevronRight className="h-4 w-4" />
                <span>بازگشت به گام ۱</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary/90 transition"
              >
                <span>ادامه به گام ۳: پیش‌نمایش و انتشار</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}
          </div>
          )}

          {/* STEP 3 WRAPPER: Routing Summary & Save / Publish Actions */}
          {(showAllSteps || editorStep === 3) && (
          <div className="space-y-5">
          {/* SECTION 6: Routing Summary & Save Actions */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-xs leading-7 space-y-1">
            <strong>مسیرهای نمایش این سؤال در سایت:</strong>
            <p className="text-slate-700 dark:text-slate-300">
              رشته‌ها:{' '}
              {form.departments
                .map((id) => questionDepartments.find((d) => d.id === id)?.label || id)
                .join('، ') || 'انتخاب نشده'}{' '}
              · مباحث:{' '}
              {form.bodySystems
                .map((id) => questionOrgans.find((o) => o.id === id)?.label || id)
                .join('، ') || 'انتخاب نشده'}
            </p>
            {form.tags.length > 0 && (
              <p className="text-slate-500 [overflow-wrap:anywhere]">برچسب‌ها: {form.tags.join(' · ')}</p>
            )}
          </div>

          {error && (
            <div role="alert" className="whitespace-pre-wrap rounded-xl bg-rose-50 border border-rose-200 text-rose-800 p-4 text-xs leading-7">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 dark:border-slate-800 pt-5">
            {!showAllSteps && (
              <button type="button" onClick={() => setEditorStep(2)} className={button}>
                <ChevronRight className="h-4 w-4" />
                ویرایش گام ۲
              </button>
            )}
            <button disabled={busy} type="button" onClick={() => save(true)} className={`${button} bg-primary text-white border-primary hover:bg-primary/90`}>
              <Save className="w-4 h-4" />
              {busy ? 'در حال ذخیره…' : form.id ? 'ذخیره تغییرات و انتشار' : 'ذخیره و انتشار سؤال'}
            </button>
            <button disabled={busy} type="submit" className={button}>
              <Save className="w-4 h-4" />
              ذخیره به‌عنوان پیش‌نویس
            </button>
            {!form.id && (
              <button
                type="button"
                disabled={busy}
                className={button}
                onClick={async () => {
                  const q = await save(false)
                  if (!q) return
                  setForm({
                    ...blank(),
                    departments: q.departments,
                    examSources: q.examSources.map((e) => ({
                      ...e,
                      questionNumber: String((Number(e.questionNumber) || 0) + 1),
                    })),
                  })
                  setEditorStep(1)
                  setDirty(false)
                }}
              >
                ذخیره پیش‌نویس و سؤال بعدی
              </button>
            )}
          </div>
          </div>
          )}

          {/* Revision History */}
          {history && (
            <div className="border rounded-xl p-4 space-y-3 bg-slate-50/50">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold">سابقه نسخه‌های ثبت‌شده ({history.length})</h3>
                <button type="button" className="text-xs font-bold text-slate-500" onClick={() => setHistory(null)}>
                  بستن
                </button>
              </div>
              {history.map((h) => (
                <details key={h.id} className="border-t border-slate-200 dark:border-slate-800 pt-2 text-xs">
                  <summary className="cursor-pointer font-medium">
                    نسخه {h.question.version} · {new Date(h.at).toLocaleString('fa-IR')} ·{' '}
                    {({
                      create: 'ثبت اولیه',
                      update: 'ویرایش',
                      delete: 'انتقال به بازیافت',
                      restore: 'بازیابی',
                      'taxonomy-reassign': 'انتقال دسته‌بندی',
                    } as any)[h.action] || h.action}
                  </summary>
                  <pre className="whitespace-pre-wrap break-all max-h-60 overflow-auto mt-3 font-[inherit] bg-white p-3 rounded-lg border border-slate-200 text-slate-800 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-200">
                    {JSON.stringify(h.question, null, 2)}
                  </pre>
                  <button
                    type="button"
                    className="mt-2 text-primary font-bold"
                    onClick={() => {
                      setForm({ ...h.question, version: form.version, deletedAt: null })
                      setDirty(true)
                      setHistory(null)
                    }}
                  >
                    بارگذاری محتوای این نسخه در فرم (بدون ذخیره)
                  </button>
                </details>
              ))}
            </div>
          )}
        </form>

        {/* Right Sidebar: Database Questions Browser */}
        <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 xl:sticky xl:top-24 min-w-0 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">سؤال‌های ثبت‌شده</h2>
            <span className="text-xs font-bold text-slate-500">{data?.total || 0} سؤال</span>
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setQuery(search)
              setPage(1)
            }}
          >
            <input
              className={`${control} min-w-0`}
              aria-label="جست‌وجوی سؤال‌های مدیریت"
              placeholder="متن، برچسب یا منبع…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button aria-label="جست‌وجو" className={button}>
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="فیلتر رشته"
              className={control}
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">همه رشته‌ها</option>
              {questionDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              aria-label="وضعیت سؤال‌های مدیریت"
              className={control}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="published">منتشرشده</option>
              <option value="draft">پیش‌نویس</option>
            </select>
          </div>

          <div className="space-y-2">
            <button
              className={`${button} w-full ${trash ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300' : ''}`}
              onClick={() => {
                setTrash((v) => !v)
                setPage(1)
              }}
            >
              {trash ? 'بازگشت به سؤال‌های فعال' : 'مشاهده سطل بازیافت'}
            </button>

            {trash && user?.role === 'superadmin' && (data?.items?.length || 0) > 0 && (
              <button
                type="button"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition"
                onClick={async () => {
                  const ok = await confirmAction(
                    'همه سؤال‌های موجود در سطل بازیافت برای همیشه حذف و پایگاه داده فشرده‌سازی شود؟ این عملیات غیرقابل بازگشت است.',
                    { title: 'تخلیه دائمی سطل بازیافت بانک سؤال', confirmLabel: 'بله، حذف دائمی' }
                  )
                  if (!ok) return
                  try {
                    const res = await apiJson('/api/admin/questions/purge-trash', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ confirm: 'PURGE' }),
                    })
                    toast.success(`${Number(res?.count || 0).toLocaleString('fa-IR')} سؤال برای همیشه حذف شد.`)
                    setRefresh((v) => v + 1)
                  } catch (e: any) {
                    toast.error(e.message || 'تخلیه سطل بازیافت ناموفق بود.')
                  }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                تخلیه دائمی سطل بازیافت
              </button>
            )}
          </div>

          {listError && (
            <p role="alert" className="text-xs text-rose-600">
              {listError}
              <button className="block mt-2 underline" onClick={() => setRefresh((v) => v + 1)}>
                تلاش دوباره
              </button>
            </p>
          )}

          <div className="space-y-3 max-h-[62vh] overflow-auto">
            {data?.items.map((q) => (
              <article
                key={q.id}
                className={`rounded-xl border p-4 transition ${
                  q.id === form.id ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap gap-2 text-[10px] mb-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      q.published ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {q.published ? 'منتشرشده' : 'پیش‌نویس'}
                  </span>
                  <span className="text-slate-400">نسخه {q.version}</span>
                  {q.optionExplanations.some((x) => !x) && (
                    <span className="text-amber-700">تحلیل ناقص</span>
                  )}
                </div>
                <p dir="auto" className={`${previewText} text-sm font-bold leading-7 line-clamp-3`}>{q.q}</p>
                <p className="text-[11px] text-muted-foreground mt-2">
                  {q.departments.map((id) => questionDepartments.find((d) => d.id === id)?.label || id).join('، ')}
                  {q.bodySystems.length > 0 &&
                    ` · ${q.bodySystems.map((id) => questionOrgans.find((o) => o.id === id)?.label || id).join('، ')}`}
                </p>
                {q.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {q.tags.slice(0, 4).map((t) => (
                      <span key={t} className="max-w-full rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-xs text-slate-600 dark:text-slate-300 [overflow-wrap:anywhere]">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-3 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  {trash ? (
                    <button className="text-xs text-primary font-bold" onClick={() => restore(q)}>
                      بازیابی سؤال
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs text-slate-700 dark:text-slate-200 font-bold hover:text-primary"
                        onClick={() => setViewingQuestion(q)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        مشاهده کامل
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs text-primary font-bold hover:underline"
                        onClick={() => requestLoad(q)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        ویرایش
                      </button>
                      <button
                        type="button"
                        aria-label={`حذف سؤال ${q.q.slice(0, 30)}`}
                        className="mr-auto text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded p-1"
                        onClick={() => setDeleteTarget(q)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
            {data && !data.items.length && (
              <p className="text-xs py-6 text-center text-muted-foreground">سؤالی مطابق این فیلتر یافت نشد.</p>
            )}
          </div>

          {data && data.pages > 1 && (
            <div className="flex justify-between items-center text-xs pt-2 border-t">
              <button disabled={data.page <= 1} onClick={() => setPage(data.page - 1)} className={button}>
                قبلی
              </button>
              <span>
                {data.page} از {data.pages}
              </span>
              <button disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)} className={button}>
                بعدی
              </button>
            </div>
          )}
        </aside>
      </div>
      )}

      {/* Full Question View / Inspector Modal */}
      {viewingQuestion && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingQuestion(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-question-title"
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span
                    className={`rounded-md px-2 py-0.5 ${
                      viewingQuestion.published
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {viewingQuestion.published ? 'منتشرشده در سایت' : 'پیش‌نویس'}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    نسخه {viewingQuestion.version.toLocaleString('fa-IR')}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {viewingQuestion.difficulty === 'beginner'
                      ? 'مقدماتی'
                      : viewingQuestion.difficulty === 'advanced'
                        ? 'پیشرفته'
                        : 'متوسط'}
                  </span>
                </div>
                <h2 id="view-question-title" className="text-base font-black text-navy dark:text-white">
                  مشاهده کامل اجزای سؤال
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingQuestion(null)}
                aria-label="بستن"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Metadata summary */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
              <div>
                <b>دپارتمان‌ها:</b>{' '}
                {viewingQuestion.departments
                  .map((id) => questionDepartments.find((d) => d.id === id)?.label || id)
                  .join('، ') || '—'}
              </div>
              <div>
                <b>مباحث و اعضا:</b>{' '}
                {viewingQuestion.bodySystems
                  .map((id) => questionOrgans.find((o) => o.id === id)?.label || id)
                  .join('، ') || '—'}
              </div>
              {viewingQuestion.examSources?.length > 0 && (
                <div>
                  <b>آزمون‌ها:</b>{' '}
                  {viewingQuestion.examSources
                    .map((s) => {
                      const exTitle = departmentExams.find((e) => e.id === s.examId)?.title || s.examId
                      return `${exTitle}${s.year ? ` (${s.year})` : ''}${s.questionNumber ? ` #${s.questionNumber}` : ''}`
                    })
                    .join(' · ')}
                </div>
              )}
              {viewingQuestion.tags?.length > 0 && (
                <div>
                  <b>برچسب‌ها:</b> {viewingQuestion.tags.map((t) => `#${t}`).join('  ')}
                </div>
              )}
            </div>

            {/* Stem & Image */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold text-slate-500 dark:text-slate-400">صورت سؤال</h3>
              <p dir="auto" className={`${previewText} text-base font-bold leading-8 text-slate-900 dark:text-white`}>
                {viewingQuestion.q}
              </p>
              {viewingQuestion.imageUrl && (
                <img
                  src={viewingQuestion.imageUrl}
                  alt="تصویر سؤال"
                  className="max-h-60 rounded-xl border border-slate-200 dark:border-slate-800"
                />
              )}
            </div>

            {/* Options & Analyses */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold text-slate-500 dark:text-slate-400">گزینه‌ها و تحلیل آموزشی</h3>
              {viewingQuestion.options.map((opt, idx) => {
                const isCorrect = viewingQuestion.answer === idx
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                      isCorrect
                        ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/35'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="flex min-w-0 items-start gap-2 font-bold text-slate-900 dark:text-white">
                        <span className="shrink-0">{(idx + 1).toLocaleString('fa-IR')}.</span>
                        <span dir="auto" className={previewText}>{opt}</span>
                      </span>
                      {isCorrect && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          پاسخ صحیح
                        </span>
                      )}
                    </div>
                    {viewingQuestion.optionExplanations?.[idx]?.trim() ? (
                      <p dir="auto" className={`${previewText} border-t border-slate-200/70 pt-2 text-sm leading-7 text-slate-600 dark:border-slate-800 dark:text-slate-300`}>
                        {viewingQuestion.optionExplanations[idx]}
                      </p>
                    ) : (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        تحلیل این گزینه ثبت نشده است
                      </p>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Comprehensive Explanation & Reference */}
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/25 p-4 space-y-2 text-xs leading-7">
              <strong className="block font-extrabold text-indigo-950 dark:text-indigo-200">پاسخ تشریحی جامع:</strong>
              <p dir="auto" className={`${previewText} text-slate-800 dark:text-slate-200`}>
                {viewingQuestion.explanation || 'پاسخ تشریحی ثبت نشده است.'}
              </p>
              {viewingQuestion.reference && (
                <p className="pt-2 border-t border-indigo-200/70 dark:border-indigo-900/50 text-[11px] text-slate-600 dark:text-slate-400">
                  <b>منبع علمی:</b> <bdi className="[overflow-wrap:anywhere]">{viewingQuestion.reference}</bdi>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setViewingQuestion(null)} className={button}>
                بستن
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingQuestion
                  setViewingQuestion(null)
                  requestLoad(target)
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary/90"
              >
                <Edit3 className="h-3.5 w-3.5" />
                ویرایش این سؤال
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialogs */}
      {(pending || deleteTarget) && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 flex items-center justify-center p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="question-dialog-title"
            className="max-w-md w-full rounded-2xl border bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 id="question-dialog-title" className="font-bold">
              {pending ? 'تغییرات فرم ذخیره نشده‌اند' : 'انتقال سؤال به سطل بازیافت'}
            </h2>
            <p className="text-sm leading-7 text-muted-foreground">
              {pending
                ? 'با باز کردن سؤال دیگر، تغییرات ذخیره‌نشده این فرم از دست می‌رود.'
                : 'سؤال از سایت پنهان می‌شود و بعداً از سطل بازیافت قابل بازیابی است.'}
            </p>
            <div className="flex gap-2">
              <button
                autoFocus
                className={button}
                disabled={busy}
                onClick={() => {
                  setPending(null)
                  setDeleteTarget(null)
                }}
              >
                انصراف
              </button>
              <button
                disabled={busy}
                className={`${button} bg-primary text-white border-primary`}
                onClick={() => {
                  if (pending) {
                    load(pending)
                    setPending(null)
                  } else remove()
                }}
              >
                {pending ? 'کنار گذاشتن تغییرات و ادامه' : 'انتقال به سطل بازیافت'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
