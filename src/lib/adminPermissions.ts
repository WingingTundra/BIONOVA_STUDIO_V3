export const ADMIN_SCOPES = {
  content: 'محتوا و منابع آموزشی',
  events: 'دوره‌ها، رویدادها و مدارک',
  support: 'تیکت‌ها و پیام‌های تماس',
  messaging: 'پیامک، اعلان و گفت‌وگوی پرسنل',
  finance: 'حسابداری، رسیدها و سفارش‌ها',
  analytics: 'آمار، تحلیل و گزارش‌ها',
} as const

export type AdminScope = keyof typeof ADMIN_SCOPES

export interface AdminRolePreset {
  id: string
  label: string
  description: string
  scopes: AdminScope[]
}

export const ADMIN_ROLE_PRESETS: AdminRolePreset[] = [
  {
    id: 'events_edu',
    label: 'مدیر رویدادها و آموزش',
    description: 'مدیریت کارگاه‌ها، حضور و غیاب، گواهی‌نامه‌ها و فایل جلسات',
    scopes: ['events'],
  },
  {
    id: 'finance_sales',
    label: 'مدیر مالی و فروش',
    description: 'بررسی فیش‌ها، درگاه آنلاین، سفارش‌ها، حسابداری و تخفیف‌ها',
    scopes: ['finance', 'analytics'],
  },
  {
    id: 'support_comm',
    label: 'پشتیبان و ارتباطات',
    description: 'پاسخ‌گویی تیکت‌ها، صندوق تماس، پیامک، اعلان‌ها و چت پرسنل',
    scopes: ['support', 'messaging'],
  },
  {
    id: 'content_qbank',
    label: 'ویراستار محتوا و بانک سؤال',
    description: 'بانک سؤال، رشته‌ها، منابع آموزشی، نوانوت‌ها، پادکست و مقالات',
    scopes: ['content'],
  },
  {
    id: 'analyst_observer',
    label: 'تحلیل‌گر و ناظر عملکرد',
    description: 'دسترسی به آمار پیشرفته، قیف فروش، لاگ خطاها و خروجی گزارش‌ها',
    scopes: ['analytics'],
  },
]

export const DEFAULT_ADMIN_SCOPES: AdminScope[] = ['events', 'support']
const LEGACY_FALLBACK_SCOPES: AdminScope[] = ['support']

export function adminScopes(user: any): AdminScope[] {
  if (!user || user.disabled) return []
  if (user.role === 'superadmin') return Object.keys(ADMIN_SCOPES) as AdminScope[]
  if (user.role !== 'admin') return []
  return Array.isArray(user.adminPermissions)
    ? user.adminPermissions.filter((s: string) => Object.hasOwn(ADMIN_SCOPES, s))
    : LEGACY_FALLBACK_SCOPES
}

export const canAdmin = (user: any, scope: AdminScope) => adminScopes(user).includes(scope)

export const LEGACY_TAB_ALIASES: Record<string, { tab: string; subtab?: string }> = {
  courses: { tab: 'events_mgmt', subtab: 'create' },
  session_files: { tab: 'events_mgmt', subtab: 'files' },
  recordings: { tab: 'events_mgmt', subtab: 'recordings' },
  archives: { tab: 'events_mgmt', subtab: 'archives' },
  event_questions: { tab: 'events_mgmt', subtab: 'questions' },
  site: { tab: 'site_cms', subtab: 'brand' },
  about: { tab: 'site_cms', subtab: 'team' },
  staff: { tab: 'users_mgmt' },
}

export function normalizeAdminTab(rawTab: string | null | undefined): { tab: string; subtab?: string } {
  const cleaned = String(rawTab || 'overview').trim() || 'overview'
  return LEGACY_TAB_ALIASES[cleaned] || { tab: cleaned }
}

const tabs: Record<string, AdminScope | 'owner' | 'any'> = {
  // Overview & Operations
  overview: 'any',
  analytics: 'analytics',
  audit_logs: 'any',
  exports: 'any',
  services_center: 'any',
  recycle_bin: 'any',
  permissions_matrix: 'any',

  // Superadmin-only System & Website Core
  users_mgmt: 'owner',
  staff: 'owner',
  security: 'owner',
  integrations: 'owner',
  storage: 'owner',
  bot: 'owner',
  site_cms: 'owner',
  site: 'owner',
  about: 'owner',

  // Finance
  financial: 'finance',
  payments: 'finance',
  orders: 'finance',
  abandoned: 'finance',

  // Support & Messaging
  tickets: 'support',
  sms_messaging: 'messaging',
  admin_chat: 'messaging',

  // Events & Certificates (including unified Event Studio & legacy subtab aliases)
  events_mgmt: 'events',
  attendance: 'events',
  certificates: 'events',
  courses: 'events',
  session_files: 'events',
  recordings: 'events',
  archives: 'events',
  event_questions: 'events',

  // Content & Academic Knowledge Base
  reviews: 'content',
  resources_mgmt: 'content',
  dept_questions: 'content',
  specialized_majors: 'content',
  departments: 'content',
  products: 'content',
  notes: 'content',
  podcasts: 'content',
  media: 'content',
  social: 'content',
}

