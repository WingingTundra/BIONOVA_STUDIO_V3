/**
 * ─────────────────────────────────────────────
 *  اطلاعات کلی سایت بایونوا
 *  همه متن‌های اصلی سایت از همین‌جا خوانده می‌شود.
 * ─────────────────────────────────────────────
 */

export const site = {
  name: 'بایونوا',
  nameEn: 'bionova',
  companyName: 'آینده‌سازان زیست‌پژوه',
  tagline: 'یادگیری و پژوهش، همراه با بایونوا',
  description:
    'شرکت آینده‌سازان زیست‌پژوه با نام تجاری بایونوا ارائه‌دهنده‌ی خدمات تخصصی آموزشی و پژوهشی در حوزه‌ی علوم پزشکی است. ما با برگزاری دوره‌های فشرده پژوهشی، دوره‌های مهارت‌محور، راهنمایی نگارش مقاله، پادکست و یادداشت‌های آموزشی (نوانوت)، مسیر یادگیری و پژوهش استاندارد را برای دانشجویان و پژوهشگران هموار می‌کنیم.',

  contact: {
    email: 'info@bionovaac.ir',
    phone: '۰۹۱۵۴۴۸۰۱۴۲',
    address: 'مشهد',
    hours: 'شنبه تا پنجشنبه، ۹ تا ۲۱'
  },

  socials: [
    { label: 'اینستاگرام', href: 'https://www.instagram.com/bionova_ac' },
    { label: 'تلگرام', href: 'https://t.me/bionova_ac' },
    { label: 'لینکدین', href: '#' },
    { label: 'یوتیوب', href: 'https://www.youtube.com/@Bionova_ac' },
  ],

  // منوی اصلی. ترتیب و عنوان‌ها را می‌توانید تغییر دهید.

  nav: [
    { to: '/patient-education', label: 'آموزش به بیمار و خانواده' },
    { to: '/departments', label: 'آموزش تخصصی' },
    { to: '/research-education', label: 'مرکز آموزش و خدمات پژوهشی' },
    { to: '/archives', label: 'آرشیو رویدادها' },
    { to: '/about', label: 'درباره ما' },
    { to: '/contact', label: 'تماس با ما' },
  ],


  mission:
    'ارتقای سطح علمی و توانمندی پژوهشی دانشجویان علوم پزشکی از طریق آموزش‌های مهارت‌محور، راهنمایی تخصصی نگارش مقاله و تسهیل دسترسی به استانداردترین منابع علمی جهانی.',
  vision:
    'تبدیل شدن به مرجع پیشرو در آموزش‌های پژوهشی، نگارش آکادمیک و شبکه‌سازی علمی در حوزه‌ی علوم پزشکی و سلامت در سطح کشور و بین‌الملل.',

  values: [
    { title: 'استاندارد بین‌المللی', text: 'تمامی آموزش‌ها و پژوهش‌ها بر اساس آخرین راهنماهای معتبر جهانی تدوین می‌شوند.' },
    { title: 'آموزش مهارت‌محور', text: 'فراتر از تئوری؛ تمرکز ما بر اجرای عملی پژوهش، تحلیل داده و نگارش علمی است.' },
    { title: 'راهنمایی نتیجه‌گرا', text: 'از شکل‌گیری ایده تا داوری و چاپ مقاله در ژورنال‌های معتبر، گام‌به‌گام کنار شما هستیم.' },
    { title: 'شبکه‌سازی علمی', text: 'ایجاد پلی میان دانشجویان مستعد، پژوهشگران ارشد و استادهای برجسته علوم پزشکی.' },
  ],


  // ترتیب و عنوان طبقه‌های تیم
  teamGroups: [
    { id: 'founder', title: 'بنیان‌گذار' },
    { id: 'faculty', title: 'هیئت علمی' },
    { id: 'managers', title: 'مدیران' },
    { id: 'deputies', title: 'معاونان' },
    { id: 'researchers', title: 'پژوهشگران' },
  ],

  // اعضای تیم بایونوا
  team: [
    {
      name: 'آرش آماده طاهری',
      role: 'بنیان‌گذار و مدیرعامل (CEO)',
      group: 'founder',
      image: '/team/Arash.jpg',
    },
    {
      name: 'علی‌اصغر معینی پور',
      role: 'فوق‌تخصص جراحی قلب',
      group: 'faculty',
      image: '/team/moeinipour.png',
    },
    {
      name: 'یاسمین معینی پور',
      role: 'پزشک و پژوهشگر بین‌المللی',
      group: 'faculty',
      image: '/team/moeinipoury.png',
    },
    {
      name: 'فرهاد صمدیه',
      role: 'پرفیوژنیست و رئیس هیات مدیره بایونوا',
      group: 'faculty',
      image: '/team/samade.png',
    },
    {
      name: 'هستی داعی',
      role: 'نایب رئیس هیات مدیره و مدیر ارشد بایونوا',
      group: 'managers',
      image: '/team/Hasti.jpeg',
    },
    {
      name: 'حسین دستوری',
      role: 'عضو هیات مدیره و مدیر عملیاتی بایونوا',
      group: 'managers',
      image: '/team/Hossine.png',
    },
    {
      name: 'سوگل امام‌وردی',
      role: 'مدیر برندیگ و مارکتینگ',
      group: 'managers',
      image: '/team/Sogol.jpg',
    },
        {
      name: 'سینا ضیائی',
      role: 'متخصص فناوری اطلاعات',
      group: 'managers',
      image: '/team/Sina.png',
    },
    {
      name: 'مبینا کریمی',
      role: 'مدیر دپارتمان آموزش',
      group: 'managers',
      image: '/team/Mobina.jpg',
    },
    {
      name: 'فاطمه صادقی',
      role: 'مدیر دپارتمان پژوهش',
      group: 'managers',
      image: '/team/Fatemeh.jpg',
    },
    {
      name: 'سحر دلاور',
      role: 'معاون ارشد بایونوا',
      group: 'deputies',
      image: '/team/sahar.jpg',
    },
    {
      name: 'هدا پیک',
      role: 'معاون پژوهشی',
      group: 'deputies',
      image: '/team/hoda.jpg',
    },
    {
      name: 'فاطمه ذاکریان',
      role: 'معاون آموزشی',
      group: 'deputies',
      image: '/team/fatemeh za.jpg',
    },
    {
      name: 'رها آشکار',
      role: 'معاون روابط عمومی',
      group: 'deputies',
      image: '/team/raha.png',
    },
    {
      name: 'سیده مهلا حسینی امین',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/mahla.PNG',
    },
    {
      name: 'فاطمه میرزابابایی مزرعه آخوند',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/mirza.jpg',
    },
    {
      name: 'مرضیه رضائی',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/rezaei.jpg',
    },
    {
      name: 'نغمه تشکری',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/nagm.JPG',
    },
    {
      name: 'سحر‌سادات مظفری',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/sahar m.jpg',
    },
    {
      name: 'مریم معراجی نسب',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/maryam.png',
    },
    {
      name: 'آیلین جعفری نیا',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/ailin.jpg',
    },
    {
      name: 'مهسا محمدزاده کرمانی',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/mahsa.jpg',
    },
    {
      name: 'مینا شریعت',
      role: 'پژوهشگر',
      group: 'researchers',
      image: '/team/mina.jpg',
    },
  ],

}

