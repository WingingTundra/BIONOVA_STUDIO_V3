// ⚠️ محتوای نمونه — با جزوات واقعی جایگزین کنید.
// fileUrl را وقتی فایل PDF آماده شد پر کنید تا دکمه دانلود فعال شود.
export type Note = {
  id: string
  title: string
  subject: string
  pages: number
  level: string
  free: boolean
  description: string
  fileUrl?: string
  type?: 'پژوهشی' | 'مایند مپ' | 'بنر' | 'پمفلت' | 'سایر'
}

export const noteSubjects = [
  'همه',
  'بیوشیمی',
  'ژنتیک',
  'میکروب‌شناسی',
  'ایمونولوژی',
  'فیزیولوژی',
  'زیست سلولی',
]
export const noteTypes = ['همه', 'پژوهشی', 'مایند مپ', 'بنر', 'پمفلت', 'سایر']

export const notes: Note[] = [
  {
    id: 'n1',
    title: 'خلاصه متابولیسم کربوهیدرات‌ها',
    subject: 'بیوشیمی',
    pages: 24,
    level: 'کارشناسی',
    free: true,
    description: 'گلیکولیز، چرخه کربس و زنجیره انتقال الکترون در قالب نمودار و جدول.', type: 'پژوهشی',
  },
  {
    id: 'n2',
    title: 'ژنتیک مندلی و وراثت پیوسته',
    subject: 'ژنتیک',
    pages: 18,
    level: 'کارشناسی',
    free: true,
    description: 'قوانین مندل، تلاقی‌های آزمون و حل مسئله گام‌به‌گام.', type: 'مایند مپ',
  },
  {
    id: 'n3',
    title: 'باکتری‌شناسی عمومی؛ رنگ‌آمیزی و کشت',
    subject: 'میکروب‌شناسی',
    pages: 30,
    level: 'کارشناسی',
    free: false,
    description: 'ساختار سلول باکتری، روش‌های رنگ‌آمیزی و محیط‌های کشت.', type: 'پمفلت',
  },
  {
    id: 'n4',
    title: 'پاسخ‌های ایمنی ذاتی و اکتسابی',
    subject: 'ایمونولوژی',
    pages: 36,
    level: 'ارشد',
    free: false,
    description: 'سلول‌ها، سیتوکین‌ها و مسیرهای فعال‌سازی در یک نقشه ذهنی.', type: 'مایند مپ',
  },
  {
    id: 'n5',
    title: 'فیزیولوژی عصب و عضله',
    subject: 'فیزیولوژی',
    pages: 28,
    level: 'کارشناسی',
    free: true,
    description: 'پتانسیل عمل، سیناپس و انقباض عضله با شکل‌های ساده.', type: 'پژوهشی',
  },
  {
    id: 'n6',
    title: 'چرخه سلولی و کنترل آن',
    subject: 'زیست سلولی',
    pages: 22,
    level: 'ارشد',
    free: false,
    description: 'نقاط وارسی، سایکلین‌ها و ارتباط با سرطان.', type: 'بنر',
  },
]
