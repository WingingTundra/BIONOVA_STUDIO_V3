import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, Search } from 'lucide-react'
import { useContent } from '@/context/ContentContext'
import { getSystemNameFa } from '@/lib/departmentResources'
import { getDepartmentLabel, normalizeText, questionOrgans } from '@/lib/questionBank'

export function ClinicalLibrary({ compact = false }: { compact?: boolean }) {
  const { content } = useContent()
  const [query, setQuery] = useState('')
  const resources = (content.departmentResources || []).filter(
    (resource) => resource.intendedAudience === 'professional' && resource.publicationStatus === 'published'
  )
  const groups = [...new Set(resources.map((resource) => resource.bodySystem))]
    .map((id) => ({
      id,
      name: getSystemNameFa(id),
      entries: resources.filter((resource) => resource.bodySystem === id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fa'))
  const search = normalizeText(query.trim())
  const results = groups.map((group) => ({
    ...group,
    entries: group.entries.filter((resource) => normalizeText([
      resource.title, resource.summary, group.name, getDepartmentLabel(resource.department), ...(resource.tags || []),
    ].join(' ')).includes(search)),
  })).filter((group) => group.entries.length)

  const title = 'دانشنامه بالینی بایونوا'
  if (compact) {
    return (
      <section id="clinical-library" className="scroll-mt-24 py-10 md:py-14" aria-labelledby="library-intro-title" dir="rtl">
        <div className="grid gap-6 border-y border-slate-200 py-7 dark:border-slate-800 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <h2 id="library-intro-title" className="flex items-center gap-3 text-2xl font-extrabold md:text-3xl">
              <BookOpen aria-hidden="true" className="h-6 w-6 text-primary" />
              {title}
            </h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">مقاله‌های آموزشی و منابع مطالعه به تفکیک دستگاه‌های بدن و رشته‌های تخصصی</p>
            <Link to="/departments/encyclopedia" className="mt-3 inline-flex min-h-11 items-center gap-2 font-bold text-primary hover:underline">
              ورود به دانشنامه <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
          {!!groups.length && <ul className="grid gap-x-6 sm:grid-cols-2">
            {groups.slice(0, 6).map(({ id, name, entries }) => (
              <li key={id} className="border-b border-slate-200 dark:border-slate-800">
                <Link to={`/departments/encyclopedia#topic-${encodeURIComponent(id)}`} className="flex min-h-11 items-center justify-between gap-2 text-sm text-primary hover:underline">
                  <span>{name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{entries.length.toLocaleString('fa-IR')} مدخل</span>
                </Link>
              </li>
            ))}
          </ul>}
        </div>
      </section>
    )
  }

  return (
    <section id="clinical-library" className="container-x scroll-mt-24 py-10 md:py-14" aria-labelledby="library-title" dir="rtl">
      <Link to="/departments" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">آموزش تخصصی</Link>
      <header className="mb-6 border-b border-slate-300 pb-6 dark:border-slate-700">
        <h1 id="library-title" className="text-3xl font-extrabold leading-tight md:text-5xl">{title}</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">موضوعی را از فهرست انتخاب کنید یا عنوان مدخل، رشته و برچسب را جست‌وجو کنید.</p>
        <label className="mt-4 flex max-w-lg items-center gap-3 rounded-lg border bg-card px-3 focus-within:ring-2 focus-within:ring-primary">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="sr-only">جست‌وجو در دانشنامه</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو در دانشنامه" className="min-h-11 min-w-0 flex-1 bg-transparent outline-none" />
        </label>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        {!!results.length && <nav aria-label="فهرست موضوعات دانشنامه" className="rounded-lg border bg-card px-4 py-3 lg:sticky lg:top-28">
          <h2 className="border-b pb-2 font-bold">فهرست موضوعات</h2>
          <ul>{results.map(({ id, name }) => <li key={id}>
            <a href={`#topic-${encodeURIComponent(id)}`} className="flex min-h-11 items-center text-sm text-primary hover:underline">{name}</a>
          </li>)}</ul>
        </nav>}
        <div aria-live="polite" className="min-w-0 space-y-8">
          {!results.length && <p>{search ? 'مدخلی مطابق جست‌وجو پیدا نشد.' : 'هنوز مدخل منتشرشده‌ای وجود ندارد.'}</p>}
          {results.map(({ id, name, entries }) => (
            <section id={`topic-${id}`} key={id} className="scroll-mt-28" aria-labelledby={`topic-title-${id}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-slate-300 dark:border-slate-700">
                <h2 id={`topic-title-${id}`} className="py-2 text-xl font-bold">{name}</h2>
                {questionOrgans.some((topic) => topic.id === id) &&
                  <Link to={`/departments/questions?system=${encodeURIComponent(id)}`} className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">تمرین سؤال‌های این مبحث</Link>}
              </div>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {entries.map((resource) => (
                  <li key={resource.id} className="py-4 [overflow-wrap:anywhere]">
                    <Link className="inline-flex min-h-11 items-center text-lg font-bold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-current" to={`/departments/${resource.department}/resources/${resource.slug || resource.id}`}>{resource.title}</Link>
                    <p className="text-xs text-muted-foreground">{getDepartmentLabel(resource.department)}</p>
                    {resource.summary && <p dir="auto" className="mt-2 text-start text-sm leading-7">{resource.summary}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}
