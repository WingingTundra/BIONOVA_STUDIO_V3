export interface BreadcrumbCrumb {
  label: string
  to?: string
}

export interface BreadcrumbLookup {
  courses?: Array<{ id?: string; title?: string }>
  departments?: Array<{ id?: string; slug?: string; title?: string; name?: string }>
  articles?: Array<{ id?: string; title?: string }>
  resources?: Array<{ id?: string; slug?: string; title?: string }>
  tabLabels?: Record<string, string>
  customTitle?: string | null
}

const DEFAULT_ADMIN_TAB_LABELS: Record<string, string> = {
  overview: 'نمای کلی و اقدامات',
  analytics: 'آمار پیشرفته و قیف فروش',
  audit_logs: 'گزارش ممیزی و فعالیت مدیران',
  exports: 'مرکز خروجی اکسل',
  recycle_bin: 'بازیابی حذف‌شده‌ها',
  events_mgmt: 'استودیو رویدادها و دوره‌ها',
  attendance: 'حضور و غیاب و ارزیابی',
  certificates: 'گواهی‌نامه‌ها و مدارک',
  reviews: 'نظرات و بازخوردها',
  services_center: 'مرکز خدمات و نظارت محتوا',
  dept_questions: 'بانک سؤال و آزمون‌ها',
  specialized_majors: 'رشته‌های تخصصی و عناوین',
  departments: 'دپارتمان‌های علمی',
  resources_mgmt: 'منابع آموزشی و آموزش بیمار',
  notes: 'نوانوت‌ها و جزوات',
  products: 'فروشگاه فایل‌های آموزشی',
  podcasts: 'پادکست‌ها و فایل صوتی',
  media: 'ریسرچ الرت و مقالات',
  social: 'شبکه‌های اجتماعی',
  payments: 'پرداخت‌ها و فیش‌ها',
  orders: 'سفارش‌ها و کدهای تخفیف',
  financial: 'حسابداری و مالی',
  abandoned: 'سبدهای رهاشده',
  users_mgmt: 'کاربران، ادمین‌ها و امنیت',
  tickets: 'تیکت‌ها و پیام‌های تماس',
  sms_messaging: 'پیامک و اعلان‌ها',
  admin_chat: 'گفت‌وگوی پرسنل',
  permissions_matrix: 'ماتریس دسترسی‌ها',
  site_cms: 'محتوای سایت و تیم',
  integrations: 'درگاه پرداخت، SMS و ایمیل',
  security: 'سرور، نگهداری و نشست‌ها',
  storage: 'ذخیره‌سازی و بکاپ',
  bot: 'ربات تلگرام و API',
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function resolveBreadcrumbs(
  pathname: string,
  search = '',
  lookup: BreadcrumbLookup = {}
): BreadcrumbCrumb[] {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/'
  if (cleanPath === '/') return []

  const segments = cleanPath.split('/').filter(Boolean).map(safeDecode)
  const params = new URLSearchParams(search.startsWith('?') ? search : search ? `?${search}` : '')
  const tabLabels = lookup.tabLabels || DEFAULT_ADMIN_TAB_LABELS
  const customTitle = lookup.customTitle?.trim() || ''

  const findDepartmentTitle = (slugOrId: string) => {
    const found = (lookup.departments || []).find(
      (d) => String(d.slug || '') === slugOrId || String(d.id || '') === slugOrId
    )
    if (found?.title || found?.name) return found.title || found.name || slugOrId
    if (slugOrId === 'nursing') return 'دپارتمان پرستاری'
    if (slugOrId === 'medicine') return 'دپارتمان پزشکی'
    return slugOrId
  }

  const findCourseTitle = (id: string) => {
    const found = (lookup.courses || []).find((c) => String(c.id || '') === id)
    return found?.title?.trim() || customTitle || 'جزئیات دوره و رویداد'
  }

  const findArticleTitle = (id: string) => {
    const found = (lookup.articles || []).find((a) => String(a.id || '') === id)
    return found?.title?.trim() || customTitle || 'متن کامل مقاله علمی'
  }

  const findResourceTitle = (slugOrId: string, fallback: string) => {
    const found = (lookup.resources || []).find(
      (r) => String(r.slug || '') === slugOrId || String(r.id || '') === slugOrId
    )
    return found?.title?.trim() || customTitle || fallback
  }

  const home: BreadcrumbCrumb = { label: 'خانه', to: '/' }

  const [first, second, third, fourth] = segments

  // Branch A: Patient Education
  if (first === 'patient-education') {
    if (!second) return [home, { label: 'آموزش به بیمار و خانواده' }]
    return [
      home,
      { label: 'آموزش به بیمار و خانواده', to: '/patient-education' },
      { label: findResourceTitle(second, 'راهنمای مراقبت و سلامت') },
    ]
  }

  // Branch B: Departments, Question Bank, Shop, Exams
  if (first === 'departments') {
    const root: BreadcrumbCrumb = { label: 'دپارتمان‌های بالینی', to: '/departments' }
    if (!second) return [home, { label: 'دپارتمان‌های بالینی' }]
    if (second === 'encyclopedia') return [home, root, { label: 'دانشنامه بالینی بایونوا' }]
    if (second === 'shop') return [home, root, { label: 'فروشگاه پمفلت و فایل آموزشی' }]
    if (second === 'exams' || second === 'learn') {
      return [home, root, { label: 'آکادمی و آزمون‌های تخصصی' }]
    }
    if (second === 'atlas') return [home, root, { label: 'اطلس سؤالات' }]
    if (second === 'questions') return [home, root, { label: 'بانک سؤالات تخصصی' }]
    if (second === 'subscriptions') return [home, root, { label: 'اشتراک بانک سؤال' }]
    if (second === 'timed-exam') {
      return [
        home,
        root,
        { label: 'آکادمی و آزمون‌های تخصصی', to: '/departments/exams' },
        { label: 'آزمون زمان‌دار' },
      ]
    }

    const deptLabel = findDepartmentTitle(second)
    const deptCrumb: BreadcrumbCrumb = { label: deptLabel, to: `/departments/${encodeURIComponent(second)}` }
    if (!third) return [home, root, { label: deptLabel }]
    if (third === 'questions') return [home, root, deptCrumb, { label: 'بانک سؤالات' }]
    if (third === 'exams') {
      return [home, root, deptCrumb, { label: customTitle || 'آزمون تخصصی' }]
    }
    if (third === 'resources' && fourth) {
      return [home, root, deptCrumb, { label: findResourceTitle(fourth, 'منبع آموزشی') }]
    }
    return [home, root, deptCrumb, { label: customTitle || third }]
  }

  if (first === 'training') {
    return [home, { label: 'دپارتمان‌های بالینی' }]
  }

  // Branch C: Research Education Hub, Courses, Research, Podcasts, NovaNotes, Archives
  if (first === 'research-education') {
    return [home, { label: 'مرکز آموزش و خدمات پژوهش' }]
  }

  const researchRoot: BreadcrumbCrumb = {
    label: 'مرکز آموزش و پژوهش',
    to: '/research-education',
  }

  if (first === 'courses' || first === 'events') {
    if (!second) return [home, researchRoot, { label: 'دوره‌ها و کارگاه‌ها' }]
    return [
      home,
      researchRoot,
      { label: 'دوره‌ها و کارگاه‌ها', to: '/courses' },
      { label: findCourseTitle(second) },
    ]
  }

  if (first === 'research') {
    if (!second) return [home, researchRoot, { label: 'ریسرچ الرت' }]
    return [
      home,
      researchRoot,
      { label: 'ریسرچ الرت', to: '/research' },
      { label: findArticleTitle(second) },
    ]
  }

  if (first === 'podcasts') {
    return [home, researchRoot, { label: 'پادکست‌های علمی' }]
  }

  if (first === 'novanotes') {
    return [home, researchRoot, { label: 'نوانوت‌ها و جزوات' }]
  }

  if (first === 'archives') {
    if (!second) return [home, researchRoot, { label: 'آرشیو رویدادها و گالری' }]
    return [
      home,
      researchRoot,
      { label: 'آرشیو رویدادها و گالری', to: '/archives' },
      { label: customTitle || 'آلبوم رویداد' },
    ]
  }

  // Scientific & Digital Services Center
  if (first === 'services') {
    const srvRoot: BreadcrumbCrumb = { label: 'مرکز خدمات علمی و دیجیتال', to: '/services' }
    if (!second) return [home, researchRoot, { label: 'مرکز خدمات علمی و دیجیتال' }]
    if (second === 'request') {
      return [home, researchRoot, srvRoot, { label: customTitle || 'ثبت درخواست خدمت' }]
    }
    if (second === 'track') {
      return [
        home,
        researchRoot,
        srvRoot,
        { label: third ? `پیگیری درخواست (${third})` : 'پیگیری درخواست‌ها' },
      ]
    }
    return [home, researchRoot, srvRoot, { label: customTitle || 'جزئیات خدمت' }]
  }

  if (first === 'service-order') {
    return [
      home,
      { label: 'مرکز خدمات علمی و دیجیتال', to: '/services' },
      { label: customTitle || 'ثبت سفارش خدمت' },
    ]
  }

  // Checkout & Payment Gateway
  if (first === 'checkout') {
    const cartRoot: BreadcrumbCrumb = { label: 'سبد خرید و پرداخت', to: '/checkout?mode=cart' }
    if (!second) return [home, { label: 'سبد خرید و پرداخت' }]
    if (second === 'sandbox') return [home, cartRoot, { label: 'درگاه آزمایشی پرداخت' }]
    if (second === 'callback') return [home, cartRoot, { label: 'نتیجه تراکنش' }]
    return [
      home,
      { label: 'دوره‌ها و کارگاه‌ها', to: '/courses' },
      { label: findCourseTitle(second), to: `/courses/${encodeURIComponent(second)}` },
      { label: 'تکمیل ثبت‌نام و پرداخت' },
    ]
  }

  // User Dashboard & Account
  if (first === 'dashboard') {
    return [home, { label: 'پنل کاربری من' }]
  }
  if (first === 'account') {
    return [home, { label: 'پنل کاربری من', to: '/dashboard' }, { label: 'تنظیمات حساب و رمز عبور' }]
  }

  // Administration Routes
  if (first === 'admin' || first === 'superadmin') {
    const baseLabel = first === 'superadmin' ? 'پنل مدیر کل' : 'پنل مدیریت'
    const baseTo = first === 'superadmin' ? '/superadmin' : '/admin'

    if (second === 'questions') {
      return [home, { label: baseLabel, to: baseTo }, { label: 'مدیریت بانک سؤال' }]
    }
    if (second === 'chat') {
      return [home, { label: baseLabel, to: baseTo }, { label: 'گفت‌وگوی پرسنل' }]
    }
    if (second === 'operations') {
      return [home, { label: baseLabel, to: baseTo }, { label: 'عملیات و حضور و غیاب' }]
    }

    const activeTab = params.get('tab') || ''
    if (activeTab && activeTab !== 'overview') {
      const tabLabel = tabLabels[activeTab] || customTitle || activeTab
      return [home, { label: baseLabel, to: baseTo }, { label: tabLabel }]
    }
    return [home, { label: baseLabel }]
  }

  if (first === 'attendance') {
    return [home, { label: 'ثبت حضور و غیاب کارگاه' }]
  }

  // Institutional, Verification & Auth Pages
  if (first === 'verify-certificate') {
    if (!second) return [home, { label: 'استعلام اصالت گواهی‌نامه' }]
    return [
      home,
      { label: 'استعلام اصالت گواهی‌نامه', to: '/verify-certificate' },
      { label: `استعلام شناسه ${second}` },
    ]
  }
  if (first === 'about') return [home, { label: 'درباره بایونوا' }]
  if (first === 'contact') return [home, { label: 'تماس و پشتیبانی' }]
  if (first === 'faq') return [home, { label: 'پرسش‌های متداول' }]
  if (first === 'terms') return [home, { label: 'قوانین و مقررات' }]
  if (first === 'privacy') return [home, { label: 'حریم خصوصی' }]
  if (first === 'login') return [home, { label: 'ورود به سامانه' }]
  if (first === 'register') return [home, { label: 'ثبت‌نام در سامانه' }]
  if (first === 'forgot-password') {
    return [home, { label: 'ورود به سامانه', to: '/login' }, { label: 'بازیابی رمز عبور' }]
  }

  // Error pages
  if (first === '403') return [home, { label: 'دسترسی غیرمجاز' }]
  if (first === '500' || first === 'error') return [home, { label: 'خطای سرور' }]
  if (first === '503') return [home, { label: 'به‌روزرسانی سامانه' }]

  return [home, { label: customTitle || 'صفحه یافت نشد' }]
}
