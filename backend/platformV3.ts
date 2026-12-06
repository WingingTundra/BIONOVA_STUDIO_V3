import crypto from 'node:crypto'
import { canAdmin } from '../src/lib/adminPermissions.ts'
import { accountingSummary } from './accountingSummary.ts'
import {
  configureQuestionTaxonomy,
  DEFAULT_DEPARTMENT_EXAMS,
  DEFAULT_QUESTION_DEPARTMENTS,
  DEFAULT_QUESTION_ORGANS,
  departmentExams,
  questionDepartments,
  questionOrgans,
  type DepartmentExam,
  type QuestionDepartment,
  type QuestionOrgan,
} from '../src/lib/questionBank.ts'

export function normalizeSlug(value: unknown): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64)
}

function ensureTaxonomyStorage(db: any) {
  db.questionTaxonomy ||= { departments: [], topics: [], exams: [] }
  db.questionTaxonomy.departments ||= []
  db.questionTaxonomy.topics ||= []
  db.questionTaxonomy.exams ||= []
  db.questionTaxonomyOverrides ||= { departments: {}, topics: {}, exams: {} }
  db.questionTaxonomyOverrides.departments ||= {}
  db.questionTaxonomyOverrides.topics ||= {}
  db.questionTaxonomyOverrides.exams ||= {}
  db.questionTaxonomyDeleted ||= { departments: [], topics: [], exams: [] }
  db.questionTaxonomyDeleted.departments ||= []
  db.questionTaxonomyDeleted.topics ||= []
  db.questionTaxonomyDeleted.exams ||= []
  db.departments ||= []
  db.departmentHistory ||= {}
}

export function buildUnifiedTaxonomy(db: any) {
  ensureTaxonomyStorage(db)
  const deletedDeps = new Set<string>(db.questionTaxonomyDeleted.departments || [])
  const deletedTopics = new Set<string>(db.questionTaxonomyDeleted.topics || [])
  const deletedExams = new Set<string>(db.questionTaxonomyDeleted.exams || [])

  const depMap = new Map<string, QuestionDepartment>()
  DEFAULT_QUESTION_DEPARTMENTS.forEach((d, idx) => {
    if (!deletedDeps.has(d.id)) {
      depMap.set(d.id, { ...d, order: d.order ?? idx + 1 })
    }
  })

  // Merge CMS departments while preserving all distinct base & specialized major entries by ID
  ;(db.departments || []).forEach((d: any, idx: number) => {
    if (!d || typeof d.id !== 'string' || deletedDeps.has(d.id)) return
    const prev = depMap.get(d.id)
    depMap.set(d.id, {
      ...(prev || {}),
      id: d.id,
      label: String(d.title || d.label || prev?.label || d.id).trim(),
      titleEn: d.titleEn ? String(d.titleEn) : prev?.titleEn || '',
      slug: normalizeSlug(d.slug || prev?.slug || d.id) || d.id,
      description: d.description !== undefined ? String(d.description) : prev?.description || '',
      image: d.image !== undefined ? String(d.image) : prev?.image || '',
      icon: d.icon !== undefined ? String(d.icon) : prev?.icon || '',
      visible: d.visible !== undefined ? Boolean(d.visible) : prev?.visible !== false,
      archived: d.archived !== undefined ? Boolean(d.archived) : Boolean(prev?.archived),
      order: Number.isFinite(Number(d.order)) ? Number(d.order) : prev?.order ?? idx + 10,
      updatedAt: d.updatedAt ?? prev?.updatedAt,
      updatedBy: d.updatedBy ?? prev?.updatedBy,
    })
  })

  // Merge custom taxonomy departments
  ;(db.questionTaxonomy.departments || []).forEach((d: any, idx: number) => {
    if (!d || typeof d.id !== 'string' || deletedDeps.has(d.id)) return
    const prev = depMap.get(d.id)
    depMap.set(d.id, {
      ...(prev || {}),
      id: d.id,
      label: String(d.label || d.title || prev?.label || d.id).trim(),
      titleEn: d.titleEn ?? prev?.titleEn ?? '',
      slug: normalizeSlug(d.slug || prev?.slug || d.id) || d.id,
      description: d.description ?? prev?.description ?? '',
      visible: d.visible !== undefined ? Boolean(d.visible) : prev?.visible !== false,
      archived: d.archived !== undefined ? Boolean(d.archived) : Boolean(prev?.archived),
      order: Number.isFinite(Number(d.order)) ? Number(d.order) : prev?.order ?? 100 + idx,
      updatedAt: d.updatedAt ?? prev?.updatedAt,
      updatedBy: d.updatedBy ?? prev?.updatedBy,
    })
  })

  // Apply explicit overrides for departments
  for (const [id, patch] of Object.entries<any>(db.questionTaxonomyOverrides.departments || {})) {
    if (deletedDeps.has(id) || !depMap.has(id)) continue
    depMap.set(id, { ...depMap.get(id)!, ...patch, id })
  }

  const departments = [...depMap.values()].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))

  const topicMap = new Map<string, QuestionOrgan>()
  DEFAULT_QUESTION_ORGANS.forEach((o) => {
    if (!deletedTopics.has(o.id)) topicMap.set(o.id, { ...o, aliases: [...o.aliases], archived: false })
  })
  ;(db.questionTaxonomy.topics || []).forEach((o: any) => {
    if (!o || typeof o.id !== 'string' || deletedTopics.has(o.id)) return
    const prev = topicMap.get(o.id)
    topicMap.set(o.id, {
      ...(prev || {}),
      id: o.id,
      label: String(o.label || prev?.label || o.id).trim(),
      aliases: Array.isArray(o.aliases) && o.aliases.length ? o.aliases.map(String) : [String(o.label || o.id)],
      archived: Boolean(o.archived ?? prev?.archived),
    })
  })
  for (const [id, patch] of Object.entries<any>(db.questionTaxonomyOverrides.topics || {})) {
    if (deletedTopics.has(id) || !topicMap.has(id)) continue
    const prev = topicMap.get(id)!
    topicMap.set(id, {
      ...prev,
      ...patch,
      id,
      aliases: Array.isArray(patch.aliases) && patch.aliases.length ? patch.aliases : prev.aliases,
    })
  }
  const topics = [...topicMap.values()]

  const examMap = new Map<string, DepartmentExam>()
  DEFAULT_DEPARTMENT_EXAMS.forEach((e) => {
    if (!deletedExams.has(e.id)) examMap.set(e.id, { ...e, archived: false })
  })
  ;(db.questionTaxonomy.exams || []).forEach((e: any) => {
    if (!e || typeof e.id !== 'string' || deletedExams.has(e.id)) return
    const prev = examMap.get(e.id)
    examMap.set(e.id, {
      ...(prev || {}),
      id: e.id,
      title: String(e.title || e.label || prev?.title || e.id).trim(),
      department: String(e.department || prev?.department || ''),
      description: String(e.description ?? prev?.description ?? ''),
      archived: Boolean(e.archived ?? prev?.archived),
    })
  })
  for (const [id, patch] of Object.entries<any>(db.questionTaxonomyOverrides.exams || {})) {
    if (deletedExams.has(id) || !examMap.has(id)) continue
    examMap.set(id, { ...examMap.get(id)!, ...patch, id })
  }
  const exams = [...examMap.values()]

  return { full: true, departments, topics, exams }
}

