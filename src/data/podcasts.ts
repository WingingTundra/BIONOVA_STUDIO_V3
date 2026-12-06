// ⚠️ محتوای نمونه — با قسمت‌های واقعی جایگزین کنید.
// وقتی فایل صوتی دارید، آدرسش را در audioUrl بگذارید تا پخش‌کننده فعال شود.
export type Episode = {
  id: string
  no: number
  title: string
  guest: string
  topic: string
  duration: string
  date: string
  description: string
  audioUrl?: string
}

export const episodes: Episode[] = [
  {
    id: 'e6',
    no: 6,
    title: 'عنوان قسمت: از آزمایشگاه تا بازار',
    guest: 'مهمان: به‌زودی',
    topic: 'زیست‌فناوری',
    duration: '۴۸ دقیقه',
    date: '۱۵ مهر ۱۴۰۵',
    description:
      'توضیح کوتاه قسمت: درباره‌ی چه چیزی صحبت می‌کنیم و شنونده چه چیزی یاد می‌گیرد.',
  },
  {
    id: 'e5',
    no: 5,
    title: 'عنوان قسمت: مسیر پژوهش در دوره‌ی ارشد و دکتری',
    guest: 'مهمان: به‌زودی',
    topic: 'مسیر شغلی',
    duration: '۵۲ دقیقه',
    date: '۸ مهر ۱۴۰۵',
    description: 'توضیح کوتاه قسمت نمونه.',
  },
  {
    id: 'e4',
    no: 4,
    title: 'عنوان قسمت: ژنتیک در پزشکی شخصی‌سازی‌شده',
    guest: 'مهمان: به‌زودی',
    topic: 'ژنتیک',
    duration: '۴۱ دقیقه',
    date: '۱ مهر ۱۴۰۵',
    description: 'توضیح کوتاه قسمت نمونه.',
  },
  {
    id: 'e3',
    no: 3,
    title: 'عنوان قسمت: چطور مقاله علمی بخوانیم؟',
    guest: 'مهمان: به‌زودی',
    topic: 'مهارت پژوهش',
    duration: '۳۷ دقیقه',
    date: '۲۴ شهریور ۱۴۰۵',
    description: 'توضیح کوتاه قسمت نمونه.',
  },
]
