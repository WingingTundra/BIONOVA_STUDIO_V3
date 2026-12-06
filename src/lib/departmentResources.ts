export type DepartmentId = 'nursing' | 'medicine' | 'pharmacy' | 'dentistry'

export type NursingBodySystem =
  | 'cardiovascular'
  | 'respiratory'
  | 'fluids_electrolytes'
  | 'gastrointestinal'
  | 'renal_urinary'
  | 'neurological'
  | 'endocrine'
  | 'fundamentals'
  | 'pediatric_neonatal'
  | 'critical_care'
  | 'community_health'
  | 'mental_health'

export type MedicineSpecialty =
  | 'cardiology'
  | 'pulmonology'
  | 'gastroenterology'
  | 'nephrology'
  | 'neurology'
  | 'endocrinology'
  | 'infectious'
  | 'hematology_oncology'
  | 'pharmacology'
  | 'emergency_medicine'

export type BodySystemId = NursingBodySystem | MedicineSpecialty | string

export type ResourceType =
  | 'disease_education'
  | 'guidelines'
  | 'flowchart'
  | 'mindmap'
  | 'practice_questions'

export type IntendedAudience = 'professional' | 'patient'

export type PublicationStatus = 'published' | 'draft' | 'review' | 'archived'

export interface ResourceSection {
  blocks?: Array<{id:string;type:'text'|'image';text?:string;fileUrl?:string;alt?:string;caption?:string}>
  id: string
  title: string
  content: string
  keyPoints?: string[]
}

export interface ResourceReference {
  id?: string
  text: string
  url?: string
  doi?: string
  type?: 'primary' | 'secondary'
}

export interface DepartmentResource {
  id: string
  slug: string
  title: string
  subtitle?: string
  summary: string
  department: DepartmentId
  bodySystem: BodySystemId
  resourceType: ResourceType
  intendedAudience: IntendedAudience
  content?: string
  departments?: string[]
  attachments?: Array<{id:string;title:string;fileUrl:string;image?:boolean}>
  sections: ResourceSection[]
  primarySource?: string
  references: ResourceReference[]
  reviewer?: string
  reviewStatus: 'reviewed' | 'pending' | 'unreviewed'
  publicationStatus: PublicationStatus
  createdAt: string
  updatedAt: string
  tags?: string[]
  authorName?: string
  readTimeMinutes?: number
}

