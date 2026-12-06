import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  ShieldCheck,
  HelpCircle,
  ChevronDown,
  ArrowRight,
  CheckCircle2,
  Mail,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { OFFICIAL_COMPANY_NAME } from '@/lib/sitePresentation'
import { useSiteContent } from '@/context/SiteContentContext'
import { apiFetch } from '@/lib/api'

export const DEFAULT_FAQ_ITEMS = [
  {
    q: 'چگونه در دوره‌ها و کارگاه‌های بایونوا ثبت‌نام کنم؟',
    a: 'از بخش «دوره‌ها و کارگاه‌ها» رویداد مورد نظر خود را انتخاب کرده و روی دکمه ثبت‌نام کلیک کنید. برای رویدادهای رایگان ثبت‌نام بلافاصله تأیید می‌شود و برای دوره‌های دارای شهریه، پس از واریز کارت‌به‌کارت و ثبت کد پیگیری، کارشناسان مالی رسید شما را در کمترین زمان تأیید می‌کنند.',
  },
  {
    q: 'پس از تأیید پرداخت، لینک جلسه و فایل‌های دوره را از کجا ببینم؟',
    a: 'به محض تأیید ثبت‌نام، اعلان تأیید در زنگوله بالای سایت نمایش داده می‌شود و لینک ورود به جلسه، اسلایدها و ویدیوهای ضبط‌شده در «پنل کاربری من» (تب دوره‌ها) فعال خواهد شد.',
  },
  {
    q: 'حضور و غیاب جلسات چگونه ثبت می‌شود؟',
    a: 'در طول جلسه، مدرس یا ادمین رویداد کد QR یا لینک حضور و غیاب را نمایش می‌دهد. کافی است با حساب کاربری خود وارد سایت باشید و لینک را باز کنید تا حضور شما به‌صورت رسمی در سوابق ثبت شود.',
  },
  {
    q: 'شرایط دریافت گواهی‌نامه رسمی و استعلام اصالت آن چیست؟',
    a: 'پس از اتمام دوره و احراز شرایط حضور و ارزیابی، گواهی‌نامه رسمی در پنل کاربری شما صادر می‌شود. هر گواهی‌نامه دارای شناسه یکتاست که دانشگاه‌ها و کارفرمایان می‌توانند از صفحه «استعلام گواهی‌نامه» اصالت آن را بررسی کنند.',
  },
  {
    q: 'بانک سؤال و آزمون‌های زمان‌دار دپارتمان‌ها چگونه کار می‌کند؟',
    a: 'در بخش «دپارتمان‌های تخصصی»، می‌توانید سؤال‌های استاندارد با پاسخ تشریحی را مطالعه کنید، آزمون زمان‌دار شخصی‌سازی‌شده بسازید، برنامه مطالعه روزانه تنظیم کنید و اشتباهات خود را با سیستم مرور فاصله‌دار تمرین کنید.',
  },
  {
    q: 'اگر رمز عبور خود را فراموش کردم چه کار کنم؟',
    a: 'از لینک «رمز عبور را فراموش کرده‌اید؟» در صفحه ورود استفاده کنید تا کد یک‌بارمصرف بازیابی به ایمیل شما ارسال شود. در صورت نیاز به راهنمایی بیشتر می‌توانید از طریق فرم تماس با ما یا پشتیبانی تیکت ثبت کنید.',
  },
]

function CustomLegalBlocks({ text }: { text: string }) {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)

  return (
    <div className="space-y-6">
      {blocks.map((block, idx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
        const heading = lines.length > 1 ? lines[0] : ''
        const bodyLines = lines.length > 1 ? lines.slice(1) : lines
        return (
          <section key={idx} className="space-y-2">
            {heading && (
              <h2 className="text-lg font-extrabold text-navy dark:text-white">{heading}</h2>
            )}
            {bodyLines.map((line, lineIdx) => (
              <p key={lineIdx} className="whitespace-pre-line">
                {line}
              </p>
            ))}
          </section>
        )
      })}
    </div>
  )
}

