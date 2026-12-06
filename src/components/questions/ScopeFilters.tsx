import { useEffect, useState } from 'react'
import { questionDepartments, questionOrgans, departmentExams } from '@/lib/questionBank'

export function ScopeFilters({
  value,
  onChange,
  facets,
  compact = false,
}: {
  value: any
  onChange: (v: any) => void
  facets: any
  compact?: boolean
}) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const onUpdate = () => setTick((v) => v + 1)
    window.addEventListener('question-taxonomy', onUpdate)
    return () => window.removeEventListener('question-taxonomy', onUpdate)
  }, [])

  const activeDepartments = questionDepartments.filter((x) => !x.archived || value.department === x.id)
  const activeExams = departmentExams.filter(
    (x) => (!x.archived || value.exam === x.id) && (!value.department || x.department === value.department)
  )
  const activeOrgans = questionOrgans.filter((x) => !x.archived || value.system === x.id)

  const groups = [
    ['department', 'رشته', activeDepartments.map((x) => [x.id, x.label])],
    ['exam', 'آزمون', activeExams.map((x) => [x.id, x.title])],
    ['year', 'سال', Object.keys(facets?.years || {}).sort().reverse().map((x) => [x, x])],
    ['system', 'سرفصل', activeOrgans.map((x) => [x.id, x.label])],
    ['tag', 'تگ', Object.keys(facets?.tags || {}).map((x) => [x, x])],
  ]

  return (
    <div className={`academy-filters ${compact ? 'is-compact' : ''}`}>
      {groups.map(([key, label, items]: any) => (
        <label key={key}>
          {label}
          <select
            value={value[key] || ''}
            onChange={(e) => {
              const next = { ...value, [key]: e.target.value }
              if (key === 'department') delete next.exam
              for (const k of Object.keys(next)) if (!next[k]) delete next[k]
              onChange(next)
            }}
          >
            <option value="">همه</option>
            {items.map(([id, title]: string[]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