// ─────────────────────────────────────────────
// METADATA DEFINITIONS FOR NURSING (12 BRUNNER-ALIGNED SYSTEMS)
// ─────────────────────────────────────────────
export const NURSING_BODY_SYSTEMS: Array<{
  id: NursingBodySystem
  nameFa: string
  nameEn: string
  brunnerChapterRef: string
  description: string
  iconName: string
}> = [
  {
    id: 'cardiovascular',
    nameFa: 'قلب و عروق',
    nameEn: 'Cardiovascular System',
    brunnerChapterRef: 'منطبق بر فصول ۲۵ تا ۳۰ برونر و سودارث (بیماری‌های قلبی-عروقی)',
    description: 'مدیریت و مراقبت‌های پرستاری اختلالات عروق کرونر، نارسایی قلبی، نقایص مادرزادی (کوآرکتاسیون و تترالوژی)، دیس‌ریتمی‌ها و شوک قلبی.',
    iconName: 'HeartPulse'
  },
  {
    id: 'respiratory',
    nameFa: 'تنفس و مجاری هوایی',
    nameEn: 'Respiratory System',
    brunnerChapterRef: 'منطبق بر فصول ۱۹ تا ۲۴ برونر و سودارث (بیماری‌های ریه و مجاری هوایی)',
    description: 'مراقبت‌های پرستاری در آسم، COPD، پنومونی، آمبولی ریه، لوله‌گذاری تراشه و ونتیلاتور مکانیکی.',
    iconName: 'Lungs'
  },
  {
    id: 'fluids_electrolytes',
    nameFa: 'آب، الکترولیت‌ها و تعادل اسید-باز',
    nameEn: 'Fluids & Electrolytes',
    brunnerChapterRef: 'منطبق بر فصل ۱۱ تا ۱۳ برونر و سودارث',
    description: 'تفسیر ABG، اختلالات سدیم و پتاسیم، هیپوولمی، ادم و مایع‌درمانی وریدی.',
    iconName: 'Droplets'
  },
  {
    id: 'gastrointestinal',
    nameFa: 'گوارش و کبد',
    nameEn: 'Gastrointestinal System',
    brunnerChapterRef: 'منطبق بر فصول ۴۳ تا ۴۹ برونر و سودارث',
    description: 'مراقبت در زخم‌های پپتیک، خونریزی گوارشی، استومی، سیروز، پانکراتیت و تغذیه انترال/پارنترال.',
    iconName: 'Activity'
  },
  {
    id: 'renal_urinary',
    nameFa: 'کلیه و مجاری ادراری',
    nameEn: 'Renal & Urinary System',
    brunnerChapterRef: 'منطبق بر فصول ۵۲ تا ۵۵ برونر و سودارث',
    description: 'نارسایی حاد و مزمن کلیه (AKI/CKD)، دیالیز، کاتتریزاسیون، عفونت‌های ادراری و پیوند کلیه.',
    iconName: 'Filter'
  },
  {
    id: 'neurological',
    nameFa: 'مغز و اعصاب',
    nameEn: 'Neurological System',
    brunnerChapterRef: 'منطبق بر فصول ۶۴ تا ۶۸ برونر و سودارث',
    description: 'ارزیابی سطح هوشیاری با مقیاس GCS، سکته مغزی، تشنج، تروماهای مغزی و نخاعی، و میاستنی گراویس.',
    iconName: 'Brain'
  },
  {
    id: 'endocrine',
    nameFa: 'غدد و متابولیسم',
    nameEn: 'Endocrine & Metabolism',
    brunnerChapterRef: 'منطبق بر فصول ۵۰ تا ۵۱ برونر و سودارث',
    description: 'بحران‌های کتواسیدوز دیابتی (DKA)، تیروئیدوتوکسیکوز، سندرم کوشینگ و انسولین‌تراپی.',
    iconName: 'Zap'
  },
  {
    id: 'fundamentals',
    nameFa: 'اصول و مهارت‌های بالینی پرستاری',
    nameEn: 'Nursing Fundamentals & Clinical Skills',
    brunnerChapterRef: 'مبانی کاربری مهارت‌های بالینی و پروسیجرهای استاندارد',
    description: 'کنترل علائم حیاتی، دارودهی ایمن، کنترل عفونت بیمارستانی، پانسمان نوین زخم و اصول مستندسازی.',
    iconName: 'Stethoscope'
  },
  {
    id: 'pediatric_neonatal',
    nameFa: 'کودکان و نوزادان',
    nameEn: 'Pediatric & Neonatal Nursing',
    brunnerChapterRef: 'مفاهیم تکمیلی بیماری‌های مادرزادی و بالین اطفال',
    description: 'واکسیناسیون، زردی نوزادی، آسپیراسیون، نقایص مادرزادی قلبی در اطفال و محاسبات دارویی کودکان.',
    iconName: 'Baby'
  },
  {
    id: 'critical_care',
    nameFa: 'مراقبت‌های ویژه (ICU / CCU)',
    nameEn: 'Critical Care Nursing',
    brunnerChapterRef: 'پروتکل‌های پیشرفته مراقبت ویژه بالینی',
    description: 'پایش همودینامیک تهاجمی (CVP/Arterial Line)، اینوباسیون، تریاژ و احیای قلبی-ریوی پیشرفته (ACLS).',
    iconName: 'ShieldAlert'
  },
  {
    id: 'community_health',
    nameFa: 'سلامت جامعه و آموزش عمومی',
    nameEn: 'Community Health Nursing',
    brunnerChapterRef: 'مراقبت اولیه سلامت و توانمندسازی خانواده',
    description: 'پیشگیری اولیه، مراقبت در منزل، اپیدمیولوژی بیماری‌های بومی و ارتقای سواد سلامت جامعه.',
    iconName: 'Users'
  },
  {
    id: 'mental_health',
    nameFa: 'بهداشت روان و روان‌پزشکی',
    nameEn: 'Mental Health Nursing',
    brunnerChapterRef: 'روان‌پرستاری و مهارت‌های ارتباط درمانی',
    description: 'ارتباط درمانی مؤثر، مدیریت بحران‌های اضطراب و پانیک، افسردگی اساسی و اصول نگهداری ایمن بیماران.',
    iconName: 'Sparkles'
  }
]

// ─────────────────────────────────────────────
// METADATA DEFINITIONS FOR MEDICINE
// ─────────────────────────────────────────────
export const MEDICINE_SPECIALTIES: Array<{
  id: MedicineSpecialty
  nameFa: string
  nameEn: string
  description: string
}> = [
  { id: 'cardiology', nameFa: 'قلب و عروق', nameEn: 'Cardiology', description: 'رویکردهای تشخیصی-درمانی بیماری‌های عروق کرونر، الکتروفیزیولوژی و نارسایی قلبی.' },
  { id: 'pulmonology', nameFa: 'ریه و تنفس', nameEn: 'Pulmonology', description: 'تشخیص و فارماکوتراپی بیماری‌های انسدادی و تحدیدی ریه و آپنه خواب.' },
  { id: 'gastroenterology', nameFa: 'گوارش و کبد', nameEn: 'Gastroenterology', description: 'آندوسکوپی، هلیکوباکتر پیلوری، بیماری‌های التهابی روده (IBD) و هپاتیت‌های ویروسی.' },
  { id: 'nephrology', nameFa: 'نفرولوژی و کلیه', nameEn: 'Nephrology', description: 'گلومرولونفریت‌ها، فشار خون مقاوم و الکترولیت‌های بالینی.' },
  { id: 'neurology', nameFa: 'مغز و اعصاب', nameEn: 'Neurology', description: 'مدیریت ترومبولیز در سکته حاد مغزی، ام‌اس، صرع و سردردهای اولیه.' },
  { id: 'endocrinology', nameFa: 'غدد و متابولیسم', nameEn: 'Endocrinology', description: 'مدیریت جامع دیابت، اختلالات پاراتیروئید، آدرنال و سندرم متابولیک.' },
  { id: 'infectious', nameFa: 'بیماری‌های عفونی', nameEn: 'Infectious Diseases', description: 'اصول آنتی‌بیوتیک‌استیواردشیپ، سپسیس، تب با منشأ ناشناخته و عفونت‌های بیمارستانی.' },
  { id: 'hematology_oncology', nameFa: 'خون و انکولوژی', nameEn: 'Hematology & Oncology', description: 'آنمی‌ها، اختلالات انعقادی، لوسمی‌ها و استانداردهای شیمی‌درمانی.' },
  { id: 'pharmacology', nameFa: 'فارماکولوژی بالینی', nameEn: 'Clinical Pharmacology', description: 'تداخلات دارویی، دوزاژ در نارسایی ارگانی و مانیتورینگ غلظت داروها.' },
  { id: 'emergency_medicine', nameFa: 'طب اورژانس و تروما', nameEn: 'Emergency Medicine', description: 'ارزیابی ABCDE، تریاژ، مراقبت احیا و پروسیجرهای اورژانسی نجات‌بخش.' }
]

