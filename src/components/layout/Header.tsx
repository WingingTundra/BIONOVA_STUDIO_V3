import {apiJson} from '@/lib/api'
import {toast} from 'sonner'
import {siteCopy} from '@/lib/sitePresentation'
import { lazy, Suspense, useCallback, useState, useEffect, useRef } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { prefetchRoute } from '@/lib/routePrefetch'
import {
  Menu,
  UserRound,
  Sun,
  Moon,
  Bell,
  ExternalLink,
  X,
  Trash2,
  BookOpen,
  Headphones,
  FileText,
  Sparkles,
  Award,
  ShieldCheck,
  Home,
  Mail,
  Users,
  HeartPulse,
  ChevronDown,
  GraduationCap,
  Search,
  ShoppingBag,
  Layers,
  HelpCircle,
  MessageSquare,
  Info,
  ClipboardCheck,
  Camera,
  Scale
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/Logo'
const GlobalSearchModal = lazy(() =>
  import('@/components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
)
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useContent } from '@/context/ContentContext'
import {
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type SiteNotification,
} from '@/lib/auth'

const headerDropdownTrigger = 'relative flex items-center gap-1 shrink-0 whitespace-nowrap px-1.5 py-2 text-[11px] xl:px-2 xl:text-xs 2xl:px-3 2xl:text-sm font-semibold transition-all text-slate-700 hover:text-primary dark:text-slate-300 dark:hover:text-primary'
const headerDropdownActive = 'text-primary font-bold after:absolute after:inset-x-2 after:-bottom-[20px] after:h-[3px] after:bg-primary dark:after:bg-primary 2xl:after:inset-x-3'
const headerDropdownPanel = 'w-72 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-800 dark:bg-slate-900'
const headerDropdownHeading = 'px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800 mb-1'
const headerDropdownLink = 'flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium transition'

const helpLinks = [
  { to: '/verify-certificate', label: 'استعلام گواهی‌نامه', hint: 'بررسی اصالت گواهی با کد رهگیری', Icon: Award },
  { to: '/faq', label: 'پرسش‌های متداول', hint: 'راهنمای ثبت‌نام، دوره‌ها و گواهی‌نامه', Icon: HelpCircle },
  { to: '/terms', label: 'قوانین و مقررات', hint: 'شرایط استفاده و استرداد هزینه', Icon: Scale },
  { to: '/privacy', label: 'حریم خصوصی', hint: 'نحوهٔ استفاده از اطلاعات کاربران', Icon: ShieldCheck },
]

function HeaderHelp({ mobile = false }: { mobile?: boolean }) {
  const { pathname } = useLocation()
  const [disclosure, setDisclosure] = useState<'hover' | 'open' | null>(null)
  const expanded = disclosure !== null
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = mobile ? 'header-help-mobile' : 'header-help-desktop'
  const active = helpLinks.some((item) => item.to === pathname)

  useEffect(() => {
    if (!expanded) return
    const dismissOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setDisclosure(null)
    }
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setDisclosure(null)
      if (menuRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissWithEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissWithEscape)
    }
  }, [expanded])

  return (
    <div
      ref={menuRef}
      className="relative shrink-0"
      onPointerEnter={(event) => {
        if (!mobile && event.pointerType === 'mouse') setDisclosure((value) => value ?? 'hover')
      }}
      onPointerLeave={(event) => {
        if (!mobile && event.pointerType === 'mouse' && !event.currentTarget.querySelector(':focus-visible')) {
          setDisclosure(null)
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDisclosure(null)
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={expanded}
        aria-controls={menuId}
        onClick={() => setDisclosure((value) => value === 'open' ? null : 'open')}
        className={cn(headerDropdownTrigger, mobile ? 'min-h-11' : active && headerDropdownActive, mobile && active && 'text-primary font-bold')}
      >
        راهنما و استعلام
        <ChevronDown aria-hidden="true" className={cn('h-3 w-3 text-slate-400 transition-transform', expanded && 'rotate-180 text-primary')} />
      </button>
      <div id={menuId} hidden={!expanded} className="absolute start-0 top-full z-50 pt-2">
        <div className={cn(headerDropdownPanel, 'max-w-[calc(100vw-2rem)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150')} dir="rtl">
          <div className={headerDropdownHeading}>راهنما، استعلام و قوانین</div>
          <ul>
            {helpLinks.map(({ to, label, hint, Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  onClick={() => setDisclosure(null)}
                  className={cn(headerDropdownLink, 'min-h-11 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary')}
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <div className="font-bold">{label}</div>
                    <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">{hint}</div>
                  </div>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export function Header() {
  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [notifications, setNotifications] = useState<SiteNotification[]>([])
  const { user } = useAuth()
  const { count: cartCount } = useCart()
  const { content } = useContent()
  const navigate = useNavigate()
  const notifRef = useRef<HTMLDivElement>(null)
  const themeTimerRef = useRef<number | null>(null)

  // Initialize theme from localStorage or default
  useEffect(() => {
    const saved = localStorage.getItem('bionova_theme') as 'light' | 'dark' | null
    if (saved === 'dark') {
      setTheme('dark')
      document.documentElement.classList.add('dark')
    } else {
      setTheme('light')
      document.documentElement.classList.remove('dark')
    }
    return () => {
      if (themeTimerRef.current !== null) {
        window.clearTimeout(themeTimerRef.current)
      }
      document.documentElement.classList.remove('theme-transitioning')
    }
  }, [])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    const root = document.documentElement
    root.classList.add('theme-transitioning')
    if (themeTimerRef.current !== null) {
      window.clearTimeout(themeTimerRef.current)
    }
    setTheme(next)
    localStorage.setItem('bionova_theme', next)
    if (next === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    themeTimerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-transitioning')
      themeTimerRef.current = null
    }, 340)
  }

  // Global Search keyboard shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Poll notifications only when logged in and while browser tab is visible
  const loadNotifs = useCallback(() => {
    if (!user?.id) {
      setNotifications([])
      return
    }
    fetchNotifications(user.id)
      .then((data) => {
        if (Array.isArray(data)) setNotifications(data)
      })
      .catch(() => {})
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) {
      setNotifications([])
      return
    }
    loadNotifs()
    const timer = setInterval(() => {
      if (!document.hidden) loadNotifs()
    }, 20000)
    const onVisible = () => {
      if (!document.hidden) loadNotifs()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user?.id, loadNotifs])

  // Close notif dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false)
      }
    }
    if (notifOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [notifOpen])

  const unreadCount = notifications.filter((n) => !n.read).length

  const handleRead = async (id: string, link?: string) => {
    await markNotificationAsRead(id)
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    )
    if (link) {
      setNotifOpen(false)
      navigate(link)
    }
  }

  const handleReadAll = async () => {
    await markAllNotificationsAsRead(user?.id)
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  const cmsDepartments = Array.isArray((content as any).departments) && (content as any).departments.length > 0
    ? (content as any).departments.filter((d: any) => d.isActive !== false && d.active !== false).slice(0, 6)
    : [
        { slug: 'nursing', name: 'دپارتمان پرستاری (Brunner)', description: '۱۲ دستگاه فیزیولوژیک داخلی-جراحی' },
        { slug: 'medicine', name: 'دپارتمان پزشکی و بالینی', description: '۱۰ تخصص ماژور و اورژانس' },
      ]

  const isStaff = Boolean(
    user && !user.disabled && (user.role === 'admin' || user.role === 'superadmin' || user.isStaff)
  )

  const navItems = content.site.nav

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 transition-colors">
      <div className="mx-auto flex h-[72px] w-full max-w-[1380px] items-center justify-between gap-2 px-4 sm:px-6 xl:gap-4">

        {/* Brand logo — fixed bounding box ensures zero shift between light and dark themes */}
        <Link
          to="/"
          aria-label="بایونوا؛ صفحه اول"
          className="group flex w-[60px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg py-1 transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Logo light={theme === 'dark'} className="h-10 w-[45px] sm:h-11 sm:w-[50px]" />
          <span dir="ltr" className="text-[10px] font-semibold leading-3 tracking-[0.12em] text-navy dark:text-slate-100">Bionova</span>
        </Link>

        {/* Desktop Navigation with Hub Dropdowns */}
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex 2xl:gap-1">
          {navItems.map((item) => {
            const isResearchHub = item.to === '/research-education'
            const isDepartments = item.to === '/departments'

            if (isResearchHub) {
              return (
                <div key={item.to} className="relative group">
                  <NavLink
                    to={item.to}
                    onMouseEnter={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}
                    className={({ isActive }) =>
                      cn(
                        headerDropdownTrigger,
                        isActive && headerDropdownActive
                      )
                    }
                  >
                    <span>{siteCopy(item.label)}</span>
                    <ChevronDown className="h-3 w-3 text-slate-400 group-hover:text-primary transition-transform group-hover:rotate-180" />
                  </NavLink>
                  {/* Dropdown Menu for Research Hub Sub-branches */}
                  <div className={cn("absolute top-full right-0 mt-2 hidden group-hover:block group-focus-within:block z-50 animate-in fade-in slide-in-from-top-1 duration-150", headerDropdownPanel)} dir="rtl">
                    <div className={headerDropdownHeading}>
                      بخش‌های مرکز آموزش و خدمات پژوهش
                    </div>
                    <Link
                      to="/services"
                      onMouseEnter={() => prefetchRoute('/services')}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 font-bold transition"
                    >
                      <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
                      <div>
                        <div className="font-bold">مرکز خدمات علمی، پژوهشی و دیجیتال</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">جدول تعرفه‌ها، برآورد هوشمند و پیگیری پروژه</div>
                      </div>
                    </Link>
                    <Link
                      to="/courses"
                      className={headerDropdownLink}
                    >
                      <BookOpen className="h-4 w-4 text-primary shrink-0" />
                      <div>
                        <div className="font-bold">دوره‌ها و کارگاه‌های آموزشی</div>
                        <div className="text-[10px] text-slate-400 font-normal">دوره‌های فشرده تخصصی و مهارتی</div>
                      </div>
                    </Link>
                    <Link
                      to="/research"
                      className={headerDropdownLink}
                    >
                      <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                      <div>
                        <div className="font-bold">ریسرچ الرت (Research Alert)</div>
                        <div className="text-[10px] text-slate-400 font-normal">تحلیل تازه‌های پژوهش و مقالات روز</div>
                      </div>
                    </Link>
                    <Link
                      to="/novanotes"
                      className={headerDropdownLink}
                    >
                      <FileText className="h-4 w-4 text-emerald-500 shrink-0" />
                      <div>
                        <div className="font-bold">نوانوت‌ها (NovaNotes)</div>
                        <div className="text-[10px] text-slate-400 font-normal">جزوات و خلاصه رفرنس‌های آزمایشگاهی</div>
                      </div>
                    </Link>
                    <Link
                      to="/podcasts"
                      className={headerDropdownLink}
                    >
                      <Headphones className="h-4 w-4 text-violet-500 shrink-0" />
                      <div>
                        <div className="font-bold">پادکست‌های علمی پژوهشی</div>
                        <div className="text-[10px] text-slate-400 font-normal">گفت‌وگو با دانشمندان و بررسی مقالات</div>
                      </div>
                    </Link>
                    <Link
                      to="/archives"
                      className={headerDropdownLink}
                    >
                      <Camera className="h-4 w-4 text-rose-500 shrink-0" />
                      <div>
                        <div className="font-bold">آرشیو رویدادها و گالری</div>
                        <div className="text-[10px] text-slate-400 font-normal">تصاویر و ویدیوهای سمینارها و کارگاه‌ها</div>
                      </div>
                    </Link>
                    <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                      <Link
                        to="/research-education"
                        className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5 transition"
                      >
                        <span>ورود به صفحه جامع مرکز پژوهشی</span>
                        <span>←</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )
            }

            if (isDepartments) {
              return (
                <div key={item.to} className="relative group">
                  <NavLink
                    to={item.to}
                    onMouseEnter={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}
                    className={({ isActive }) =>
                      cn(
                        headerDropdownTrigger,
                        isActive && headerDropdownActive
                      )
                    }
                  >
                    <span>{siteCopy(item.label)}</span>
                    <ChevronDown className="h-3 w-3 text-slate-400 group-hover:text-primary transition-transform group-hover:rotate-180" />
                  </NavLink>
                  {/* Dropdown for Departments (dynamically populated from CMS) */}
                  <div className={cn("absolute top-full right-0 mt-2 hidden group-hover:block group-focus-within:block z-50 animate-in fade-in slide-in-from-top-1 duration-150", headerDropdownPanel)} dir="rtl">
                    <div className={headerDropdownHeading}>
                      دپارتمان‌های بالینی و تخصصی
                    </div>
                    {cmsDepartments.map((dept: any, idx: number) => (
                      <Link
                        key={dept.id || `${dept.slug}-${idx}`}
                        to={`/departments/${dept.slug || dept.id}`}
                        className={headerDropdownLink}
                      >
                        <GraduationCap className="h-4 w-4 text-primary shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold truncate">{dept.name || dept.title}</div>
                          {dept.description && (
                            <div className="text-[10px] text-slate-400 font-normal truncate">{dept.description}</div>
                          )}
                        </div>
                      </Link>
                    ))}
                    <Link
                      to="/departments/encyclopedia"
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <BookOpen className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      دانشنامه بالینی بایونوا
                    </Link>
                    <Link
                      to="/departments/exams"
                      className={headerDropdownLink}
                    >
                      <Award className="h-4 w-4 text-amber-500 shrink-0" />
                      <div>
                        <div className="font-bold">آکادمی و آزمون‌های تخصصی</div>
                        <div className="text-[10px] text-slate-400 font-normal">بانک سؤال، آزمون زمان‌دار و برنامه مطالعه</div>
                      </div>
                    </Link>
                    <Link
                      to="/departments/shop"
                      className={headerDropdownLink}
                    >
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-bold">فروشگاه پمفلت و فایل آموزشی</div>
                        <div className="text-[10px] text-slate-400 font-normal">جزوات و کتابچه‌های قابل دریافت</div>
                      </div>
                    </Link>
                    <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                      <Link
                        to="/departments"
                        className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5 transition"
                      >
                        <span>مشاهده همه دپارتمان‌ها</span>
                        <span>←</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onMouseEnter={() => prefetchRoute(item.to)}
                onFocus={() => prefetchRoute(item.to)}
                className={({ isActive }) =>
                  cn(
                    'relative shrink-0 whitespace-nowrap px-1.5 py-2 text-[11px] xl:px-2 xl:text-xs 2xl:px-3 2xl:text-sm font-semibold transition-all',
                    'text-slate-700 hover:text-primary dark:text-slate-300 dark:hover:text-primary',
                    isActive &&
                      'text-primary font-bold after:absolute after:inset-x-2 after:-bottom-[20px] after:h-[3px] after:bg-primary dark:after:bg-primary 2xl:after:inset-x-3'
                  )
                }
              >
                {siteCopy(item.label)}
              </NavLink>
            )
          })}
          <HeaderHelp />
        </nav>

        {/* Action Controls & Utilities */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Global Search Trigger (Ctrl+K) */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="جستجو در کل سایت"
            title="جستجوی سریع (Ctrl+K)"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-all hover:border-primary hover:bg-slate-50 hover:text-primary dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:shadow-none dark:hover:border-primary dark:hover:bg-slate-800"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Night Mode Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'حالت روز' : 'حالت شب'}
            title={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک (Night Mode)'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-all hover:border-slate-400 hover:bg-slate-50 hover:text-navy dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:shadow-none dark:hover:border-slate-700 dark:hover:bg-slate-800 hover:scale-105 active:scale-95"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400 transition-transform rotate-0 hover:rotate-90 duration-300" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700 transition-transform rotate-0 hover:-rotate-45 duration-300" />
            )}
          </button>

          {/* Interactive Notifications Alert Center (Bell Icon) */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen(!notifOpen)
                if (user?.id) loadNotifs()
              }}
              aria-label="اعلان‌ها و رویدادها"
              title="اطلاعیه‌ها، وضعیت ثبت‌نام‌ها و رویدادهای جدید"
              className={cn(
                'relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-all hover:border-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:shadow-none dark:hover:border-slate-700 dark:hover:bg-slate-800 hover:scale-105 active:scale-95',
                unreadCount > 0 && 'border-primary/50 bg-primary/5 text-primary'
              )}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white shadow font-mono tabular-nums">
                  {unreadCount > 9 ? '+9' : unreadCount}
                </span>
              )}
            </button>

            {/* Notification Dropdown Panel */}
            {notifOpen && (
              <div
                dir="rtl"
                className="fixed inset-x-3 top-[76px] w-auto sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-navy dark:text-white">مرکز اعلان‌ها و رویدادها</span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary dark:text-violet-300 font-mono">
                        {unreadCount} پیام تازه
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleReadAll}
                        className="text-[11px] font-semibold text-primary hover:underline dark:text-violet-400"
                      >
                        خواندن همه
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                  {notifications.length > 0 ? (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => handleRead(notif.id, notif.link)}
                        className={cn(
                          'p-3.5 text-right transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50',
                          !notif.read && 'bg-primary/5 dark:bg-primary/10'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className={cn('text-xs font-bold text-navy dark:text-slate-100', !notif.read && 'text-primary dark:text-violet-300')}>
                            {notif.title}
                          </h4>
                          {user&&<button type="button" aria-label={`حذف اعلان ${notif.title}`} className="p-1 text-slate-400 hover:text-rose-600" onClick={async e=>{e.stopPropagation();try{await apiJson(`/api/user/notifications/${notif.id}`,{method:'DELETE'});setNotifications(prev=>prev.filter(n=>n.id!==notif.id))}catch(err:any){toast.error(err.message)}}}><Trash2 size={14}/></button>}
                          {!notif.read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-5">
                          {notif.message}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                          <span>{new Date(notif.createdAt).toLocaleDateString('fa-IR')}</span>
                          {notif.link && (
                            <span className="flex items-center gap-0.5 text-primary dark:text-violet-400 font-semibold">
                              مشاهده <ExternalLink className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-10 text-center text-xs text-slate-400">
                      هیچ اعلان یا اطلاعیه جدیدی وجود ندارد.
                    </div>
                  )}
                </div>

                {user && (
                  <div className="border-t border-slate-100 dark:border-slate-800 p-2 text-center bg-slate-50/50 dark:bg-slate-950/30">
                    <Link
                      to="/dashboard"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-bold text-primary hover:underline dark:text-violet-300"
                    >
                      مشاهده تمام وضعیت‌های ثبت‌نام در پنل کاربری ←
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Unified Shopping Cart Link */}
          <Link
            to="/checkout?mode=cart"
            aria-label="سبد خرید"
            title="سبد خرید یکپارچه و پرداخت آنلاین"
            className={cn(
              'relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-all hover:border-slate-400 hover:bg-slate-50 hover:text-primary dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:shadow-none dark:hover:border-slate-700 dark:hover:bg-slate-800',
              cartCount > 0 && 'border-primary/50 bg-primary/5 text-primary'
            )}
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white shadow font-mono tabular-nums">
                {cartCount > 9 ? '+9' : cartCount}
              </span>
            )}
          </Link>

          {/* Dedicated Staff Management Panel Shortcut (prevents nav bar crowding/overlap) */}
          {isStaff && (
            <Button
              asChild
              variant="default"
              className="hidden xl:inline-flex shrink-0 gap-1.5 whitespace-nowrap px-2.5 text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              <Link to={user?.role === 'superadmin' ? '/superadmin' : '/admin'}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {user?.role === 'superadmin' ? 'پنل مدیر کل' : 'پنل ادمین'}
              </Link>
            </Button>
          )}

          {/* User Portal Button (Desktop) */}
          <Button
            asChild
            variant="outline"
            className="hidden max-w-[130px] gap-1.5 whitespace-nowrap px-2.5 text-xs font-bold border-slate-300 dark:border-slate-700 dark:text-slate-200 xl:inline-flex hover:border-primary"
          >
            <Link to={user ? '/dashboard' : '/login'}>
              <UserRound className="h-4 w-4 shrink-0" />
              <span className="truncate">{user ? (user.name ? user.name.split(' ')[0] : 'پنل من') : 'ورود / ثبت‌نام'}</span>
            </Link>
          </Button>

          {/* Full Site Hamburger Menu (accessible on mobile, tablet & desktop) */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                title="منوی کامل سامانه"
                className="h-9 w-9 border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.06)] hover:border-primary hover:bg-slate-50 hover:text-primary dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:border-primary dark:hover:bg-slate-800"
                aria-label="باز کردن منوی کامل سامانه"
              >
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>

            <SheetContent
              side="right"
              className="w-[330px] sm:w-[380px] bg-white text-slate-900 border-slate-200 dark:bg-slate-950 dark:text-slate-100 dark:border-slate-800 p-0 flex flex-col overflow-hidden transition-colors duration-200"
              dir="rtl"
            >
              {/* Drawer Header */}
              <div className="border-b border-slate-200/80 dark:border-slate-800 px-5 pt-5 pb-4">
                <div className="flex items-center gap-3 pl-7">
                  <Logo light={theme === 'dark'} className="h-9 w-[40px]" />
                  <div className="min-w-0">
                    <SheetTitle className="text-right font-extrabold text-lg leading-tight text-navy dark:text-white">
                      بایونوا
                    </SheetTitle>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      آموزش سلامت و توانمندسازی پژوهشی
                    </p>
                  </div>
                </div>
              </div>

              {/* Categorized Scrollable Navigation */}
              <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-5" aria-label="منوی اصلی">
                {/* Featured Primary Paths */}
                <div className="space-y-1.5">
                  <NavLink
                    to="/"
                    end
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-colors',
                        isActive
                          ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-sky-300'
                          : 'text-slate-800 hover:bg-slate-100/80 dark:text-slate-100 dark:hover:bg-slate-900'
                      )
                    }
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <Home className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold">{siteCopy('صفحه اصلی')}</span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        نمای کلی سامانه و تازه‌ها
                      </span>
                    </span>
                  </NavLink>

                  <NavLink
                    to="/patient-education"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-xl bg-emerald-600 px-3.5 py-3 text-white shadow-xs transition-colors hover:bg-emerald-700"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
                      <HeartPulse className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold">{siteCopy('آموزش به بیمار و خانواده')}</span>
                      <span className="block text-[11px] text-emerald-50/90 truncate">
                        راهنماهای رایگان مراقبت و سلامت بالینی
                      </span>
                    </span>
                  </NavLink>
                </div>

                {/* Group 1: Paid Courses, Shop, Subscriptions & Research Services */}
                <div>
                  <p className="px-2 pb-2 text-[11px] font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>خرید، دوره‌ها و خدمات تخصصی</span>
                  </p>
                  <div className="space-y-1">
                    {[
                      {
                        to: '/courses',
                        label: 'دوره‌ها و کارگاه‌ها',
                        hint: 'ثبت‌نام در کارگاه‌ها و دوره‌های تخصصی',
                        Icon: BookOpen
                      },
                      {
                        to: '/departments/shop',
                        label: 'فروشگاه پمفلت و فایل آموزشی',
                        hint: 'خرید کتابچه‌ها، پکیج‌ها و فایل‌های تخصصی',
                        Icon: ShoppingBag
                      },
                      {
                        to: '/departments/exams',
                        label: 'آکادمی و آزمون‌های زمان‌دار',
                        hint: 'اشتراک آزمون‌ها و شبیه‌ساز بالینی',
                        Icon: ClipboardCheck
                      },
                      {
                        to: '/services',
                        label: 'مرکز خدمات علمی و دیجیتال',
                        hint: 'تعرفه‌ها، آمار، ترجمه، طراحی علمی و وب',
                        Icon: Sparkles
                      }
                    ].map(({ to, label, hint, Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                            isActive
                              ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-sky-300'
                              : 'text-slate-800 hover:bg-slate-100/80 dark:text-slate-100 dark:hover:bg-slate-900'
                          )
                        }
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold leading-snug">{siteCopy(label)}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {hint}
                          </span>
                        </span>
                      </NavLink>
                    ))}
                  </div>
                </div>

                {/* Group 2: Reading, Scientific Content & Podcasts */}
                <div className="border-t border-slate-100 dark:border-slate-800/80 pt-4">
                  <p className="px-2 pb-2 text-[11px] font-extrabold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>مطالعه، یادگیری و محتوای علمی</span>
                  </p>
                  <div className="space-y-1">
                    {[
                      {
                        to: '/departments',
                        label: 'دپارتمان‌ها و اطلس سؤال‌ها',
                        hint: 'مرور بانک سؤالات پزشکی و پرستاری',
                        Icon: Layers
                      },
                      {
                        to: '/departments/encyclopedia',
                        label: 'دانشنامه بالینی بایونوا',
                        hint: 'فهرست موضوعی مقاله‌ها و منابع تخصصی',
                        Icon: BookOpen
                      },
                      {
                        to: '/research',
                        label: 'ریسرچ الرت',
                        hint: 'مقالات، خلاصه پژوهش‌ها و تازه‌های علمی',
                        Icon: FileText
                      },
                      {
                        to: '/novanotes',
                        label: 'نوانوت‌ها و جزوات',
                        hint: 'جزوات کاربردی و خلاصه رفرنس‌ها',
                        Icon: BookOpen
                      },
                      {
                        to: '/podcasts',
                        label: 'پادکست‌های علمی',
                        hint: 'اپیزودهای صوتی و گفت‌وگو با متخصصان',
                        Icon: Headphones
                      },
                      {
                        to: '/archives',
                        label: 'آرشیو رویدادها و گالری',
                        hint: 'تصاویر و ویدیوهای سمینارها و کارگاه‌های برگزارشده',
                        Icon: Camera
                      }
                    ].map(({ to, label, hint, Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        end={to === '/departments'}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                            isActive
                              ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-sky-300'
                              : 'text-slate-800 hover:bg-slate-100/80 dark:text-slate-100 dark:hover:bg-slate-900'
                          )
                        }
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold leading-snug">{siteCopy(label)}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {hint}
                          </span>
                        </span>
                      </NavLink>
                    ))}
                  </div>
                </div>

                {/* Group 3: About Us & Contact */}
                <div className="border-t border-slate-100 dark:border-slate-800/80 pt-4">
                  <p className="px-2 pb-2 text-[11px] font-extrabold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    <span>آشنایی با بایونوا و ارتباط</span>
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { to: '/about', label: 'درباره ما', Icon: Users },
                      { to: '/contact', label: 'تماس با ما', Icon: Mail }
                    ].map(({ to, label, Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors',
                            isActive
                              ? 'border-primary/40 bg-primary/10 text-primary dark:bg-primary/20 dark:text-sky-300'
                              : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800'
                          )
                        }
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                        <span className="truncate">{siteCopy(label)}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>

                {/* Group 4: Verification, FAQ & Legal Policies (relocated from Footer bottom bar) */}
                <div className="border-t border-slate-100 dark:border-slate-800/80 pt-4">
                  <p className="px-2 pb-2 text-[11px] font-extrabold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5" />
                    <span>راهنما، استعلام و قوانین</span>
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {helpLinks.map(({ to, label, Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors',
                            isActive
                              ? 'border-primary/40 bg-primary/10 text-primary dark:bg-primary/20 dark:text-sky-300'
                              : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800'
                          )
                        }
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                        <span className="truncate">{siteCopy(label)}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              </nav>

              {/* Drawer Footer: Account & Admin Shortcuts */}
              <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-2.5">
                <Link
                  to={user ? '/dashboard' : '/login'}
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-primary/90"
                >
                  <UserRound className="h-4 w-4" />
                  <span>{user ? `حساب من (${user.name?.split(' ')[0] || 'کاربر'})` : 'ورود / ثبت‌نام'}</span>
                </Link>

                {isStaff && (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      onClick={() => setOpen(false)}
                      to={user?.role === 'superadmin' ? '/superadmin' : '/admin'}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-primary transition-colors"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      <span>{user?.role === 'superadmin' ? 'پنل مدیر کل' : 'پنل ادمین'}</span>
                    </Link>
                    <Link
                      onClick={() => setOpen(false)}
                      to={user?.role === 'superadmin' ? '/superadmin?tab=admin_chat' : '/admin?tab=admin_chat'}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-2 text-xs font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>چت پرسنل</span>
                    </Link>
                  </div>
                )}

                {user && (
                  <Link
                    to="/account"
                    onClick={() => setOpen(false)}
                    className="block text-center text-xs font-semibold text-slate-600 hover:text-primary dark:text-slate-400 dark:hover:text-sky-300 pt-0.5"
                  >
                    تنظیمات حساب و تغییر رمز عبور
                  </Link>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      {searchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal open={searchOpen} onOpenChange={setSearchOpen} />
        </Suspense>
      )}
      <nav aria-label="راهنما و استعلام" className="flex items-center gap-2 border-t border-slate-200/80 px-4 dark:border-slate-800 sm:px-6 xl:hidden">
        <HeaderHelp mobile />
        <NavLink to="/verify-certificate" className="ms-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-primary hover:underline">
          <Award aria-hidden="true" className="h-4 w-4" />
          استعلام گواهی‌نامه
        </NavLink>
      </nav>
    </header>
  )
}
