import { canOpenAdminTab, normalizeAdminTab } from './adminPermissions.ts'

export type AdminTab =
  | 'overview'
  | 'analytics'
  | 'audit_logs'
  | 'exports'
  | 'recycle_bin'
  | 'events_mgmt'
  | 'attendance'
  | 'certificates'
  | 'reviews'
  | 'services_center'
  | 'dept_questions'
  | 'specialized_majors'
  | 'departments'
  | 'resources_mgmt'
  | 'notes'
  | 'products'
  | 'podcasts'
  | 'media'
  | 'social'
  | 'payments'
  | 'orders'
  | 'financial'
  | 'abandoned'
  | 'users_mgmt'
  | 'tickets'
  | 'sms_messaging'
  | 'admin_chat'
  | 'permissions_matrix'
  | 'site_cms'
  | 'integrations'
  | 'security'
  | 'storage'
  | 'bot'

export type AdminNavIconKey =
  | 'layout-dashboard'
  | 'bar-chart-3'
  | 'briefcase'
  | 'rotate-ccw'
  | 'radio'
  | 'check-circle'
  | 'award'
  | 'star'
  | 'file-question'
  | 'book-open'
  | 'graduation-cap'
  | 'file-text'
  | 'package'
  | 'headphones'
  | 'users'
  | 'shield-check'
  | 'life-buoy'
  | 'message-square'
  | 'credit-card'
  | 'shopping-bag'
  | 'banknote'
  | 'shopping-cart'
  | 'bell-ring'
  | 'globe'
  | 'layers'
  | 'share-2'
  | 'newspaper'
  | 'hard-drive'
  | 'lock'
  | 'bot'
  | 'activity'
  | 'file-spreadsheet'
  | 'mail'
  | 'history'

export interface AdminNavItem {
  id: AdminTab
  label: string
  description: string
  icon: AdminNavIconKey
  keywords?: string[]
}

export interface AdminNavRouteLink {
  id: string
  to: string
  label: string
  description: string
  icon: AdminNavIconKey
  keywords?: string[]
  requiresSuperAdmin?: boolean
}

export interface AdminNavGroup {
  id: string
  title: string
  shortTitle: string
  isSuperadminGroup?: boolean
  items: AdminNavItem[]
  routeLinks?: AdminNavRouteLink[]
}

