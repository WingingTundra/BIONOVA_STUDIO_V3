import { apiFetch } from '@/lib/api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Instagram,
  Youtube,
  Linkedin,
  Send,
  Globe,
  Video,
  Twitter,
  Github,
  Mail,
  Phone,
  Clock,
  MapPin,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { site } from '@/data/site'
import { useContent } from '@/context/ContentContext'
import { gregorianToJalali, toPersianDigits } from '@/lib/persianDate'

interface SocialItem {
  id?: string
  platform: string
  label: string
  href: string
  icon?: string
}

const ENAMAD_INQUIRY_URL = 'https://trustseal.enamad.ir/?id=8899957&Code=9oM0IMgr3c86Viij1NuFIpxPamoRl2wm'
const ENAMAD_SEAL_HTML =
  `<a referrerpolicy='origin' target='_blank' href='${ENAMAD_INQUIRY_URL}'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=8899957&Code=9oM0IMgr3c86Viij1NuFIpxPamoRl2wm' alt='' style='cursor:pointer' code='9oM0IMgr3c86Viij1NuFIpxPamoRl2wm'></a>`

export function Footer() {
  const { content } = useContent()
  const isLocalPreview = ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname)
  const [socialLinks, setSocialLinks] = useState<SocialItem[]>([
    { platform: 'instagram', label: 'اینستاگرام بایونوا', href: 'https://www.instagram.com/bionova_ac' },
    { platform: 'telegram', label: 'کانال تلگرام بایونوا', href: 'https://t.me/bionova_ac' },
    {
      platform: 'linkedin',
      label: 'صفحه لینکدین شرکت آینده‌سازان زیست‌پژوه',
      href: 'https://linkedin.com/company/bionova-biotech',
    },
    { platform: 'youtube', label: 'کانال یوتیوب بایونوا', href: 'https://www.youtube.com/@Bionova_ac' },
    { platform: 'aparat', label: 'کانال رسمی آپارات', href: 'https://aparat.com/bionova_ac' },
  ])

  const [contactInfo, setContactInfo] = useState(site.contact)
  const [companyName, setCompanyName] = useState(site.companyName)
  const [brandDesc, setBrandDesc] = useState('')

  useEffect(() => {
    apiFetch('/api/social-links')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const active = data
            .filter((l: any) => l.active !== false && l.showInFooter !== false)
            .map((l: any) => ({
              id: l.id,
              platform: l.platform || 'other',
              label: l.title,
              href: l.url,
              icon: l.icon,
            }))
          if (active.length > 0) setSocialLinks(active)
        }
      })
      .catch(() => {})

    apiFetch('/api/site/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.contact) setContactInfo(data.contact)
        if (data && typeof data.companyName === 'string' && data.companyName.trim()) {
          setCompanyName(data.companyName.trim())
        }
        if (data && typeof data.description === 'string' && data.description.trim()) {
          setBrandDesc(data.description.trim())
        }
      })
      .catch(() => {})
  }, [content.site])

  const renderSocialIcon = (platform: string) => {
    const p = platform.toLowerCase()
    switch (p) {
      case 'instagram':
        return <Instagram className="h-4 w-4" />
      case 'telegram':
        return <Send className="h-4 w-4" />
      case 'youtube':
        return <Youtube className="h-4 w-4" />
      case 'linkedin':
        return <Linkedin className="h-4 w-4" />
      case 'github':
        return <Github className="h-4 w-4" />
      case 'twitter':
      case 'x':
        return <Twitter className="h-4 w-4" />
      case 'aparat':
        return <Video className="h-4 w-4" />
      default:
        return <Globe className="h-4 w-4" />
    }
  }

  return (
    <footer className="bg-navy text-white border-t border-white/10" dir="rtl">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1.15fr_176px] lg:gap-10">
        {/* Column 1: Brand & Socials */}
        <div className="space-y-5">
          <Logo light />
          <p className="text-xs leading-7 text-white/75 max-w-sm">
            {brandDesc ||
              `بایونوا (${companyName})؛ سامانه تخصصی آموزش بالینی، پژوهش علوم پزشکی، بانک سؤال و صدور گواهی‌نامه‌های معتبر آموزشی.`}
          </p>

          <div className="pt-1">
            <p className="text-xs font-bold text-violet-300 mb-3">شبکه‌های اجتماعی و کانال‌های رسمی</p>
            <div className="flex flex-wrap items-center gap-2">
              {socialLinks.map((s) => (
                <a
                  key={s.label + s.href}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-violet-400 hover:bg-violet-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                >
                  {renderSocialIcon(s.platform)}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Column 2: Quick Navigation */}
        <div>
          <h3 className="mb-4 text-sm font-extrabold text-violet-300">بخش‌های سامانه</h3>
          <ul className="space-y-2.5 text-sm text-white/75">
            {[
              { to: '/patient-education', label: 'آموزش به بیمار و خانواده' },
              { to: '/departments', label: 'آموزش تخصصی' },
              { to: '/research-education', label: 'مرکز آموزش و خدمات پژوهشی' },
              { to: '/services', label: 'مرکز خدمات علمی و دیجیتال' },
              { to: '/archives', label: 'آرشیو رویدادها و گالری' },
              { to: '/verify-certificate', label: 'استعلام اصالت گواهی‌نامه' },
              { to: '/about', label: 'درباره ما' },
              { to: '/contact', label: 'تماس با ما' },
            ].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="inline-block text-xs sm:text-sm transition-colors hover:text-white"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Contact Information */}
        <div>
          <h3 className="mb-4 text-sm font-extrabold text-violet-300">ارتباط و پشتیبانی</h3>
          <ul className="space-y-3.5 text-sm text-white/75">
            <li className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-violet-300 shrink-0" />
              <a
                href={`mailto:${contactInfo.email}`}
                dir="ltr"
                className="font-mono text-xs hover:text-white transition-colors"
              >
                {contactInfo.email}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-violet-300 shrink-0" />
              <span dir="ltr" className="font-mono text-xs tabular-nums">
                {contactInfo.phone}
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 text-violet-300 shrink-0" />
              <span className="text-xs leading-6">{contactInfo.hours}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-violet-300 shrink-0 mt-0.5" />
              <span className="text-xs leading-6">{contactInfo.address || 'مشهد'}</span>
            </li>
          </ul>
        </div>

        {/* Column 4: Refined Enamad Trust Badge */}
        <div id="enamad" className="flex scroll-mt-32 flex-col items-start lg:items-center">
          <h3 className="mb-4 text-sm font-extrabold text-violet-300">مجوز و اعتماد</h3>
          <div className="flex w-[160px] flex-col items-center justify-center rounded-2xl border border-white/15 bg-white px-3.5 py-3.5 text-center shadow-md transition-transform duration-200 hover:-translate-y-0.5">
            {isLocalPreview ? (
              <p className="text-xs leading-6 text-slate-600">اینماد از دامنهٔ اصلی بایونوا قابل استعلام است.</p>
            ) : (
              <div
                className="flex h-[104px] w-full items-center justify-center [&_a]:inline-flex [&_a]:items-center [&_a]:justify-center [&_img]:h-24 [&_img]:w-auto [&_img]:max-w-[124px] [&_img]:object-contain"
                aria-label="نماد اعتماد الکترونیکی (اینماد) بایونوا"
                dangerouslySetInnerHTML={{ __html: ENAMAD_SEAL_HTML }}
              />
            )}
            <a
              href={isLocalPreview ? 'https://bionovaac.ir/#enamad' : ENAMAD_INQUIRY_URL}
              target="_blank"
              referrerPolicy="origin"
              className="mt-2 flex min-h-11 w-full items-center justify-center border-t border-slate-100 pt-2 text-xs font-bold text-violet-800 underline underline-offset-4"
            >
              {isLocalPreview ? 'رفتن به سایت اصلی' : 'استعلام اصالت اینماد'}
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="border-t border-white/10 bg-black/15">
        <div className="container-x py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/70">
          <span>
            ©{' '}
            {(() => {
              const now = new Date()
              const { jy } = gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate())
              return toPersianDigits(jy)
            })()}{' '}
            بایونوا، {companyName}؛ همه حقوق محفوظ است.
          </span>
          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <Link to="/faq" className="hover:text-white transition-colors">
              پرسش‌های متداول
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              قوانین و مقررات
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              حریم خصوصی
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
