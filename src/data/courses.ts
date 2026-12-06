// ⚠️ محتوای نمونه — با دوره‌ها و خدمات واقعی جایگزین کنید.
export type Course = {
  id: string
  title: string
  level: string
  duration: string
  format: string
  description: string
  price: string
  status: string
  deliveryFormat?: 'online' | 'physical' | 'hybrid'
  onlinePlatform?: string
  onlineAccessUrl?: string
  onlineLinkReleased?: boolean
  releaseTimingNotes?: string
  physicalAddress?: string
  locationNotes?: string
  sessionFiles?: any[]
  priceAmount?: number
  seasons?: string[]
}

export const courses: Course[] = []

export type Service = {
  id: string
  title: string
  description: string
  items: string[]
  price?: string
}

export const services: Service[] = [
  {
    id: 's1',
    title: 'منتورینگ و مشاوره پروپوزال پزشکی',
    description: 'بازخورد و آموزش روش‌شناسی بر روی پروپوزالی که خود پژوهشگر تهیه می‌کند.',
    items: ['بررسی ایده و سوال پژوهش', 'مرور ادبیات', 'طراحی روش و بازبینی نسخه نهایی', 'هزینه: ۳٬۹۰۰٬۰۰۰ تومان'],
    price: '۳٬۹۰۰٬۰۰۰ تومان',
  },
  {
    id: 's2',
    title: 'مشاوره و منتورینگ آمار پزشکی',
    description: 'همراهی در انتخاب آزمون، تحلیل و تفسیر نتایج پژوهش‌های پزشکی.',
    items: ['بررسی طرح تحلیل', 'راهنمایی اجرای آزمون‌ها', 'تفسیر و گزارش نتایج', 'هزینه: ۴٬۹۰۰٬۰۰۰ تومان'],
    price: '۴٬۹۰۰٬۰۰۰ تومان',
  },
  {
    id: 's3',
    title: 'مشاوره ساختار و روش‌شناسی پایان‌نامه',
    description: 'بازبینی و راهنمایی ساختاری هر فصل برای پیشبرد مستقل و اصولی پایان‌نامه.',
    items: ['برنامه‌ریزی و بازبینی هر فصل', 'راهنمایی نگارشی و روش‌شناسی', 'برآورد هزینه پس از توافق دامنه مشاوره'],
    price: 'پس از توافق دامنه مشاوره',
  },
  {
    id: 's4',
    title: 'ویراستاری و ارائه علمی',
    description: 'خدمات تکمیلی برای آماده‌سازی متن، پوستر و ارائه علمی.',
    items: ['ویرایش ساختاری', 'ارجاع‌دهی', 'پوستر و اسلاید ارائه'],
  },
]
