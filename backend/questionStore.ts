import {scopeSql, type Scope} from './accessV5.ts'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { normalizeQuestion, normalizeText, validateQuestion, type BankQuestion, type QuestionFacets } from '../src/lib/questionBank.ts'
export class QuestionError extends Error { constructor(message: string, public status = 400) { super(message) } }
export class QuestionStore {
  db: DatabaseSync
  constructor(public filename: string) {
    fs.mkdirSync(path.dirname(filename), { recursive: true })
    this.db = new DatabaseSync(filename)
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000; PRAGMA cache_size=-32000; PRAGMA temp_store=MEMORY; PRAGMA mmap_size=268435456;
      CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS questions (id TEXT PRIMARY KEY, payload TEXT NOT NULL, version INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL, updated TEXT NOT NULL, search TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS classification (question_id TEXT NOT NULL REFERENCES questions(id), kind TEXT NOT NULL, value TEXT NOT NULL, year TEXT NOT NULL DEFAULT '', PRIMARY KEY(question_id,kind,value,year));
      CREATE INDEX IF NOT EXISTS classification_lookup ON classification(kind,value,year,question_id);
      CREATE INDEX IF NOT EXISTS question_visibility ON questions(deleted,published,updated);
      CREATE TABLE IF NOT EXISTS revisions (id INTEGER PRIMARY KEY, question_id TEXT NOT NULL, payload TEXT NOT NULL, action TEXT NOT NULL, actor TEXT NOT NULL, at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS revisions_question_lookup ON revisions(question_id, id DESC);
    `)
    if (!this.db.prepare('PRAGMA table_info(questions)').all().some(c => c.name === 'search')) {
      this.db.exec("ALTER TABLE questions ADD COLUMN search TEXT NOT NULL DEFAULT ''")
      for (const q of this.all(true)) this.db.prepare('UPDATE questions SET search=? WHERE id=?').run(normalizeText([q.q,...q.tags,q.reference].join(' ')),q.id)
    }
    fs.chmodSync(filename, 0o600)
  }
  transaction<T>(fn: () => T): T { this.db.exec('BEGIN IMMEDIATE'); try { const value = fn(); this.db.exec('COMMIT'); return value } catch (e) { this.db.exec('ROLLBACK'); throw e } }
  get(id: string): BankQuestion | null { const row = this.db.prepare('SELECT payload FROM questions WHERE id=?').get(id); return row ? JSON.parse(String(row.payload)) : null }
  private write(q: BankQuestion, actor: string, action: string) {
    this.db.prepare('INSERT INTO questions(id,payload,version,deleted,published,updated,search) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,version=excluded.version,deleted=excluded.deleted,published=excluded.published,updated=excluded.updated,search=excluded.search').run(q.id, JSON.stringify(q), q.version, q.deletedAt ? 1 : 0, q.published ? 1 : 0, q.updatedAt, normalizeText([q.q,...q.tags,q.reference].join(' ')))
    this.db.prepare('DELETE FROM classification WHERE question_id=?').run(q.id)
    const insert = this.db.prepare('INSERT OR IGNORE INTO classification(question_id,kind,value,year) VALUES(?,?,?,?)')
    q.departments.forEach(v => insert.run(q.id, 'department', v, ''))
    q.bodySystems.forEach(v => insert.run(q.id, 'system', v, ''))
    q.examSources.forEach(v => insert.run(q.id, 'exam', v.examId, v.year == null ? '' : String(v.year)))
    q.tags.forEach(v => insert.run(q.id, 'tag', normalizeText(v), ''))
    this.db.prepare('INSERT INTO revisions(question_id,payload,action,actor,at) VALUES(?,?,?,?,?)').run(q.id, JSON.stringify(q), action, actor, q.updatedAt)
  }
  migrate(legacy: any[], seedDemo = false) {
    if (this.db.prepare("SELECT value FROM metadata WHERE key='legacy-import-v1'").get()) return
    if (legacy.length && !fs.existsSync(path.join(path.dirname(this.filename), 'questions-legacy-original.json'))) fs.writeFileSync(path.join(path.dirname(this.filename), 'questions-legacy-original.json'), JSON.stringify(legacy, null, 2), { mode: 0o600, flag: 'wx' })
    this.transaction(() => {
      for (const raw of legacy) {
        const q = normalizeQuestion({ ...raw, published: raw.published !== false })
        q.id ||= crypto.randomUUID(); q.version = 1; q.createdAt ||= new Date().toISOString(); q.updatedAt ||= q.createdAt
        if (!this.get(q.id)) this.write(q, 'migration', 'migration')
      }
      if (seedDemo && !this.get('demo-dataset-routing')) {
        this.seedRoutingSample()
      }
      this.db.prepare('INSERT INTO metadata(key,value) VALUES(?,?)').run('legacy-import-v1', new Date().toISOString())
    })
    this.backup('migration')
  }
  seedTenPreviews() {
    if (this.db.prepare("SELECT value FROM metadata WHERE key='ten-previews-v1'").get()) return
    const demos = this.all().filter(q => q.isDemo && q.published && q.id !== 'demo-dataset-routing').sort((a,b) => Number(b.departments.includes('nursing'))-Number(a.departments.includes('nursing')) || a.id.localeCompare(b.id)).slice(0,10)
    if (!demos.length) return
    this.backup('before-preview-classification')
    this.transaction(() => {
      demos.forEach((q,i) => {
        q.freePreview=true
        if (!q.bodySystems.length) q.bodySystems=[/نورون/.test(q.q)?'neurological':/ایمونوگلوبولین|آنتی‌بادی/.test(q.q)?'hematology':/هورمون/.test(q.q)?'endocrine':'fundamentals']
        q.bodySystem=q.bodySystems[0]
        if (!q.departments.includes('nursing')) q.departments.push('nursing')
        if (!q.examSources.length) q.examSources=[{examId:'nursing-masters',year:1402+(i%3)}]
        q.reference += ' · سال‌بندی این نمونه صرفاً آزمایشی است و به معنی انتساب سؤال به آزمون رسمی آن سال نیست.'
        q.updatedAt=new Date().toISOString(); q.version++; this.write(q,'demo-preview-migration','sample')
      })
      this.db.prepare('INSERT INTO metadata(key,value) VALUES(?,?)').run('ten-previews-v1',new Date().toISOString())
    })
  }
  private seedRoutingSample() {
        const q = normalizeQuestion({ id: 'demo-dataset-routing', q: 'نمونه عملکرد سامانه: سؤال با برچسب‌های «پرستاری، ارشد، قلب» و سال ۱۴۰۴ در کدام مسیرها نمایش داده می‌شود؟',
          options: ['فقط در قلب', 'فقط در آزمون ارشد', 'هم قلب و هم آزمون پرستاری ارشد سال ۱۴۰۴', 'باید دو بار ثبت شود'], answer: 2,
          explanation: 'این یک نمونه آموزشی برای نمایش دسته‌بندی سامانه است، سؤال رسمی یا بالینی نیست. یک رکورد با چند دسته‌بندی در همه مسیرهای مرتبط نمایش داده می‌شود.',
          optionExplanations: ['عضو بدن فقط یکی از مسیرهای دسترسی است.', 'طبقه‌بندی آزمون مانع نمایش در بخش عضو نمی‌شود.', 'درست است؛ هر دو مسیر به شناسه یکتای همین سؤال متصل‌اند.', 'ثبت تکراری لازم نیست؛ سؤال فقط یک بار در دیتابیس ذخیره می‌شود.'],
          tags: ['پرستاری','ارشد','قلب','۱۴۰۴'], published: true, sourceKind: 'demo', isDemo: true, reference: 'نمونه عملکرد بایونوا؛ سؤال رسمی نیست.' }, true)
        q.version = 1; q.createdAt = q.updatedAt = new Date().toISOString(); this.write(q, 'migration', 'sample')
  }
  list(params: Record<string, any> = {}, admin = false, allowedSystems: (string | Scope)[] | null = null) {
    const where = [params.trash === 'true' && admin ? 'q.deleted=1' : 'q.deleted=0']; const args: any[] = []
    if (!admin) where.push('q.published=1')
    if (!admin && allowedSystems !== null) {
      const grant=scopeSql(allowedSystems.map(s=>typeof s==='string'?{system:s}:s))
      where.push(`(q.id IN (SELECT id FROM questions WHERE deleted=0 AND published=1 AND json_extract(payload,'$.freePreview')=1 ORDER BY id LIMIT 10) OR ${grant.sql})`);args.push(...grant.args)
    }
    else if (params.status === 'draft') where.push('q.published=0')
    else if (params.status === 'published') where.push('q.published=1')
    if(params.collectionScopes){const filter=scopeSql(params.collectionScopes);where.push('('+filter.sql+')');args.push(...filter.args)}
    const rawScope=params.scope||Object.fromEntries(['department','system','tag','exam','year'].filter(k=>params[k]&&params[k]!=='all').map(k=>[k,params[k]]))
    if(Object.keys(rawScope).length){const filter=scopeSql([rawScope]);where.push('('+filter.sql+')');args.push(...filter.args)}
    if (params.view === 'demo') where.push("q.id IN (SELECT id FROM questions WHERE deleted=0 AND published=1 AND json_extract(payload,'$.freePreview')=1 ORDER BY id LIMIT 10)")
    if(typeof params.focus==='string'){where.push('q.id=?');args.push(params.focus)}
    if(Array.isArray(params.ids)){where.push(params.ids.length?`q.id IN (${params.ids.map(()=>'?').join(',')})`:'0');args.push(...params.ids)}
    if (params.difficulty) { where.push("json_extract(q.payload,'$.difficulty')=?"); args.push(String(params.difficulty)) }
    if (params.search) { where.push('instr(q.search,?)>0'); args.push(normalizeText(params.search)) }
    const sql = `FROM questions q WHERE ${where.join(' AND ')}`
    const total = Number(this.db.prepare(`SELECT COUNT(*) AS count ${sql}`).get(...args)?.count || 0)
    const limit = Math.min(100, Math.max(1, Math.floor(Number(params.limit) || 20)))
    const pages = Math.max(1, Math.ceil(total / limit)); const page = Math.min(pages, Math.max(1, Math.floor(Number(params.page) || 1)))
    const items = this.db.prepare(`SELECT payload ${sql} ORDER BY ${params.random===true?'RANDOM()':'q.updated DESC, q.id'} LIMIT ? OFFSET ?`).all(...args,limit,(page-1)*limit).map(r => JSON.parse(String(r.payload)) as BankQuestion)
    return { items, total, page, pages }
  }
  all(includeDeleted = false): BankQuestion[] { return this.db.prepare(`SELECT payload FROM questions ${includeDeleted ? '' : 'WHERE deleted=0'} ORDER BY updated DESC`).all().map(r => JSON.parse(String(r.payload))) }
  facets(params: Record<string, any> = {}): QuestionFacets {
    const department = params.department && params.department !== 'all' ? String(params.department) : ''
    const clause = `q.deleted=0 AND q.published=1${department ? " AND EXISTS (SELECT 1 FROM classification d WHERE d.question_id=q.id AND d.kind='department' AND d.value=?)" : ''}`
    const args = department ? [department] : []
    const result: QuestionFacets = { total: Number(this.db.prepare(`SELECT COUNT(*) AS count FROM questions q WHERE ${clause}`).get(...args)?.count || 0), organs: {}, departments: {}, exams: {}, years: {}, examYears: {}, tags:{} }
    const rows = this.db.prepare(`SELECT c.kind,c.value,COUNT(DISTINCT q.id) AS count FROM classification c JOIN questions q ON c.question_id=q.id WHERE ${clause} GROUP BY c.kind,c.value`).all(...args)
    for (const row of rows) { const target = row.kind === 'system' ? result.organs : row.kind === 'department' ? result.departments : row.kind === 'exam' ? result.exams : row.kind==='tag'?result.tags:null; if (target) target[String(row.value)] = Number(row.count) }
    for (const row of this.db.prepare(`SELECT c.year,COUNT(DISTINCT q.id) AS count FROM classification c JOIN questions q ON c.question_id=q.id WHERE ${clause} AND c.kind='exam' AND c.year<>'' GROUP BY c.year`).all(...args)) result.years[String(row.year)] = Number(row.count)
    for (const row of this.db.prepare(`SELECT c.value,c.year,COUNT(DISTINCT q.id) AS count FROM classification c JOIN questions q ON c.question_id=q.id WHERE ${clause} AND c.kind='exam' AND c.year<>'' GROUP BY c.value,c.year`).all(...args)) { result.examYears[String(row.value)] ||= {}; result.examYears[String(row.value)][String(row.year)] = Number(row.count) }
    for(const tag of Object.keys(result.tags||{}))if(/^1[345][0-9]{2}$/.test(tag)&&!result.years[tag])result.years[tag]=result.tags![tag]
    return result
  }
  save(raw: any, actor: string, id?: string) {
    return this.transaction(() => {
      const old = id ? this.get(id) : null
      if (id && (!old || old.deletedAt)) throw new QuestionError('سؤال پیدا نشد.', 404)
      if (old && Number(raw.version) !== old.version) throw new QuestionError('این سؤال توسط مدیر دیگری تغییر کرده است. نسخه جدید را باز کنید و تغییرات را دوباره اعمال کنید.', 409)
      const hasExplicitClassification = (Array.isArray(raw.departments) && raw.departments.length > 0) || (Array.isArray(raw.bodySystems) && raw.bodySystems.length > 0)
      const shouldInfer = !old && !hasExplicitClassification
      const q = normalizeQuestion(raw, shouldInfer)
      if (q.freePreview && this.all().filter(x => x.freePreview && x.id !== id).length >= 10) throw new QuestionError('حداکثر ۱۰ سؤال دموی رایگان مجاز است؛ ابتدا یکی از دموهای فعلی را غیرفعال کنید.')
      const errors = validateQuestion(q)
      if (errors.length) throw new QuestionError(errors.join('\n'))
      q.id = id || crypto.randomUUID(); q.isDemo = q.sourceKind === 'demo'; q.createdAt = old?.createdAt || new Date().toISOString(); q.updatedAt = new Date().toISOString(); q.version = (old?.version || 0) + 1; q.deletedAt = null
      this.write(q, actor, old ? 'update' : 'create'); return q
    })
  }
  countReferences(kind: 'department' | 'system' | 'exam', value: string): number {
    const row = this.db
      .prepare('SELECT COUNT(DISTINCT c.question_id) AS count FROM classification c JOIN questions q ON q.id=c.question_id WHERE q.deleted=0 AND c.kind=? AND c.value=?')
      .get(kind, value)
    return Number(row?.count || 0)
  }
  reassignTaxonomy(kind: 'department' | 'system' | 'exam', fromId: string, toId: string, actor: string): number {
    if (!fromId || !toId || fromId === toId) return 0
    return this.transaction(() => {
      const rows = this.db
        .prepare('SELECT DISTINCT c.question_id FROM classification c JOIN questions q ON q.id=c.question_id WHERE q.deleted=0 AND c.kind=? AND c.value=?')
        .all(kind, fromId)
      let updated = 0
      for (const row of rows) {
        const q = this.get(String(row.question_id))
        if (!q) continue
        if (kind === 'department') {
          q.departments = [...new Set(q.departments.map(d => (d === fromId ? toId : d)))]
          q.department = q.departments[0]
        } else if (kind === 'system') {
          q.bodySystems = [...new Set(q.bodySystems.map(s => (s === fromId ? toId : s)))]
          q.bodySystem = q.bodySystems[0]
        } else if (kind === 'exam') {
          q.examSources = q.examSources.map(s => (s.examId === fromId ? { ...s, examId: toId } : s))
        }
        q.version++
        q.updatedAt = new Date().toISOString()
        this.write(q, actor, 'taxonomy-reassign')
        updated++
      }
      return updated
    })
  }
  setDeleted(id: string, version: number, deleted: boolean, actor: string) {
    return this.transaction(() => {
      const q = this.get(id); if (!q) throw new QuestionError('سؤال پیدا نشد.',404)
      if (q.version !== Number(version)) throw new QuestionError('نسخه سؤال تغییر کرده است؛ فهرست را تازه‌سازی کنید.',409)
      q.deletedAt = deleted ? new Date().toISOString() : null; q.version++; q.updatedAt = new Date().toISOString(); this.write(q, actor, deleted ? 'delete' : 'restore'); return q
    })
  }
  history(id: string) { return this.db.prepare('SELECT id,action,actor,at,payload FROM revisions WHERE question_id=? ORDER BY id DESC LIMIT 50').all(id).map(r => ({ ...r, question: JSON.parse(String(r.payload)), payload: undefined })) }
  export() { return { format: 'bionova-question-bank', schemaVersion: 1, exportedAt: new Date().toISOString(), questions: this.all(true) } }
  backup(reason = 'daily') {
    const dir = path.join(path.dirname(this.filename),'question-backups'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
    const day = new Date().toISOString().slice(0,10)
    const file = path.join(dir, `${day}-${reason}.json`)
    if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(this.export(),null,2), { mode: 0o600 })
  }
  clearDemo(actor: string) { this.backup('before-demo-clear'); for (const q of this.all().filter(q => q.isDemo)) this.setDeleted(q.id,q.version,true,actor) }
  previewImport(data: any) {
    if(Array.isArray(data))data={format:'bionova-question-bank',schemaVersion:1,questions:data};
    else if(data&&Array.isArray(data.questions)&&!data.format)data={...data,format:'bionova-question-bank',schemaVersion:1};
    if (data?.format !== 'bionova-question-bank' || data.schemaVersion !== 1 || !Array.isArray(data.questions) || data.questions.length > 10000) throw new QuestionError('فایل خروجی معتبر بایونوا (حداکثر ۱۰هزار سؤال) را انتخاب کنید.')
    const seen = new Set<string>(); const errors: string[] = []; let duplicates = 0; const items: BankQuestion[] = []
    data.questions.forEach((raw: any, i: number) => {
      if(!raw||typeof raw!=='object'||Array.isArray(raw)){errors.push(`ردیف ${i+1}: سؤال باید یک شیء معتبر باشد.`);return}
      const q = normalizeQuestion(raw, true); if (!q.id) q.id = crypto.randomUUID()
      if (seen.has(q.id) || this.get(q.id)) { duplicates++; return }; seen.add(q.id)
      if (q.deletedAt) return
      const validation = validateQuestion(q); if (validation.length) { errors.push(`ردیف ${i+1}: ${validation.join(' ')}`); return }
      items.push(q)
    })
    return { items, duplicates, errors }
  }
  import(data: any, actor: string) {
    const preview = this.previewImport(data); if (preview.errors.length) throw new QuestionError('فایل خطا دارد. ابتدا خطاهای پیش‌نمایش را اصلاح کنید.')
    this.backup(`before-import-${Date.now()}`)
    this.transaction(() => { for (const q of preview.items) { q.version = 1; q.updatedAt = new Date().toISOString(); q.createdAt ||= q.updatedAt; this.write(q,actor,'import') } })
    return { imported: preview.items.length, duplicates: preview.duplicates }
  }
  resetDemo(legacy: any[]) {
    this.clearDemo('demo-reset');
    this.db.prepare("DELETE FROM metadata WHERE key='ten-previews-v1'").run();
    this.transaction(() => { for (const raw of legacy.filter(q => q.isDemo)) { const old = this.get(raw.id); const q = normalizeQuestion({ ...raw, published: raw.published !== false }); q.version = (old?.version || 0)+1; q.createdAt = old?.createdAt || new Date().toISOString(); q.updatedAt = new Date().toISOString(); this.write(q,'demo-reset','sample') } });
    if (!this.get('demo-dataset-routing')) this.transaction(() => this.seedRoutingSample());
    const routing = this.get('demo-dataset-routing'); if (routing?.deletedAt) this.setDeleted(routing.id,routing.version,false,'demo-reset');
    this.seedTenPreviews();
  }
  close() { this.db.close() }
}
