import { departmentExams as rawDepartmentExams } from '../data/exams'

export type DepartmentChangeLogEntry = {
  id: string
  action: 'create' | 'update' | 'reorder' | 'archive' | 'restore' | 'delete'
  actorName: string
  actorId?: string
  timestamp: string
  summary: string
}

export type QuestionDepartment = {
  id: string
  label: string
  titleEn?: string
  slug?: string
  description?: string
  visible?: boolean
  archived?: boolean
  order?: number
  image?: string
  icon?: string
  updatedAt?: string
  updatedBy?: string
  history?: DepartmentChangeLogEntry[]
}

export type QuestionOrgan = {
  id: string
  label: string
  aliases: string[]
  archived?: boolean
}

export type DepartmentExam = {
  id: string
  department: string
  title: string
  description: string
  archived?: boolean
}

export const DEFAULT_QUESTION_DEPARTMENTS: QuestionDepartment[] = [
  { id: 'nursing', label: 'پرستاری', titleEn: 'Nursing', slug: 'nursing', visible: true, archived: false, order: 1 },
  { id: 'medicine', label: 'پزشکی', titleEn: 'Medicine', slug: 'medicine', visible: true, archived: false, order: 2 },
  { id: 'pharmacy', label: 'داروسازی', titleEn: 'Pharmacy', slug: 'pharmacy', visible: true, archived: false, order: 3 },
  { id: 'dentistry', label: 'دندان‌پزشکی', titleEn: 'Dentistry', slug: 'dentistry', visible: true, archived: false, order: 4 },
  { id: 'basic-sciences', label: 'علوم پایه', titleEn: 'Basic Sciences', slug: 'basic-sciences', visible: true, archived: false, order: 5 },
  { id: 'allied-health', label: 'پیراپزشکی', titleEn: 'Allied Health', slug: 'allied-health', visible: true, archived: false, order: 6 },
]

export const DEFAULT_QUESTION_ORGANS: QuestionOrgan[] = [
  { id: 'cardiovascular', label: 'قلب و عروق', aliases: ['قلب', 'cardiac', 'heart'] },
  { id: 'respiratory', label: 'ریه و تنفس', aliases: ['ریه', 'تنفس', 'lung'] },
  { id: 'neurological', label: 'مغز و اعصاب', aliases: ['مغز', 'اعصاب', 'brain'] },
  { id: 'renal_urinary', label: 'کلیه و مجاری ادراری', aliases: ['کلیه', 'ادراری', 'kidney'] },
  { id: 'gastrointestinal', label: 'معده و روده', aliases: ['گوارش', 'معده', 'روده'] },
  { id: 'hepatic', label: 'کبد و صفرا', aliases: ['کبد', 'صفرا'] },
  { id: 'endocrine', label: 'غدد و متابولیسم', aliases: ['غدد', 'دیابت', 'تیروئید'] },
  { id: 'musculoskeletal', label: 'استخوان و عضله', aliases: ['استخوان', 'عضله', 'اسکلتی'] },
  { id: 'skin', label: 'پوست', aliases: ['پوست'] },
  { id: 'reproductive', label: 'دستگاه تولیدمثل', aliases: ['تولیدمثل', 'زنان'] },
  { id: 'oral', label: 'دهان و دندان', aliases: ['دهان', 'دندان'] },
  { id: 'eyes', label: 'چشم', aliases: ['چشم'] },
  { id: 'hematology', label: 'خون و ایمنی', aliases: ['خون', 'ایمنی'] },
  { id: 'fluids_electrolytes', label: 'مایعات و الکترولیت‌ها', aliases: ['الکترولیت'] },
  { id: 'fundamentals', label: 'اصول و مهارت‌های پایه', aliases: ['اصول پرستاری'] },
  { id: 'pediatric_neonatal', label: 'کودکان و نوزادان', aliases: ['کودک', 'نوزاد'] },
  { id: 'critical_care', label: 'مراقبت‌های ویژه', aliases: ['مراقبت ویژه'] },
  { id: 'community_health', label: 'سلامت جامعه', aliases: ['جامعه'] },
  { id: 'mental_health', label: 'سلامت روان', aliases: ['روان'] },
]

export const DEFAULT_DEPARTMENT_EXAMS: DepartmentExam[] = rawDepartmentExams.map((e) => ({ ...e, archived: false }))