export function canOpenAdminTab(user: any, rawTab: string) {
  if (!user || user.disabled || !['admin', 'superadmin'].includes(user.role)) return false
  const { tab } = normalizeAdminTab(rawTab)
  if (tab === 'exports') {
    return user.role === 'superadmin' || adminScopes(user).length > 0
  }
  const scope = tabs[tab]
  if (!scope) return user.role === 'superadmin'
  if (scope === 'owner') return user.role === 'superadmin'
  if (scope === 'any') return true
  return canAdmin(user, scope)
}

// Shared by the server and interface. Unknown administrative routes stay owner-only.
export function routeScope(rawRoute: string): AdminScope | 'owner' | 'any' {
  const route = String(rawRoute || '').split('?')[0].replace(/\/+$/, '').toLowerCase() || '/'
  if (
    /^\/api\/admin\/(overview|command-center|platform-stats|audit-logs|presence|permissions-matrix|recycle-bin|services-center|exports|search|customers|canned-replies)(?:\/|$)/.test(
      route
    )
  ) {
    return 'any'
  }
  if (route.startsWith('/api/admin/records/')) return 'any'
  if (/^\/api\/admin\/(security|staff|users|demo|records|integrations|policies|tax|bulk\/users)(?:\/|$)/.test(route)) {
    return 'owner'
  }
  if (/^\/api\/admin\/products\/[^/]+\/fulfillment$/.test(route)) return 'owner'
  if (
    /^\/api\/admin\/(product-orders|abandoned-checkouts|expenses|ledger|financial-stats|financial|finance|bulk\/orders)(?:\/|$)/.test(
      route
    )
  ) {
    return 'finance'
  }
  if (/^\/api\/admin\/(tickets|contact|bulk\/tickets)(?:\/|$)/.test(route)) return 'support'
  if (/^\/api\/admin\/(messages|member-notifications|chat|exports\/messaging)(?:\/|$)/.test(route)) {
    return 'messaging'
  }
  if (/^\/api\/admin\/(events|attendance-v5|attendance|certificates|courses|archives)(?:\/|$)/.test(route)) {
    return 'events'
  }
  if (
    /^\/api\/admin\/(questions|question-taxonomy|departments|products|notes|podcasts|resources|social|reviews|bulk\/reviews|exports\/content)(?:\/|$)/.test(
      route
    )
  ) {
    return 'content'
  }
  if (/^\/api\/admin\/(client-errors|system-logs|analytics)(?:\/|$)/.test(route)) return 'analytics'
  return 'owner'
}

export function adminRequestDenied(user: any, rawRoute: string, method: string) {
  if (user?.role !== 'admin') return false
  const route = String(rawRoute || '').split('?')[0].replace(/\/+$/, '').toLowerCase() || '/'
  const writing = !['GET', 'HEAD', 'OPTIONS'].includes(String(method || 'GET').toUpperCase())

  if (route === '/api/admin/platform-stats' || route === '/api/admin/analytics') {
    return !canAdmin(user, 'analytics') && !canAdmin(user, 'finance')
  }
  if (route === '/api/admin/exports/content') {
    return !canAdmin(user, 'content')
  }
  if (route === '/api/admin/exports/messaging') {
    return !canAdmin(user, 'messaging')
  }
  if (route.startsWith('/api/admin/customers/')) {
    return !adminScopes(user).some((s) => ['support', 'finance', 'events'].includes(s))
  }
  if (route.startsWith('/api/admin/')) {
    const scope = routeScope(route)
    return scope === 'owner' || (scope !== 'any' && !canAdmin(user, scope))
  }
  if (route.startsWith('/api/uploads')) {
    return !adminScopes(user).some((s) => ['content', 'events', 'support', 'finance', 'messaging'].includes(s))
  }
  if (route === '/api/company/bank-details' && writing) return true
  if (
    (route === '/api/orders' && method === 'GET') ||
    /^\/api\/orders\/[^/]+\/(verify-receipt|status)$/.test(route)
  ) {
    return !canAdmin(user, 'finance')
  }
  // /api/tickets/:id ownership/support scope check is enforced with DB record lookup in server.ts.
  if (route === '/api/notifications' && writing) return !canAdmin(user, 'messaging')
  if (route.startsWith('/api/bot/leads') && !(route === '/api/bot/leads' && method === 'POST')) return true
  if (writing) {
    if (route.startsWith('/api/research/articles')) return !canAdmin(user, 'content')
    if (route.startsWith('/api/discounts') && route !== '/api/discounts/validate') {
      return !canAdmin(user, 'events') && !canAdmin(user, 'finance')
    }
    if (route.startsWith('/api/site/') || route.startsWith('/api/cms/team')) return true
    if (/^\/api\/cms\/(courses|discounts)(?:\/|$)/.test(route)) return !canAdmin(user, 'events')
    if (/^\/api\/(cms|resources|social-links|reviews)(?:\/|$)/.test(route) && route !== '/api/reviews') {
      return !canAdmin(user, 'content')
    }
  }
  return false
}
