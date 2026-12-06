import { TeamManager } from './TeamManager'
import { AboutVideoManager } from './AboutVideoManager'
import { ArchiveButton } from './ArchiveControls'
import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import {
  Globe,
  Save,
  Plus,
  Trash2,
  Phone,
  Sparkles,
  RefreshCw,
  LayoutTemplate,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { useContent } from '@/context/ContentContext'
import { useSiteContent } from '@/context/SiteContentContext'
import { useAdminWorkspace } from '@/context/AdminWorkspaceContext'
import { useAuth } from '@/context/AuthContext'
import { DEFAULT_FAQ_ITEMS } from '@/pages/LegalPages'
import { Building2, ExternalLink } from 'lucide-react'

const HOME_CMS_DEFAULTS: Record<string, string> = {
  home_hero_eyebrow: 'زیست‌بوم آموزش و پژوهش علوم پزشکی',
  home_hero_title_line1: 'از یادگیری،',
  home_hero_title_line2: 'تا کشفِ فردا.',
  home_hero_intro: 'هر کشف بزرگ، با یک پرسش آغاز می‌شود. با بایونوا، مسیر دانش را به تجربه‌ای تازه تبدیل کنید.',
  home_hero_cta_primary_label: 'مسیر خود را پیدا کنید',
  home_hero_cta_secondary_label: 'دنیای بایونوا',
  home_hero_meta_1: 'آموزش سلامت',
  home_hero_meta_2: 'مهارت‌های بالینی',
  home_hero_meta_3: 'توانمندسازی پژوهشی',
  home_paths_title_1: 'یک نقطهٔ شروع،',
  home_paths_title_2: 'سه مسیر برای پیشرفت.',
  home_paths_subtitle: 'برای هر مرحله از مسیر شما، دنیایی از یادگیری در دسترس است.',
  home_path_1_label: 'برای بیمار و خانواده',
  home_path_1_title: 'سلامت، به زبان ساده',
  home_path_1_desc: 'راهنماهای کاربردی برای شناخت بیماری‌ها، مراقبت در منزل و تصمیم‌های آگاهانه‌تر.',
  home_path_1_action: 'آموزش بیمار و خانواده',
  home_path_2_label: 'برای دانشجویان و کادر درمان',
  home_path_2_title: 'دانش را به مهارت تبدیل کنید',
  home_path_2_desc: 'دپارتمان‌های تخصصی، آموزش‌های بالینی و آزمون‌هایی برای عمیق‌تر یاد گرفتن.',
  home_path_2_action: 'ورود به دپارتمان‌های بالینی',
  home_path_3_label: 'برای پژوهشگران علوم پزشکی',
  home_path_3_title: 'از پرسش، تا پژوهش',
  home_path_3_desc: 'آموزش مهارت‌های پژوهشی، تازه‌های علم و راهنمایی در مسیر نگارش و انتشار مقاله.',
  home_path_3_action: 'کشف مرکز پژوهش',
  home_identity_title: 'هویت و رسالت بایونوا',
  about_mission: 'ارتقای سطح علمی و پژوهشی دانشجویان علوم پزشکی از طریق آموزش‌های مهارت‌محور، راهنمایی تخصصی و دسترسی به منابع استاندارد جهانی.',
  about_vision: 'تبدیل شدن به مرجع اول آموزش‌های پژوهشی و توانمندسازی دانشگاهی در حوزه‌ی علوم پزشکی و سلامت در سطح کشور و منطقه.',
  home_research_title: 'ریسرچ‌الرت؛ تازه‌های پژوهش پزشکی',
  home_courses_title: 'دوره‌های فشرده و دوره‌های تخصصی',
  home_notes_title: 'نوانوت؛ جزوات و خلاصه‌درس‌های هوشمند',
  home_notes_desc: 'جزوه‌های ساختاریافته، نقشه‌های ذهنی و یادداشت‌های بالینی دسته‌بندی‌شده بر پایه موضوع و فصل برای مطالعه سریع و عمیق.',
  home_notes_spotlight_title: 'از پراکندگی جزوات، به یادگیری منظم و مرجع‌محور',
  home_notes_spotlight_desc: 'مجموعه‌ای یکپارچه از خلاصه‌درس‌های بالینی، جزوات دوره‌های پژوهشی و نقشه‌های مفهومی که توسط شورای علمی بایونوا تدوین و به‌روزرسانی می‌شوند.',
  home_lead_title: 'مشاوره و نقشه راه اختصاصی شما در بایونوا',
  home_lead_desc: 'اگر نمی‌دانید از کدام دوره یا مهارت پژوهشی شروع کنید، اطلاعات خود را ثبت کنید تا تیم بایونوا بهترین مسیر را به شما پیشنهاد دهد.',
  home_lead_cta: 'دریافت مشاوره و مسیر پیشنهادی',
}

export type SiteCmsSubTab = 'home' | 'brand' | 'general' | 'legal' | 'team'

export function SiteContentManager({
  initialSubTab = 'home',
  onOpenTickets,
}: {
  initialSubTab?: SiteCmsSubTab
  onOpenTickets?: () => void
} = {}) {
  const { reloadCms } = useContent()
  const { reloadContent } = useSiteContent()
  const { registerDirty, clearDirty } = useAdminWorkspace()
  const { user } = useAuth()
  const isSuperAdmin = user?.role === 'superadmin'

  const [activeTab, setActiveTab] = useState<SiteCmsSubTab>(initialSubTab)
  const [dirty, setDirty] = useState(false)
  const [loading, setLoading] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [savingHome, setSavingHome] = useState(false)
  const [savingLegal, setSavingLegal] = useState(false)
  const [legalTermsText, setLegalTermsText] = useState('')
  const [legalPrivacyText, setLegalPrivacyText] = useState('')
  const [faqItems, setFaqItems] = useState<{ q: string; a: string }[]>(DEFAULT_FAQ_ITEMS)
  const [refundDeductionPercent, setRefundDeductionPercent] = useState<number>(10)
  const [refundPolicyMeta, setRefundPolicyMeta] = useState<{ updatedAt?: string | null; updatedBy?: string | null }>({})
  const [savingRefundPolicy, setSavingRefundPolicy] = useState(false)
  const [homeContent, setHomeContent] = useState<Record<string, string>>(HOME_CMS_DEFAULTS)

  // Settings
  const [settings, setSettings] = useState<any>({
    name: 'بایونوا',
    nameEn: 'Bionova Platform',
    companyName: 'آینده‌سازان زیست‌پژوه',
    tagline: 'خدمات تخصصی آموزش، پژوهش و توسعه زیست‌فناوری و سلامت',
    description: 'شرکت آینده‌سازان زیست‌پژوه با نام تجاری بایونوا ارائه‌دهنده خدمات تخصصی آموزشی، پژوهشی و منتورینگ در علوم زیستی و پزشکی است.',
    contact: {
      email: 'info@bionovaac.ir',
      phone: '۰۹۱۵۴۴۸۰۱۴۲',
      address: 'مشهد',
      hours: 'شنبه تا پنجشنبه، ۹ تا ۲۱',
    },
    about: {
      storyLead: 'بایونوا مجموعه‌ای تخصصی در حیطه‌ی خدمات آموزشی و پژوهشی علوم پزشکی است.',
      mission: HOME_CMS_DEFAULTS.about_mission,
      vision: HOME_CMS_DEFAULTS.about_vision,
    },
  })

  // Team
  const [teamMembers, setTeamMembers] = useState<any[]>([])

  useEffect(() => {
    setActiveTab(initialSubTab)
  }, [initialSubTab])

  useEffect(() => {
    registerDirty('site_cms', dirty)
    return () => clearDirty('site_cms')
  }, [dirty, registerDirty, clearDirty])

  const loadData = async () => {
    setLoading(true)
    try {
      const [setRes, teamRes, contentRes, refundRes] = await Promise.all([
        apiFetch('/api/site/settings'),
        apiFetch('/api/cms/team'),
        apiFetch('/api/site/content'),
        isSuperAdmin ? apiFetch('/api/admin/policies/refund-policy').catch(() => null) : Promise.resolve(null),
      ])

      const setData = await setRes.json()
      const teamData = await teamRes.json()
      const contentData = contentRes.ok ? await contentRes.json() : {}
      if (refundRes && refundRes.ok) {
        const rData = await refundRes.json()
        const ded = Number(rData?.deductionPercent)
        if (Number.isInteger(ded) && ded >= 0 && ded <= 100) {
          setRefundDeductionPercent(ded)
        }
        setRefundPolicyMeta({ updatedAt: rData?.updatedAt || null, updatedBy: rData?.updatedBy || null })
      }

      if (setData && !setData.error) setSettings(setData)
      if (Array.isArray(teamData)) setTeamMembers(teamData)
      if (contentData && typeof contentData === 'object') {
        setLegalTermsText(String(contentData.legal_terms_text || ''))
        setLegalPrivacyText(String(contentData.legal_privacy_text || ''))
        if (contentData.legal_faq_json) {
          try {
            const parsed = JSON.parse(String(contentData.legal_faq_json))
            if (Array.isArray(parsed) && parsed.length > 0) setFaqItems(parsed)
          } catch {
            // keep default FAQ items
          }
        }
        const mergedHome: Record<string, string> = { ...HOME_CMS_DEFAULTS }
        for (const key of Object.keys(HOME_CMS_DEFAULTS)) {
          if (typeof contentData[key] === 'string' && contentData[key].trim()) {
            mergedHome[key] = contentData[key]
          }
        }
        setHomeContent(mergedHome)
      }
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveHomeContent = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingHome(true)
    try {
      const updates: Record<string, string> = {}
      for (const [key, val] of Object.entries(homeContent)) {
        updates[key] = String(val ?? '').trim()
      }
      const res = await apiFetch('/api/site/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'ذخیره محتوای صفحه نخست ناموفق بود.')
      await Promise.all([reloadContent(), reloadCms()])
      setDirty(false)
      toast.success('تمام تغییرات صفحه نخست ذخیره و به‌صورت زنده منتشر شدند.')
    } catch (err: any) {
      toast.error(err.message || 'خطا در ذخیره محتوای صفحه نخست')
    } finally {
      setSavingHome(false)
    }
  }

  const handleSaveRefundPolicy = async () => {
    if (!isSuperAdmin) return
    const val = Math.round(Number(refundDeductionPercent))
    if (!Number.isInteger(val) || val < 0 || val > 100) {
      toast.error('درصد کسر انصراف باید عدد صحیح بین ۰ تا ۱۰۰ باشد.')
      return
    }
    setSavingRefundPolicy(true)
    try {
      const res = await apiFetch('/api/admin/policies/refund-policy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deductionPercent: val }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'ذخیره تنظیمات سیاست استرداد ناموفق بود.')
      setRefundDeductionPercent(Number(data.deductionPercent))
      setRefundPolicyMeta({ updatedAt: data.updatedAt || null, updatedBy: data.updatedBy || null })
      toast.success('درصد نمایش داده‌شده در بخش قوانین و مقررات ذخیره شد.')
    } catch (err: any) {
      toast.error(err.message || 'خطا در ذخیره تنظیمات سیاست استرداد')
    } finally {
      setSavingRefundPolicy(false)
    }
  }

  const handleSaveLegal = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingLegal(true)
    try {
      const cleanFaq = faqItems
        .map((item) => ({ q: item.q.trim(), a: item.a.trim() }))
        .filter((item) => item.q && item.a)
      const res = await apiFetch('/api/site/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: {
            legal_terms_text: legalTermsText.trim(),
            legal_privacy_text: legalPrivacyText.trim(),
            legal_faq_json: JSON.stringify(cleanFaq),
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'ذخیره صفحات حقوقی و پرسش‌های متداول ناموفق بود.')
      await reloadContent()
      setDirty(false)
      toast.success('محتوای قوانین، حریم خصوصی و پرسش‌های متداول ذخیره شد.')
    } catch (err: any) {
      toast.error(err.message || 'خطا در ذخیره محتوای حقوقی')
    } finally {
      setSavingLegal(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      const res = await apiFetch('/api/site/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره تنظیمات')

      await Promise.all([reloadCms(), reloadContent()])
      setDirty(false)
      toast.success('هویت برند، تنظیمات عمومی و اطلاعات تماس سایت با موفقیت به‌روزرسانی شد.')
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setSavingSettings(false)
    }
  }

  const updateHomeField = (key: string, value: string) => {
    setDirty(true)
    setHomeContent((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-black text-navy dark:text-white flex items-center gap-2">
            <Globe className="h-6 w-6 text-primary" />
            سیستم مدیریت محتوای سایت (CMS)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            ویرایش مستقیم تمام بخش‌های صفحه نخست، هویت برند، اطلاعات تماس، صفحات حقوقی و اعضای تیم درباره ما
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ml-1.5 ${loading ? 'animate-spin' : ''}`} />
            به‌روزرسانی
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'home'
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            صفحه نخست (Home)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('brand')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'brand'
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            هویت برند و رسالت شرکت
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'general'
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            تنظیمات عمومی، فوتر و تماس
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('legal')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'legal'
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            قوانین، حریم خصوصی و FAQ ({faqItems.length.toLocaleString('fa-IR')})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'team'
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            درباره ما، ویدیو و تیم ({teamMembers.length.toLocaleString('fa-IR')})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {dirty && (
            <span className="rounded-md bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              تغییرات ذخیره‌نشده
            </span>
          )}
          {onOpenTickets && (
            <button
              type="button"
              onClick={onOpenTickets}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-primary hover:text-primary transition-colors"
            >
              <span>صندوق پیام‌های تماس و تیکت</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Tab: Home Page Editor */}
      {activeTab === 'home' && (
        <form onSubmit={handleSaveHomeContent} className="space-y-6">
          {/* 1. Hero Section */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <LayoutTemplate className="h-4 w-4 text-primary" />
              ۱. بخش معرفی بالای صفحه نخست (Hero)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  برچسب بالای تیتر اصلی:
                </label>
                <Input
                  value={homeContent.home_hero_eyebrow || ''}
                  onChange={(e) => updateHomeField('home_hero_eyebrow', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  تیتر اصلی (سطر اول):
                </label>
                <Input
                  value={homeContent.home_hero_title_line1 || ''}
                  onChange={(e) => updateHomeField('home_hero_title_line1', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  تیتر اصلی (سطر دوم رنگی):
                </label>
                <Input
                  value={homeContent.home_hero_title_line2 || ''}
                  onChange={(e) => updateHomeField('home_hero_title_line2', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  متن توضیح زیر تیتر اصلی:
                </label>
                <Textarea
                  rows={2}
                  value={homeContent.home_hero_intro || ''}
                  onChange={(e) => updateHomeField('home_hero_intro', e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  متن دکمه اصلی:
                </label>
                <Input
                  value={homeContent.home_hero_cta_primary_label || ''}
                  onChange={(e) => updateHomeField('home_hero_cta_primary_label', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  متن دکمه دوم:
                </label>
                <Input
                  value={homeContent.home_hero_cta_secondary_label || ''}
                  onChange={(e) => updateHomeField('home_hero_cta_secondary_label', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    محور ۱ هیرو:
                  </label>
                  <Input
                    value={homeContent.home_hero_meta_1 || ''}
                    onChange={(e) => updateHomeField('home_hero_meta_1', e.target.value)}
                    className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    محور ۲ هیرو:
                  </label>
                  <Input
                    value={homeContent.home_hero_meta_2 || ''}
                    onChange={(e) => updateHomeField('home_hero_meta_2', e.target.value)}
                    className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    محور ۳ هیرو:
                  </label>
                  <Input
                    value={homeContent.home_hero_meta_3 || ''}
                    onChange={(e) => updateHomeField('home_hero_meta_3', e.target.value)}
                    className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Three Learning Paths */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              ۲. بخش سه مسیر یادگیری (آموزش بیمار، دپارتمان‌ها، پژوهش)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تیتر بخش (سطر ۱):</label>
                <Input
                  value={homeContent.home_paths_title_1 || ''}
                  onChange={(e) => updateHomeField('home_paths_title_1', e.target.value)}
                  className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تیتر بخش (سطر ۲):</label>
                <Input
                  value={homeContent.home_paths_title_2 || ''}
                  onChange={(e) => updateHomeField('home_paths_title_2', e.target.value)}
                  className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">زیرعنوان کوتاه:</label>
                <Input
                  value={homeContent.home_paths_subtitle || ''}
                  onChange={(e) => updateHomeField('home_paths_subtitle', e.target.value)}
                  className="h-9 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5"
                >
                  <p className="text-xs font-extrabold text-primary">کارت مسیر {n.toLocaleString('fa-IR')}</p>
                  <Input
                    value={homeContent[`home_path_${n}_label`] || ''}
                    onChange={(e) => updateHomeField(`home_path_${n}_label`, e.target.value)}
                    placeholder="مخاطب مسیر"
                    className="h-9 text-xs bg-white dark:bg-slate-900"
                  />
                  <Input
                    value={homeContent[`home_path_${n}_title`] || ''}
                    onChange={(e) => updateHomeField(`home_path_${n}_title`, e.target.value)}
                    placeholder="عنوان کارت"
                    className="h-9 text-xs bg-white dark:bg-slate-900"
                  />
                  <Textarea
                    rows={2}
                    value={homeContent[`home_path_${n}_desc`] || ''}
                    onChange={(e) => updateHomeField(`home_path_${n}_desc`, e.target.value)}
                    placeholder="توضیح کارت"
                    className="text-xs bg-white dark:bg-slate-900"
                  />
                  <Input
                    value={homeContent[`home_path_${n}_action`] || ''}
                    onChange={(e) => updateHomeField(`home_path_${n}_action`, e.target.value)}
                    placeholder="متن لینک ورود"
                    className="h-9 text-xs bg-white dark:bg-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Identity, Mission & Vision */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              ۳. هویت، مأموریت و چشم‌انداز بایونوا
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">عنوان بخش هویت:</label>
                <Input
                  value={homeContent.home_identity_title || ''}
                  onChange={(e) => updateHomeField('home_identity_title', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">متن مأموریت ما:</label>
                <Textarea
                  rows={3}
                  value={homeContent.about_mission || ''}
                  onChange={(e) => updateHomeField('about_mission', e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-950 leading-6"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">متن چشم‌انداز:</label>
                <Textarea
                  rows={3}
                  value={homeContent.about_vision || ''}
                  onChange={(e) => updateHomeField('about_vision', e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-950 leading-6"
                />
              </div>
            </div>
          </div>

          {/* 4. Research, Courses, NovaNotes & Lead Section */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              ۴. عناوین بخش‌های ریسرچ‌الرت، دوره‌ها، نوانوت و فرم مشاوره
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">عنوان بخش ریسرچ‌الرت:</label>
                <Input
                  value={homeContent.home_research_title || ''}
                  onChange={(e) => updateHomeField('home_research_title', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">عنوان بخش دوره‌ها:</label>
                <Input
                  value={homeContent.home_courses_title || ''}
                  onChange={(e) => updateHomeField('home_courses_title', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">عنوان بخش نوانوت:</label>
                <Input
                  value={homeContent.home_notes_title || ''}
                  onChange={(e) => updateHomeField('home_notes_title', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">تیتر کارت معرفی نوانوت:</label>
                <Input
                  value={homeContent.home_notes_spotlight_title || ''}
                  onChange={(e) => updateHomeField('home_notes_spotlight_title', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">توضیح بخش نوانوت:</label>
                <Textarea
                  rows={2}
                  value={homeContent.home_notes_desc || ''}
                  onChange={(e) => updateHomeField('home_notes_desc', e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">توضیح کارت معرفی نوانوت:</label>
                <Textarea
                  rows={2}
                  value={homeContent.home_notes_spotlight_desc || ''}
                  onChange={(e) => updateHomeField('home_notes_spotlight_desc', e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">عنوان بخش مشاوره (پایین صفحه):</label>
                <Input
                  value={homeContent.home_lead_title || ''}
                  onChange={(e) => updateHomeField('home_lead_title', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">متن دکمه فرم مشاوره:</label>
                <Input
                  value={homeContent.home_lead_cta || ''}
                  onChange={(e) => updateHomeField('home_lead_cta', e.target.value)}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">توضیح بخش مشاوره:</label>
                <Textarea
                  rows={2}
                  value={homeContent.home_lead_desc || ''}
                  onChange={(e) => updateHomeField('home_lead_desc', e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingHome}
              className="bg-primary text-white hover:bg-primary/90 text-xs px-6 h-10 font-bold"
            >
              <Save className={`h-4 w-4 ml-1.5 ${savingHome ? 'animate-spin' : ''}`} />
              {savingHome ? 'در حال ذخیره...' : 'ذخیره و انتشار تغییرات صفحه نخست'}
            </Button>
          </div>
        </form>
      )}

      {/* Tab: Brand Identity & Mission */}
      {activeTab === 'brand' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-navy dark:text-white flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                هویت برند، اطلاعات رسمی شرکت و رسالت سازمانی
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                نام رسمی ثبتی شرکت: آینده‌سازان زیست‌پژوه · برند آموزشی: بایونوا (BioNOVA)
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام فارسی برند *
                </label>
                <Input
                  required
                  value={settings.name || ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({ ...settings, name: e.target.value })
                  }}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام انگلیسی برند
                </label>
                <Input
                  dir="ltr"
                  value={settings.nameEn || ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({ ...settings, nameEn: e.target.value })
                  }}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  شعار اصلی
                </label>
                <Input
                  value={settings.tagline || ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({ ...settings, tagline: e.target.value })
                  }}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  ایمیل رسمی برند *
                </label>
                <Input
                  type="email"
                  dir="ltr"
                  required
                  value={settings.contact?.email || ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({ ...settings, contact: { ...settings.contact, email: e.target.value } })
                  }}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  معرفی و توضیح شرکت
                </label>
                <Textarea
                  rows={3}
                  value={settings.description || ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({ ...settings, description: e.target.value })
                  }}
                  className="text-xs bg-slate-50 dark:bg-slate-950 leading-6"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  رسالت و مأموریت
                </label>
                <Textarea
                  rows={3}
                  value={settings.about?.mission ?? settings.mission ?? ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({
                      ...settings,
                      mission: e.target.value,
                      about: { ...(settings.about || {}), mission: e.target.value },
                    })
                  }}
                  className="text-xs bg-slate-50 dark:bg-slate-950 leading-6"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  چشم‌انداز
                </label>
                <Textarea
                  rows={3}
                  value={settings.about?.vision ?? settings.vision ?? ''}
                  onChange={(e) => {
                    setDirty(true)
                    setSettings({
                      ...settings,
                      vision: e.target.value,
                      about: { ...(settings.about || {}), vision: e.target.value },
                    })
                  }}
                  className="text-xs bg-slate-50 dark:bg-slate-950 leading-6"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingSettings}
              className="bg-primary text-white hover:bg-primary/90 text-xs px-6 h-10 font-bold"
            >
              <Save className={`h-4 w-4 ml-1.5 ${savingSettings ? 'animate-spin' : ''}`} />
              {savingSettings ? 'در حال ذخیره...' : 'ذخیره اطلاعات برند'}
            </Button>
          </div>
        </form>
      )}

      {/* Tab: General Settings */}
      {activeTab === 'general' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Sparkles className="h-4 w-4 text-primary" />
              هویت برند و توضیحات فوتر
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام فارسی مجموعه:
                </label>
                <Input
                  value={settings.name || ''}
                  onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام انگلیسی (English Brand):
                </label>
                <Input
                  value={settings.nameEn || ''}
                  onChange={(e) => setSettings({ ...settings, nameEn: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950 font-mono"
                  dir="ltr"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام رسمی شرکت (Legal Company Name):
                </label>
                <Input
                  value={settings.companyName || ''}
                  onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  شعار اصلی پلتفرم (Tagline):
                </label>
                <Input
                  value={settings.tagline || ''}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  توضیحات معرفی کوتاه (نمایش در فوتر و متا):
                </label>
                <Textarea
                  value={settings.description || ''}
                  onChange={(e) => setSettings({ ...settings, description: e.target.value })}
                  rows={2}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          {/* Contact Details */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Phone className="h-4 w-4 text-emerald-500" />
              اطلاعات تماس و نشانی رسمی (صفحه تماس با ما و فوتر)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  شماره تماس / پشتیبانی تلفنی:
                </label>
                <Input
                  value={settings.contact?.phone || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, contact: { ...settings.contact, phone: e.target.value } })
                  }
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950 font-mono"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  ایمیل پشتیبانی:
                </label>
                <Input
                  value={settings.contact?.email || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, contact: { ...settings.contact, email: e.target.value } })
                  }
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950 font-mono"
                  dir="ltr"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نشانی فیزیکی دفتر و پردیس سلامت:
                </label>
                <Input
                  value={settings.contact?.address || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, contact: { ...settings.contact, address: e.target.value } })
                  }
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  ساعات کاری و پاسخ‌گویی:
                </label>
                <Input
                  value={settings.contact?.hours || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, contact: { ...settings.contact, hours: e.target.value } })
                  }
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingSettings}
              className="bg-primary text-white hover:bg-primary/90 text-xs px-6 h-10"
            >
              <Save className={`h-4 w-4 ml-1.5 ${savingSettings ? 'animate-spin' : ''}`} />
              {savingSettings ? 'در حال ذخیره‌سازی...' : 'ذخیره و انتشار تغییرات'}
            </Button>
          </div>
        </form>
      )}

      {activeTab === 'legal' && (
        <div className="space-y-6">
          {isSuperAdmin && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="font-bold text-sm text-navy dark:text-white">
                    سیاست انصراف و استرداد وجه (فقط نمایش اطلاع‌رسانی در «قوانین و مقررات»)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    این تنظیم مستقل از مالیات است و صرفاً متن اطلاع‌رسانی به مشتری را در صفحه قوانین و مقررات کنترل می‌کند؛ بررسی و عودت وجه همیشه به‌صورت دستی انجام می‌شود.
                  </p>
                </div>
                {refundPolicyMeta.updatedAt && (
                  <span className="text-[11px] text-slate-400">
                    آخرین ویرایش: {new Date(refundPolicyMeta.updatedAt).toLocaleDateString('fa-IR')}
                    {refundPolicyMeta.updatedBy ? ` · ${refundPolicyMeta.updatedBy}` : ''}
                  </span>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    درصد کسر بابت انصراف پیش از شروع دوره/رویداد (پیش‌فرض ۱۰٪)
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      dir="ltr"
                      value={refundDeductionPercent}
                      onChange={(e) => {
                        const n = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)))
                        setRefundDeductionPercent(n)
                      }}
                      className="h-10 text-xs font-mono bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-xs font-bold text-slate-500 shrink-0">٪</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 text-xs leading-6 text-slate-700 dark:text-slate-300">
                  پیش‌نمایش متن مشتری: کسر{' '}
                  <strong>{refundDeductionPercent.toLocaleString('fa-IR')}٪</strong> و بازپرداخت{' '}
                  <strong>{(100 - refundDeductionPercent).toLocaleString('fa-IR')}٪</strong> در انصراف پیش از شروع؛ پس از شروع غیرقابل استرداد؛ لغو از سوی بایونوا ۱۰۰٪ بازپرداخت.
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleSaveRefundPolicy}
                  disabled={savingRefundPolicy}
                  className="bg-primary text-white hover:bg-primary/90 text-xs px-5 h-9"
                >
                  <Save className={`h-3.5 w-3.5 ml-1.5 ${savingRefundPolicy ? 'animate-spin' : ''}`} />
                  {savingRefundPolicy ? 'در حال ذخیره...' : 'ذخیره درصد سیاست انصراف'}
                </Button>
              </div>
            </div>
          )}

        <form onSubmit={handleSaveLegal} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              متن سفارشی صفحه قوانین و مقررات (/terms)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              اگر این کادر خالی بماند، متن استاندارد حقوقی بایونوا نمایش داده می‌شود. برای جدا کردن بخش‌ها یک خط خالی بگذارید (خط اول هر بخش به‌عنوان تیتر نمایش داده می‌شود).
            </p>
            <Textarea
              rows={6}
              value={legalTermsText}
              onChange={(e) => setLegalTermsText(e.target.value)}
              placeholder="در صورت خالی ماندن، متن استاندارد قوانین بایونوا نمایش داده می‌شود..."
              className="text-xs bg-slate-50 dark:bg-slate-950 leading-7"
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              متن سفارشی سیاست حریم خصوصی (/privacy)
            </h3>
            <Textarea
              rows={6}
              value={legalPrivacyText}
              onChange={(e) => setLegalPrivacyText(e.target.value)}
              placeholder="در صورت خالی ماندن، متن استاندارد حریم خصوصی بایونوا نمایش داده می‌شود..."
              className="text-xs bg-slate-50 dark:bg-slate-950 leading-7"
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-navy dark:text-white">
                مدیریت پرسش‌های متداول عمومی (/faq)
              </h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setFaqItems((prev) => [...prev, { q: '', a: '' }])}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن پرسش جدید</span>
              </Button>
            </div>

            <div className="space-y-3">
              {faqItems.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500">
                      پرسش {(idx + 1).toLocaleString('fa-IR')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFaqItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف</span>
                    </button>
                  </div>
                  <Input
                    value={item.q}
                    onChange={(e) =>
                      setFaqItems((prev) => prev.map((row, i) => (i === idx ? { ...row, q: e.target.value } : row)))
                    }
                    placeholder="متن پرسش متداول..."
                    className="h-9 text-xs bg-white dark:bg-slate-900"
                  />
                  <Textarea
                    rows={2}
                    value={item.a}
                    onChange={(e) =>
                      setFaqItems((prev) => prev.map((row, i) => (i === idx ? { ...row, a: e.target.value } : row)))
                    }
                    placeholder="پاسخ شفاف و دقیق..."
                    className="text-xs bg-white dark:bg-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingLegal}
              className="bg-primary text-white hover:bg-primary/90 text-xs px-6 h-10"
            >
              <Save className={`h-4 w-4 ml-1.5 ${savingLegal ? 'animate-spin' : ''}`} />
              {savingLegal ? 'در حال ذخیره...' : 'ذخیره صفحات حقوقی و FAQ'}
            </Button>
          </div>
        </form>
        </div>
      )}

      {activeTab === 'team' && (
        <div className="space-y-6">
          <AboutVideoManager />
          <TeamManager members={teamMembers} onChanged={setTeamMembers} />
        </div>
      )}
    </div>
  )
}