export function syncTaxonomyMemory(db: any) {
  const unified = buildUnifiedTaxonomy(db)
  configureQuestionTaxonomy(unified, true)
  return unified
}

function toCmsDepartment(d: QuestionDepartment) {
  return {
    id: d.id,
    title: d.label,
    titleEn: d.titleEn || '',
    slug: d.slug || d.id,
    description: d.description || '',
    image: d.image || '',
    icon: d.icon || '',
    visible: d.visible !== false,
    archived: Boolean(d.archived),
    order: d.order ?? 99,
  }
}

function getDepartmentChangeHistory(db: any, id: string) {
  const direct: any[] = Array.isArray(db.departmentHistory?.[id]) ? db.departmentHistory[id] : []
  const prefix = `${id}:`
  const fromAudit: any[] = (db.auditLogs || [])
    .filter(
      (log: any) =>
        typeof log?.action === 'string' &&
        log.action.startsWith('DEPARTMENT_') &&
        typeof log?.target === 'string' &&
        (log.target === id || log.target.startsWith(prefix))
    )
    .slice(0, 20)
    .map((log: any) => ({
      id: String(log.id || crypto.randomUUID()),
      action:
        log.action === 'DEPARTMENT_CREATE'
          ? 'create'
          : log.action === 'DEPARTMENT_ARCHIVE'
            ? 'archive'
            : log.action === 'DEPARTMENT_REORDER'
              ? 'reorder'
              : log.action === 'DEPARTMENT_DELETE'
                ? 'delete'
                : 'update',
      actorName: String(log.performedBy || 'مدیر سیستم'),
      actorId: log.actorId || undefined,
      timestamp: String(log.timestamp || ''),
      summary: String(log.target).startsWith(prefix) ? String(log.target).slice(prefix.length).trim() : String(log.target),
    }))

  const merged = [...direct]
  for (const entry of fromAudit) {
    if (!merged.some((m) => m.timestamp === entry.timestamp && m.summary === entry.summary)) {
      merged.push(entry)
    }
  }
  return merged.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp))).slice(0, 25)
}

function toAdminDepartment(db: any, d: QuestionDepartment, counts?: { questions: number; resources: number; exams: number }) {
  const history = getDepartmentChangeHistory(db, d.id)
  const latest = history[0]
  return {
    ...toCmsDepartment(d),
    updatedAt: d.updatedAt || latest?.timestamp || '',
    updatedBy: d.updatedBy || latest?.actorName || '',
    history,
    ...(counts ? { counts } : {}),
  }
}

export function syncCmsDepartmentsFromUnified(db: any) {
  const unified = syncTaxonomyMemory(db)
  const existingById = new Map<string, any>((db.departments || []).map((d: any) => [d.id, d]))
  db.departments = unified.departments.map((d) => ({
    ...(existingById.get(d.id) || {}),
    ...toCmsDepartment(d),
  }))
  return unified
}

