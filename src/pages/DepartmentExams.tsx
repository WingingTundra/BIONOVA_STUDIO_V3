import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen, GraduationCap, HeartPulse, Layers3 } from 'lucide-react'
import { AnatomyExplorer } from '@/components/questions/AnatomyExplorer'
import { MajorsAndTitlesGrid } from '@/components/questions/MajorsAndTitlesGrid'
import { apiJson } from '@/lib/api'
import { departmentExams, questionDepartments, type QuestionFacets } from '@/lib/questionBank'

export default function DepartmentExams() {
  const navigate = useNavigate()
  const [department, setDepartment] = useState('')
  const [facets, setFacets] = useState<QuestionFacets | null>(null)
  const [error, setError] = useState('')
  const [taxTick, setTaxTick] = useState(0)

  useEffect(() => {
    const onTax = () => setTaxTick((v) => v + 1)
    window.addEventListener('question-taxonomy', onTax)
    return () => window.removeEventListener('question-taxonomy', onTax)
  }, [])

  void taxTick

  useEffect(() => {
    let live = true
    setError('')
    apiJson<QuestionFacets>(`/api/questions/facets?department=${encodeURIComponent(department)}`)
      .then((v) => {
        if (live) setFacets(v)
      })
      .catch((e) => {
        if (live) setError(e.message)
      })
    return () => {
      live = false
    }
  }, [department])

  const exams = departmentExams.filter((e) => !e.archived && (!department || e.department === department))

  return (
    <div dir="rtl" className="bg-slate-50 dark:bg-slate-950 pb-16">
      <section className="bg-[#0b1730] text-white relative overflow-hidden">
        <div className="absolute -left-20 top-0 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="container-x py-12 md:py-16 relative">
          <Link to="/departments" className="text-cyan-200 text-xs inline-flex items-center gap-2 mb-8">
            دپارتمان‌های تخصصی <ArrowLeft className="w-3" />
          </Link>
          <div className="flex flex-col md:flex-row justify-between gap-8 md:items-end">
            <div className="max-w-2xl">
              <p className="text-cyan-300 text-xs tracking-[.18em] font-latin mb-4" dir="ltr">
                BIONOVA · LEARNING ATLAS
              </p>
              <h1 className="text-3xl md:text-5xl font-extrabold leading-relaxed">
                یک بانک سؤال،
                <br />
                <span className="text-cyan-200">مسیرهای مختلف یادگیری</span>
              </h1>
              <p className="text-slate-300 text-sm leading-8 mt-5">
                سؤال‌های تخصصی را از روی نقشه بدن پیدا کنید یا به سراغ آزمون و سال موردنظرتان بروید. پاسخ تشریحی و
                تحلیل گزینه‌ها همراه هر سؤال است.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-600 bg-white/5 p-6 min-w-48">
              <BookOpen className="w-6 text-cyan-300 mb-3" />
              <strong className="text-3xl tabular-nums">{facets ? facets.total.toLocaleString('fa-IR') : '—'}</strong>
              <p className="text-xs mt-2 text-slate-300">سؤال منتشرشده در این رشته</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container-x">
        <div className="flex flex-wrap gap-3 mt-6">
          <Link to="/departments/questions?view=demo" className="rounded-xl bg-primary text-white px-5 py-3 font-bold text-sm">
            ۱۰ سؤال دموی رایگان
          </Link>
          <Link to="/departments/subscriptions" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3 font-bold text-sm">
            مجموعه‌ها و اشتراک
          </Link>
        </div>

        <MajorsAndTitlesGrid
          departments={[...questionDepartments]}
          selectedId={department}
          onSelect={setDepartment}
          totalQuestions={facets?.total}
          className="mt-6 bg-white dark:bg-slate-900"
        />

        {error && (
          <p role="alert" className="text-rose-600 mt-4 text-xs font-semibold">
            {error}
          </p>
        )}

        <section className="mt-10 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 md:p-8">
          <div className="flex items-start justify-between gap-3 mb-6">
            <div>
              <p className="text-xs text-cyan-700 dark:text-cyan-300 font-bold mb-2">مسیر اول / عضو و دستگاه بدن</p>
              <h2 className="text-xl md:text-2xl font-extrabold inline-flex gap-2 items-center text-navy dark:text-white">
                <HeartPulse className="text-rose-500" />
                اطلس سؤال‌ها
              </h2>
            </div>
            <Link
              to={`/departments/questions${department ? `?department=${department}` : ''}`}
              className="text-xs text-primary font-bold inline-flex gap-1 items-center py-2"
            >
              همه مباحث <ArrowLeft className="w-4" />
            </Link>
          </div>
          <AnatomyExplorer
            counts={facets?.organs}
            onSelect={(id) => navigate(`/departments/questions?system=${id}${department ? `&department=${department}` : ''}`)}
          />
        </section>

        <section className="mt-12">
          <div className="mb-6">
            <p className="text-xs text-primary font-bold mb-2">مسیر دوم / آزمون و سال</p>
            <h2 className="text-2xl font-extrabold flex gap-2 items-center text-navy dark:text-white">
              <GraduationCap />
              آزمون‌های تخصصی دپارتمان‌ها
            </h2>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {exams.map((exam) => (
              <article
                key={exam.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col"
              >
                <div className="flex justify-between items-center mb-5">
                  <Layers3 className="text-primary w-6" />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {(facets?.exams[exam.id] || 0).toLocaleString('fa-IR')} سؤال
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-navy dark:text-white">{exam.title}</h3>
                <p className="text-xs text-muted-foreground leading-7 my-3 flex-1">{exam.description}</p>
                <div className="flex flex-wrap gap-2 mb-4">
                  {Object.keys(facets?.examYears[exam.id] || {})
                    .sort()
                    .reverse()
                    .map((year) => (
                      <Link
                        key={year}
                        to={`/departments/${exam.department}/exams/${exam.id}?year=${year}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold hover:border-primary tabular-nums"
                      >
                        {Number(year).toLocaleString('fa-IR', { useGrouping: false })}{' '}
                        <span className="text-muted-foreground mr-1">({facets?.examYears[exam.id][year]})</span>
                      </Link>
                    ))}
                </div>
                <Link
                  to={`/departments/${exam.department}/exams/${exam.id}`}
                  className="border-t border-slate-100 dark:border-slate-800 pt-4 flex justify-between text-primary text-sm font-bold"
                >
                  مشاهده سؤال‌ها <ArrowLeft className="w-4" />
                </Link>
              </article>
            ))}
          </div>
          {!exams.length && (
            <p className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 text-sm">
              برای این رشته هنوز آزمونی تعریف نشده است؛ سؤال‌ها از مسیر اعضای بدن قابل دسترسی‌اند.
            </p>
          )}
        </section>

        <p className="text-xs text-muted-foreground leading-7 mt-8">
          سؤال‌های نمونه با برچسب «نمونه» مشخص‌اند. سؤال رسمی فقط با ثبت آزمون، سال و منبع به همین عنوان منتشر می‌شود.
        </p>
      </div>
    </div>
  )
}
