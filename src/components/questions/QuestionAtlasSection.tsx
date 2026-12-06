import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, HeartPulse, GraduationCap } from 'lucide-react'
import { AnatomyExplorer } from './AnatomyExplorer'
import { MajorsAndTitlesGrid } from './MajorsAndTitlesGrid'
import { apiJson } from '@/lib/api'
import { questionDepartments, type QuestionFacets } from '@/lib/questionBank'

export function QuestionAtlasSection({ department: initial = '' }: { department?: string }) {
  const [department, setDepartment] = useState(initial)
  const [facets, setFacets] = useState<QuestionFacets | null>(null)
  const [error, setError] = useState('')
  const [taxTick, setTaxTick] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    setDepartment(initial)
  }, [initial])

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
        if (live) setError(e.message || 'خطا در دریافت آمار سؤالات')
      })
    return () => {
      live = false
    }
  }, [department])

  const years = Object.entries(facets?.examYears?.['nursing-masters'] || {}).sort(
    ([a], [b]) => Number(b) - Number(a)
  )

  return (
    <section
      dir="rtl"
      className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 space-y-6 shadow-xs"
    >
      <div className="flex flex-wrap gap-4 items-start justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-cyan-700 dark:text-cyan-300">
            بانک سؤال دپارتمان‌های تخصصی
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-navy dark:text-white flex gap-2.5 items-center">
            <HeartPulse className="text-rose-500 h-6 w-6 shrink-0" />
            <span>اطلس سؤال‌ها</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-7 max-w-2xl">
            عضو موردنظرتان را از اطلس تعاملی یا فهرست انتخاب کنید؛ تا ۱۰ سؤال پیش‌نمایش رایگان است و دسترسی کامل هر
            مجموعه با اشتراک مستقل فعال می‌شود.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
          <Link
            className="flex-1 sm:flex-none text-center whitespace-nowrap rounded-xl bg-primary hover:bg-primary-dark text-white px-4 py-2.5 font-bold text-xs transition-colors"
            to="/departments/questions?view=demo"
          >
            دیدن تا ۱۰ سؤال پیش‌نمایشی رایگان
          </Link>
          <Link
            className="flex-1 sm:flex-none text-center whitespace-nowrap rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 px-4 py-2.5 font-bold text-xs text-primary transition-colors"
            to="/departments/subscriptions"
          >
            اشتراک مجموعه‌های سؤال
          </Link>
        </div>
      </div>

      {/* Responsive CSS Grid for Core Disciplines & Specialized Majors / Professional Titles */}
      <MajorsAndTitlesGrid
        departments={[...questionDepartments]}
        selectedId={department}
        onSelect={setDepartment}
        totalQuestions={facets?.total}
      />

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <AnatomyExplorer
        counts={facets?.organs}
        onSelect={(id) =>
          navigate(`/departments/questions?system=${id}${department ? `&department=${department}` : ''}`)
        }
      />

      {(!department || department === 'nursing') && (
        <div className="border-t border-slate-200 dark:border-slate-800 pt-6">
          <div className="flex flex-wrap gap-3 justify-between items-center">
            <h3 className="font-extrabold text-navy dark:text-white flex items-center gap-2">
              <GraduationCap className="text-primary w-5 h-5" />
              <span>ارشد پرستاری به تفکیک سال</span>
            </h3>
            <Link
              to="/departments/nursing/exams/nursing-masters"
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              <span>همه سال‌ها</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
          {years.length > 0 ? (
            <div className="grid sm:grid-cols-3 gap-3 mt-4">
              {years.map(([year, count]) => (
                <Link
                  key={year}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 flex justify-between items-center hover:border-primary transition-colors"
                  to={`/departments/nursing/exams/nursing-masters?year=${year}`}
                >
                  <strong className="text-sm text-navy dark:text-white tabular-nums">
                    آزمون {Number(year).toLocaleString('fa-IR', { useGrouping: false })}
                  </strong>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {count.toLocaleString('fa-IR')} سؤال
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
              هنوز سؤالی با سال مشخص منتشر نشده است.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
