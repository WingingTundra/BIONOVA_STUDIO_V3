import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Award,
  Banknote,
  BarChart3,
  BellRing,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Command,
  CreditCard,
  ExternalLink,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  HardDrive,
  Headphones,
  History,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  Newspaper,
  Package,
  Radio,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Users,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { canOpenAdminTab, normalizeAdminTab } from '@/lib/adminPermissions'
import {
  findAdminTabMeta,
  getVisibleNavGroups,
  type AdminNavIconKey,
  type AdminTab
} from '@/lib/adminNavigation'

export function AdminNavIcon({
  name,
  className = 'h-4 w-4'
}: {
  name: AdminNavIconKey
  className?: string
}) {
  const icons: Record<AdminNavIconKey, typeof LayoutDashboard> = {
    'layout-dashboard': LayoutDashboard,
    'bar-chart-3': BarChart3,
    briefcase: Briefcase,
    'rotate-ccw': RotateCcw,
    radio: Radio,
    'check-circle': CheckCircle2,
    award: Award,
    star: Star,
    'file-question': FileQuestion,
    'book-open': BookOpen,
    'graduation-cap': GraduationCap,
    'file-text': FileText,
    package: Package,
    headphones: Headphones,
    users: Users,
    'shield-check': ShieldCheck,
    'life-buoy': LifeBuoy,
    'message-square': MessageSquare,
    'credit-card': CreditCard,
    'shopping-bag': ShoppingBag,
    banknote: Banknote,
    'shopping-cart': ShoppingCart,
    'bell-ring': BellRing,
    globe: Globe,
    layers: Layers,
    'share-2': Share2,
    newspaper: Newspaper,
    'hard-drive': HardDrive,
    lock: Lock,
    bot: Bot,
    activity: Activity,
    'file-spreadsheet': FileSpreadsheet,
    mail: Mail,
    history: History
  }
  const Icon = icons[name] || LayoutDashboard
  return <Icon className={className} aria-hidden="true" />
}

interface AdminNavCommonProps {
  user: any
  activeTab: AdminTab | string
  onSelectTab: (tab: AdminTab) => void
  badges?: Partial<Record<AdminTab, number>>
  onOpenCommandPalette?: () => void
}

function formatCount(n: number) {
  return n.toLocaleString('fa-IR')
}

