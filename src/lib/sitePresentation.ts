export const OFFICIAL_COMPANY_NAME = 'آینده‌سازان زیست‌پژوه'

/** Main navigation sections share one number, including their child pages. */
export function siteSectionNumber(pathname:string,fallback:string):string {
  if(/^\/patient-education(?:\/|$)/.test(pathname))return '01'
  if(/^\/departments(?:\/|$)/.test(pathname))return '02'
  if(/^\/(research-education|research|podcasts|novanotes|courses|services|service-order|checkout)(?:\/|$)/.test(pathname))return '03'
  if(/^\/archives(?:\/|$)/.test(pathname))return '04'
  if(/^\/about(?:\/|$)/.test(pathname))return '05'
  if(/^\/contact(?:\/|$)/.test(pathname))return '06'
  if(/^\/verify-certificate(?:\/|$)/.test(pathname))return '07'
  if(/^\/faq(?:\/|$)/.test(pathname))return '08'
  if(/^\/terms(?:\/|$)/.test(pathname))return '09'
  if(/^\/privacy(?:\/|$)/.test(pathname))return '10'
  return fallback
}
/** Editorial presentation only: never rewrites stored content. */
export function siteCopy(value:string):string {
  return value
    .replace(/اساتید/g,'استادها').replace(/استادها(?= (?:برجسته|دانشگاه))/g,'استادهای')
    .replace(/بوت‌کمپ‌های/g,'دوره‌های فشرده').replace(/بوت‌کمپ‌ها/g,'دوره‌های فشرده').replace(/بوت‌کمپ/g,'دوره فشرده')
    .replace(/هاب/g,'مرکز').replace(/منتورینگ/g,'راهنمایی').replace(/اکوسیستم/g,'بستر').replace(/آکادمیک/g,'دانشگاهی')
    .replace(/پاسخگویی/g,'پاسخ‌گویی')
    .replace(/گفتگو/g,'گفت‌وگو')
    .replace(/فرایند/g,'فرآیند')
    .replace(/دانشگاه(?:\s|‌)*علوم(?:\s|‌)*پزشکی(?:\s|‌)*(?:مشهد|آزاد(?:\s+اسلامی)?)/g,'دانشگاه')
    .replace(/علوم(?:\s|‌)*پزشکی(?:\s|‌)*(?:مشهد|آزاد(?:\s+اسلامی)?)/g,'علوم پزشکی')
}