export const questionDepartments: QuestionDepartment[] = DEFAULT_QUESTION_DEPARTMENTS.map((d) => ({ ...d }))
export const questionOrgans: QuestionOrgan[] = DEFAULT_QUESTION_ORGANS.map((o) => ({ ...o, aliases: [...o.aliases] }))
export const departmentExams: DepartmentExam[] = DEFAULT_DEPARTMENT_EXAMS.map((e) => ({ ...e }))

export const getActiveQuestionDepartments = () => questionDepartments.filter((d) => !d.archived)
export const getVisibleQuestionDepartments = () => questionDepartments.filter((d) => !d.archived && d.visible !== false)
export const getActiveQuestionOrgans = () => questionOrgans.filter((o) => !o.archived)
export const getActiveDepartmentExams = (departmentId?: string) =>
  departmentExams.filter((e) => !e.archived && (!departmentId || e.department === departmentId))
export const getDepartmentLabel = (id?: string) =>
  questionDepartments.find((d) => d.id === id || d.slug === id)?.label || id || ''

export type ExamSource = { examId: string; year: number | null; questionNumber?: string }
export type BankQuestion = {
  imageUrl?: string
  id: string
  q: string
  options: string[]
  answer: number
  explanation: string
  optionExplanations: string[]
  departments: string[]
  bodySystems: string[]
  examSources: ExamSource[]
  tags: string[]
  reference: string
  difficulty: string
  published: boolean
  sourceKind: 'official' | 'practice' | 'demo'
  isDemo?: boolean
  freePreview?: boolean
  version: number
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
  department?: string
  bodySystem?: string
  field?: string
  question?: string
  correctAnswer?: number
  price?: number
}