export function registerPlatformV3(app: any, { readDb, writeDb, getAuthUser, questionStore, addAuditLog }: any) {
  const auth = (req: any, res: any, next: any) => {
    const u = getAuthUser(req)
    if (!u) return res.status(401).json({ error: 'وارد حساب شوید.' })
    req.user = u
    next()
  }
  const staff = (req: any, res: any, next: any) =>
    auth(req, res, () => (['admin', 'superadmin'].includes(req.user.role) ? next() : res.sendStatus(403)))
  const contentAdmin = (req: any, res: any, next: any) =>
    staff(req, res, () => (canAdmin(req.user, 'content') ? next() : res.sendStatus(403)))

  const stampDepartmentChange = (
    db: any,
    id: string,
    action: 'create' | 'update' | 'reorder' | 'archive' | 'restore' | 'delete',
    req: any,
    summary: string,
    timestamp = new Date().toISOString()
  ) => {
    const actorName = String(req?.user?.name || req?.user?.email || 'مدیر سیستم').trim()
    const actorId = String(req?.user?.id || '').trim()
    db.departmentHistory ||= {}
    db.departmentHistory[id] ||= []
    db.departmentHistory[id].unshift({
      id: crypto.randomUUID(),
      action,
      actorName,
      actorId: actorId || undefined,
      timestamp,
      summary,
    })
    db.departmentHistory[id] = db.departmentHistory[id].slice(0, 25)

    db.questionTaxonomyOverrides.departments[id] = {
      ...(db.questionTaxonomyOverrides.departments[id] || {}),
      updatedAt: timestamp,
      updatedBy: actorName,
    }
    const customIdx = (db.questionTaxonomy.departments || []).findIndex((d: any) => d.id === id)
    if (customIdx >= 0) {
      db.questionTaxonomy.departments[customIdx].updatedAt = timestamp
      db.questionTaxonomy.departments[customIdx].updatedBy = actorName
    }
    const cmsIdx = (db.departments || []).findIndex((d: any) => d.id === id)
    if (cmsIdx >= 0) {
      db.departments[cmsIdx].updatedAt = timestamp
      db.departments[cmsIdx].updatedBy = actorName
    }
  }

  const computeCounts = (db: any) => {
    const counts = {
      departments: {} as Record<string, { questions: number; resources: number; exams: number }>,
      topics: {} as Record<string, { questions: number }>,
      exams: {} as Record<string, { questions: number }>,
    }
    const resources = db.departmentResources || []
    for (const d of questionDepartments) {
      counts.departments[d.id] = {
        questions: questionStore.countReferences('department', d.id),
        resources: resources.filter((r: any) => r.department === d.id && !r.deletedAt).length,
        exams: departmentExams.filter((e) => e.department === d.id && !e.archived).length,
      }
    }
    for (const t of questionOrgans) {
      counts.topics[t.id] = { questions: questionStore.countReferences('system', t.id) }
    }
    for (const e of departmentExams) {
      counts.exams[e.id] = { questions: questionStore.countReferences('exam', e.id) }
    }
    return counts
  }

  const getReferences = (db: any, kind: 'departments' | 'topics' | 'exams', id: string) => {
    const qKind = kind === 'departments' ? 'department' : kind === 'topics' ? 'system' : 'exam'
    const questions = questionStore.countReferences(qKind, id)
    const resources =
      kind === 'departments'
        ? (db.departmentResources || []).filter((r: any) => r.department === id && !r.deletedAt).length
        : 0
    const exams =
      kind === 'departments' ? departmentExams.filter((e) => e.department === id).length : 0
    const plans = (db.questionCustomPlans || []).filter((p: any) =>
      (p.scopes || []).some((s: any) =>
        kind === 'departments' ? s.department === id : kind === 'topics' ? s.system === id : s.exam === id
      )
    ).length
    return { questions, resources, exams, plans, total: questions + resources + exams + plans }
  }

  const safeDeleteTaxonomyItem = (
    db: any,
    kind: 'departments' | 'topics' | 'exams',
    id: string,
    replacementId: string,
    actorId: string
  ) => {
    ensureTaxonomyStorage(db)
    const unified = buildUnifiedTaxonomy(db)
    const list: any[] = unified[kind]
    if (!list.some((item) => item.id === id)) {
      return { status: 404, body: { error: 'مورد انتخاب‌شده یافت نشد.' } }
    }
    const refs = getReferences(db, kind, id)
    if (refs.total > 0) {
      if (!replacementId) {
        return {
          status: 409,
          body: {
            error:
              'این مورد در سؤالات، آزمون‌ها یا منابع آموزشی استفاده شده است. برای حذف ایمن، ابتدا آن را بایگانی کنید یا یک جایگزین معتبر انتخاب نمایید.',
            inUse: true,
            references: refs,
          },
        }
      }
      if (replacementId === id || !list.some((item) => item.id === replacementId && !item.archived)) {
        return { status: 400, body: { error: 'جایگزین انتخاب‌شده معتبر یا فعال نیست.' } }
      }
      const qKind = kind === 'departments' ? 'department' : kind === 'topics' ? 'system' : 'exam'
      questionStore.reassignTaxonomy(qKind, id, replacementId, actorId)
      if (kind === 'departments') {
        for (const r of db.departmentResources || []) {
          if (r.department === id) r.department = replacementId
        }
        for (const e of db.questionTaxonomy.exams || []) {
          if (e.department === id) e.department = replacementId
        }
        for (const e of DEFAULT_DEPARTMENT_EXAMS) {
          if (e.department === id) {
            db.questionTaxonomyOverrides.exams[e.id] = {
              ...(db.questionTaxonomyOverrides.exams[e.id] || {}),
              department: replacementId,
            }
          }
        }
      }
      for (const p of db.questionCustomPlans || []) {
        for (const s of p.scopes || []) {
          if (kind === 'departments' && s.department === id) s.department = replacementId
          if (kind === 'topics' && s.system === id) s.system = replacementId
          if (kind === 'exams' && s.exam === id) s.exam = replacementId
        }
      }
    }

    db.questionTaxonomy[kind] = (db.questionTaxonomy[kind] || []).filter((item: any) => item.id !== id)
    delete db.questionTaxonomyOverrides[kind][id]
    if (!db.questionTaxonomyDeleted[kind].includes(id)) db.questionTaxonomyDeleted[kind].push(id)
    if (kind === 'departments') {
      db.departments = (db.departments || []).filter((d: any) => d.id !== id)
    }
    writeDb(db)
    const nextUnified = syncTaxonomyMemory(db)
    return { status: 200, body: { ...nextUnified, reassigned: refs.total > 0 } }
  }

  // ── Public & Admin Taxonomy APIs ──
  app.get('/api/question-taxonomy', (req: any, res: any) => {
    const db = readDb()
    const unified = syncTaxonomyMemory(db)
    const user = getAuthUser(req)
    const isStaff = Boolean(user && ['admin', 'superadmin'].includes(user.role))
    if (req.query.includeCounts === '1' && isStaff) {
      return res.json({ ...unified, counts: computeCounts(db) })
    }
    return res.json(unified)
  })

  app.post('/api/admin/question-taxonomy', contentAdmin, (req: any, res: any) => {
    const { kind, label, department, titleEn, slug, description, visible, order, aliases } = req.body || {}
    if (!['departments', 'topics', 'exams'].includes(kind) || typeof label !== 'string' || label.trim().length < 2 || label.trim().length > 100) {
      return res.status(400).json({ error: 'عنوان معتبر (۲ تا ۱۰۰ نویسه) وارد کنید.' })
    }
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)

    if (kind === 'exams' && !unified.departments.some((d) => d.id === department && !d.archived)) {
      return res.status(400).json({ error: 'رشته فعال آزمون را انتخاب کنید.' })
    }

    let id = 'custom-' + crypto.randomUUID()
    if (kind === 'departments') {
      const requestedSlug = normalizeSlug(slug || titleEn || '')
      if (requestedSlug) {
        if (unified.departments.some((d) => d.id === requestedSlug || d.slug === requestedSlug)) {
          return res.status(409).json({ error: 'این نشانی (slug) قبلاً برای دپارتمان دیگری ثبت شده است.' })
        }
        id = requestedSlug
      }
      db.questionTaxonomyDeleted.departments = db.questionTaxonomyDeleted.departments.filter((x: string) => x !== id)
      const nextOrder = Number.isFinite(Number(order)) ? Number(order) : unified.departments.length + 1
      const depItem: QuestionDepartment = {
        id,
        label: label.trim(),
        titleEn: String(titleEn || '').trim().slice(0, 120),
        slug: requestedSlug || id,
        description: String(description || '').trim().slice(0, 1000),
        visible: visible !== false,
        archived: false,
        order: nextOrder,
      }
      db.questionTaxonomy.departments.push(depItem)
      db.departments.push(toCmsDepartment(depItem))
    } else if (kind === 'topics') {
      const parsedAliases = Array.isArray(aliases)
        ? aliases.map(String).map((a) => a.trim()).filter(Boolean)
        : [label.trim()]
      db.questionTaxonomy.topics.push({
        id,
        label: label.trim(),
        aliases: parsedAliases.length ? parsedAliases : [label.trim()],
        archived: false,
      })
    } else {
      db.questionTaxonomy.exams.push({
        id,
        title: label.trim(),
        department,
        description: String(description || '').trim().slice(0, 500),
        archived: false,
      })
    }

    writeDb(db)
    const nextUnified = syncTaxonomyMemory(db)
    return res.status(201).json({ ...nextUnified, createdId: id, counts: computeCounts(db) })
  })

  app.put('/api/admin/question-taxonomy/:kind/:id', contentAdmin, (req: any, res: any) => {
    const kind = req.params.kind as 'departments' | 'topics' | 'exams'
    const id = req.params.id
    if (!['departments', 'topics', 'exams'].includes(kind)) {
      return res.status(400).json({ error: 'نوع دسته‌بندی معتبر نیست.' })
    }
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    const existing: any = (unified[kind] as any[]).find((item) => item.id === id)
    if (!existing) return res.status(404).json({ error: 'مورد انتخاب‌شده یافت نشد.' })

    const body = req.body || {}
    const label = String(body.label ?? body.title ?? existing.label ?? existing.title ?? '').trim()
    if (label.length < 2 || label.length > 100) {
      return res.status(400).json({ error: 'عنوان باید بین ۲ تا ۱۰۰ نویسه باشد.' })
    }

    if (kind === 'departments') {
      const nextSlug = body.slug !== undefined ? normalizeSlug(body.slug) : existing.slug || existing.id
      if (!nextSlug) return res.status(400).json({ error: 'نشانی انگلیسی (slug) معتبر نیست.' })
      if (unified.departments.some((d) => d.id !== id && (d.slug === nextSlug || d.id === nextSlug))) {
        return res.status(409).json({ error: 'این نشانی (slug) تکراری است.' })
      }
      const patch = {
        label,
        titleEn: body.titleEn !== undefined ? String(body.titleEn).trim().slice(0, 120) : existing.titleEn || '',
        slug: nextSlug,
        description: body.description !== undefined ? String(body.description).trim().slice(0, 1000) : existing.description || '',
        visible: body.visible !== undefined ? Boolean(body.visible) : existing.visible !== false,
        archived: body.archived !== undefined ? Boolean(body.archived) : Boolean(existing.archived),
        order: body.order !== undefined && Number.isFinite(Number(body.order)) ? Number(body.order) : existing.order ?? 99,
        image: body.image !== undefined ? String(body.image).trim().slice(0, 500) : existing.image || '',
        icon: body.icon !== undefined ? String(body.icon).trim().slice(0, 100) : existing.icon || '',
      }
      db.questionTaxonomyOverrides.departments[id] = { ...(db.questionTaxonomyOverrides.departments[id] || {}), ...patch }
      const customIdx = db.questionTaxonomy.departments.findIndex((d: any) => d.id === id)
      if (customIdx >= 0) db.questionTaxonomy.departments[customIdx] = { ...db.questionTaxonomy.departments[customIdx], ...patch }
      const cmsIdx = db.departments.findIndex((d: any) => d.id === id)
      const cmsEntry = toCmsDepartment({ ...existing, ...patch, id })
      if (cmsIdx >= 0) db.departments[cmsIdx] = { ...db.departments[cmsIdx], ...cmsEntry, id }
      else db.departments.push(cmsEntry)
    } else if (kind === 'topics') {
      const aliases = Array.isArray(body.aliases)
        ? body.aliases.map(String).map((a: string) => a.trim()).filter(Boolean)
        : existing.aliases?.length
          ? existing.aliases
          : [label]
      const patch = {
        label,
        aliases: aliases.includes(label) ? aliases : [label, ...aliases],
        archived: body.archived !== undefined ? Boolean(body.archived) : Boolean(existing.archived),
      }
      db.questionTaxonomyOverrides.topics[id] = { ...(db.questionTaxonomyOverrides.topics[id] || {}), ...patch }
      const customIdx = db.questionTaxonomy.topics.findIndex((t: any) => t.id === id)
      if (customIdx >= 0) db.questionTaxonomy.topics[customIdx] = { ...db.questionTaxonomy.topics[customIdx], ...patch }
    } else {
      const nextDept = body.department ? String(body.department) : existing.department
      if (!unified.departments.some((d) => d.id === nextDept)) {
        return res.status(400).json({ error: 'رشته آزمون معتبر نیست.' })
      }
      const patch = {
        title: label,
        department: nextDept,
        description: body.description !== undefined ? String(body.description).trim().slice(0, 500) : existing.description || '',
        archived: body.archived !== undefined ? Boolean(body.archived) : Boolean(existing.archived),
      }
      db.questionTaxonomyOverrides.exams[id] = { ...(db.questionTaxonomyOverrides.exams[id] || {}), ...patch }
      const customIdx = db.questionTaxonomy.exams.findIndex((e: any) => e.id === id)
      if (customIdx >= 0) db.questionTaxonomy.exams[customIdx] = { ...db.questionTaxonomy.exams[customIdx], ...patch }
    }

    writeDb(db)
    const nextUnified = syncTaxonomyMemory(db)
    return res.json({ ...nextUnified, counts: computeCounts(db) })
  })

  app.patch('/api/admin/question-taxonomy/:kind/:id/archive', contentAdmin, (req: any, res: any) => {
    const kind = req.params.kind as 'departments' | 'topics' | 'exams'
    const id = req.params.id
    if (!['departments', 'topics', 'exams'].includes(kind)) {
      return res.status(400).json({ error: 'نوع دسته‌بندی معتبر نیست.' })
    }
    const archived = Boolean(req.body?.archived)
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    if (!(unified[kind] as any[]).some((item) => item.id === id)) {
      return res.status(404).json({ error: 'مورد انتخاب‌شده یافت نشد.' })
    }
    db.questionTaxonomyOverrides[kind][id] = { ...(db.questionTaxonomyOverrides[kind][id] || {}), archived }
    const customIdx = db.questionTaxonomy[kind].findIndex((item: any) => item.id === id)
    if (customIdx >= 0) db.questionTaxonomy[kind][customIdx].archived = archived
    if (kind === 'departments') {
      const cmsIdx = db.departments.findIndex((d: any) => d.id === id)
      if (cmsIdx >= 0) db.departments[cmsIdx].archived = archived
      stampDepartmentChange(
        db,
        id,
        archived ? 'archive' : 'restore',
        req,
        archived ? 'انتقال به بایگانی' : 'بازیابی از بایگانی'
      )
    }
    writeDb(db)
    if (kind === 'departments') {
      addAuditLog?.(
        'DEPARTMENT_ARCHIVE',
        req.user?.name || req.user?.email || 'مدیر سیستم',
        `${id}: ${archived ? 'انتقال به بایگانی' : 'بازیابی از بایگانی'}`,
        req
      )
    }
    const nextUnified = syncTaxonomyMemory(db)
    return res.json({ ...nextUnified, counts: computeCounts(db) })
  })

  app.delete('/api/admin/question-taxonomy/:kind/:id', contentAdmin, (req: any, res: any) => {
    const kind = req.params.kind as 'departments' | 'topics' | 'exams'
    if (!['departments', 'topics', 'exams'].includes(kind)) {
      return res.status(400).json({ error: 'نوع دسته‌بندی معتبر نیست.' })
    }
    const db = readDb()
    const replacementId = String(req.body?.replacementId || req.query.replacementId || '').trim()
    const result = safeDeleteTaxonomyItem(db, kind, req.params.id, replacementId, req.user.id)
    if (result.status === 200) {
      return res.json({ ...result.body, counts: computeCounts(db) })
    }
    return res.status(result.status).json(result.body)
  })

  // ── Unified Dynamic Departments APIs ──
  app.get('/api/departments', (_req: any, res: any) => {
    const db = readDb()
    const unified = syncTaxonomyMemory(db)
    const facets = questionStore.facets()
    const publishedResources = (db.departmentResources || []).filter(
      (r: any) => r.publicationStatus === 'published' && !r.deletedAt
    )
    const items = unified.departments
      .filter((d) => !d.archived && d.visible !== false)
      .map((d) => ({
        ...toCmsDepartment(d),
        questionCount: facets.departments[d.id] || 0,
        examCount: unified.exams.filter((e) => e.department === d.id && !e.archived).length,
        resourceCount: publishedResources.filter((r: any) => r.department === d.id).length,
      }))
    return res.json({ items })
  })

  app.get('/api/admin/departments', contentAdmin, (_req: any, res: any) => {
    const db = readDb()
    const unified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    const items = unified.departments.map((d) =>
      toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
    )
    return res.json({ items })
  })

  app.get('/api/admin/departments/:id/history', contentAdmin, (req: any, res: any) => {
    const id = req.params.id
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    const existing = unified.departments.find((d) => d.id === id)
    if (!existing) return res.status(404).json({ error: 'دپارتمان یا عنوان موردنظر یافت نشد.' })
    const history = getDepartmentChangeHistory(db, id)
    const latest = history[0]
    return res.json({
      id,
      title: existing.label,
      updatedAt: existing.updatedAt || latest?.timestamp || '',
      updatedBy: existing.updatedBy || latest?.actorName || '',
      history,
    })
  })

  app.post('/api/admin/departments', contentAdmin, (req: any, res: any) => {
    const { title, titleEn, slug, description, visible, order, image, icon } = req.body || {}
    const cleanTitle = String(title || '').trim()
    if (cleanTitle.length < 2 || cleanTitle.length > 100) {
      return res.status(400).json({ error: 'عنوان فارسی دپارتمان یا رشته تخصصی (۲ تا ۱۰۰ نویسه) الزامی است.' })
    }
    const requestedSlug = normalizeSlug(slug || titleEn || '')
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    let cleanSlug = requestedSlug
    if (!cleanSlug || cleanSlug.length < 2) {
      cleanSlug = `major-${crypto.randomBytes(4).toString('hex')}`
    } else if (unified.departments.some((d) => d.id === cleanSlug || d.slug === cleanSlug)) {
      return res.status(409).json({ error: 'این نشانی (slug) قبلاً برای دپارتمان دیگری ثبت شده است.' })
    }

    const now = new Date().toISOString()
    const actorName = String(req.user?.name || req.user?.email || 'مدیر سیستم').trim()
    db.questionTaxonomyDeleted.departments = db.questionTaxonomyDeleted.departments.filter((x: string) => x !== cleanSlug)
    const nextOrder = Number.isFinite(Number(order)) ? Number(order) : unified.departments.length + 1
    const depItem: QuestionDepartment = {
      id: cleanSlug,
      label: cleanTitle,
      titleEn: String(titleEn || '').trim().slice(0, 120),
      slug: cleanSlug,
      description: String(description || '').trim().slice(0, 1000),
      image: String(image || '').trim().slice(0, 500),
      icon: String(icon || '').trim().slice(0, 100),
      visible: visible !== false,
      archived: false,
      order: nextOrder,
      updatedAt: now,
      updatedBy: actorName,
    }
    db.questionTaxonomy.departments.push(depItem)
    db.departments = (db.departments || []).filter((d: any) => d.id !== cleanSlug)
    db.departments.push(toCmsDepartment(depItem))
    stampDepartmentChange(db, cleanSlug, 'create', req, `ایجاد عنوان «${cleanTitle}»`, now)
    writeDb(db)
    addAuditLog?.('DEPARTMENT_CREATE', actorName, `${cleanSlug}: ایجاد عنوان «${cleanTitle}»`, req)
    const nextUnified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    const createdDep = nextUnified.departments.find((d) => d.id === cleanSlug) || depItem
    return res.status(201).json({
      success: true,
      department: toAdminDepartment(db, createdDep, counts.departments[cleanSlug] || { questions: 0, resources: 0, exams: 0 }),
      taxonomy: nextUnified,
      items: nextUnified.departments.map((d) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  app.put('/api/admin/departments/reorder', contentAdmin, (req: any, res: any) => {
    const orderedIds = Array.isArray(req.body?.orderedIds)
      ? req.body.orderedIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : []
    if (orderedIds.length === 0) {
      return res.status(400).json({ error: 'فهرست شناسه ترتیب جدید معتبر نیست.' })
    }
    const uniqueIds = [...new Set<string>(orderedIds)]
    if (uniqueIds.length !== orderedIds.length) {
      return res.status(400).json({ error: 'شناسه‌های ترتیب باید یکتا باشند.' })
    }

    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    const validIds = new Set(unified.departments.map((d) => d.id))
    if (uniqueIds.some((id) => !validIds.has(id))) {
      return res.status(400).json({ error: 'یک یا چند شناسه در فهرست ترتیب یافت نشد.' })
    }

    const now = new Date().toISOString()
    const actorName = String(req.user?.name || req.user?.email || 'مدیر سیستم').trim()
    const orderById = new Map<string, number>()
    uniqueIds.forEach((id, index) => orderById.set(id, index + 1))
    let tailOrder = uniqueIds.length + 1
    for (const d of unified.departments) {
      if (!orderById.has(d.id)) {
        orderById.set(d.id, tailOrder++)
      }
    }

    const movedIds = new Set<string>()
    for (const d of unified.departments) {
      const nextOrder = orderById.get(d.id)!
      if (d.order !== nextOrder) {
        movedIds.add(d.id)
      }
      db.questionTaxonomyOverrides.departments[d.id] = {
        ...(db.questionTaxonomyOverrides.departments[d.id] || {}),
        order: nextOrder,
      }
      const customIdx = (db.questionTaxonomy.departments || []).findIndex((x: any) => x.id === d.id)
      if (customIdx >= 0) db.questionTaxonomy.departments[customIdx].order = nextOrder
      const cmsIdx = (db.departments || []).findIndex((x: any) => x.id === d.id)
      if (cmsIdx >= 0) db.departments[cmsIdx].order = nextOrder
    }

    for (const id of movedIds) {
      const nextOrder = orderById.get(id)!
      stampDepartmentChange(db, id, 'reorder', req, `تغییر ترتیب نمایش به رتبه ${nextOrder}`, now)
    }

    writeDb(db)
    if (movedIds.size > 0) {
      addAuditLog?.('DEPARTMENT_REORDER', actorName, `مرتب‌سازی مجدد ${movedIds.size} عنوان تخصصی`, req)
    }
    const nextUnified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    return res.json({
      success: true,
      taxonomy: nextUnified,
      items: nextUnified.departments.map((d) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  app.put('/api/admin/departments/:id', contentAdmin, (req: any, res: any) => {
    const id = req.params.id
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    const existing = unified.departments.find((d) => d.id === id)
    if (!existing) return res.status(404).json({ error: 'دپارتمان یافت نشد.' })

    const body = req.body || {}
    const cleanTitle = String(body.title ?? body.label ?? existing.label).trim()
    if (cleanTitle.length < 2 || cleanTitle.length > 100) {
      return res.status(400).json({ error: 'عنوان فارسی دپارتمان باید بین ۲ تا ۱۰۰ نویسه باشد.' })
    }
    const cleanSlug = body.slug !== undefined ? normalizeSlug(body.slug) : existing.slug || existing.id
    if (!cleanSlug || cleanSlug.length < 2) {
      return res.status(400).json({ error: 'نشانی انگلیسی (slug) معتبر نیست.' })
    }
    if (unified.departments.some((d) => d.id !== id && (d.slug === cleanSlug || d.id === cleanSlug))) {
      return res.status(409).json({ error: 'این نشانی (slug) تکراری است.' })
    }

    const now = new Date().toISOString()
    const actorName = String(req.user?.name || req.user?.email || 'مدیر سیستم').trim()
    const patch: Partial<QuestionDepartment> = {
      label: cleanTitle,
      titleEn: body.titleEn !== undefined ? String(body.titleEn).trim().slice(0, 120) : existing.titleEn || '',
      slug: cleanSlug,
      description: body.description !== undefined ? String(body.description).trim().slice(0, 1000) : existing.description || '',
      image: body.image !== undefined ? String(body.image).trim().slice(0, 500) : existing.image || '',
      icon: body.icon !== undefined ? String(body.icon).trim().slice(0, 100) : existing.icon || '',
      visible: body.visible !== undefined ? Boolean(body.visible) : existing.visible !== false,
      archived: body.archived !== undefined ? Boolean(body.archived) : Boolean(existing.archived),
      order: body.order !== undefined && Number.isFinite(Number(body.order)) ? Number(body.order) : existing.order ?? 99,
      updatedAt: now,
      updatedBy: actorName,
    }

    const changes: string[] = []
    if (patch.label !== existing.label) changes.push(`تغییر عنوان به «${patch.label}»`)
    if (patch.visible !== (existing.visible !== false)) changes.push(patch.visible ? 'فعال‌سازی نمایش عمومی' : 'مخفی‌سازی از نمایش عمومی')
    if (patch.order !== (existing.order ?? 99)) changes.push(`ترتیب نمایش: ${patch.order}`)
    if (patch.description !== (existing.description || '')) changes.push('به‌روزرسانی توضیحات')
    if (patch.slug !== (existing.slug || existing.id)) changes.push(`تغییر slug به ${patch.slug}`)
    const summary = changes.length ? changes.join(' · ') : `ویرایش مشخصات «${cleanTitle}»`

    db.questionTaxonomyOverrides.departments[id] = { ...(db.questionTaxonomyOverrides.departments[id] || {}), ...patch }
    const customIdx = db.questionTaxonomy.departments.findIndex((d: any) => d.id === id)
    if (customIdx >= 0) db.questionTaxonomy.departments[customIdx] = { ...db.questionTaxonomy.departments[customIdx], ...patch }
    const cmsEntry = toCmsDepartment({ ...existing, ...patch, id })
    const cmsIdx = db.departments.findIndex((d: any) => d.id === id)
    if (cmsIdx >= 0) db.departments[cmsIdx] = { ...db.departments[cmsIdx], ...cmsEntry, updatedAt: now, updatedBy: actorName }
    else db.departments.push({ ...cmsEntry, updatedAt: now, updatedBy: actorName })

    stampDepartmentChange(db, id, 'update', req, summary, now)
    writeDb(db)
    addAuditLog?.('DEPARTMENT_UPDATE', actorName, `${id}: ${summary}`, req)
    const nextUnified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    const updatedDep = nextUnified.departments.find((d) => d.id === id) || { ...existing, ...patch, id }
    return res.json({
      success: true,
      department: toAdminDepartment(db, updatedDep, counts.departments[id] || { questions: 0, resources: 0, exams: 0 }),
      taxonomy: nextUnified,
      items: nextUnified.departments.map((d) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  app.patch('/api/admin/departments/:id/archive', contentAdmin, (req: any, res: any) => {
    const id = req.params.id
    const archived = Boolean(req.body?.archived)
    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    if (!unified.departments.some((d) => d.id === id)) return res.status(404).json({ error: 'دپارتمان یافت نشد.' })

    db.questionTaxonomyOverrides.departments[id] = { ...(db.questionTaxonomyOverrides.departments[id] || {}), archived }
    const customIdx = db.questionTaxonomy.departments.findIndex((d: any) => d.id === id)
    if (customIdx >= 0) db.questionTaxonomy.departments[customIdx].archived = archived
    const cmsIdx = db.departments.findIndex((d: any) => d.id === id)
    if (cmsIdx >= 0) db.departments[cmsIdx].archived = archived

    const summary = archived ? 'انتقال به بایگانی' : 'بازیابی از بایگانی'
    stampDepartmentChange(db, id, archived ? 'archive' : 'restore', req, summary)
    writeDb(db)
    addAuditLog?.('DEPARTMENT_ARCHIVE', req.user?.name || req.user?.email || 'مدیر سیستم', `${id}: ${summary}`, req)
    const nextUnified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    return res.json({
      success: true,
      taxonomy: nextUnified,
      items: nextUnified.departments.map((d) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  app.post('/api/admin/departments/bulk-status', contentAdmin, (req: any, res: any) => {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : []
    const uniqueIds = [...new Set<string>(ids)]
    if (uniqueIds.length === 0) {
      return res.status(400).json({ error: 'حداقل یک رشته یا عنوان تخصصی را انتخاب کنید.' })
    }
    const hasVisible = typeof req.body?.visible === 'boolean'
    const hasArchived = typeof req.body?.archived === 'boolean'
    if (!hasVisible && !hasArchived) {
      return res.status(400).json({ error: 'حداقل یک وضعیت معتبر (نمایش عمومی یا بایگانی) ارسال کنید.' })
    }

    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    const byId = new Map(unified.departments.map((d) => [d.id, d]))
    if (uniqueIds.some((id) => !byId.has(id))) {
      return res.status(400).json({ error: 'یک یا چند شناسه انتخاب‌شده در سامانه یافت نشد.' })
    }

    const now = new Date().toISOString()
    const actorName = String(req.user?.name || req.user?.email || 'مدیر سیستم').trim()
    for (const id of uniqueIds) {
      const existing = byId.get(id)!
      const patch: Record<string, any> = {
        updatedAt: now,
        updatedBy: actorName,
      }
      if (hasVisible) patch.visible = Boolean(req.body.visible)
      if (hasArchived) patch.archived = Boolean(req.body.archived)

      db.questionTaxonomyOverrides.departments[id] = {
        ...(db.questionTaxonomyOverrides.departments[id] || {}),
        ...patch,
      }
      const customIdx = (db.questionTaxonomy.departments || []).findIndex((d: any) => d.id === id)
      if (customIdx >= 0) {
        db.questionTaxonomy.departments[customIdx] = {
          ...db.questionTaxonomy.departments[customIdx],
          ...patch,
        }
      }
      const cmsIdx = (db.departments || []).findIndex((d: any) => d.id === id)
      const cmsEntry = toCmsDepartment({ ...existing, ...patch, id })
      if (cmsIdx >= 0) {
        db.departments[cmsIdx] = { ...db.departments[cmsIdx], ...cmsEntry, updatedAt: now, updatedBy: actorName }
      } else {
        db.departments.push({ ...cmsEntry, updatedAt: now, updatedBy: actorName })
      }

      const actions: string[] = []
      if (hasVisible) actions.push(req.body.visible ? 'فعال‌سازی نمایش عمومی (گروهی)' : 'مخفی‌سازی از سایت (گروهی)')
      if (hasArchived) actions.push(req.body.archived ? 'بایگانی دسته‌ای' : 'بازیابی دسته‌ای از بایگانی')
      const actionType = hasArchived ? (req.body.archived ? 'archive' : 'restore') : 'update'
      stampDepartmentChange(db, id, actionType, req, actions.join(' · '), now)
    }

    writeDb(db)
    addAuditLog?.(
      'DEPARTMENT_BULK_STATUS',
      actorName,
      `تغییر وضعیت دسته‌ای ${uniqueIds.length} عنوان (${uniqueIds.join(', ')})`,
      req
    )
    const nextUnified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    return res.json({
      success: true,
      updatedCount: uniqueIds.length,
      taxonomy: nextUnified,
      items: nextUnified.departments.map((d) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  app.post('/api/admin/departments/bulk-delete', contentAdmin, (req: any, res: any) => {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : []
    const uniqueIds = [...new Set<string>(ids)]
    if (uniqueIds.length === 0) {
      return res.status(400).json({ error: 'حداقل یک عنوان برای حذف دسته‌ای انتخاب کنید.' })
    }
    const replacementId = String(req.body?.replacementId || '').trim()

    const db = readDb()
    ensureTaxonomyStorage(db)
    const unified = syncTaxonomyMemory(db)
    const idSet = new Set(uniqueIds)
    const byId = new Map(unified.departments.map((d) => [d.id, d]))
    if (uniqueIds.some((id) => !byId.has(id))) {
      return res.status(400).json({ error: 'یک یا چند شناسه انتخاب‌شده یافت نشد.' })
    }

    const totalReferences = { questions: 0, resources: 0, exams: 0, total: 0 }
    const blockedItems: Array<{ id: string; title: string; references: { questions: number; resources: number; exams: number; total: number } }> = []
    for (const id of uniqueIds) {
      const refs = getReferences(db, 'departments', id)
      if (refs.total > 0) {
        totalReferences.questions += refs.questions
        totalReferences.resources += refs.resources
        totalReferences.exams += refs.exams
        totalReferences.total += refs.total
        blockedItems.push({ id, title: byId.get(id)?.label || id, references: refs })
      }
    }

    if (totalReferences.total > 0) {
      if (!replacementId) {
        return res.status(409).json({
          error:
            'برخی از عناوین انتخاب‌شده دارای سؤال، آزمون یا منبع متصل هستند. لطفاً یک عنوان جایگزین برای انتقال سوابق مشخص کنید.',
          inUse: true,
          references: totalReferences,
          blockedItems,
        })
      }
      if (
        idSet.has(replacementId) ||
        !unified.departments.some((d) => d.id === replacementId && !d.archived)
      ) {
        return res.status(400).json({ error: 'عنوان جایگزین انتخاب‌شده معتبر یا فعال نیست.' })
      }

      for (const id of uniqueIds) {
        questionStore.reassignTaxonomy('department', id, replacementId, req.user.id)
        for (const r of db.departmentResources || []) {
          if (r.department === id) r.department = replacementId
        }
        for (const e of db.questionTaxonomy.exams || []) {
          if (e.department === id) e.department = replacementId
        }
        for (const e of DEFAULT_DEPARTMENT_EXAMS) {
          if (e.department === id) {
            db.questionTaxonomyOverrides.exams[e.id] = {
              ...(db.questionTaxonomyOverrides.exams[e.id] || {}),
              department: replacementId,
            }
          }
        }
        for (const p of db.questionCustomPlans || []) {
          for (const s of p.scopes || []) {
            if (s.department === id) s.department = replacementId
          }
        }
      }
    }

    db.questionTaxonomy.departments = (db.questionTaxonomy.departments || []).filter((d: any) => !idSet.has(d.id))
    db.departments = (db.departments || []).filter((d: any) => !idSet.has(d.id))
    for (const id of uniqueIds) {
      delete db.questionTaxonomyOverrides.departments[id]
      if (db.departmentHistory) delete db.departmentHistory[id]
      if (!db.questionTaxonomyDeleted.departments.includes(id)) {
        db.questionTaxonomyDeleted.departments.push(id)
      }
    }

    writeDb(db)
    const actorName = String(req.user?.name || req.user?.email || 'مدیر سیستم').trim()
    addAuditLog?.(
      'DEPARTMENT_BULK_DELETE',
      actorName,
      `حذف دسته‌ای ${uniqueIds.length} عنوان (${uniqueIds.join(', ')})${replacementId ? ` · انتقال سوابق به ${replacementId}` : ''}`,
      req
    )

    const nextUnified = syncTaxonomyMemory(db)
    const counts = computeCounts(db)
    return res.json({
      success: true,
      deletedIds: uniqueIds,
      deletedCount: uniqueIds.length,
      reassigned: totalReferences.total > 0,
      taxonomy: nextUnified,
      items: nextUnified.departments.map((d) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  app.delete('/api/admin/departments/:id', contentAdmin, (req: any, res: any) => {
    const db = readDb()
    const targetId = req.params.id
    const replacementId = String(req.body?.replacementId || req.query.replacementId || '').trim()
    const result = safeDeleteTaxonomyItem(db, 'departments', targetId, replacementId, req.user.id)
    if (result.status !== 200) return res.status(result.status).json(result.body)
    addAuditLog?.(
      'DEPARTMENT_DELETE',
      req.user?.name || req.user?.email || 'مدیر سیستم',
      `${targetId}: حذف دائمی عنوان${replacementId ? ` (انتقال به ${replacementId})` : ''}`,
      req
    )
    const okBody: any = result.body
    const counts = computeCounts(db)
    return res.json({
      success: true,
      reassigned: okBody.reassigned,
      taxonomy: okBody,
      items: (okBody.departments || []).map((d: any) =>
        toAdminDepartment(db, d, counts.departments[d.id] || { questions: 0, resources: 0, exams: 0 })
      ),
    })
  })

  // ── Existing Platform Stats, Expenses & Page Views ──
  app.get('/api/admin/platform-stats', staff, (req: any, res: any) => {
    const db = readDb()
    const orders = db.orders || []
    const paid = orders.filter((o: any) => ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status))
    res.json({
      users: db.users.length,
      staff: db.users.filter((u: any) => ['admin', 'superadmin'].includes(u.role) && !u.disabled).length,
      courses: db.courses.length,
      orders: orders.length,
      paidOrders: paid.length,
      questions: questionStore.all().filter((q: any) => !q.deletedAt).length,
      tickets: (db.tickets || []).length,
      openTickets: (db.tickets || []).filter((t: any) => !['closed', 'بسته شده'].includes(t.status)).length,
      recordedViews: db.pageViewCounts || {},
      ...(canAdmin(req.user, 'finance')
        ? {
            income: accountingSummary(db).income,
            expenses: accountingSummary(db).expenses,
            profit: accountingSummary(db).profit,
            costs: db.operatingExpenses || [],
          }
        : {}),
      viewSummary: Object.entries(db.pageViewCounts || {}).reduce((out: any, [route, count]) => {
        const group = String(route).split('/')[1] || 'home'
        out[group] = (out[group] || 0) + Number(count)
        return out
      }, {}),
    })
  })

  app.post(
    '/api/admin/expenses',
    (req: any, res: any, next: any) =>
      staff(req, res, () => (canAdmin(req.user, 'finance') ? next() : res.sendStatus(403))),
    (req: any, res: any) => {
      const amount = Number(req.body.amount)
      const title = String(req.body.title || '').trim()
      if (!Number.isSafeInteger(amount) || amount <= 0 || !title || title.length > 200) {
        return res.status(400).json({ error: 'عنوان و هزینه صحیح به تومان وارد کنید.' })
      }
      const db = readDb()
      db.operatingExpenses ||= []
      db.operatingExpenses.push({
        id: crypto.randomUUID(),
        title,
        amount,
        actorId: req.user.id,
        createdAt: new Date().toISOString(),
      })
      writeDb(db)
      res.status(201).json({ success: true })
    }
  )

  app.post('/api/audit/page-view', auth, (req: any, res: any) => {
    const route = String(req.body.route || '').split('?')[0]
    if (!/^\/[a-z0-9/-]*$/.test(route) || route.length > 160) return res.sendStatus(400)
    const db = readDb()
    db.pageViewCounts ||= {}
    db.pageViewCounts[route] = (db.pageViewCounts[route] || 0) + 1
    writeDb(db)
    res.json({ success: true })
  })
}