export function TermsPage() {
  const { getContent } = useSiteContent()
  const customTerms = getContent('legal_terms_text', '').trim()
  const [refundPolicy, setRefundPolicy] = useState<{ deductionPercent: number; refundPercent: number }>({
    deductionPercent: 10,
    refundPercent: 90,
  })

  useEffect(() => {
    let active = true
    apiFetch('/api/policies/refund-policy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        const deduction = Number(data.deductionPercent)
        if (Number.isInteger(deduction) && deduction >= 0 && deduction <= 100) {
          setRefundPolicy({
            deductionPercent: deduction,
            refundPercent: 100 - deduction,
          })
        }
      })
      .catch(() => {
        // fallback cleanly to default 10% / 90%
      })
    return () => {
      active = false
    }
  }, [])

  const deductionText = refundPolicy.deductionPercent.toLocaleString('fa-IR')
  const refundText = refundPolicy.refundPercent.toLocaleString('fa-IR')

  const refundPolicySection = (
    <section
      id="refund-policy"
      aria-labelledby="refund-policy-heading"
      className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5"
    >
      <h2 id="refund-policy-heading" className="text-lg font-extrabold text-navy dark:text-white">
        ۴. سیاست انصراف و استرداد وجه (اطلاع‌رسانی عمومی)
      </h2>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        مفاد این بخش صرفاً جهت اطلاع‌رسانی شفاف به فراگیران و مشتریان تدوین شده است. درخواست‌های انصراف به‌صورت دستی توسط کارشناسان بایونوا بررسی و پیگیری می‌شوند.
      </p>
      <ul className="space-y-2 list-disc list-inside">
        <li>
          <strong>انصراف پیش از شروع دوره یا رویداد:</strong> در صورت ثبت درخواست انصراف پیش از آغاز رسمی دوره یا کارگاه،{' '}
          <strong>{deductionText}٪</strong> به عنوان کارمزد و کسورات اجرایی کسر شده و{' '}
          <strong>{refundText}٪</strong> از مبلغ پرداختی مشتری مسترد می‌گردد.
        </li>
        <li>
          <strong>انصراف پس از شروع دوره یا رویداد:</strong> پس از آغاز رسمی دوره یا رویداد، انصراف به درخواست مشتری مشمول بازگشت وجه نخواهد بود (غیرقابل استرداد است).
        </li>
        <li>
          <strong>لغو دوره یا رویداد توسط بایونوا:</strong> در صورتی که هر دوره یا رویدادی از سوی بایونوا لغو شود، مشتریان مبلغ پرداختی خود را به‌صورت کامل (<strong>۱۰۰٪</strong> بدون کسر وجه) دریافت خواهند کرد.
        </li>
        <li>
          <strong>فرایند بررسی و بازگشت وجه به‌صورت دستی:</strong> برای درخواست انصراف یا استرداد، مشتریان باید مستقیماً با پشتیبانی بایونوا تماس بگیرند یا پیام خود را ثبت کنند. کارشناسان بایونوا هر درخواست را به‌صورت دستی بررسی و نتیجه و واریز را انجام می‌دهند.
        </li>
        <li>
          <strong>اولویت حقوق قانونی مصرف‌کنندگان:</strong> کلیه حقوق آمره و الزامی حمایت از مصرف‌کنندگان مطابق با قوانین جمهوری اسلامی ایران در هر حال مقدم بر این ضوابط بوده و لازم‌الاجرا است.
        </li>
      </ul>
    </section>
  )

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PageHeader
        no="09"
        titleEn="Terms & Refund Policy"
        title="قوانین و مقررات و شرایط استرداد"
        description={`ضوابط رسمی استفاده از خدمات آموزشی، پژوهشی و رویدادهای سامانه بایونوا (شرکت ${OFFICIAL_COMPANY_NAME}).`}
      />
      <main className="container-x max-w-4xl py-12 space-y-6">
        <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm space-y-8 text-sm leading-8 text-slate-700 dark:text-slate-300">
          {customTerms ? (
            <>
              <CustomLegalBlocks text={customTerms} />
              {refundPolicySection}
            </>
          ) : (
            <>
              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  ۱. هویت حقوقی و دامنه خدمات
                </h2>
                <p>
                  سامانه «بایونوا» نام تجاری رسمی شرکت <strong>{OFFICIAL_COMPANY_NAME}</strong> است. کلیه دوره‌ها، کارگاه‌ها،
                  بانک‌های سؤال، جزوات آموزشی، منابع آموزش به بیمار و مشاوره‌های پژوهشی ارائه‌شده در این وب‌سایت مطابق با قوانین
                  جمهوری اسلامی ایران و مقررات تجارت الکترونیک ارائه می‌گردد.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white">۲. اخلاق پژوهش و مشاوره علمی</h2>
                <p>
                  خدمات مشاوره پژوهشی بایونوا صرفاً در چارچوب آموزش روش پژوهش، تحلیل آماری، راهنمایی تدوین پروپوزال و ویرایش
                  علمی ارائه می‌شود. خرید خدمات یا ثبت سفارش به هیچ عنوان به معنای خرید جایگاه نویسندگی، تدوین غیرقانونی
                  پایان‌نامه یا تضمین پذیرش و چاپ مقاله در مجلات نیست.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white">۳. ثبت‌نام، پرداخت و تأیید رسید</h2>
                <ul className="space-y-2 list-disc list-inside">
                  <li>ثبت‌نام در دوره‌ها و رویدادهای دارای شهریه پس از واریز وجه و تأیید رسید توسط واحد مالی قطعی می‌شود.</li>
                  <li>ثبت‌نام در رویدادهای رایگان به‌صورت آنی پس از تکمیل فرم ثبت‌نام فعال می‌گردد.</li>
                  <li>مسئولیت صحت اطلاعات هویتی (نام فارسی و انگلیسی) جهت درج در گواهی‌نامه‌ها بر عهده شرکت‌کننده است.</li>
                </ul>
              </section>

              {refundPolicySection}

              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white">۵. مالکیت فکری و حق نشر</h2>
                <p>
                  کلیه ویدیوهای ضبط‌شده، اسلایدها، نوانوت‌ها، سؤال‌های تألیفی و پاسخ‌های تشریحی متعلق به شرکت{' '}
                  {OFFICIAL_COMPANY_NAME} (بایونوا) است. هرگونه بازنشر، فروش مجدد یا اشتراک‌گذاری غیرمجاز محتوای دارای حق دسترسی
                  محدود، پیگرد قانونی خواهد داشت.
                </p>
              </section>
            </>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <Link to="/privacy" className="font-bold text-primary hover:underline">
              مطالعه سیاست حریم خصوصی ←
            </Link>
            <Link to="/contact" className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:text-primary">
              <Mail className="h-3.5 w-3.5" />
              ارتباط با پشتیبانی و واحد حقوقی
            </Link>
          </div>
        </article>
      </main>
    </div>
  )
}