export interface AdminQuickAction {
  id: string
  tab: AdminTab
  label: string
  description: string
  icon: AdminNavIconKey
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    title: 'پیشخوان و تحلیل',
    shortTitle: 'پیشخوان',
    items: [
      {
        id: 'overview',
        label: 'نمای کلی و اقدامات',
        description: 'وضعیت کلی، صف بررسی‌ها، رویدادهای پیش‌رو و دسترسی سریع',
        icon: 'layout-dashboard',
        keywords: ['داشبورد', 'خلاصه', 'نمای کلی', 'overview', 'صف کار']
      },
      {
        id: 'analytics',
        label: 'آمار پیشرفته و تحلیل قیف فروش',
        description: 'روند درآمد روزانه، قیف تبدیل سفارش، اثربخشی تخفیف، بانک سؤال و SLA خدمات',
        icon: 'bar-chart-3',
        keywords: ['آمار', 'تحلیل', 'نمودار', 'قیف', 'درآمد', 'نرخ تبدیل', 'analytics', 'sla']
      },
      {
        id: 'audit_logs',
        label: 'گزارش ممیزی و فعالیت مدیران',
        description: 'فهرست کامل اقدامات اخیر مدیران، کاربر، زمان، نوع عملیات و منبع هدف',
        icon: 'history',
        keywords: ['audit', 'logs', 'ممیزی', 'گزارش فعالیت', 'لاگ', 'تاریخچه', 'اقدامات']
      },
      {
        id: 'exports',
        label: 'مرکز خروجی اکسل و گزارش‌ها',
        description: 'دانلود اکسل چندشیت رویدادها، اعضا، سفارش‌ها، محتوا و پشتیبانی',
        icon: 'file-spreadsheet',
        keywords: ['اکسل', 'excel', 'xls', 'csv', 'گزارش', 'خروجی', 'دانلود']
      },
      {
        id: 'recycle_bin',
        label: 'بازیابی حذف‌شده‌ها',
        description: 'مشاهده و بازگردانی موارد حذف‌شده در حوزه دسترسی شما',
        icon: 'rotate-ccw',
        keywords: ['سطل بازیافت', 'حذف', 'بازگردانی', 'recycle']
      }
    ]
  },
  {
    id: 'events',
    title: 'رویدادها و خدمات',
    shortTitle: 'رویدادها',
    items: [
      {
        id: 'events_mgmt',
        label: 'استودیو رویدادها و دوره‌ها',
        description: 'مدیریت یکپارچه جلسات، ایجاد دوره، فایل‌ها، ویدیوهای ضبط‌شده، گالری و پرسش‌های زنده',
        icon: 'radio',
        keywords: [
          'دوره',
          'ایجاد دوره',
          'سیلابس',
          'وبینار',
          'کارگاه',
          'جلسه',
          'فایل جلسه',
          'اسلاید',
          'ضبط',
          'ویدیو',
          'آرشیو',
          'گالری',
          'پرسش و پاسخ',
          'q&a'
        ]
      },
      {
        id: 'attendance',
        label: 'حضور و غیاب و ارزیابی',
        description: 'ثبت حضور شرکت‌کنندگان، اسکن QR و گزارش حضور جلسات',
        icon: 'check-circle',
        keywords: ['حضور', 'غیاب', 'qr', 'کد', 'شرکت‌کنندگان']
      },
      {
        id: 'certificates',
        label: 'گواهی‌نامه‌ها و مدارک',
        description: 'صدور، تأیید و مدیریت گواهی‌نامه‌ها و کارنامه‌های دوره‌ها',
        icon: 'award',
        keywords: ['مدرک', 'گواهی', 'گواهی‌نامه', 'گواهینامه', 'کارنامه', 'certificate']
      },
      {
        id: 'reviews',
        label: 'نظرات و بازخوردها',
        description: 'تأیید گروهی، پاسخ و مدیریت دیدگاه‌های شرکت‌کنندگان',
        icon: 'star',
        keywords: ['دیدگاه', 'امتیاز', 'بازخورد', 'نظر', 'reviews']
      },
      {
        id: 'services_center',
        label: 'مرکز خدمات و نظارت محتوا',
        description: 'مدیریت درخواست‌های خدمات علمی، پیشنهاد قیمت، مایلستون‌ها و تحویل',
        icon: 'briefcase',
        keywords: ['خدمات', 'نظارت', 'تأیید', 'تعرفه', 'پروژه', 'پژوهش', 'تحویل', 'services']
      }
    ]
  },
  {
    id: 'education',
    title: 'محتوا، دپارتمان‌ها و بانک سؤال',
    shortTitle: 'محتوا و آزمون',
    items: [
      {
        id: 'dept_questions',
        label: 'بانک سؤال و آزمون‌ها',
        description: 'طراحی، ویرایش، دسته‌بندی و پلن‌های دسترسی آزمون‌های بالینی',
        icon: 'file-question',
        keywords: ['آزمون', 'سؤال', 'تست', 'برونر', 'بالینی', 'question']
      },
      {
        id: 'specialized_majors',
        label: 'رشته‌های تخصصی و عناوین',
        description: 'افزودن، ویرایش، چیدمان و مدیریت رشته‌های تخصصی و عناوین حرفه‌ای',
        icon: 'graduation-cap',
        keywords: ['رشته', 'گرایش', 'تخصصی', 'عناوین', 'حرفه‌ای', 'majors', 'titles']
      },
      {
        id: 'departments',
        label: 'دپارتمان‌های علمی',
        description: 'تعریف و ویرایش ساختار دپارتمان‌های آموزشی و پژوهشی',
        icon: 'layers',
        keywords: ['دپارتمان', 'گروه علمی', 'شاخه', 'departments']
      },
      {
        id: 'resources_mgmt',
        label: 'منابع آموزشی و آموزش بیمار',
        description: 'محتوای تخصصی دپارتمان‌ها و راهنماهای آموزش بیمار و خانواده',
        icon: 'book-open',
        keywords: ['بیمار', 'پرستاری', 'پزشکی', 'منبع آموزشی', 'دپارتمان']
      },
      {
        id: 'notes',
        label: 'نوانوت‌ها و جزوات',
        description: 'مدیریت جزوات آموزشی، فصل‌ها و لینک فایل‌های PDF',
        icon: 'file-text',
        keywords: ['جزوه', 'نوانوت', 'pdf', 'خلاصه']
      },
      {
        id: 'products',
        label: 'فروشگاه فایل‌های آموزشی',
        description: 'محصولات و بسته‌های آموزشی قابل خرید در سامانه',
        icon: 'package',
        keywords: ['فروشگاه', 'محصول آموزشی', 'فایل قابل فروش']
      },
      {
        id: 'podcasts',
        label: 'پادکست‌ها و فایل صوتی',
        description: 'انتشار و مدیریت اپیزودهای آموزشی و پژوهشی',
        icon: 'headphones',
        keywords: ['صوت', 'پادکست', 'اپیزود', 'mp3']
      },
      {
        id: 'media',
        label: 'ریسرچ الرت و مقالات',
        description: 'انتشار، ویرایش و داوری اخبار و مقالات پژوهشی',
        icon: 'newspaper',
        keywords: ['مقاله', 'پژوهش', 'ریسرچ', 'خبر علمی', 'داوری']
      },
      {
        id: 'social',
        label: 'شبکه‌های اجتماعی',
        description: 'مدیریت لینک‌های اینستاگرام، تلگرام، لینکدین و یوتیوب',
        icon: 'share-2',
        keywords: ['لینکدین', 'اینستاگرام', 'تلگرام', 'یوتیوب', 'آپارات']
      }
    ]
  },
  {
    id: 'finance',
    title: 'مالی و فروش',
    shortTitle: 'مالی',
    items: [
      {
        id: 'payments',
        label: 'پرداخت‌ها، فیش‌ها و تطبیق درگاه',
        description: 'تأیید فیش‌های کارت‌به‌کارت، وضعیت درگاه آنلاین و گزارش مغایرت‌گیری',
        icon: 'credit-card',
        keywords: ['فیش', 'رسید', 'کارت', 'واریز', 'درگاه', 'تطبیق', 'مغایرت', 'شاپرک']
      },
      {
        id: 'orders',
        label: 'سفارش‌ها و کدهای تخفیف',
        description: 'جستجو، اقدامات گروهی، خروجی اکسل و مدیریت کدهای تخفیف',
        icon: 'shopping-bag',
        keywords: ['سفارش', 'تراکنش', 'تخفیف', 'کوپن', 'گروهی']
      },
      {
        id: 'financial',
        label: 'حسابداری و مالی رویدادها',
        description: 'دفتر درآمد و هزینه، ثبت سند و گزارش سودآوری رویدادها و فاکتورها',
        icon: 'banknote',
        keywords: ['حسابداری', 'فاکتور', 'درآمد', 'هزینه', 'سند', 'سود', 'رویداد']
      },
      {
        id: 'abandoned',
        label: 'سبدهای رهاشده',
        description: 'پیگیری کاربران منصرف‌شده در مراحل پرداخت',
        icon: 'shopping-cart',
        keywords: ['سبد خرید', 'انصراف', 'پیگیری فروش']
      }
    ]
  },
  {
    id: 'users_support',
    title: 'کاربران، پشتیبانی و ارتباطات',
    shortTitle: 'پشتیبانی و تیم',
    items: [
      {
        id: 'users_mgmt',
        label: 'کاربران، ادمین‌ها و امنیت اکانت',
        description: 'مدیریت اعضا، نقش‌های پیشنهادی ادمین، بازیابی رمز، محدودیت‌ها و IP',
        icon: 'users',
        keywords: ['کاربر', 'ادمین', 'پرسنل', 'مسدودی', 'رمز', 'فراموشی', 'ip', 'بن']
      },
      {
        id: 'tickets',
        label: 'تیکت‌ها و پیام‌های تماس',
        description: 'پاسخ‌گویی سریع با قالب‌های آماده و اقدامات گروهی پشتیبانی',
        icon: 'life-buoy',
        keywords: ['پشتیبانی', 'تیکت', 'تماس با ما', 'پیام کاربر', 'پاسخ آماده']
      },
      {
        id: 'sms_messaging',
        label: 'پیامک، اعلان‌ها و ارسال خودکار',
        description: 'ارسال پیامک گروهی، مدیریت اعلان‌های اعضا و صف پیامک خودکار',
        icon: 'bell-ring',
        keywords: ['پیامک', 'اس ام اس', 'sms', 'اعلان', 'نوتیفیکیشن']
      },
      {
        id: 'admin_chat',
        label: 'گفت‌وگوی پرسنل',
        description: 'ارتباط داخلی تیم مدیریت، مشاهده مدیران آنلاین و تبادل فایل',
        icon: 'message-square',
        keywords: ['چت', 'گفت‌وگو', 'پرسنل', 'تیم', 'آنلاین']
      },
      {
        id: 'permissions_matrix',
        label: 'ماتریس دسترسی‌ها و الگوها',
        description: 'مرور سطوح دسترسی، حوزه‌های مجاز و بسته‌های پیشنهادی نقش‌ها',
        icon: 'shield-check',
        keywords: ['مجوز', 'نقش', 'rbac', 'سطح دسترسی', 'الگو']
      }
    ]
  },
  {
    id: 'system',
    title: 'کنترل‌پنل مدیر کل',
    shortTitle: 'مدیر کل',
    isSuperadminGroup: true,
    items: [
      {
        id: 'site_cms',
        label: 'هویت برند، محتوای سایت و تیم',
        description: 'ویرایش هویت بایونوا، صفحه نخست، قوانین، ویدیوی معرفی و اعضای تیم علمی',
        icon: 'globe',
        keywords: ['برند', 'شرکت', 'محتوا', 'cms', 'صفحه اصلی', 'درباره ما', 'ویدیو', 'تیم', 'اساتید']
      },
      {
        id: 'integrations',
        label: 'درگاه پرداخت، SMS و ایمیل',
        description: 'پیکربندی درگاه آنلاین، ملی‌پیامک، SMTP/API، بررسی DNS و ایمیل bionovaac.ir',
        icon: 'mail',
        keywords: ['درگاه', 'پرداخت', 'api', 'پیامک', 'ملی پیامک', 'ایمیل', 'smtp', 'dns']
      },
      {
        id: 'security',
        label: 'سرور، نگهداری، نشست‌ها و لاگ‌ها',
        description: 'حالت نگهداری سامانه، گزارش روزانه و هشدارها، نشست‌های فعال و پایش سرور',
        icon: 'lock',
        keywords: ['سرور', 'نگهداری', 'maintenance', 'نشست', 'لاگ', 'امنیت', 'هشدار', 'digest']
      },
      {
        id: 'storage',
        label: 'ذخیره‌سازی و بکاپ',
        description: 'گزارش فضای فایل‌ها، اعتبارسنجی پشتیبان‌ها و دانلود بکاپ کامل',
        icon: 'hard-drive',
        keywords: ['بکاپ', 'پشتیبان', 'فضا', 'آپلود', 'backup']
      },
      {
        id: 'bot',
        label: 'ربات تلگرام و کلیدهای API',
        description: 'مدیریت کلیدهای API، وب‌هوک و سرنخ‌های ورودی ربات تلگرام',
        icon: 'bot',
        keywords: ['ربات', 'تلگرام', 'api', 'وب‌هوک', 'لید', 'webhook']
      }
    ],
    routeLinks: [
      {
        id: 'operations_center',
        to: '/admin/operations',
        label: 'میز عملیات زنده روز رویداد',
        description: 'صف فوری بررسی‌ها، اسکن حضور QR زنده و پایش سلامت سرویس',
        icon: 'activity',
        keywords: ['عملیات', 'رویداد زنده', 'حضور', 'qr', 'صف'],
        requiresSuperAdmin: true
      }
    ]
  }
]