// بخش‌های اصلی سایت (برای کارت‌های صفحه اول)
export const pillars = [
  {
    no: '۰۱',
    to: '/research',
    title: 'ریسرچ الرت',
    text: 'بررسی و تحلیل فارسی تازه‌ترین مقالات، کارآزمایی‌های بالینی و یافته‌های پژوهشی علوم پزشکی.',
  },
  {
    no: '۰۲',
    to: '/podcasts',
    title: 'پادکست‌ها',
    text: 'گفت‌وگوهای تخصصی پیرامون مسیر پژوهش، تجارب بالینی و مهارت‌های آکادمیک.',
  },
  {
    no: '۰۳',
    to: '/courses',
    title: 'دوره‌ها و خدمات',
    text: 'بوت‌کمپ‌های مقاله نویسی، کارگاه‌های روش تحقیق و تحلیل آماری به همراه راهنمایی تخصصی.',
  },
  {
    no: '۰۴',
    to: '/novanotes',
    title: 'نوانوت‌ها',
    text: 'جزوات طبقه‌بندی‌شده، خلاصه‌درس‌های هوشمند و مرور سریع مباحث کلیدی علوم پایه و بالینی.',
  },
  {
    no: '۰۵',
    to: '/departments',
    title: 'آموزش تخصصی',
    text: 'منابع آموزشی تکمیلی، کیس‌محور و بانک سوالات استاندارد با پاسخ‌های تشریحی به تفکیک رشته.',
  },
]