export const normalizeText = (text: unknown) =>
  String(text ?? '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
    .replace(/[\u200c\u200f]/g, ' ')
    .toLowerCase()
    .trim()

export const toYear = (v: unknown): number | null => {
  const s = normalizeText(v)
  if (!s) return null
  const n = Number(s)
  return Number.isInteger(n) && n >= 1300 && n <= 1500 ? n : NaN
}

const unique = (values: string[]) => [...new Set(values.filter(Boolean))]

export function inferClassification(tags: string[]) {
  const text = normalizeText(tags.join(' '))
  const departments = questionDepartments
    .filter((d) => !d.archived && text.includes(normalizeText(d.label)))
    .map((d) => d.id)
  const bodySystems = questionOrgans
    .filter((d) => !d.archived && (d.aliases || [d.label]).some((a) => text.includes(normalizeText(a))))
    .map((d) => d.id)
  const examId =
    text.includes('ارشد') && departments.includes('nursing')
      ? 'nursing-masters'
      : departmentExams.find((e) => !e.archived && text.includes(normalizeText(e.title)))?.id
  const year = text.match(/(?:^|\D)(1[34]\d{2})(?:\D|$)/)?.[1]
  return { departments, bodySystems, examSources: examId ? [{ examId, year: year ? Number(year) : null }] : [] }
}

export function normalizeQuestion(raw: any, infer = false): BankQuestion {
  const tags: string[] = Array.isArray(raw.tags)
    ? unique(raw.tags.map(String).map((t: string) => t.trim()).filter(Boolean)).slice(0, 50)
    : []
  const suggested = infer ? inferClassification(tags) : { departments: [], bodySystems: [], examSources: [] }
  const departments = unique([
    ...(Array.isArray(raw.departments)
      ? raw.departments
      : raw.department
        ? [raw.department === 'general' ? 'basic-sciences' : raw.department]
        : []),
    ...suggested.departments,
  ]).filter((id) => questionDepartments.some((d) => d.id === id))
  const bodySystems = unique([
    ...(Array.isArray(raw.bodySystems) ? raw.bodySystems : raw.bodySystem ? [raw.bodySystem] : []),
    ...suggested.bodySystems,
  ]).filter((id) => questionOrgans.some((d) => d.id === id))
  const sources: ExamSource[] = (
    Array.isArray(raw.examSources) && raw.examSources.length ? raw.examSources : suggested.examSources
  ).map((s: any) => ({
    examId: String(s.examId || ''),
    year: toYear(s.year),
    questionNumber: String(s.questionNumber || '').slice(0, 30),
  }))
  sources.forEach((s) => {
    const exam = departmentExams.find((e) => e.id === s.examId)
    if (exam && !departments.includes(exam.department)) departments.push(exam.department)
  })
  const q = String(raw.q ?? raw.question ?? '').trim().slice(0, 20000)
  const options = Array.from({ length: 4 }, (_, i) => String(raw.options?.[i] || '').trim().slice(0, 8000))
  const answer = Number(raw.answer ?? raw.correctAnswer ?? 0)
  return {
    imageUrl: String(raw.imageUrl || ''),
    id: String(raw.id || ''),
    q,
    question: q,
    options,
    answer,
    correctAnswer: answer,
    explanation: String(raw.explanation || '').trim().slice(0, 40000),
    optionExplanations: Array.from({ length: 4 }, (_, i) => String(raw.optionExplanations?.[i] || '').trim().slice(0, 16000)),
    departments,
    bodySystems,
    department: departments[0],
    bodySystem: bodySystems[0],
    examSources: sources,
    tags,
    reference: String(raw.reference || '').trim().slice(0, 4000),
    difficulty: ['beginner', 'intermediate', 'advanced'].includes(raw.difficulty) ? raw.difficulty : 'intermediate',
    published: raw.published === true,
    sourceKind: ['official', 'practice', 'demo'].includes(raw.sourceKind)
      ? raw.sourceKind
      : raw.isDemo
        ? 'demo'
        : 'practice',
    isDemo: raw.isDemo === true,
    freePreview: raw.freePreview === true,
    version: Number(raw.version) || 0,
    createdAt: raw.createdAt || '',
    updatedAt: raw.updatedAt || '',
    deletedAt: raw.deletedAt || null,
    field: String(raw.field || ''),
    price: Number(raw.price) || 0,
  }
}

export function validateQuestion(q: BankQuestion): string[] {
  const errors: string[] = []
  if (!q.q) errors.push('متن سؤال را وارد کنید.')
  if (
    q.examSources.some(
      (s) => !departmentExams.some((e) => e.id === s.examId) || Number.isNaN(s.year) || (q.published && s.year === null)
    )
  ) {
    errors.push('آزمون و سال شمسی معتبر (۱۳۰۰ تا ۱۵۰۰) را برای هر ردیف مشخص کنید.')
  }
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) errors.push('گزینه صحیح معتبر نیست.')
  if (q.published) {
    if (!q.departments.length) errors.push('حداقل یک رشته را انتخاب کنید.')
    if (!q.bodySystems.length) errors.push('حداقل یک عضو یا مبحث را انتخاب کنید.')
    if (q.options.some((o) => !o)) errors.push('متن هر چهار گزینه الزامی است.')
    if (new Set(q.options).size !== 4) errors.push('گزینه‌ها باید متفاوت باشند.')
    if (!q.explanation || q.optionExplanations.some((e) => !e))
      errors.push('پاسخ تشریحی و تحلیل جداگانه هر چهار گزینه را کامل کنید.')
    if (!q.reference) errors.push('منبع سؤال را وارد کنید.')
    if (q.sourceKind === 'official' && !q.examSources.length) errors.push('سؤال رسمی باید آزمون و سال مشخص داشته باشد.')
  }
  return errors
}

export type QuestionFacets = {
  tags?: Record<string, number>
  total: number
  organs: Record<string, number>
  departments: Record<string, number>
  exams: Record<string, number>
  years: Record<string, number>
  examYears: Record<string, Record<string, number>>
}

export type QuestionPage = {
  items: BankQuestion[]
  total: number
  page: number
  pages: number
  access?: {
    staff: boolean
    systems: string[]
    expires: Record<string, string>
    previewLimit: number
    lockedCount: number
    totalMatching: number
  }
}

export function configureQuestionTaxonomy(value: any, replace = false) {
  if (!value || typeof value !== 'object') return
  const pairs: Array<[keyof { departments: any; topics: any; exams: any }, any[]]> = [
    ['departments', questionDepartments],
    ['topics', questionOrgans],
    ['exams', departmentExams],
  ]
  for (const [key, list] of pairs) {
    const incoming = Array.isArray(value[key]) ? value[key].filter((e: any) => e && typeof e.id === 'string') : null
    if (!incoming) continue
    if (replace || value.full === true) {
      const seen = new Map<string, any>()
      for (const entry of incoming) {
        seen.set(entry.id, { ...entry })
      }
      list.splice(0, list.length, ...seen.values())
    } else {
      for (const entry of incoming) {
        const idx = list.findIndex((e: any) => e.id === entry.id)
        if (idx >= 0) list[idx] = { ...list[idx], ...entry }
        else list.push({ ...entry })
      }
    }
  }
}