// Resource Types Helper
export const RESOURCE_TYPES: Array<{ id: ResourceType; nameFa: string; labelFa: string; nameEn: string; iconName: string }> = [
  { id: 'disease_education', nameFa: 'آموزش بیماری', labelFa: 'آموزش بیماری', nameEn: 'Disease Education', iconName: 'BookOpen' },
  { id: 'guidelines', nameFa: 'گایدلاین‌ها و استانداردهای بالینی', labelFa: 'گایدلاین‌ها و استانداردهای بالینی', nameEn: 'Clinical Guidelines', iconName: 'FileCheck' },
  { id: 'flowchart', nameFa: 'فلوچارت تشخیصی و درمانی', labelFa: 'فلوچارت تشخیصی و درمانی', nameEn: 'Clinical Flowchart', iconName: 'GitBranch' },
  { id: 'mindmap', nameFa: 'نقشه ذهنی و درخت یادگیری', labelFa: 'نقشه ذهنی و درخت یادگیری', nameEn: 'Mind Map', iconName: 'Network' },
  { id: 'practice_questions', nameFa: 'نمونه‌سوال و آزمون‌های تخصصی', labelFa: 'نمونه‌سوال و آزمون‌های تخصصی', nameEn: 'Practice Exam Questions', iconName: 'HelpCircle' }
]

export const SYSTEM_NAMES_FA: Record<string, string> = {
  cardiovascular: 'دستگاه قلب و عروق',
  hepatic: 'کبد و صفرا',
  oral: 'دهان و دندان',
  hematology: 'خون و ایمنی',
  respiratory: 'دستگاه تنفس',
  fluids_electrolytes: 'آب و الکترولیت‌ها',
  gastrointestinal: 'دستگاه گوارش و کبد',
  renal_urinary: 'دستگاه کلیه و مجاری ادراری',
  neurological: 'دستگاه مغز و اعصاب',
  endocrine: 'دستگاه غدد درون‌ریز',
  fundamentals: 'اصول و مبانی پایه مراقبت',
  pediatric_neonatal: 'نوزادان و کودکان',
  critical_care: 'مراقبت‌های ویژه (ICU/CCU)',
  community_health: 'بهداشت و سلامت جامعه',
  mental_health: 'روان‌پزشکی و بهداشت روان',
  cardiology: 'قلب و عروق بالینی',
  pulmonology: 'ریه و تنفس بالینی',
  gastroenterology: 'گوارش و کبد بالینی',
  nephrology: 'نفرولوژی و کلیه',
  neurology: 'مغز و اعصاب بالینی',
  endocrinology: 'غدد و متابولیسم',
  infectious: 'بیماری‌های عفونی',
  hematology_oncology: 'خون و انکولوژی',
  pharmacology: 'فارماکولوژی بالینی',
  emergency_medicine: 'طب اورژانس و تروما',
  general: 'علوم پایه و عمومی',
  all: 'همه دستگاه‌ها'
}

export const RESOURCE_TYPE_NAMES_FA: Record<string, string> = {
  disease_education: 'آموزش بیماری',
  guidelines: 'گایدلاین‌های بالینی',
  flowchart: 'فلوچارت تشخیصی و درمانی',
  mindmap: 'نقشه ذهنی',
  practice_questions: 'نمونه‌سوال و آزمون',
  all: 'همه منابع'
}

export const DEPARTMENT_NAMES_FA: Record<string, string> = {
  nursing: 'پرستاری',
  medicine: 'پزشکی بالینی',
  pharmacy: 'داروسازی',
  dentistry: 'دندان‌پزشکی',
  general: 'علوم پایه'
}

export function getSystemNameFa(id?: string): string {
  if (!id) return ''
  if (SYSTEM_NAMES_FA[id]) return SYSTEM_NAMES_FA[id]
  const nursing = NURSING_BODY_SYSTEMS.find((s) => s.id === id)
  if (nursing) return nursing.nameFa
  const med = MEDICINE_SPECIALTIES.find((s) => s.id === id)
  if (med) return med.nameFa
  return id
}

export function getResourceTypeNameFa(id?: string): string {
  if (!id) return ''
  if (RESOURCE_TYPE_NAMES_FA[id]) return RESOURCE_TYPE_NAMES_FA[id]
  const found = RESOURCE_TYPES.find((t) => t.id === id)
  if (found) return found.nameFa || found.labelFa
  return id
}


