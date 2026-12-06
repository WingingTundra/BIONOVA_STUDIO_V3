import { AcademicNavigation } from '@/components/AcademicNavigation'
import '../academic.css'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState, Suspense } from 'react'
import { AlertTriangle, Wrench } from 'lucide-react'
import { Header } from './Header'
import { Footer } from './Footer'
import { Toaster } from '@/components/ui/sonner'
import { BionovaLoader } from '@/components/BionovaLoader'
import { BreadcrumbProvider } from '@/context/BreadcrumbContext'
import { RouteBreadcrumb } from '@/components/RouteBreadcrumb'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    let frame = 0
    let observer: MutationObserver | undefined
    const find = () => {
      let id = hash.slice(1)
      try {
        id = decodeURIComponent(id)
      } catch {}
      const target = document.getElementById(id)
      if (!target) return false
      observer?.disconnect()
      frame = requestAnimationFrame(() =>
        target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      )
      return true
    }
    if (!find()) {
      observer = new MutationObserver(find)
      observer.observe(document.body, { childList: true, subtree: true })
    }
    const timeout = setTimeout(() => observer?.disconnect(), 10000)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      clearTimeout(timeout)
    }
  }, [pathname, hash])
  return null
}

interface MaintenanceState {
  enabled: boolean
  scope: 'all' | 'checkout' | 'exams'
  message: string
}

export function Layout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [maint, setMaint] = useState<MaintenanceState | null>(null)

  useEffect(() => {
    if (user && !pathname.startsWith('/attendance/')) {
      apiFetch('/api/audit/page-view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: pathname }),
      }).catch(() => {})
    }
  }, [pathname, user?.id])

  useEffect(() => {
    let active = true
    apiFetch('/api/site/maintenance')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        setMaint({
          enabled: Boolean(data.enabled),
          scope: ['all', 'checkout', 'exams'].includes(data.scope) ? data.scope : 'all',
          message: String(data.message || 'سامانه موقتاً در حالت نگهداری است.'),
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [pathname, user?.id])

  const isStaff = Boolean(user && ['admin', 'superadmin'].includes(user.role))
  const isAuthOrAdminRoute = /^\/(login|register|forgot-password|admin|superadmin|503)(\/|$)/.test(pathname)
  const blockFullSite = Boolean(maint?.enabled && maint.scope === 'all' && !isStaff && !isAuthOrAdminRoute)
  const showScopedMaintBanner = Boolean(
    maint?.enabled &&
      !isStaff &&
      ((maint.scope === 'checkout' && /^\/(checkout|service-order|services\/request)/.test(pathname)) ||
        (maint.scope === 'exams' && /^\/departments\/(timed-exam|exams|learn|questions)/.test(pathname)))
  )

  const academic = !/^\/(admin|superadmin|dashboard|account|checkout|service-order|attendance|forgot-password|login|register)(\/|$)/.test(
    pathname
  )

  return (
    <div
      className={`${pathname === '/' ? 'nova-layout ' : ''}${
        academic ? 'academic-site ' : ''
      }flex min-h-screen flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200`}
    >
      <ScrollToTop />
      <Header />
      {isStaff && maint?.enabled && (
        <div
          dir="rtl"
          className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs font-bold text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-center gap-2"
        >
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          <span>
            حالت نگهداری فعال است ({maint.scope === 'all' ? 'کل سامانه' : maint.scope === 'checkout' ? 'فقط پرداخت و خدمات' : 'فقط آزمون‌ها'})
          </span>
          <Link to="/admin?tab=security" className="underline text-amber-800 dark:text-amber-100">
            مدیریت در پنل سرور
          </Link>
        </div>
      )}
      {user?.mustChangePassword && (
        <div className="bg-amber-50 text-amber-950 p-3 text-center text-sm">
          <Link to="/account" className="font-bold underline">
            رمز اولیه حساب را تغییر دهید تا امکان ثبت و ویرایش فعال شود.
          </Link>
        </div>
      )}
      <a
        className="academic-skip"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        رفتن به محتوای اصلی
      </a>
      <main id="main-content" tabIndex={-1} className="flex-1 bg-white dark:bg-slate-950 transition-colors duration-200">
        {blockFullSite ? (
          <section className="container-x py-20 flex items-center justify-center" dir="rtl">
            <div className="max-w-lg w-full rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Wrench className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                سامانه در حال به‌روزرسانی فنی است
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-7">{maint?.message}</p>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 px-5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  ورود پرسنل و مدیران
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <BreadcrumbProvider>
            <RouteBreadcrumb />
            {showScopedMaintBanner && maint && (
              <div className="container-x pt-6" dir="rtl">
                <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-950 dark:text-amber-200 flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-extrabold">محدودیت موقت نگهداری برای این بخش</p>
                    <p>{maint.message}</p>
                  </div>
                </div>
              </div>
            )}
            <Suspense fallback={<BionovaLoader />}>
              <Outlet />
            </Suspense>
            {academic && pathname !== '/' && <AcademicNavigation />}
          </BreadcrumbProvider>
        )}
      </main>
      <Footer />
      <Toaster position="bottom-left" dir="rtl" />
    </div>
  )
}