export function AdminSidebar({
  user,
  activeTab,
  onSelectTab,
  badges = {},
  onOpenCommandPalette
}: AdminNavCommonProps) {
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const searchInputRef = useRef<HTMLInputElement>(null)

  const normalizedTab = normalizeAdminTab(activeTab).tab as AdminTab
  const activeMeta = useMemo(() => findAdminTabMeta(normalizedTab), [normalizedTab])
  const groups = useMemo(() => getVisibleNavGroups(user, search), [user, search])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (activeMeta?.group.id) {
      setCollapsed((prev) => (prev[activeMeta.group.id] ? { ...prev, [activeMeta.group.id]: false } : prev))
    }
  }, [activeMeta?.group.id])

  const toggleGroup = (groupId: string) => {
    setCollapsed((prev) => ({ ...prev, [groupId]: !prev[groupId] }))
  }

  return (
    <aside
      aria-label="ناوبری پنل مدیریت"
      className="hidden lg:flex lg:flex-col h-fit sticky top-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Search Header & Command Palette Trigger */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="فیلتر بخش‌ها (Alt+K)..."
            aria-label="جستجوی سریع بخش‌های پنل مدیریت"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-8 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="پاک کردن جستجو"
              className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:border-primary/40 hover:text-primary transition-colors"
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <Command className="h-3.5 w-3.5" aria-hidden="true" />
              جستجوی سراسری (کاربر، سفارش، تیکت)
            </span>
            <kbd className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
              Ctrl+K
            </kbd>
          </button>
        )}
      </div>

      {/* Scrollable Navigation Groups */}
      <nav
        aria-label="دسته‌بندی‌های مدیریت"
        className="max-h-[calc(100vh-15.5rem)] overflow-y-auto p-2.5 space-y-3"
      >
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p>بخشی مطابق با «{search}» یافت نشد.</p>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-primary font-semibold hover:underline"
            >
              نمایش همه بخش‌ها
            </button>
          </div>
        ) : (
          groups.map((group, groupIndex) => {
            const isSearching = search.trim().length > 0
            const isExpanded = isSearching || !collapsed[group.id]
            const groupBadgeTotal = group.items.reduce((sum, item) => sum + (badges[item.id] || 0), 0)
            const isSuper = Boolean(group.isSuperadminGroup)

            return (
              <div
                key={group.id}
                className={
                  isSuper
                    ? 'pt-3 mt-3 border-t-2 border-amber-500/30 dark:border-amber-500/25 rounded-lg bg-amber-50/40 dark:bg-amber-950/15 p-1.5'
                    : groupIndex > 0
                      ? 'pt-3 border-t border-slate-100 dark:border-slate-800/80'
                      : ''
                }
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isExpanded}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-right text-[11px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors ${
                    isSuper
                      ? 'text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-200'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    {isSuper && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />}
                    <span className="truncate">{group.title}</span>
                    {isSuper && (
                      <span className="rounded px-1.5 py-0.5 text-[9px] font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                        Superadmin
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {!isExpanded && groupBadgeTotal > 0 && (
                      <span className="text-[11px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                        {formatCount(groupBadgeTotal)}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        isExpanded ? 'rotate-0' : 'rotate-90'
                      }`}
                    />
                  </span>
                </button>

                {isExpanded && (
                  <ul className="mt-1 space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = normalizedTab === item.id
                      const count = badges[item.id] || 0
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => onSelectTab(item.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex w-full min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                              isActive
                                ? 'bg-navy text-white font-bold dark:bg-primary dark:text-white'
                                : 'text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <AdminNavIcon
                                name={item.icon}
                                className={`h-4 w-4 shrink-0 ${
                                  isActive
                                    ? 'text-white'
                                    : isSuper
                                      ? 'text-amber-600/80 dark:text-amber-400/80'
                                      : 'text-slate-400 dark:text-slate-500'
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {count > 0 && (
                              <span
                                className={`shrink-0 text-[11px] font-bold tabular-nums ${
                                  isActive
                                    ? 'text-white/90'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                                aria-label={`${formatCount(count)} مورد در انتظار`}
                              >
                                {formatCount(count)}
                              </span>
                            )}
                          </button>
                        </li>
                      )
                    })}

                    {(group.routeLinks || []).map((link) => (
                      <li key={link.id}>
                        <Link
                          to={link.to}
                          className="flex w-full min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <AdminNavIcon
                              name={link.icon}
                              className="h-4 w-4 shrink-0 text-amber-600/80 dark:text-amber-400/80"
                            />
                            <span className="truncate">{link.label}</span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })
        )}
      </nav>
    </aside>
  )
}

export function AdminMobileNav({
  user,
  activeTab,
  onSelectTab,
  badges = {},
  onOpenCommandPalette
}: AdminNavCommonProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  const normalizedTab = normalizeAdminTab(activeTab).tab as AdminTab
  const activeMeta = useMemo(() => findAdminTabMeta(normalizedTab), [normalizedTab])
  const groups = useMemo(() => getVisibleNavGroups(user, search), [user, search])
  const totalPending = Object.values(badges).reduce((sum, v) => sum + (v || 0), 0)

  const handleSelect = (tabId: AdminTab) => {
    onSelectTab(tabId)
    setOpen(false)
    setSearch('')
  }

  return (
    <div className="lg:hidden mb-5">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-navy dark:text-white">
            <AdminNavIcon name={activeMeta?.item.icon || 'layout-dashboard'} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {activeMeta?.group.title || 'پیشخوان'}
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {activeMeta?.item.label || 'نمای کلی و اقدامات'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenCommandPalette && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenCommandPalette}
              aria-label="جستجوی سراسری"
              className="min-h-[44px] px-3 rounded-lg"
            >
              <Search className="h-4 w-4" />
            </Button>
          )}
          <Sheet
            open={open}
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen)
              if (!nextOpen) setSearch('')
            }}
          >
            <SheetTrigger asChild>
              <Button
                type="button"
                size="sm"
                className="min-h-[44px] px-4 gap-2 rounded-lg bg-navy text-white hover:bg-navy/90 dark:bg-primary dark:hover:bg-primary/90 text-xs font-bold shrink-0 whitespace-nowrap"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
                <span>فهرست بخش‌ها</span>
                {totalPending > 0 && (
                  <span className="text-[11px] font-bold tabular-nums opacity-90">
                    ({formatCount(totalPending)})
                  </span>
                )}
              </Button>
            </SheetTrigger>

            <SheetContent
              side="right"
              dir="rtl"
              className="w-[90vw] max-w-sm p-0 flex flex-col bg-white dark:bg-slate-950"
            >
              <SheetHeader className="text-right px-5 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 pe-14">
                <SheetTitle className="text-base font-extrabold text-slate-900 dark:text-white">
                  منوی پنل مدیریت
                </SheetTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {user?.name} · {user?.role === 'superadmin' ? 'مدیر کل' : 'ادمین'}
                </p>
              </SheetHeader>

              {/* Mobile Drawer Quick Search */}
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="جستجوی بخش یا ابزار اداری..."
                    aria-label="جستجوی بخش اداری"
                    className="h-11 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 ps-10 pe-9 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="پاک کردن جستجو"
                      className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Mobile Drawer Scrollable Categories */}
              <nav
                aria-label="دسته‌بندی بخش‌های پنل مدیریت موبایل"
                className="flex-1 overflow-y-auto px-4 py-4 space-y-5"
              >
                {groups.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 space-y-3">
                    <p>موردی برای «{search}» پیدا نشد.</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => setSearch('')}>
                      نمایش همه بخش‌ها
                    </Button>
                  </div>
                ) : (
                  groups.map((group) => (
                    <div
                      key={group.id}
                      className={`space-y-1.5 ${
                        group.isSuperadminGroup
                          ? 'pt-3 border-t-2 border-amber-500/30 rounded-xl bg-amber-50/40 dark:bg-amber-950/15 p-2'
                          : ''
                      }`}
                    >
                      <h3
                        className={`px-2 text-xs font-bold flex items-center gap-1.5 ${
                          group.isSuperadminGroup
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {group.isSuperadminGroup && <ShieldCheck className="h-3.5 w-3.5" />}
                        <span>{group.title}</span>
                      </h3>
                      <ul className="space-y-1">
                        {group.items.map((item) => {
                          const isActive = normalizedTab === item.id
                          const count = badges[item.id] || 0
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => handleSelect(item.id)}
                                aria-current={isActive ? 'page' : undefined}
                                className={`flex w-full min-h-[46px] items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-right text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                  isActive
                                    ? 'bg-navy text-white font-bold dark:bg-primary'
                                    : 'text-slate-800 dark:text-slate-200 font-medium hover:bg-slate-100 dark:hover:bg-slate-800/80'
                                }`}
                              >
                                <span className="flex items-center gap-3 min-w-0">
                                  <AdminNavIcon
                                    name={item.icon}
                                    className={`h-4 w-4 shrink-0 ${
                                      isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                                    }`}
                                  />
                                  <span className="truncate">{item.label}</span>
                                </span>
                                {count > 0 && (
                                  <span
                                    className={`shrink-0 text-xs font-bold tabular-nums ${
                                      isActive ? 'text-white/90' : 'text-amber-700 dark:text-amber-400'
                                    }`}
                                  >
                                    {formatCount(count)}
                                  </span>
                                )}
                              </button>
                            </li>
                          )
                        })}

                        {(group.routeLinks || []).map((link) => (
                          <li key={link.id}>
                            <Link
                              to={link.to}
                              onClick={() => setOpen(false)}
                              className="flex w-full min-h-[46px] items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-right text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <AdminNavIcon
                                  name={link.icon}
                                  className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                                />
                                <span className="truncate">{link.label}</span>
                              </span>
                              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </nav>

              {/* Drawer Footer Links */}
              <div className="border-t border-slate-200 dark:border-slate-800 px-4 py-3 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between gap-2 text-xs">
                <Link
                  to="/dashboard"
                  onClick={() => setOpen(false)}
                  className="font-semibold text-slate-700 dark:text-slate-300 hover:text-primary py-1.5"
                >
                  پنل کاربری من
                </Link>
                {canOpenAdminTab(user, 'admin_chat') && (
                  <Link
                    to="/admin/chat"
                    onClick={() => setOpen(false)}
                    className="font-semibold text-primary hover:underline py-1.5"
                  >
                    صفحه کامل گفت‌وگو
                  </Link>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </div>
  )
}