// ─────────────────────────────────────────────
// INITIAL SEED RESOURCES (Including Aortic Coarctation Professional & Patient)
// ─────────────────────────────────────────────
export const INITIAL_DEPARTMENT_RESOURCES: DepartmentResource[] = [
  // 1. Nursing -> Cardiovascular -> Disease Education -> Aortic Coarctation (Professional)
  {
    id: 'res-nursing-aortic-coarctation',
    slug: 'aortic-coarctation',
    title: 'کوآرکتاسیون آئورت: راهنمای جامع پاتوفیزیولوژی، ارزیابی بالینی و تدابیر پرستاری',
    subtitle: 'بررسی بالینی بر اساس فصول قلب و عروق کتاب برونر و سودارث (Brunner & Suddarth)',
    summary: 'کوآرکتاسیون آئورت (Coarctation of the Aorta) یکی از نقایص مادرزادی شایع قلبی-عروقی است که با تنگی موضعی مجرای آئورت در نزدیکی لیگامان شریانی مشخص می‌گردد. این راهنما پاتوفیزیولوژی، تظاهرات مشخصه (اختلاف فشار خون اندام فوقانی و تحتانی)، اولویت‌های مراقبت پرستاری و تدابیر قبل و بعد از عمل جراحی/آنژیوپلاستی را تبیین می‌نماید.',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'disease_education',
    intendedAudience: 'professional',
    readTimeMinutes: 8,
    primarySource: "Brunner & Suddarth's Textbook of Medical-Surgical Nursing (15th Edition), Chapter: Assessment and Management of Patients with Vascular Disorders and Congenital Heart Anomalies.",
    reviewer: 'شورای علمی بایونوا',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-23T12:00:00.000Z',
    tags: ['پرستاری برونر', 'قلب و عروق', 'کوآرکتاسیون آئورت', 'نقص مادرزادی', 'مراقبت ویژه'],
    authorName: 'دپارتمان آموزش پرستاری بالینی بایونوا',
    sections: [
      {
        id: 'sec-1',
        title: '۱. تعریف و پاتوفیزیولوژی (Definition & Pathophysiology)',
        content: `کوآرکتاسیون آئورت عبارت است از باریک‌شدگی لومن آئورت، معمولاً در محل اتصال قوس آئورت به آئورت نزولی و بلافاصله پس از جدا شدن شریان ساب‌کلاوین چپ (ناحیه جوکستاداکتال / Juxtaductal).
این تنگی مکانیکی سد مقاومتی قابل توجهی در برابر خروج خون از بطن چپ ایجاد می‌کند. در نتیجه، افترلود بطن چپ به شدت افزایش یافته و منجر به هیپرتروفی جبرانی بطن چپ (LVH) می‌گردد. جریان خون به اندام‌های فوقانی و مغز با فشار بالا جریان می‌یابد، در حالی که جریان خون به احشای شکمی و اندام‌های تحتانی کاهش چشمگیر پیدا می‌کند. به مرور زمان، عروق کولترال بین شریان‌های بین‌دنده‌ای و سینه‌ای داخلی توسعه می‌یابند تا خون‌رسانی به اندام‌های پایین‌دست را حفظ کنند.`,
        keyPoints: [
          'تنگی لومن در مجاورت لیگامان شریانی (محل داکتوس آرتریوزوس جنینی)',
          'افزایش شدید افترلود بطن چپ و بروز هایپرتروفی هم‌مرکز (Concentric LVH)',
          'ایجاد جریان فرعی کولترال از طریق شریان‌های بین‌دنده‌ای که در رادیوگرافی قفسه سینه علامت مشخصه Rib Notching را ایجاد می‌کند'
        ]
      },
      {
        id: 'sec-2',
        title: '۲. تظاهرات بالینی و ارزیابی تشخیصی (Clinical Manifestations & Assessment)',
        content: `یافته شاخص بالینی در کوآرکتاسیون آئورت، عدم تقارن نبض‌ها و تفاوت معنادار در فشار خون بین اندام‌های فوقانی و تحتانی است:
• فشار خون در بازوها به طور قابل توجهی بالاتر از فشار خون در ران‌ها و مچ پا است (اختلاف فشار سیستولیک بیش از ۲۰ میلی‌متر جیوه).
• نبض‌های فمورال و پدال ضعیف، تاخیری یا کاملاً غیرقابل لمس هستند (Femoral-Radial Delay).
• بیماران بزرگسال ممکن است با سردردهای ضربان‌دار مکرر، سرگیجه، اپیستاکسی (خون‌دماغ)، خستگی زودرس پاها هنگام فعالیت، لنگش متناوب و سردی انتهای اندام‌های تحتانی مراجعه کنند.
• در سمع قلب، سوفل سیستولیک خشن معمولاً در فضای بین‌دنده‌ای دوم تا چهارم چپ در امتداد لبه استرنوم و به ویژه در فضای بین دو کتف (ناحیه بین‌کتفی خلفی) شنیده می‌شود.`,
        keyPoints: [
          'قانون طلایی ارزیابی: اندازه‌گیری فشار خون هر چهار اندام در تمام موارد پرفشاری خون مشکوک در جوانان',
          'علامت تاخیر نبض رادیال-فمورال (Radial-Femoral Delay)',
          'نمای کلاسیک عدد ۳ (Figure-of-3 sign) در گرافی قفسه سینه در محل تنگی آئورت'
        ]
      },
      {
        id: 'sec-3',
        title: '۳. تدابیر و فرایند مراقبت پرستاری برونر (Nursing Interventions & Care Process)',
        content: `بر اساس اصول پرستاری داخلی-جراحی برونر و سودارث، اهداف مراقبتی شامل کاهش بار کاری قلب، پایش دقیق پرفیوژن محیطی و پیشگیری از عوارض همودینامیک است:
۱. پایش مداوم همودینامیک: اندازه‌گیری دقیق و سریال فشار خون در هر دو دست و دست‌کم یک پا؛ مقایسه مداوم کیفیت نبض‌های محیطی.
۲. کنترل درد و استرس: کاهش فعالیت‌های فیزیکی که فشار خون سیستمیک را ناگهانی بالا می‌برند.
۳. مدیریت دارویی: تجویز دقیق داروهای کاهنده بار قلب از جمله بتا-بلوکرها، مهارکننده‌های ACE و در نوزادان، انفوزیون پروستاگلاندین E1 (آلپروستادیل) جهت باز نگه داشتن مجرای شریانی تا زمان مداخله جراحی.
۴. آماده‌سازی قبل از عمل: بررسی دقیق آزمایش‌های انعقادی، سازگاری خونی و رادیولوژی.`,
        keyPoints: [
          'پرهیز از اقدامات استرس‌زا که فشار سیستولیک مرکزی را افزایش می‌دهند',
          'مانیتورینگ دقیق افت فشار بعد از مداخله یا بازگشت فشار خون به سطوح بحرانی',
          'ثبت و گزارش فوری هرگونه علائم ایسکمی اندام‌های تحتانی'
        ]
      },
      {
        id: 'sec-4',
        title: '۴. مراقبت‌های پس از جراحی یا آنژیوپلاستی (Post-Procedural Nursing Care)',
        content: `مداخلات درمانی شامل رزکسیون جراحی با آناستوموز انتها به انتها، پچ آئورتوپلاستی، یا آنژیوپلاستی با بالون همراه با تعبیه استنت در بزرگسالان است:
• پایش هیپرتانسیون پارادوکسیکال (Paradoxical Hypertension): پس از اصلاح تنگی، فعال‌سازی رفلکس سمپاتیک و سیستم رنین-آنژیوتنسین ممکن است برای چند روز پرفشاری خون شدید ایجاد کند که نیازمند درمان وریدی فوری با نیتروپروساید یا لابتالول است.
• بررسی سندرم پس از کوآرکتاسیونکتومی (Post-Coarctectomy Syndrome): درد شکم، تب، لکوسیتوز و تندرنس ناشی از بازگشت ناگهانی جریان خون پرفشار به عروق مزانتریک (آرتریت مزانتریک). پرستار باید در صورت بروز اتساع شکم یا ملنا فوراً پزشک را مطلع سازد.
• پایش نبض‌های پا به صورت ساعتی جهت اطمینان از عدم ترومبوز حاد شریانی.`,
        keyPoints: [
          'پایش هوشیارانه هایپرتانسیون واکنشی (Paradoxical Hypertension)',
          'بررسی علائم حاد شکمی ناشی از آرتریت مزانتریک',
          'استراحت مطلق در بستر پس از آنژیوپلاستی فمورال و بررسی موضع خونریزی یا هماتوم'
        ]
      },
      {
        id: 'sec-5',
        title: '۵. آموزش‌های ترخیص و مراقبت‌های پایدار (Discharge Education)',
        content: `• آموزش شیوه مصرف منظم داروهای ضد فشار خون و عدم قطع ناگهانی آن‌ها.
• نحوه خودپایشی فشار خون خانگی و ثبت جدول فشار روزانه.
• آگاهی از علائم هشداردهنده از جمله تاری دید، تنگی نفس، سردرد شدید مقاوم و خستگی ناگهانی.
• نیاز به پروفیلاکسی آنتی‌بیوتیکی جهت پیشگیری از اندوکاردیت عفونی در پروسیجرهای دندان‌پزشکی طبق آخرین دستورالعمل AHA.
• برنامه‌ریزی برای اکوکاردیوگرافی دوره‌ای و MRI قلبی سالیانه جهت غربالگری تنگی مجدد (Re-coarctation) یا تشکیل آنوریسم آئورت.`,
        keyPoints: [
          'آموزش اندازه‌گیری صحیح فشار خون در منزل',
          'یادآوری پروفیلاکسی آنتی‌بیوتیکی اندوکاردیت قبل از مداخلات دندان‌پزشکی',
          'تاکید بر پیگیری بلندمدت به علت احتمال ریسک تنگی مجدد در طول زمان'
        ]
      }
    ],
    references: [
      {
        id: 'ref-1',
        text: "Brunner & Suddarth's Textbook of Medical-Surgical Nursing, 15th Edition. Wolters Kluwer, 2022. Section: Cardiovascular Disorders.",
        type: 'primary'
      },
      {
        id: 'ref-2',
        text: 'Stout KK, et al. 2018 AHA/ACC Guideline for the Management of Adults With Congenital Heart Disease: A Report of the American College of Cardiology/American Heart Association Task Force on Clinical Practice Guidelines. Circulation. 2019;139:e698–e800.',
        doi: '10.1161/CIR.0000000000000603',
        type: 'secondary'
      },
      {
        id: 'ref-3',
        text: 'European Society of Cardiology (ESC) Guidelines for the management of adult congenital heart disease (ACHD). European Heart Journal. 2021;42(41):4159-4245.',
        doi: '10.1093/eurheartj/ehaa554'
      }
    ]
  },

  // 2. Patient Education -> Aortic Coarctation (Accessible Patient Version)
  {
    id: 'res-patient-aortic-coarctation',
    slug: 'aortic-coarctation',
    title: 'کوآرکتاسیون آئورت چیست؟ راهنمای ساده برای بیماران و خانواده‌ها',
    subtitle: 'آشنایی با تنگی شریان اصلی بدن، نشانه‌ها، نحوه درمان و مراقبت‌های ضروری در منزل',
    summary: 'این راهنما به زبان ساده و قابل فهم برای بیماران، والدین و اعضای خانواده توضیح می‌دهد که کوآرکتاسیون آئورت چیست، چه علائمی ایجاد می‌کند، درمان آن چگونه انجام می‌شود و پس از بازگشت به منزل چه مراقبت‌هایی لازم است.',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'disease_education',
    intendedAudience: 'patient',
    readTimeMinutes: 5,
    primarySource: 'شورای آموزش بیمار و سلامت عمومی بایونوا با همکاری انجمن قلب آمریکا (AHA Patient Education)',
    reviewer: 'دکتر سینا ضیائی (پزشک و پژوهشگر ارشد بایونوا)',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-23T12:00:00.000Z',
    tags: ['آموزش بیمار', 'سلامت قلب', 'کوآرکتاسیون', 'فشار خون', 'مراقبت در منزل'],
    authorName: 'هسته آموزش بیمار و سلامت عمومی بایونوا',
    sections: [
      {
        id: 'p-sec-1',
        title: 'کوآرکتاسیون آئورت به زبان ساده چیست؟',
        content: `شریان آئورت بزرگ‌ترین رگ خونی بدن است که خون سرشار از اکسیژن را از قلب پمپاژ کرده و به تمام اندام‌های بدن (از مغز و بازوها گرفته تا شکم و پاها) می‌رساند.
در کوآرکتاسیون آئورت، بخشی از این رگ مانند یک شلنگ آب که فشرده شده باشد، دچار تنگی و باریکی موضعی است. به دلیل این تنگی، قلب برای عبور دادن خون مجبور است با قدرت بسیار بیشتری کار کند. در نتیجه فشار خون در نیمه بالایی بدن (سر، گردن و دست‌ها) افزایش می‌یابد و خون کمتری با فشار کمتر به نیمه پایینی بدن (شکم، پاها) می‌رسد.`,
        keyPoints: [
          'تنگی موضعی در مسیر اصلی خون‌رسانی بدن از قلب',
          'ایجاد فشار بیشتر در دست‌ها و سر، و کاهش جریان خون در پاها',
          'یک بیماری قابل درمان است که اکثر افراد پس از درمان زندگی کاملاً عادی را ادامه می‌دهند'
        ]
      },
      {
        id: 'p-sec-2',
        title: 'چه علائمی ممکن است در بیمار دیده شود؟',
        content: `در نوزادان و کودکان، نشانه‌ها ممکن است به صورت تنفس تند، خستگی سریع هنگام شیر خوردن و وزن نگرفتن باشد.
در نوجوانان و بزرگسالان، این وضعیت ممکن است تا مدت‌ها بدون علامت بماند و تصادفاً هنگام اندازه‌گیری فشار خون کشف شود. شایع‌ترین نشانه‌ها عبارتند از:
• سردردهای مکرر، به‌خصوص هنگام بیدار شدن یا فعالیت
• خون‌دماغ شدن‌های مکرر (اپیستاکسی)
• احساس سردی همیشگی در پاها یا درد و گرفتگی عضلات ساق پا هنگام پیاده‌روی (لنگش)
• تفاوت محسوس در نبض دست‌ها در مقایسه با نبض کشاله ران و پاها`,
        keyPoints: [
          'دست‌های گرم همراه با پاهای سرد و زودخسته شونده',
          'سردرد و تپش قلب ناشی از فشار خون بالا در نیمه فوقانی بدن',
          'کشف فشار خون بالا در سنین نوجوانی یا جوانی'
        ]
      },
      {
        id: 'p-sec-3',
        title: 'روش‌های درمان چگونه است؟',
        content: `کوآرکتاسیون آئورت با داروها به طور کامل برطرف نمی‌شود، بلکه هدف باز کردن مکانیکی تنگی است. دو روش اصلی درمان عبارتند از:
۱. درمان با آنژیوپلاستی و فنر (استنت): در بسیاری از نوجوانان و بزرگسالان، پزشک فوق‌تخصص قلب با یک لوله باریک (کاتتر) از طریق شریان کشاله ران وارد رگ شده، تنگی را با بالون باز می‌کند و برای جلوگیری از بسته شدن مجدد، یک لوله فلزی توری مخصوص (استنت) در محل قرار می‌دهد. این روش بدون باز کردن قفسه سینه انجام می‌شود.
۲. عمل جراحی ترمیمی: در نوزادان یا مواردی که تنگی پیچیده است، جراح بخش باریک رگ را برداشته و دو سر سالم آئورت را به هم پیوند می‌دهد.
پس از هر دو روش، پزشک ممکن است برای مدتی داروهای کنترل فشار خون تجویز کند.`,
        keyPoints: [
          'امکان درمان بدون جراحی باز از طریق استنت‌گذاری در بیشتر بیماران',
          'جراحی ترمیمی به عنوان درمان قطعی و ایمن در نوزادان و کودکان',
          'لزوم مصرف دقیق داروهای تجویزی پس از عمل'
        ]
      },
      {
        id: 'p-sec-4',
        title: 'مراقبت‌های لازم در منزل و فعالیت‌های روزمره',
        content: `• اندازه‌گیری منظم فشار خون: طبق دستور پزشک فشار خون خود را در منزل اندازه‌گیری کرده و در یک دفترچه یادداشت کنید.
• فعالیت‌های بدنی: پیاده‌روی سبک و فعالیت‌های هوازی ملایم بسیار مفید است. اما از وزنه‌برداری سنگین یا ورزش‌های ایزومتریک شدید که فشار داخل قفسه سینه را ناگهانی بالا می‌برند، قبل از مشورت با متخصص قلب خودداری کنید.
• ویزیت‌های دوره‌ای دندان‌پزشکی: قبل از هرگونه کار دندان‌پزشکی (مانند کشیدن دندان یا جرم‌گیری عمیق)، به دندان‌پزشک خود اطلاع دهید که سابقه مشکل آئورت دارید، زیرا ممکن است نیاز به مصرف یک دوز آنتی‌بیوتیک پیشگیرانه باشد.`,
        keyPoints: [
          'ثبت فشار خون روزانه در منزل',
          'پرهیز از ورزش‌های سنگین وزنه‌برداری بدون نظر پزشک',
          'اطلاع‌رسانی به دندان‌پزشک در مورد سابقه بیماری قلبی'
        ]
      },
      {
        id: 'p-sec-5',
        title: 'چه زمانی باید فوراً به اورژانس مراجعه کرد؟ (علائم خطر)',
        content: `در صورت مشاهده هر یک از علائم زیر، بدون معطلی با اورژانس (۱۱۵) تماس بگیرید یا به نزدیک‌ترین بخش اورژانس بیمارستان مراجعه کنید:
• احساس درد، فشار شدید یا سوزش در قفسه سینه، گردن یا پشت
• تنگی نفس ناگهانی یا دشواری در نفس کشیدن
• افزایش شدید و ناگهانی فشار خون همراه با تاری دید یا سرگیجه شدید
• خونریزی، تورم ناگهانی یا تغییر رنگ در محل ورود کاتتر در کشاله ران
• درد شدید و غیرمنتظره در شکم`,
        keyPoints: [
          'درد سینه یا تنگی نفس شدید نیازمند اقدام اورژانسی است',
          'سردرد شدید همراه با تاری دید نشانه صعود ناگهانی فشار خون است',
          'شماره اورژانس در ایران: ۱۱۵'
        ]
      }
    ],
    references: [
      {
        id: 'pref-1',
        text: 'American Heart Association (AHA): Coarctation of the Aorta - Patient and Caregiver Information.',
        url: 'https://www.heart.org'
      },
      {
        id: 'pref-2',
        text: 'CDC (Centers for Disease Control and Prevention): Congenital Heart Defects - Facts about Coarctation of the Aorta.',
        url: 'https://www.cdc.gov'
      }
    ]
  },

  // 3. Nursing Guidelines: Acute Coronary Syndrome Assessment Flowchart
  {
    id: 'res-nursing-acs-guidelines',
    slug: 'acs-triage-nursing-guideline',
    title: 'گایدلاین بالینی پرستاری در ارزیابی و تریاژ سندرم حاد کرونری (ACS)',
    subtitle: 'پروتکل اقدام سریع در تریاژ اورژانس و بخش مراقبت‌های ویژه بر اساس AHA/ACC 2025',
    summary: 'دستورالعمل گام‌به‌گام پرستاری در برخورد با بیمار دچار درد قفسه سینه، ثبت نوار قلب در کمتر از ۱۰ دقیقه، مانیتورینگ بیومارکرهای قلبی و رژیم درمانی اولیه MONA.',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'guidelines',
    intendedAudience: 'professional',
    readTimeMinutes: 6,
    primarySource: 'AHA/ACC Clinical Guidelines for Management of Acute Coronary Syndromes',
    reviewer: 'دکتر سینا ضیائی',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-05T08:00:00.000Z',
    updatedAt: '2026-10-23T11:00:00.000Z',
    tags: ['تریاژ', 'سندرم کرونری', 'نوار قلب', 'پرستاری اورژانس'],
    sections: [
      {
        id: 'acs-1',
        title: 'هدف طلایی: نوار قلب در کمتر از ۱۰ دقیقه',
        content: 'در هر بیماری که با احساس سنگینی یا درد فشارنده در قفسه سینه، تعریق سرد، تنگی نفس یا حالت تهوع بدون علت واضح مراجعه می‌کند، اخذ نوار قلب ۱۲ لید (ECG) ظرف ۱۰ دقیقه اول ورود، اولویت قطعی پرستاری است.',
        keyPoints: ['بررسی فوری صعود قطعه ST (STEMI)', 'آماده‌سازی برای انتقال مستقیم به بخش کت‌لب']
      },
      {
        id: 'acs-2',
        title: 'پادمان درمانی اولیه پرستاری (MONA Protocols)',
        content: 'تجویز اکسیژن فقط در صورت افت اشباع اکسیژن (SpO2 < 90%)، تجویز آسپیرین جویدنی (۱۶۰ تا ۳۲۵ میلی‌گرم)، نیتروگلیسیرین زیرزبانی (در غیاب مصرف مهارکننده‌های PDE5 و افت فشار)، و تسکین درد با ضددردهای استاندارد.',
        keyPoints: ['پایش مداوم فشار خون قبل و بعد از نیترات', 'اخذ مسیر وریدی دوطرفه با برانول درشت']
      }
    ],
    references: [
      {
        id: 'ref-acs',
        text: '2025 AHA/ACC Guideline for the Evaluation and Diagnosis of Chest Pain. Circulation. 2025.',
        type: 'primary'
      }
    ]
  },

  // 4. Medicine Cardiology: Heart Failure Management Guideline
  {
    id: 'res-med-heart-failure-guideline',
    slug: 'heart-failure-reduced-ef',
    title: 'رویکرد فارماکوتراپی چهارگانه در نارسایی قلبی با کسر تخلیه‌ای کاهش‌یافته (HFrEF)',
    subtitle: 'مرور جامع گایدلاین‌های ESC و ACC در به‌کارگیری استراتژی چهار ستون اصلی درمان (Four Pillars)',
    summary: 'معرفی جامع درمان‌های استاندارد بهبوددهنده بقا در HFrEF شامل مهارکننده‌های SGLT2، ARNI (ساکوبیتریل/والسارتان)، بتا-بلوکرهای شواهدمحور و آنتاگونیست‌های گیرنده مینرالوکورتیکوئید (MRA).',
    department: 'medicine',
    bodySystem: 'cardiology',
    resourceType: 'guidelines',
    intendedAudience: 'professional',
    readTimeMinutes: 7,
    primarySource: '2024 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure',
    reviewer: 'دکتر سینا ضیائی',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-10T14:00:00.000Z',
    updatedAt: '2026-10-23T11:00:00.000Z',
    tags: ['نفرولوژی و قلب', 'HFrEF', 'داروهای نوین', 'SGLT2 inhibitors'],
    sections: [
      {
        id: 'hf-1',
        title: 'چهار ستون اصلی درمان بقا (Four Pillar Therapy)',
        content: 'بر خلاف رویکردهای سنتی پلکانی، دستورالعمل‌های نوین توصیه می‌کنند هر چهار دسته دارویی شامل ARNI، بتا-بلوکر (کارودیلول، متوپرولول سوکسینات یا بیزوپرولول)، MRA (اسپیرونولاکتون یا اپلرنون) و مهارکننده SGLT2 (داپاگلیفلوزین یا امپاگلیفلوزین) در سریع‌ترین زمان ممکن آغاز شوند.',
        keyPoints: ['کاهش مرگ‌ومیر قلبی-عروقی و بستری در بیمارستان تا بیش از ۶۰ درصد', 'پایش عملکرد کلیوی و پتاسیم سرم']
      }
    ],
    references: [
      {
        id: 'ref-hf',
        text: 'McDonagh TA, et al. 2023 Focused Update of the 2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure. Eur Heart J. 2023;44(37):3627-3639.',
        doi: '10.1093/eurheartj/ehad195',
        type: 'primary'
      }
    ]
  },

  // 5. Patient Education -> Diabetic Foot Care
  {
    id: 'res-patient-diabetic-foot',
    slug: 'diabetic-foot-care-guide',
    title: 'مراقبت روزانه از پای دیابتی: اصول محافظت از زخم و سلامت پا',
    subtitle: 'راهنمای کاربردی برای افراد مبتلا به دیابت نوع ۱ و ۲ و مراقبان آنها',
    summary: 'دیابت به مرور زمان می‌تواند حس پاها را کاهش دهد و خون‌رسانی را ضعیف کند. در این راهنما یاد می‌گیرید چگونه با ۵ دقیقه وارسی روزانه، کفش مناسب و بهداشت اصولی، از ایجاد زخم‌های خطرناک پیشگیری نمایید.',
    department: 'nursing',
    bodySystem: 'endocrine',
    resourceType: 'disease_education',
    intendedAudience: 'patient',
    readTimeMinutes: 4,
    primarySource: 'شورای آموزش بیمار و پیشگیری از دیابت بایونوا',
    reviewer: 'دکتر سینا ضیائی',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-12T09:00:00.000Z',
    updatedAt: '2026-10-23T10:00:00.000Z',
    tags: ['دیابت', 'پای دیابتی', 'پیشگیری از زخم', 'مراقبت خانگی'],
    sections: [
      {
        id: 'dia-1',
        title: 'چرا وارسی هر روزه پا در افراد دیابتی حیاتی است؟',
        content: 'قند خون بالا در طول سال‌ها اعصاب حسی پا را تضعیف می‌کند (نوروپاتی دیابتی). این باعث می‌شود فرد ورود یک سنگ‌ریزه کوچک، تاول یا خراشیدگی را احساس نکند. اگر این خراشیدگی به موقع دیده نشود، می‌تواند به عفونت و زخم عمیق تبدیل شود.',
        keyPoints: ['هر شب با یک آینه کوچک کف پاها و لای انگشتان را بررسی کنید', 'در صورت مشاهده قرمزی، ترشح یا تاول فوراً به پزشک مراجعه کنید']
      },
      {
        id: 'dia-2',
        title: 'نکات طلایی برای انتخاب کفش و جوراب',
        content: 'هرگز بدون کفش و حتی در منزل پا برهنه راه نروید. همیشه جوراب‌های نخی با رنگ روشن (برای دیدن لکه‌های خون احتمالی) بپوشید. کفش‌ها باید جلوی پهن داشته باشند و انگشتان را تحت فشار قرار ندهند.',
        keyPoints: ['پرهیز از پابرهنه راه رفتن روی فرش، سنگ و ساحل', 'شستشوی روزانه با آب ولرم (نه داغ) و خشک کردن کامل بین انگشتان']
      }
    ],
    references: [
      {
        id: 'dia-ref',
        text: 'American Diabetes Association (ADA): Standards of Care in Diabetes - Foot Care.',
        url: 'https://diabetes.org'
      }
    ]
  }
]
