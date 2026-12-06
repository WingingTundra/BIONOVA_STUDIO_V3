const prefetched = new Set<string>()

const ROUTE_LOADERS: Array<[RegExp, () => Promise<unknown>]> = [
  [/^\/services(\/|$)/, () => import('@/pages/ServicesCenter')],
  [/^\/courses(\/|$)/, () => import('@/pages/Courses')],
  [/^\/departments\/shop(\/|$)/, () => import('@/pages/EducationalShop')],
  [/^\/departments\/(exams|learn)(\/|$)/, () => import('@/pages/LearningHub')],
  [/^\/departments\/questions(\/|$)/, () => import('@/pages/DepartmentQuestions')],
  [/^\/departments(\/|$)/, () => import('@/pages/Departments')],
  [/^\/patient-education(\/|$)/, () => import('@/pages/PatientEducation')],
  [/^\/research-education(\/|$)/, () => import('@/pages/ResearchEducation')],
  [/^\/research(\/|$)/, () => import('@/pages/Research')],
  [/^\/podcasts(\/|$)/, () => import('@/pages/Podcasts')],
  [/^\/novanotes(\/|$)/, () => import('@/pages/NovaNotes')],
  [/^\/archives(\/|$)/, () => import('@/pages/Archives')],
  [/^\/about(\/|$)/, () => import('@/pages/About')],
  [/^\/contact(\/|$)/, () => import('@/pages/Contact')],
  [/^\/dashboard(\/|$)/, () => import('@/pages/Dashboard')],
  [/^\/admin(\/|$)|^\/superadmin(\/|$)/, () => import('@/pages/Admin')],
]

export function prefetchRoute(path: string) {
  if (!path || path === '/' || prefetched.has(path)) return
  // Respect user Data-Saver preference
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return

  const match = ROUTE_LOADERS.find(([pattern]) => pattern.test(path))
  if (!match) return
  prefetched.add(path)
  void match[1]().catch(() => {
    prefetched.delete(path)
  })
}