export const ADMIN_QUICK_ACTIONS: AdminQuickAction[] = [
  {
    id: 'qa_analytics',
    tab: 'analytics',
    label: 'آمار پیشرفته و قیف فروش',
    description: 'روند درآمد روزانه، تخفیف‌ها و تحلیل عملکرد',
    icon: 'bar-chart-3'
  },
  {
    id: 'qa_exports',
    tab: 'exports',
    label: 'مرکز خروجی اکسل',
    description: 'دانلود اکسل رویدادها، ثبت‌نام‌ها، اعضا و سفارش‌ها',
    icon: 'file-spreadsheet'
  },
  {
    id: 'qa_audit_logs',
    tab: 'audit_logs',
    label: 'گزارش فعالیت مدیران',
    description: 'بررسی عملیات اخیر، کاربر انجام‌دهنده و منبع هدف',
    icon: 'history'
  },
  {
    id: 'qa_integrations',
    tab: 'integrations',
    label: 'درگاه، پیامک و ایمیل bionovaac.ir',
    description: 'تنظیم درگاه پرداخت، پیامک، SMTP و ایمیل دامنه',
    icon: 'mail'
  },
  {
    id: 'qa_services_center',
    tab: 'services_center',
    label: 'مرکز خدمات و تعرفه‌ها',
    description: 'بررسی درخواست‌ها، صدور پیشنهاد قیمت و تحویل',
    icon: 'briefcase'
  },
  {
    id: 'qa_admin_chat',
    tab: 'admin_chat',
    label: 'گفت‌وگوی پرسنل',
    description: 'کانال ارتباط فوری تیم مدیریت و تبادل فایل',
    icon: 'message-square'
  },
  {
    id: 'qa_events',
    tab: 'events_mgmt',
    label: 'استودیو رویدادها و دوره‌ها',
    description: 'ایجاد دوره، لینک جلسات، فایل‌ها، ضبط و گالری',
    icon: 'radio'
  },
  {
    id: 'qa_attendance',
    tab: 'attendance',
    label: 'حضور و غیاب جلسات',
    description: 'ثبت حضور و گزارش ارزیابی',
    icon: 'check-circle'
  },
  {
    id: 'qa_questions',
    tab: 'dept_questions',
    label: 'بانک سؤال و آزمون',
    description: 'ثبت و ویرایش سؤال‌های دپارتمان',
    icon: 'file-question'
  },
  {
    id: 'qa_specialized_majors',
    tab: 'specialized_majors',
    label: 'رشته‌ها و عناوین تخصصی',
    description: 'افزودن، ویرایش و مدیریت رشته‌های تخصصی',
    icon: 'graduation-cap'
  },
  {
    id: 'qa_payments',
    tab: 'payments',
    label: 'بررسی پرداخت‌ها و درگاه',
    description: 'تأیید فیش‌های واریزی و مغایرت‌گیری درگاه آنلاین',
    icon: 'credit-card'
  },
  {
    id: 'qa_users',
    tab: 'users_mgmt',
    label: 'مدیریت کاربران و نقش‌ها',
    description: 'حساب‌ها، نقش‌های پیشنهادی و محدودیت‌ها',
    icon: 'users'
  },
  {
    id: 'qa_tickets',
    tab: 'tickets',
    label: 'تیکت‌ها و پیام‌های تماس',
    description: 'پاسخ سریع به درخواست‌های کاربران',
    icon: 'life-buoy'
  },
  {
    id: 'qa_messaging',
    tab: 'sms_messaging',
    label: 'پیامک و اطلاع‌رسانی',
    description: 'ارسال اعلان و مدیریت پیامک',
    icon: 'bell-ring'
  }
]

