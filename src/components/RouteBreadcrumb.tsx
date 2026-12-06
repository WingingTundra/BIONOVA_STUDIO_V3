import { Link, useLocation } from 'react-router-dom'
import { ChevronLeft, Home } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { useContent } from '@/context/ContentContext'
import { useBreadcrumbTitleValue } from '@/context/BreadcrumbContext'
import { resolveBreadcrumbs } from '@/lib/breadcrumbs'

export function RouteBreadcrumb({ className = '' }: { className?: string }) {
  const { pathname, search } = useLocation()
  const { content } = useContent()
  const customTitle = useBreadcrumbTitleValue()

  const crumbs = resolveBreadcrumbs(pathname, search, {
    courses: content.courses || [],
    departments: ((content as any).departments || []) as any[],
    articles: content.researchArticles || [],
    resources: ((content as any).departmentResources || []) as any[],
    customTitle,
  })

  if (crumbs.length === 0) return null

  return (
    <div
      dir="rtl"
      className={`border-b border-slate-200/80 bg-slate-50/90 dark:border-slate-800/80 dark:bg-slate-900/70 print:hidden ${className}`}
    >
      <div className="container-x py-2.5">
        <Breadcrumb aria-label="مسیر ناوبری صفحه">
          <BreadcrumbList className="text-xs sm:text-[13px] gap-1 sm:gap-2">
            {crumbs.map((crumb, index) => {
              const isLast = index === crumbs.length - 1
              const isFirst = index === 0

              return (
                <div key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1 sm:gap-2 min-w-0">
                  {index > 0 && (
                    <BreadcrumbSeparator className="text-slate-400 dark:text-slate-500 shrink-0">
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </BreadcrumbSeparator>
                  )}
                  <BreadcrumbItem className="min-w-0">
                    {isLast || !crumb.to ? (
                      <BreadcrumbPage className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[180px] sm:max-w-[320px]">
                        {crumb.label}
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link
                          to={crumb.to}
                          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-primary dark:text-slate-400 dark:hover:text-primary transition-colors truncate max-w-[140px] sm:max-w-[240px]"
                        >
                          {isFirst && <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                          <span className="truncate">{crumb.label}</span>
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </div>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </div>
  )
}
