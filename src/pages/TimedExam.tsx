import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Timer,
  Flag,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  BarChart3,
  Settings2,
  BookOpen,
  RotateCcw,
  Play,
  ShieldCheck,
  Save,
  GraduationCap,
  AlertTriangle,
} from 'lucide-react'
import { apiJson } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { ScopeFilters } from '@/components/questions/ScopeFilters'
import { questionOrgans } from '@/lib/questionBank'
import { faNumber as fa } from '@/lib/collections'
import './academy.css'

export default function TimedExam() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [rawAttempt, setAttempt] = useState<any>()
  const [rawResult, setResult] = useState<any>()
  const [owner, setOwner] = useState('')
  const [facets, setFacets] = useState<any>()
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [saved, setSaved] = useState('پاسخ‌ها به‌صورت خودکار ذخیره می‌شوند')
  const [now, setNow] = useState(Date.now())
  const [reviewFilter, setReviewFilter] = useState('all')
  const [preview, setPreview] = useState<any>()
  const [, setTaxTick] = useState(0)
  const autoRetry = useRef(0)

  const attempt = owner === user?.id ? rawAttempt : undefined
  const result = owner === user?.id ? rawResult : undefined

  const [config, setConfig] = useState<any>({
    count: 20,
    minutes: 20,
    penalty: 1 / 3,
    source: params.get('source') || 'all',
    filters: Object.fromEntries(
      ['department', 'exam', 'year', 'system', 'tag', 'collection']
        .filter((k) => params.get(k))
        .map((k) => [k, params.get(k)])
    ),
  })

  useEffect(() => {
    apiJson('/api/questions/facets')
      .then(setFacets)
      .catch((e) => setError(e.message))
    const onTax = () => setTaxTick((v) => v + 1)
    window.addEventListener('question-taxonomy', onTax)
    return () => window.removeEventListener('question-taxonomy', onTax)
  }, [])

  useEffect(() => {
    const id = params.get('attempt')
    if (!id) return
    let live = true
    apiJson('/api/user/exams/' + id)
      .then((v: any) => {
        if (live) {
          setOwner(user?.id || '')
          setAttempt(v)
          setResult(v.result)
          setIndex(0)
          setConfirmFinish(false)
        }
      })
      .catch((e) => {
        if (live) setError(e.message)
      })
    return () => {
      live = false
    }
  }, [params.get('attempt'), user?.id])

  useEffect(() => {
    if (attempt) return
    let live = true
    const timer = setTimeout(
      () =>
        apiJson('/api/questions?' + new URLSearchParams({ ...config.filters, limit: '1' }))
          .then((v) => {
            if (live) setPreview(v)
          })
          .catch(() => {}),
      250
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [JSON.stringify(config.filters), user?.id, attempt])

  const submit = async () => {
    if (!attempt || submitting) return
    setSubmitting(true)
    setConfirmFinish(false)
    try {
      setResult(await apiJson(`/api/user/exams/${attempt.id}/submit`, { method: 'POST' }))
      setError('')
    } catch (e: any) {
      setError(e.message)
      autoRetry.current = Date.now() + 10000
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (attempt && !result && now >= attempt.deadline && now >= autoRetry.current) submit()
  }, [now, attempt?.id])

  const answer = async (selected: number | null) => {
    const q = attempt.questions[index]
    setBusy(true)
    setError('')
    setSaved('در حال ذخیره…')
    try {
      await apiJson(`/api/user/exams/${attempt.id}/answer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: q.id, selected }),
      })
      const answers = { ...attempt.answers }
      if (selected === null) delete answers[q.id]
      else answers[q.id] = selected
      setAttempt({ ...attempt, answers })
      setSaved('در سرور ذخیره شد')
    } catch (e: any) {
      setError(e.message)
      setSaved('ذخیره نشد؛ دوباره تلاش کنید')
    } finally {
      setBusy(false)
    }
  }

  const remaining = attempt ? Math.max(0, Math.ceil((attempt.deadline - now) / 1000)) : 0
  const q = attempt?.questions?.[index]
  const answered = Object.keys(attempt?.answers || {}).length
  const unanswered = attempt ? Math.max(0, attempt.questions.length - answered) : 0
  const flaggedCount = attempt?.flags?.length || 0

  return (
    <div className="academy" dir="rtl">
      <div className="academy-shell">
        <nav className="academy-top">
          <Link className="academy-wordmark" to="/departments/exams">
            <span>
              <GraduationCap size={22} />
            </span>
            آکادمی بایونوا
          </Link>
          <Link to="/departments/exams">
            میز مطالعه <ArrowLeft size={16} />
          </Link>
        </nav>

        {error && (
          <p role="alert" className="academy-error">
            {error}
          </p>
        )}

        {!attempt ? (
          <>
            <section className="academy-exam-intro">
              <p className="academy-eyebrow">YOUR EXAM. YOUR RULES.</p>
              <h1>آزمونت را خودت بساز.</h1>
              <p>محدوده را انتخاب کن، زمان بگذار و با یک کارنامهٔ دقیق به یادگیری برگرد.</p>
              <div>
                <span>
                  <Timer size={16} />
                  زمان سمت سرور
                </span>
                <span>
                  <Save size={16} />
                  ذخیره خودکار
                </span>
                <span>
                  <BarChart3 size={16} />
                  تحلیل مبحثی
                </span>
              </div>
            </section>

            <div className="academy-exam-builder">
              <form
                className="academy-panel"
                onSubmit={async (e) => {
                  e.preventDefault()
                  setBusy(true)
                  setError('')
                  try {
                    const v: any = await apiJson('/api/user/exams/start', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        ...config.filters,
                        count: config.count,
                        minutes: config.minutes,
                        penalty: config.penalty,
                        source: config.source,
                      }),
                    })
                    setOwner(user?.id || '')
                    setAttempt(v)
                    setResult(null)
                    setIndex(0)
                    setConfirmFinish(false)
                    setParams({ attempt: v.id })
                  } catch (e: any) {
                    setError(e.message)
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                <header>
                  <h2>
                    <Settings2 size={19} />
                    تنظیم آزمون
                  </h2>
                  <span className="academy-tag">متناسب با اشتراک فعال شما</span>
                </header>

                <div className="academy-presets">
                  {[
                    [10, 10, 'گرم‌کردن'],
                    [20, 25, 'تمرین جدی'],
                    [50, 60, 'شبیه‌ساز'],
                  ].map(([n, m, t]) => (
                    <button
                      key={String(n)}
                      type="button"
                      className={config.count === n && config.minutes === m ? 'active' : ''}
                      onClick={() => setConfig({ ...config, count: n, minutes: m })}
                    >
                      <strong>{t}</strong>
                      <small>
                        {fa(Number(n))} سؤال · {fa(Number(m))} دقیقه
                      </small>
                    </button>
                  ))}
                </div>

                <ScopeFilters
                  value={config.filters}
                  onChange={(filters) => setConfig({ ...config, filters })}
                  facets={facets}
                />

                {config.filters.collection && (
                  <p className="academy-muted">
                    محدودهٔ مجموعهٔ انتخاب‌شده نیز اعمال می‌شود.
                    <button
                      type="button"
                      onClick={() => {
                        const filters = { ...config.filters }
                        delete filters.collection
                        setConfig({ ...config, filters })
                      }}
                    >
                      {' '}
                      برداشتن محدودیت مجموعه
                    </button>
                  </p>
                )}

                <div className="academy-plan-inputs">
                  <label>
                    تعداد سؤال
                    <input
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={config.count}
                      onChange={(e) => setConfig({ ...config, count: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    زمان (دقیقه)
                    <input
                      type="number"
                      min={1}
                      max={240}
                      required
                      value={config.minutes}
                      onChange={(e) => setConfig({ ...config, minutes: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    نمره منفی
                    <select
                      value={config.penalty}
                      onChange={(e) => setConfig({ ...config, penalty: Number(e.target.value) })}
                    >
                      <option value={1 / 3}>هر سه غلط، یک درست</option>
                      <option value={0}>بدون نمره منفی</option>
                    </select>
                  </label>
                  <label>
                    منبع سؤال‌ها
                    <select
                      value={config.source}
                      onChange={(e) => setConfig({ ...config, source: e.target.value })}
                    >
                      <option value="all">همه سؤال‌های در دسترس</option>
                      <option value="wrong">اشتباهات نیازمند مرور</option>
                      <option value="bookmarked">نشان‌شده‌های من</option>
                    </select>
                  </label>
                </div>

                {preview && config.source === 'all' && (
                  <div className="academy-pool">
                    <BookOpen size={20} />
                    <p>
                      <strong>{fa(preview.total)} سؤال در دسترس</strong>
                      <span>
                        از {fa(preview.access?.totalMatching ?? preview.total)} سؤال در محدوده؛ انتخاب تصادفی از کل این مجموعه انجام می‌شود.
                      </span>
                    </p>
                  </div>
                )}

                {user ? (
                  <button disabled={busy} className="academy-btn wide">
                    {busy ? 'در حال آماده‌سازی…' : 'شروع آزمون'}
                    <Play size={17} />
                  </button>
                ) : (
                  <Link
                    className="academy-btn wide"
                    to="/login"
                    state={{ from: '/departments/timed-exam?' + new URLSearchParams(config.filters) }}
                  >
                    ورود برای شروع آزمون <ArrowLeft size={17} />
                  </Link>
                )}
              </form>

              <aside className="academy-panel academy-exam-guide">
                <span className="academy-guide-icon">
                  <ShieldCheck size={28} />
                </span>
                <h2>تمرکز روی پاسخ، نه ابزار.</h2>
                <ul>
                  <li>با نقشهٔ سؤال‌ها سریع جابه‌جا شو.</li>
                  <li>سؤال‌های نیازمند بازبینی را علامت بزن.</li>
                  <li>پاسخ را تغییر بده یا پاک کن؛ زمان همچنان ادامه دارد.</li>
                  <li>پس از خروج و بازگشت، از همان آزمون ادامه بده.</li>
                  <li>پاسخ‌نامه و تحلیل پس از پایان آزمون باز می‌شوند.</li>
                </ul>
                <p>اگر سؤال‌های مجموعه کمتر از تعداد انتخابی باشند، آزمون با تعداد سؤال موجود در همان محدوده برگزار می‌شود.</p>
                <Link to="/departments/subscriptions">
                  انتخاب مجموعهٔ آموزشی <ArrowLeft size={15} />
                </Link>
              </aside>
            </div>
          </>
        ) : result ? (
          <>
            <section className="academy-result-hero">
              <div
                className="academy-score-ring"
                style={{ '--result-angle': Math.max(0, Math.min(100, result.percent)) * 3.6 + 'deg' } as any}
              >
                <div>
                  <strong>{fa(result.percent)}٪</strong>
                  <span>درصد با محاسبه نمره منفی</span>
                </div>
              </div>
              <div>
                <p className="academy-eyebrow">EVERY RESULT IS A NEW START</p>
                <h1>کارنامهٔ شما آماده است.</h1>
                <p>این نتیجه، نقطهٔ شروع تمرین بعدی شماست.</p>
                <div className="academy-result-counts">
                  <span>
                    <strong className="tabular-nums">{fa(result.correct)}</strong>درست
                  </span>
                  <span>
                    <strong className="tabular-nums">{fa(result.wrong)}</strong>غلط
                  </span>
                  <span>
                    <strong className="tabular-nums">{fa(result.unanswered)}</strong>بی‌پاسخ
                  </span>
                  <span>
                    <strong className="tabular-nums">
                      {result.durationSeconds == null ? '—' : fa(Math.ceil(result.durationSeconds / 60))}
                    </strong>
                    دقیقه
                  </span>
                  <span>
                    <strong className="tabular-nums">
                      {result.durationSeconds != null && (result.correct + result.wrong) > 0
                        ? `${fa(Math.round(result.durationSeconds / (result.correct + result.wrong)))} ثانیه`
                        : '—'}
                    </strong>
                    میانگین هر پاسخ
                  </span>
                </div>
              </div>
            </section>

            <div className="academy-result-actions">
              <Link className="academy-btn" to="/departments/questions?mode=reviews">
                مرور اشتباهات <RotateCcw size={16} />
              </Link>
              <Link className="academy-btn secondary" to="/departments/exams">
                برنامه و پیشرفت من <ArrowLeft size={16} />
              </Link>
              <button
                className="academy-link"
                onClick={() => {
                  setAttempt(null)
                  setResult(null)
                  setParams({})
                }}
              >
                آزمون جدید
              </button>
            </div>

            <section className="academy-panel">
              <header>
                <h2>تحلیل بر اساس سرفصل</h2>
                <span className="academy-tag">داده‌های همین آزمون</span>
              </header>
              <div className="academy-result-topics">
                {Object.entries(result.topics || {}).map(([id, t]: any) => {
                  const pct = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0
                  return (
                    <article key={id}>
                      <div className="flex items-center justify-between gap-2">
                        <strong>{questionOrgans.find((x) => x.id === id)?.label || id}</strong>
                        <span className="text-xs font-extrabold text-primary tabular-nums">{fa(pct)}٪</span>
                      </div>
                      <div className="academy-progress">
                        <i style={{ width: pct + '%' }} />
                      </div>
                      <p className="tabular-nums">
                        {fa(t.correct)} درست · {fa(t.wrong)} غلط · {fa(t.total)} سؤال
                      </p>
                      <Link to={'/departments/questions?system=' + id}>
                        تمرین این مبحث <ArrowLeft size={13} />
                      </Link>
                    </article>
                  )
                })}
              </div>
            </section>

            <section className="academy-panel">
              <header>
                <h2>پاسخ‌نامهٔ تشریحی</h2>
                <div className="academy-review-filters">
                  {[
                    ['all', 'همه'],
                    ['wrong', 'غلط‌ها'],
                    ['blank', 'بی‌پاسخ'],
                    ['correct', 'درست‌ها'],
                  ].map(([id, label]) => (
                    <button
                      className={reviewFilter === id ? 'active' : ''}
                      key={id}
                      onClick={() => setReviewFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </header>
              {!result.review?.length && (
                <p className="academy-muted">جزئیات سؤال‌ها با دسترسی فعال همان مجموعه نمایش داده می‌شود.</p>
              )}
              {result.review
                ?.filter(
                  (r: any) =>
                    reviewFilter === 'all' ||
                    (reviewFilter === 'blank' && r.selected === null) ||
                    (reviewFilter === 'correct' && r.selected === r.answer) ||
                    (reviewFilter === 'wrong' && r.selected !== null && r.selected !== r.answer)
                )
                .map((r: any, i: number) => (
                  <details className="academy-review-question" key={r.id}>
                    <summary>
                      <span
                        className={
                          r.selected === r.answer ? 'correct' : r.selected === null ? 'blank' : 'wrong'
                        }
                      >
                        {r.selected === r.answer ? 'درست' : r.selected === null ? 'بی‌پاسخ' : 'نادرست'}
                      </span>
                      <strong dir="auto">
                        {i + 1}. {r.q}
                      </strong>
                    </summary>
                    <div className="academy-review-options">
                      {r.options.map((o: string, n: number) => (
                        <p key={n} className={n === r.answer ? 'correct' : n === r.selected ? 'wrong' : ''}>
                          <span>{fa(n + 1)}</span>
                          {o}
                          {n === r.answer && <CheckCircle2 size={16} />}
                        </p>
                      ))}
                    </div>
                    <p className="academy-explanation">
                      {r.explanation || 'توضیح تشریحی هنوز تکمیل نشده است.'}
                    </p>
                    {r.optionExplanations?.map(
                      (t: string, n: number) =>
                        t && (
                          <p key={n} className="academy-option-analysis">
                            <strong>گزینه {fa(n + 1)}:</strong> {t}
                          </p>
                        )
                    )}
                    <small>منبع: {r.reference || 'ثبت نشده'}</small>
                  </details>
                ))}
            </section>
          </>
        ) : q ? (
          <>
            <div className="academy-exam-status">
              <div>
                <span>آزمون شخصی</span>
                <strong>
                  سؤال {fa(index + 1)} از {fa(attempt.questions.length)}
                </strong>
              </div>
              <p role="timer" className={remaining < 60 ? 'urgent' : ''}>
                <Timer size={20} />
                {fa(Math.floor(remaining / 60)).padStart(2, '۰')}:{fa(remaining % 60).padStart(2, '۰')}
              </p>
              <span className="academy-save" role="status">
                <Save size={14} />
                {saved}
              </span>
            </div>

            {/* Progress bar for clear exam tracking */}
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden mb-4">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${Math.round((answered / Math.max(1, attempt.questions.length)) * 100)}%` }}
              />
            </div>

            <div className="academy-exam-layout">
              <article className="academy-panel academy-active-question">
                <header>
                  <span className="academy-tag">
                    {fa(index + 1)} / {fa(attempt.questions.length)}
                  </span>
                  <button
                    className={attempt.flags?.includes(q.id) ? 'academy-flag active' : 'academy-flag'}
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true)
                      try {
                        const v: any = await apiJson(`/api/user/exams/${attempt.id}/flag`, {
                          method: 'PUT',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            questionId: q.id,
                            flagged: !attempt.flags?.includes(q.id),
                          }),
                        })
                        setAttempt({ ...attempt, flags: v.flags })
                      } catch (e: any) {
                        setError(e.message)
                      } finally {
                        setBusy(false)
                      }
                    }}
                  >
                    <Flag size={16} />
                    {attempt.flags?.includes(q.id) ? 'نشان‌دار برای بازبینی' : 'علامت برای بازبینی'}
                  </button>
                </header>

                <h1 dir="auto">{q.q}</h1>
                {q.imageUrl && (
                  <img className="academy-question-image" src={q.imageUrl} alt="تصویر سؤال" />
                )}

                <div className="academy-answer-options" role="radiogroup" aria-label="گزینه‌های پاسخ">
                  {q.options.map((o: string, n: number) => (
                    <button
                      role="radio"
                      aria-checked={attempt.answers?.[q.id] === n}
                      className={attempt.answers?.[q.id] === n ? 'selected' : ''}
                      disabled={busy || remaining === 0}
                      key={n}
                      onClick={() => answer(n)}
                    >
                      <span>{fa(n + 1)}</span>
                      <p dir="auto">{o}</p>
                      {attempt.answers?.[q.id] === n && <Check size={18} />}
                    </button>
                  ))}
                </div>

                <button
                  className="academy-clear"
                  disabled={busy || attempt.answers?.[q.id] === undefined}
                  onClick={() => answer(null)}
                >
                  پاک‌کردن پاسخ این سؤال
                </button>

                <footer>
                  <button
                    className="academy-btn secondary"
                    disabled={busy || index === 0}
                    onClick={() => setIndex(index - 1)}
                  >
                    <ArrowRight size={16} />
                    قبلی
                  </button>
                  <span>{fa(answered)} پاسخ ذخیره‌شده</span>
                  {index < attempt.questions.length - 1 ? (
                    <button className="academy-btn" disabled={busy} onClick={() => setIndex(index + 1)}>
                      بعدی <ArrowLeft size={16} />
                    </button>
                  ) : (
                    <button
                      className="academy-btn"
                      disabled={busy || submitting}
                      onClick={() => setConfirmFinish(true)}
                    >
                      پایان آزمون <Check size={16} />
                    </button>
                  )}
                </footer>
              </article>

              <aside className="academy-panel academy-palette">
                <header>
                  <h2>نقشهٔ سؤال‌ها</h2>
                  <span>
                    {fa(answered)} / {fa(attempt.questions.length)}
                  </span>
                </header>
                <div className="academy-palette-grid">
                  {attempt.questions.map((item: any, i: number) => (
                    <button
                      aria-label={`سؤال ${i + 1}${attempt.answers?.[item.id] !== undefined ? ' پاسخ‌داده‌شده' : ''}`}
                      key={item.id}
                      disabled={busy}
                      onClick={() => setIndex(i)}
                      className={`${index === i ? 'current ' : ''}${attempt.answers?.[item.id] !== undefined ? 'answered ' : ''}${attempt.flags?.includes(item.id) ? 'flagged' : ''}`}
                    >
                      {fa(i + 1)}
                      {attempt.flags?.includes(item.id) && <i />}
                    </button>
                  ))}
                </div>
                <div className="academy-palette-legend">
                  <span>
                    <i />
                    پاسخ‌داده‌شده
                  </span>
                  <span>
                    <i />
                    برای بازبینی
                  </span>
                </div>
                <p className="academy-muted">
                  زمان حتی پس از بستن صفحه ادامه دارد. پاسخ‌نامه پس از پایان آزمون باز می‌شود.
                </p>
                <button
                  disabled={busy || submitting}
                  className="academy-btn wide"
                  onClick={() => setConfirmFinish(true)}
                >
                  {submitting ? 'محاسبه کارنامه…' : 'پایان و دریافت کارنامه'}
                </button>
              </aside>
            </div>

            {/* Clean inline submission confirmation modal (no browser confirm!) */}
            {confirmFinish && (
              <div className="fixed inset-0 z-[100] bg-slate-950/60 flex items-center justify-center p-4">
                <div
                  role="dialog"
                  aria-modal="true"
                  className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 text-right dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                    <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                    <h3 className="text-base font-extrabold">تأیید پایان آزمون و ثبت نهایی</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 dark:bg-emerald-950/40 dark:border-emerald-800/60">
                      <div className="font-black text-base text-emerald-700 dark:text-emerald-300 tabular-nums">{fa(answered)}</div>
                      <div className="text-emerald-800 dark:text-emerald-200">پاسخ‌داده‌شده</div>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 dark:bg-amber-950/40 dark:border-amber-800/60">
                      <div className="font-black text-base text-amber-700 dark:text-amber-300 tabular-nums">{fa(unanswered)}</div>
                      <div className="text-amber-800 dark:text-amber-200">بی‌پاسخ</div>
                    </div>
                    <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-2.5 dark:bg-indigo-950/40 dark:border-indigo-800/60">
                      <div className="font-black text-base text-indigo-700 dark:text-indigo-300 tabular-nums">{fa(flaggedCount)}</div>
                      <div className="text-indigo-800 dark:text-indigo-200">نشان‌دار</div>
                    </div>
                  </div>
                  <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">
                    پس از ثبت نهایی، امکان تغییر پاسخ‌ها وجود ندارد و کارنامه تشریحی بلافاصله محاسبه می‌شود.
                  </p>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      className="academy-btn secondary"
                      disabled={submitting}
                      onClick={() => setConfirmFinish(false)}
                    >
                      بازگشت به آزمون
                    </button>
                    <button
                      type="button"
                      className="academy-btn"
                      disabled={submitting}
                      onClick={submit}
                    >
                      {submitting ? 'در حال ثبت…' : 'تأیید و دریافت کارنامه'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="academy-empty">در حال دریافت آزمون…</div>
        )}
      </div>
    </div>
  )
}