export function getVisibleNavGroups(user: any, searchQuery = ''): AdminNavGroup[] {
  const q = searchQuery.trim().toLowerCase()
  const isStaff = Boolean(user && !user.disabled && ['admin', 'superadmin'].includes(user.role))
  if (!isStaff) return []

  return ADMIN_NAV_GROUPS.map((group) => {
    const groupMatches = q ? group.title.toLowerCase().includes(q) : false
    const items = group.items.filter((item) => {
      if (!canOpenAdminTab(user, item.id)) return false
      if (!q || groupMatches) return true
      const haystack = [item.label, item.description, ...(item.keywords || [])].join(' ').toLowerCase()
      return haystack.includes(q)
    })

    const routeLinks = (group.routeLinks || []).filter((link) => {
      if (link.requiresSuperAdmin && user.role !== 'superadmin') return false
      if (!q || groupMatches) return true
      const haystack = [link.label, link.description, ...(link.keywords || [])].join(' ').toLowerCase()
      return haystack.includes(q)
    })

    return { ...group, items, routeLinks }
  }).filter((group) => group.items.length > 0 || (group.routeLinks && group.routeLinks.length > 0))
}

export function getVisibleQuickActions(user: any): AdminQuickAction[] {
  if (!user || user.disabled || !['admin', 'superadmin'].includes(user.role)) return []
  return ADMIN_QUICK_ACTIONS.filter((action) => canOpenAdminTab(user, action.tab))
}

export function findAdminTabMeta(rawTab: string): { group: AdminNavGroup; item: AdminNavItem } | null {
  const { tab } = normalizeAdminTab(rawTab)
  for (const group of ADMIN_NAV_GROUPS) {
    const item = group.items.find((entry) => entry.id === tab)
    if (item) return { group, item }
  }
  return null
}

export function getAllRegisteredAdminTabs(): AdminTab[] {
  return ADMIN_NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id))
}