export function PrivacyPage() {
  const { getContent } = useSiteContent()
  const customPrivacy = getContent('legal_privacy_text', '').trim()

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PageHeader
        no="10"
        titleEn="Privacy Policy"
        title="سیاست حریم خصوصی و حفاظت از داده‌ها"
        description={`چگونگی جمع‌آوری، نگهداری و محافظت از اطلاعات کاربران در سامانه بایونوا (شرکت ${OFFICIAL_COMPANY_NAME}).`}
      />
      <main className="container-x max-w-4xl py-12 space-y-6">
        <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm space-y-8 text-sm leading-8 text-slate-700 dark:text-slate-300">
          {customPrivacy ? (
            <CustomLegalBlocks text={customPrivacy} />
          ) : (
            <>
              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                  ۱. اطلاعاتی که دریافت می‌کنیم
                </h2>
                <p>
                  برای ارائه خدمات آموزشی، صدور گواهی‌نامه‌های معتبر و اطلاع‌رسانی زمان جلسات، تنها اطلاعات ضروری شامل نام و نام
                  خانوادگی، ایمیل، شماره تماس، مقطع و رشته تحصیلی و سوابق ثبت‌نام و حضور در دوره‌ها دریافت و ذخیره می‌شود.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white">۲. امنیت رمز عبور و ذخیره رمزنگاری‌شده</h2>
                <ul className="space-y-2 list-disc list-inside">
                  <li>رمز عبور کاربران هرگز به‌صورت متن ساده ذخیره نمی‌شود و با الگوریتم استاندارد <code dir="ltr">scrypt</code> هش می‌گردد.</li>
                  <li>اطلاعات پایگاه داده و نشست‌های کاربری با مکانیزم‌های رمزنگاری استاندارد محافظت می‌شوند.</li>
                  <li>رسیدهای بانکی، مدارک و فایل‌های اختصاصی هر کاربر صرفاً برای خود کاربر و تیم مالی مجاز قابل مشاهده است.</li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white">۳. عدم فروش یا افشای اطلاعات</h2>
                <p>
                  شرکت {OFFICIAL_COMPANY_NAME} متعهد می‌شود اطلاعات تماس و سوابق کاربران را به هیچ شخص یا نهاد ثالث تجاری
                  نفروشد و جز در موارد ارسال اطلاع‌رسانی‌های رسمی دوره (پیامک یا ایمیل) یا الزامات قانونی استفاده نکند.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-lg font-extrabold text-navy dark:text-white">۴. حقوق کاربران</h2>
                <p>
                  شما در هر زمان می‌توانید از طریق صفحه{' '}
                  <Link to="/account" className="text-primary font-bold hover:underline">
                    تنظیمات حساب کاربری
                  </Link>{' '}
                  اطلاعات خود را ویرایش کنید، رمز عبور را تغییر دهید یا از طریق تیکت پشتیبانی درخواست بررسی اطلاعات حساب خود را
                  ثبت نمایید.
                </p>
              </section>
            </>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <Link to="/terms" className="font-bold text-primary hover:underline">
              مطالعه قوانین و مقررات ←
            </Link>
            <Link to="/faq" className="font-bold text-slate-600 dark:text-slate-300 hover:text-primary">
              پرسش‌های متداول
            </Link>
          </div>
        </article>
      </main>
    </div>
  )
}

export function FaqPage() {
  const { getContent } = useSiteContent()
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  const faqItems = useMemo(() => {
    const raw = getContent('legal_faq_json', '').trim()
    if (!raw) return DEFAULT_FAQ_ITEMS
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed
          .filter((item) => item && typeof item.q === 'string' && typeof item.a === 'string' && item.q.trim() && item.a.trim())
          .map((item) => ({ q: item.q.trim(), a: item.a.trim() }))
        if (clean.length > 0) return clean
      }
    } catch {
      // fallback to defaults
    }
    return DEFAULT_FAQ_ITEMS
  }, [getContent])

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PageHeader
        no="08"
        titleEn="Frequently Asked Questions"
        title="پرسش‌های متداول"
        description="پاسخ پرسش‌های پرتکرار درباره ثبت‌نام دوره‌ها، بانک سؤال، حضور و غیاب و صدور گواهی‌نامه‌های بایونوا."
      />

      <main className="container-x max-w-3xl py-12 space-y-6">
        <div className="space-y-3">
          {faqItems.map((item, idx) => {
            const isOpen = openIndex === idx
            return (
              <div
                key={`${item.q}-${idx}`}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-right text-sm font-bold text-navy dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                    <span>{item.q}</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-primary' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-4 text-xs sm:text-sm leading-8 text-slate-600 dark:text-slate-300 bg-slate-50/40 dark:bg-slate-950/30 whitespace-pre-line">
                    {item.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div className="rounded-2xl border border-primary/20 bg-primary/5 dark:bg-primary/10 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-navy dark:text-white flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              پاسخ سؤال خود را پیدا نکردید؟
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              تیم پشتیبانی علمی و فنی بایونوا آماده راهنمایی شماست.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy text-white dark:bg-primary px-5 py-2.5 text-xs font-bold hover:opacity-90 transition shrink-0"
          >
            <span>تماس با پشتیبانی</span>
            <ArrowRight className="h-3.5 w-3.5 rotate-180" />
          </Link>
        </div>
      </main>
    </div>
  )
}
