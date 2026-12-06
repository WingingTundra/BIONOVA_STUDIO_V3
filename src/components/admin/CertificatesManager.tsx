import { useEffect, useRef, useState } from 'react'
import {
  Award,
  Bell,
  CheckCircle2,
  Clock,
  FileCheck,
  FileSpreadsheet,
  HardDrive,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AssetUpload } from '@/components/AssetUpload'
import { apiFetch } from '@/lib/api'
import { useContent } from '@/context/ContentContext'
import { useAuth } from '@/context/AuthContext'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { CertificateCustomizerPanel } from './certificates/CertificateCustomizerPanel'
import { CertificateEmailNotificationCenter } from './certificates/CertificateEmailNotificationCenter'
import { CertificateRetentionCleanupTab } from './certificates/CertificateRetentionCleanupTab'
import {
  deriveCourseCodeClient,
  FIELD_CLS,
  UNIT_LABELS,
  type BatchRecord,
  type CertificateCustomization,
  type CertificateIdFormat,
  type CertificateRetentionRule,
  type CertificateSettings,
  type EngineStatus,
  type MatchedRow,
  type StorageBreakdownResponse,
} from './certificates/types'

type CertManagerTab = 'batch' | 'single' | 'notify' | 'archive'
type BatchInputSource = 'sheet' | 'telegram' | 'roster'

const INITIAL_SETTINGS: CertificateSettings = {
  defaultCustomization: {
    templateStyle: 'completion',
    themePreset: 'classic_navy_gold',
    showLogo: true,
    showWatermark: true,
    showSeal: true,
    showSignature: true,
    showConstellations: false,
    showGuilloche: true,
    showCornerOrnaments: true,
    showQrCode: false,
    qrPosition: 'footer_center_left',
    nameFontScale: 1,
    courseFontSize: 33,
    descFontSize: 19,
  },
  defaultIdFormat: 'bionova_seq',
  defaultIdPattern: 'BN-{YY}-{CODE}-{SEQ}',
  email: {
    subjectTemplate: 'Your BioNOVA Certificate is Ready | {courseTitleEn} ({certId})',
    bodyTemplate: '',
    offlineResourceUrl: '',
    includeOfflineLink: false,
    attachPdf: true,
    sendInAppByDefault: true,
    sendEmailByDefault: true,
  },
  retention: {
    enabled: false,
    afterValue: 30,
    afterUnit: 'days',
    mode: 'full',
    purgeParticipantLists: true,
    purgeNotifications: true,
  },
  eventOverrides: {},
}

export function CertificatesManager() {
  const { content } = useContent()
  const { user } = useAuth()
  const isSuperAdmin = user?.role === 'superadmin'
  const courses = content.courses || []

  const [activeTab, setActiveTab] = useState<CertManagerTab>(isSuperAdmin ? 'batch' : 'notify')
  const [certificates, setCertificates] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [batches, setBatches] = useState<BatchRecord[]>([])
  const [engine, setEngine] = useState<EngineStatus | null>(null)
  const [settings, setSettings] = useState<CertificateSettings>(INITIAL_SETTINGS)
  const [breakdown, setBreakdown] = useState<StorageBreakdownResponse | null>(null)
  const [loading, setLoading] = useState(false)

  // Shared design customization for current batch / single job
  const [customization, setCustomization] = useState<CertificateCustomization>(INITIAL_SETTINGS.defaultCustomization)
  const [idFormat, setIdFormat] = useState<CertificateIdFormat>('bionova_seq')
  const [idPattern, setIdPattern] = useState('BN-{YY}-{CODE}-{SEQ}')
  const [courseCode, setCourseCode] = useState('AZR')
  const [outputMode, setOutputMode] = useState<'both' | 'online_only' | 'print_only'>('both')

  // Batch studio state
  const [batchCourseId, setBatchCourseId] = useState<string>(courses[0]?.id || 'manual')
  const [customCourseTitle, setCustomCourseTitle] = useState('کارگاه تخصصی BioNOVA')
  const [courseNameEn, setCourseNameEn] = useState('Absolute Zero of Research')
  const [batchTitle, setBatchTitle] = useState('گواهی‌نامه رسمی شرکت در کارگاه')
  const [batchIssuedBy, setBatchIssuedBy] = useState('Arash Amadeh Taheri — Founder & CEO of BioNOVA')
  const [batchSource, setBatchSource] = useState<BatchInputSource>('sheet')
  const [telegramText, setTelegramText] = useState('')
  const [telegramDefaultRole, setTelegramDefaultRole] = useState<'student' | 'instructor'>('student')
  const [sheetFile, setSheetFile] = useState<{ name: string; base64: string } | null>(null)
  const [previewRows, setPreviewRows] = useState<MatchedRow[]>([])
  const [previewSummary, setPreviewSummary] = useState<any | null>(null)
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set())
  const [allowUnmatched, setAllowUnmatched] = useState(true)
  const [skipAlreadyIssued, setSkipAlreadyIssued] = useState(true)
  const [batchSendNotifications, setBatchSendNotifications] = useState(true)
  const [batchSendEmail, setBatchSendEmail] = useState(false)
  const [useBatchRetentionOverride, setUseBatchRetentionOverride] = useState(false)
  const [saveAsEventRetention, setSaveAsEventRetention] = useState(true)
  const [batchRetention, setBatchRetention] = useState<CertificateRetentionRule>(INITIAL_SETTINGS.retention)
  const [previewingBatch, setPreviewingBatch] = useState(false)
  const [publishingBatch, setPublishingBatch] = useState(false)
  const sheetInputRef = useRef<HTMLInputElement | null>(null)
  const telegramFileInputRef = useRef<HTMLInputElement | null>(null)

  // Single / Instructor studio state
  const [singleMode, setSingleMode] = useState<'generate' | 'upload'>('generate')
  const [singleCourseId, setSingleCourseId] = useState<string>(courses[0]?.id || 'manual')
  const [singleCustomCourseTitle, setSingleCustomCourseTitle] = useState('کارگاه تخصصی BioNOVA')
  const [singleCourseNameEn, setSingleCourseNameEn] = useState('Absolute Zero of Research')
  const [singleRecipientSource, setSingleRecipientSource] = useState<'user' | 'manual'>('user')
  const [singleUserId, setSingleUserId] = useState('')
  const [singleRecipientName, setSingleRecipientName] = useState('')
  const [singleEnglishName, setSingleEnglishName] = useState('')
  const [singleRecipientEmail, setSingleRecipientEmail] = useState('')
  const [singleRole, setSingleRole] = useState<'student' | 'instructor'>('student')
  const [singleTitle, setSingleTitle] = useState('گواهی‌نامه رسمی پایان‌دوره و مهارت‌آموزی تخصصی')
  const [singleDocType, setSingleDocType] = useState<'certificate' | 'transcript'>('certificate')
  const [singleIssuedBy, setSingleIssuedBy] = useState('Arash Amadeh Taheri — Founder & CEO of BioNOVA')
  const [singleFileUrl, setSingleFileUrl] = useState('')
  const [singleFileName, setSingleFileName] = useState('BioNOVA_Certificate.pdf')
  const [singleSendInApp, setSingleSendInApp] = useState(true)
  const [singleSendEmail, setSingleSendEmail] = useState(false)
  const [issuingSingle, setIssuingSingle] = useState(false)

  const loadData = async (initial = false) => {
    setLoading(true)
    try {
      const [certsRes, engRes, settingsRes, batchesRes, breakdownRes, usersRes] = await Promise.all([
        apiFetch('/api/admin/certificates'),
        apiFetch('/api/admin/certificates/engine'),
        apiFetch('/api/admin/certificates/settings'),
        apiFetch('/api/admin/certificates/batches'),
        apiFetch('/api/admin/certificates/storage-breakdown'),
        isSuperAdmin ? apiFetch('/api/admin/users?limit=150') : Promise.resolve(null),
      ])

      if (certsRes.ok) setCertificates(await certsRes.json())
      if (engRes.ok) setEngine(await engRes.json())
      if (batchesRes.ok) setBatches(await batchesRes.json())
      if (breakdownRes.ok) setBreakdown(await breakdownRes.json())
      if (settingsRes.ok) {
        const s: CertificateSettings = await settingsRes.json()
        setSettings(s)
        if (initial) {
          setCustomization(s.defaultCustomization || INITIAL_SETTINGS.defaultCustomization)
          setIdFormat(s.defaultIdFormat || 'bionova_seq')
          setIdPattern(s.defaultIdPattern || 'BN-{YY}-{CODE}-{SEQ}')
          setBatchRetention(s.retention || INITIAL_SETTINGS.retention)
          setBatchSendNotifications(s.email?.sendInAppByDefault !== false)
        }
      }
      if (usersRes && usersRes.ok) {
        const uData = await usersRes.json()
        setUsers(Array.isArray(uData?.users) ? uData.users : Array.isArray(uData) ? uData : [])
      }
    } catch (err: any) {
      toast.error('خطا در بارگذاری بخش گواهی‌نامه‌ها: ' + (err?.message || ''))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin])

  const saveSettings = async (opts?: { applyRetentionToExisting?: boolean; overrideSettings?: CertificateSettings }) => {
    const payload = opts?.overrideSettings || {
      ...settings,
      defaultCustomization: customization,
      defaultIdFormat: idFormat,
      defaultIdPattern: idPattern,
    }
    const res = await apiFetch('/api/admin/certificates/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        applyRetentionToExisting: Boolean(opts?.applyRetentionToExisting),
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      toast.error(data?.error || 'ذخیره تنظیمات ناموفق بود.')
      return
    }
    setSettings(data.settings)
    toast.success('تنظیمات گواهی‌نامه و قوانین نگهداری ذخیره شد.')
    await loadData()
  }

  const syncSelectedCourseDefaults = (cid: string) => {
    const c = courses.find((item: any) => item.id === cid)
    if (c) {
      setBatchTitle(`گواهی‌نامه رسمی «${c.title}»`)
      const guessEn = String((c as any).englishTitle || '').trim()
      if (guessEn) {
        setCourseNameEn(guessEn)
        setCourseCode(deriveCourseCodeClient(guessEn, c.id))
      }
    }
  }

  const handleBatchPreview = async (
    sourceOverride?: BatchInputSource,
    overrideSheet?: { name: string; base64: string },
    overrideTgText?: string
  ) => {
    const activeSource = sourceOverride || batchSource
    if (activeSource === 'roster' && (!batchCourseId || batchCourseId === 'manual')) {
      toast.error('برای خواندن لیست ثبت‌نام‌کنندگان سایت، یک دوره/رویداد واقعی را انتخاب کنید.')
      return
    }
    const activeSheet = overrideSheet || sheetFile
    if (activeSource === 'sheet' && !activeSheet) {
      toast.error('ابتدا فایل اکسل (.xlsx) یا CSV را انتخاب کنید.')
      return
    }
    const activeTg = overrideTgText ?? telegramText
    if (activeSource === 'telegram' && !activeTg.trim()) {
      toast.error('متن ۴خطی تلگرام شرکت‌کنندگان را وارد یا فایل .txt آن را آپلود کنید.')
      return
    }

    setPreviewingBatch(true)
    try {
      const res = await apiFetch('/api/admin/certificates/batch-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: batchCourseId || 'manual',
          courseTitle: customCourseTitle,
          courseNameEn,
          source: activeSource,
          fileName: activeSheet?.name,
          fileBase64: activeSheet?.base64,
          telegramText: activeTg,
          defaultRole: telegramDefaultRole,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'خواندن لیست شرکت‌کنندگان ناموفق بود.')
      const rows: MatchedRow[] = Array.isArray(data.rows) ? data.rows : []
      setPreviewRows(rows)
      setPreviewSummary(data.summary || null)
      if (data.engine) setEngine((prev) => ({ ...(prev || {}), ...data.engine }))

      const autoSelected = new Set<number>()
      rows.forEach((r, idx) => {
        const canInclude = (Boolean(r.matchedUserId) || allowUnmatched) && (!skipAlreadyIssued || !r.alreadyIssued)
        if (canInclude) autoSelected.add(idx)
      })
      setSelectedRows(autoSelected)
      toast.success(
        `${rows.length.toLocaleString('fa-IR')} ردیف بارگذاری شد (${autoSelected.size.toLocaleString('fa-IR')} نفر انتخاب‌شده برای صدور).`
      )
    } catch (err: any) {
      toast.error(err?.message || 'خواندن ورودی ناموفق بود.')
    } finally {
      setPreviewingBatch(false)
    }
  }

  const onSpreadsheetSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم فایل باید کمتر از ۱۰ مگابایت باشد.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const nextSheet = { name: file.name, base64: result }
      setSheetFile(nextSheet)
      void handleBatchPreview('sheet', nextSheet)
    }
    reader.readAsDataURL(file)
  }

  const onTelegramTxtSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const txt = typeof reader.result === 'string' ? reader.result : ''
      setTelegramText(txt)
      void handleBatchPreview('telegram', undefined, txt)
    }
    reader.readAsText(file, 'utf-8')
  }

  const patchPreviewRow = (idx: number, patch: Partial<MatchedRow>) => {
    setPreviewRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  const addEmptyManualRow = () => {
    const newRow: MatchedRow = {
      rowIndex: previewRows.length + 1,
      name: '',
      englishName: '',
      email: '',
      phone: '',
      nationalCode: '',
      role: telegramDefaultRole,
      customTitle: '',
      certificateId: '',
      extra: {},
      matchedUserId: null,
      matchedUserName: null,
      matchedUserEmail: null,
      matchedUserPhone: null,
      matchedBy: null,
      eligible: null,
      alreadyIssued: false,
    }
    setPreviewRows((prev) => [...prev, newRow])
    setSelectedRows((prev) => new Set(prev).add(previewRows.length))
  }

  const handleBatchPublish = async () => {
    const chosen = previewRows.filter((_, idx) => selectedRows.has(idx))
    if (!chosen.length) {
      toast.error('حداقل یک ردیف شرکت‌کننده یا مدرس را برای صدور انتخاب کنید.')
      return
    }
    const missingEn = chosen.filter((r) => !String(r.englishName || '').trim() && !String(r.name || '').trim())
    if (missingEn.length) {
      toast.error('نام فارسی یا انگلیسی همه ردیف‌های انتخاب‌شده را کامل کنید.')
      return
    }
    if (batchSendEmail && !engine?.emailConfigured) {
      toast.error('درگاه Gmail/SMTP هنوز پیکربندی نشده است؛ ابتدا از تب یکپارچه‌سازی یا تنظیمات ایمیل را وصل کنید یا ارسال جیمیل را موقتاً بردارید.')
      return
    }

    const ok = await confirmAction(
      `آیا برای ${chosen.length.toLocaleString('fa-IR')} نفر گواهی‌نامه رسمی PDF با قالب BioNOVA صادر شود؟${batchSendNotifications ? ' + اعلان در سایت' : ''}${batchSendEmail ? ' + ایمیل جیمیل با PDF پیوست' : ''}`,
      { title: 'تأیید صدور و ارسال گروهی گواهی‌نامه‌ها', confirmLabel: 'صدور و تولید PDF' }
    )
    if (!ok) return

    setPublishingBatch(true)
    try {
      const res = await apiFetch('/api/admin/certificates/batch-publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: batchCourseId || 'manual',
          courseTitle: customCourseTitle,
          courseNameEn,
          courseCode,
          title: batchTitle,
          docType: 'certificate',
          issuedBy: batchIssuedBy,
          recipients: chosen,
          sourceType: batchSource,
          fileName: sheetFile?.name,
          fileBase64: sheetFile?.base64,
          allowUnmatched,
          skipAlreadyIssued,
          sendNotifications: batchSendNotifications,
          sendEmail: batchSendEmail,
          attachPdf: settings.email.attachPdf,
          emailSubjectTemplate: settings.email.subjectTemplate,
          emailBodyTemplate: settings.email.bodyTemplate,
          offlineResourceUrl: settings.email.includeOfflineLink ? settings.email.offlineResourceUrl : '',
          idFormat,
          idPattern,
          outputMode,
          customization: { ...customization, courseNameEn },
          ...(useBatchRetentionOverride ? { retentionOverride: batchRetention, saveEventRetentionOverride: saveAsEventRetention } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'صدور گروهی گواهی‌نامه‌ها ناموفق بود.')

      toast.success(
        `${Number(data.issuedCount || 0).toLocaleString('fa-IR')} گواهی با موفقیت صادر شد${data.pythonExecuted ? ' (PDF تولید شد)' : ''}${data.emailSentCount ? ` · ${data.emailSentCount} ایمیل جیمیل ارسال شد` : ''}.`
      )
      setPreviewRows([])
      setPreviewSummary(null)
      setSelectedRows(new Set())
      setSheetFile(null)
      if (sheetInputRef.current) sheetInputRef.current.value = ''
      await loadData()
      setActiveTab('archive')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در صدور گروهی گواهی‌نامه‌ها')
    } finally {
      setPublishingBatch(false)
    }
  }

  const handleIssueSingle = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!singleTitle.trim()) {
      toast.error('عنوان گواهی‌نامه الزامی است.')
      return
    }
    if (singleRecipientSource === 'user' && !singleUserId) {
      toast.error('کاربر دریافت‌کننده را انتخاب کنید یا حالت «وارد کردن دستی / مدرس مهمان» را بزنید.')
      return
    }
    if (singleRecipientSource === 'manual' && !singleEnglishName.trim() && !singleRecipientName.trim()) {
      toast.error('نام فارسی یا نام انگلیسی گیرنده را وارد کنید.')
      return
    }
    if (singleMode === 'upload' && !singleFileUrl) {
      toast.error('فایل PDF گواهی‌نامه را آپلود کنید یا حالت تولید خودکار BioNOVA را انتخاب کنید.')
      return
    }

    setIssuingSingle(true)
    try {
      const res = await apiFetch('/api/admin/certificates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: singleCourseId || 'manual',
          courseTitle: singleCustomCourseTitle,
          courseNameEn: singleCourseNameEn,
          courseCode,
          userId: singleRecipientSource === 'user' ? singleUserId : undefined,
          recipientName: singleRecipientSource === 'manual' ? singleRecipientName : undefined,
          englishName: singleEnglishName || undefined,
          recipientEmail: singleRecipientEmail || undefined,
          role: singleRole,
          title: singleTitle,
          docType: singleDocType,
          issuedBy: singleIssuedBy,
          autoGenerate: singleMode === 'generate',
          fileUrl: singleMode === 'upload' ? singleFileUrl : undefined,
          fileName: singleMode === 'upload' ? singleFileName : undefined,
          idFormat,
          idPattern,
          outputMode,
          customization: {
            ...customization,
            templateStyle:
              singleRole === 'instructor' && customization.templateStyle === 'completion'
                ? 'instructor'
                : customization.templateStyle,
            courseNameEn: singleCourseNameEn,
          },
          sendInApp: singleSendInApp,
          sendEmail: singleSendEmail,
          attachPdf: settings.email.attachPdf,
          emailSubjectTemplate: settings.email.subjectTemplate,
          emailBodyTemplate: settings.email.bodyTemplate,
          offlineResourceUrl: settings.email.includeOfflineLink ? settings.email.offlineResourceUrl : '',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'صدور گواهی‌نامه ناموفق بود.')
      const certCode = data?.certificate?.certificateNo || data?.certificate?.verificationCode || ''
      toast.success(
        `گواهی رسمی ${certCode} با موفقیت صادر شد${data?.notifySummary?.emailSentCount ? ' و ایمیل جیمیل ارسال گردید' : ''}.`
      )
      setSingleRecipientName('')
      setSingleEnglishName('')
      setSingleRecipientEmail('')
      setSingleFileUrl('')
      await loadData()
      setActiveTab('archive')
    } catch (err: any) {
      toast.error(err?.message || 'خطا در صدور گواهی‌نامه تکی')
    } finally {
      setIssuingSingle(false)
    }
  }

  const sampleBatchName = previewRows.find((_, i) => selectedRows.has(i))?.englishName || previewRows[0]?.englishName || 'Mobina Alizade'
  const selectedSingleUser = users.find((u) => u.id === singleUserId)
  const sampleSingleName =
    singleEnglishName ||
    [selectedSingleUser?.englishFirstName, selectedSingleUser?.englishLastName].filter(Boolean).join(' ') ||
    selectedSingleUser?.name ||
    singleRecipientName ||
    'Dr. Parsa Vafaei'

  return (
    <div className="space-y-6">
      {/* Header & KPI Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-navy dark:text-white flex items-center gap-2.5">
            <Award className="h-6 w-6 text-amber-500" />
            <span>استودیو جامع صدور، طراحی و نگهداری گواهی‌نامه‌های BioNOVA</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            مبتنی بر موتور BioNova-Certificate-Gen (سه قالب خطاطی + Playwright PDF + اتصال مستقیم Gmail و اعلان‌ها + پاک‌سازی زمان‌بندی‌شده)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void loadData()} disabled={loading} className="h-9 text-xs gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            بروزرسانی آمار
          </Button>
        </div>
      </div>

      {/* Top Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>وضعیت موتور PDF</span>
            <CheckCircle2 className={`h-4 w-4 ${engine?.mode === 'python_active' ? 'text-emerald-500' : 'text-amber-500'}`} />
          </div>
          <div className="text-sm font-black text-navy dark:text-white">
            {engine?.mode === 'python_active' ? 'فعال (Playwright Chromium)' : 'آماده اتصال'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {engine?.templatesAvailable ? 'قالب‌های HTML + امضا آماده' : 'در انتظار قالب‌ها'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>گواهی‌ها و حجم مصرفی</span>
            <HardDrive className="h-4 w-4 text-primary" />
          </div>
          <div className="text-sm font-black text-navy dark:text-white">
            {(engine?.storage.certificatesCount ?? certificates.length).toLocaleString('fa-IR')} گواهی · {engine?.storage.totalMB ?? 0} MB
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {(engine?.storage.withPdfCount ?? 0).toLocaleString('fa-IR')} فایل PDF روی دیسک
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>درگاه ایمیل / جیمیل</span>
            <Mail className={`h-4 w-4 ${engine?.emailConfigured ? 'text-emerald-500' : 'text-amber-500'}`} />
          </div>
          <div className="text-sm font-black text-navy dark:text-white">
            {engine?.emailConfigured ? `متصل (${engine.emailHost || 'API'})` : 'پیکربندی نشده'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate" dir="ltr">
            {engine?.emailFrom || 'تنظیم در سیستم ← یکپارچه‌سازی'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>حذف خودکار زمان‌بندی‌شده</span>
            <Clock className={`h-4 w-4 ${settings.retention.enabled ? 'text-indigo-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-sm font-black text-navy dark:text-white">
            {settings.retention.enabled
              ? `هر ${settings.retention.afterValue} ${UNIT_LABELS[settings.retention.afterUnit]}`
              : 'غیرفعال (دستی)'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {Object.keys(settings.eventOverrides || {}).length
              ? `${Object.keys(settings.eventOverrides).length} قانون اختصاصی رویداد`
              : settings.retention.mode === 'files_only'
                ? 'فقط حذف PDF'
                : 'حذف کامل دیتابیس + PDF'}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          ...(isSuperAdmin
            ? [
                { id: 'batch' as CertManagerTab, label: 'صدور گروهی و طراحی قالب', icon: FileSpreadsheet },
                { id: 'single' as CertManagerTab, label: 'صدور تکی / گواهی مدرس', icon: FileCheck },
              ]
            : []),
          { id: 'notify' as CertManagerTab, label: 'مرکز اطلاع‌رسانی و ارسال جیمیل', icon: Bell },
          { id: 'archive' as CertManagerTab, label: 'بایگانی، حذف خودکار و پاک‌سازی رویداد', icon: Trash2 },
        ].map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* TAB 1: BATCH STUDIO + LIVE CUSTOMIZER */}
      {activeTab === 'batch' && isSuperAdmin && (
        <div className="space-y-6">
          {/* Course & Input Selection */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">رویداد / دوره مرتبط</label>
                <select
                  value={batchCourseId}
                  onChange={(e) => {
                    setBatchCourseId(e.target.value)
                    syncSelectedCourseDefaults(e.target.value)
                  }}
                  className={FIELD_CLS}
                >
                  <option value="manual">رویداد اختصاصی / صدور بدون انتخاب دوره سایت</option>
                  {courses.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {batchCourseId === 'manual' ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">نام فارسی رویداد (دستی)</label>
                  <Input value={customCourseTitle} onChange={(e) => setCustomCourseTitle(e.target.value)} className="h-10 text-xs" />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">عنوان فارسی گواهی‌نامه در سایت</label>
                  <Input value={batchTitle} onChange={(e) => setBatchTitle(e.target.value)} className="h-10 text-xs" />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">نام انگلیسی دوره (درج روی گواهی PDF)</label>
                <Input
                  dir="ltr"
                  value={courseNameEn}
                  onChange={(e) => {
                    setCourseNameEn(e.target.value)
                    setCourseCode(deriveCourseCodeClient(e.target.value, batchCourseId))
                  }}
                  placeholder="Absolute Zero of Research"
                  className="h-10 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">امضاکننده / مرجع صادرکننده</label>
                <Input dir="ltr" value={batchIssuedBy} onChange={(e) => setBatchIssuedBy(e.target.value)} className="h-10 text-xs" />
              </div>
            </div>

            {/* 3 Input Sources matching BioNova-Certificate-Gen + Website Roster */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'sheet' as BatchInputSource, label: 'فایل اکسل Google Forms / Database (.xlsx / .csv)', icon: Upload },
                  { id: 'telegram' as BatchInputSource, label: 'متن ۴خطی تلگرام (data.txt / کپی-پیست)', icon: MessageSquare },
                  { id: 'roster' as BatchInputSource, label: 'خواندن خودکار شرکت‌کنندگان رویداد در سایت', icon: Users },
                ].map((src) => {
                  const Icon = src.icon
                  const active = batchSource === src.id
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setBatchSource(src.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold ${
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{src.label}</span>
                    </button>
                  )
                })}
              </div>

              {batchSource === 'sheet' && (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    ستون‌های فارسی/انگلیسی فرم گوگل، <span className="font-mono">English_Name</span>، <span className="font-mono">Email</span>، <span className="font-mono">Phone</span>، و <span className="font-mono">Role (student/instructor)</span> به صورت خودکار شناسایی می‌شوند.
                    {sheetFile && <div className="mt-1 text-emerald-600 font-bold">فایل آماده: {sheetFile.name}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <input ref={sheetInputRef} type="file" accept=".xlsx,.csv" onChange={onSpreadsheetSelected} className="hidden" />
                    <Button type="button" variant="outline" size="sm" onClick={() => sheetInputRef.current?.click()} className="h-9 text-xs gap-1.5">
                      <Upload className="h-3.5 w-3.5" />
                      انتخاب فایل اکسل / CSV
                    </Button>
                    {sheetFile && (
                      <Button type="button" size="sm" disabled={previewingBatch} onClick={() => void handleBatchPreview('sheet')} className="h-9 text-xs">
                        {previewingBatch ? 'در حال بررسی...' : 'پردازش مجدد لیست'}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {batchSource === 'telegram' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      فرمت استاندارد ۴ خطی مخزن (خط ۱: نام فارسی، خط ۲: نام انگلیسی، خط ۳: موبایل، خط ۴: ایمیل — بین افراد یک خط خالی):
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={telegramDefaultRole}
                        onChange={(e) => setTelegramDefaultRole(e.target.value as 'student' | 'instructor')}
                        className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                      >
                        <option value="student">نقش پیش‌فرض: دانش‌پژوه (Completion)</option>
                        <option value="instructor">نقش پیش‌فرض: مدرس (Appreciation)</option>
                      </select>
                      <input ref={telegramFileInputRef} type="file" accept=".txt" onChange={onTelegramTxtSelected} className="hidden" />
                      <Button type="button" variant="outline" size="sm" onClick={() => telegramFileInputRef.current?.click()} className="h-8 text-xs">
                        آپلود فایل .txt
                      </Button>
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    dir="auto"
                    value={telegramText}
                    onChange={(e) => setTelegramText(e.target.value)}
                    placeholder={'مبینا علیزاده\nMobina Alizade\n09121112233\nmobina@example.com\n\nدکتر پارسا وفایی\nDr. Parsa Vafaei\n09123334455\nparsa@example.com'}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs font-mono"
                  />
                  <Button type="button" size="sm" disabled={previewingBatch} onClick={() => void handleBatchPreview('telegram')} className="h-9 text-xs">
                    {previewingBatch ? 'در حال استخراج...' : 'استخراج و تطبیق لیست تلگرام'}
                  </Button>
                </div>
              )}

              {batchSource === 'roster' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    تمامی ثبت‌نام‌کنندگان تأییدشده رویداد انتخابی همراه با نام انگلیسی ثبت‌شده در پروفایل آن‌ها بارگذاری می‌شوند.
                  </span>
                  <Button type="button" size="sm" disabled={previewingBatch} onClick={() => void handleBatchPreview('roster')} className="h-9 text-xs gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {previewingBatch ? 'در حال بارگذاری...' : 'بارگذاری لیست ثبت‌نام‌کنندگان رویداد'}
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Live High-Customization Studio */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <CertificateCustomizerPanel
              customization={customization}
              onChange={setCustomization}
              idFormat={idFormat}
              onIdFormatChange={setIdFormat}
              idPattern={idPattern}
              onIdPatternChange={setIdPattern}
              courseCode={courseCode}
              onCourseCodeChange={setCourseCode}
              outputMode={outputMode}
              onOutputModeChange={setOutputMode}
              sampleRecipientNameEn={sampleBatchName}
              sampleCourseNameEn={courseNameEn}
              sampleRole={telegramDefaultRole}
              themesMap={engine?.themes}
              canSaveDefaults={isSuperAdmin}
              onSaveDefaults={() => saveSettings()}
            />
          </div>

          {/* Editable Matched Participants Preview Table */}
          {previewRows.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden space-y-4">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs space-y-1">
                  <div className="font-extrabold text-navy dark:text-white">
                    بازبینی و ویرایش آنلاین اسامی قبل از تولید PDF ({previewRows.length} ردیف)
                  </div>
                  {previewSummary && (
                    <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                      <span>تطبیق با حساب سایت: {previewSummary.matchedUsers}</span>
                      <span>مهمان / خارج از سایت: {previewSummary.unmatchedRows}</span>
                      <span>قبلاً صادرشده: {previewSummary.alreadyIssued}</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={addEmptyManualRow} className="h-8 text-xs gap-1">
                    <Plus className="h-3.5 w-3.5" /> افزودن ردیف دستی
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[380px]">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-2.5 w-10">
                        <input
                          type="checkbox"
                          checked={previewRows.length > 0 && previewRows.every((_, idx) => selectedRows.has(idx))}
                          onChange={() => {
                            if (previewRows.every((_, idx) => selectedRows.has(idx))) setSelectedRows(new Set())
                            else setSelectedRows(new Set(previewRows.map((_, idx) => idx)))
                          }}
                          className="h-4 w-4 accent-primary"
                        />
                      </th>
                      <th className="p-2.5 font-bold">نام فارسی</th>
                      <th className="p-2.5 font-bold">نام انگلیسی روی گواهی</th>
                      <th className="p-2.5 font-bold">ایمیل مقصد</th>
                      <th className="p-2.5 font-bold">نقش</th>
                      <th className="p-2.5 font-bold">وضعیت تطبیق</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="p-2.5">
                          <input
                            type="checkbox"
                            checked={selectedRows.has(idx)}
                            onChange={() => {
                              const next = new Set(selectedRows)
                              if (next.has(idx)) next.delete(idx)
                              else next.add(idx)
                              setSelectedRows(next)
                            }}
                            className="h-4 w-4 accent-primary"
                          />
                        </td>
                        <td className="p-2.5">
                          <Input value={row.name} onChange={(e) => patchPreviewRow(idx, { name: e.target.value })} className="h-8 text-xs min-w-[130px]" />
                        </td>
                        <td className="p-2.5">
                          <Input
                            dir="ltr"
                            value={row.englishName}
                            onChange={(e) => patchPreviewRow(idx, { englishName: e.target.value })}
                            placeholder="e.g. Mobina Alizade"
                            className={`h-8 text-xs font-mono min-w-[160px] ${!row.englishName ? 'border-amber-400' : ''}`}
                          />
                        </td>
                        <td className="p-2.5">
                          <Input
                            dir="ltr"
                            value={row.email}
                            onChange={(e) => patchPreviewRow(idx, { email: e.target.value })}
                            placeholder="email@example.com"
                            className="h-8 text-xs font-mono min-w-[160px]"
                          />
                        </td>
                        <td className="p-2.5">
                          <select
                            value={row.role}
                            onChange={(e) => patchPreviewRow(idx, { role: e.target.value as 'student' | 'instructor' })}
                            className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                          >
                            <option value="student">دانش‌پژوه</option>
                            <option value="instructor">مدرس</option>
                          </select>
                        </td>
                        <td className="p-2.5 text-[11px]">
                          {row.matchedUserId ? (
                            <span className="text-emerald-600 font-bold">کاربر سایت ({row.matchedBy})</span>
                          ) : (
                            <span className="text-indigo-600 font-medium">مهمان / خارجی</span>
                          )}
                          {row.alreadyIssued && <div className="text-[10px] text-rose-600">قبلاً گواهی صادر شده</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Publish Options + Retention Override + Gmail Dispatch */}
              <div className="p-4 bg-slate-50/80 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input type="checkbox" checked={allowUnmatched} onChange={(e) => setAllowUnmatched(e.target.checked)} className="h-4 w-4 accent-primary" />
                    <span>صدور گواهی و ارسال ایمیل حتی برای شرکت‌کنندگان مهمان/بدون حساب در سایت</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={skipAlreadyIssued} onChange={(e) => setSkipAlreadyIssued(e.target.checked)} className="h-4 w-4 accent-primary" />
                    <span>نادیده گرفتن افراد دارای گواهی قبلی</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-amber-700 dark:text-amber-300">
                    <input type="checkbox" checked={batchSendNotifications} onChange={(e) => setBatchSendNotifications(e.target.checked)} className="h-4 w-4 accent-primary" />
                    <span>ارسال اعلان فوری داخل سایت برای کاربران عضو</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-emerald-700 dark:text-emerald-300">
                    <input type="checkbox" checked={batchSendEmail} onChange={(e) => setBatchSendEmail(e.target.checked)} className="h-4 w-4 accent-primary" />
                    <span>ارسال فوری ایمیل با جیمیل + پیوست PDF پس از صدور</span>
                  </label>
                </div>

                {/* Optional Retention Override for this Batch/Event */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2 text-xs">
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBatchRetentionOverride}
                      onChange={(e) => setUseBatchRetentionOverride(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    <span>تنظیم تایمر حذف خودکار اختصاصی برای گواهی‌های این دسته / رویداد</span>
                  </label>
                  {useBatchRetentionOverride && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Input
                        type="number"
                        min={1}
                        max={3650}
                        value={batchRetention.afterValue}
                        onChange={(e) =>
                          setBatchRetention((r) => ({ ...r, enabled: true, afterValue: Math.max(1, Number(e.target.value) || 1) }))
                        }
                        className="h-8 w-20 text-xs font-mono text-center"
                      />
                      <select
                        value={batchRetention.afterUnit}
                        onChange={(e) => setBatchRetention((r) => ({ ...r, enabled: true, afterUnit: e.target.value as any }))}
                        className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                      >
                        <option value="hours">ساعت</option>
                        <option value="days">روز</option>
                        <option value="weeks">هفته</option>
                        <option value="months">ماه</option>
                      </select>
                      <select
                        value={batchRetention.mode}
                        onChange={(e) => setBatchRetention((r) => ({ ...r, enabled: true, mode: e.target.value as any }))}
                        className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                      >
                        <option value="full">حذف کامل از دیتابیس + حذف فایل PDF</option>
                        <option value="files_only">حذف فقط PDF</option>
                      </select>
                      <label className="flex items-center gap-1.5 mr-2">
                        <input
                          type="checkbox"
                          checked={saveAsEventRetention}
                          onChange={(e) => setSaveAsEventRetention(e.target.checked)}
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span>ذخیره به عنوان قانون ثابت این رویداد</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    آماده صدور برای <strong>{selectedRows.size.toLocaleString('fa-IR')}</strong> نفر
                  </span>
                  <Button type="button" size="lg" disabled={publishingBatch || selectedRows.size === 0} onClick={() => void handleBatchPublish()} className="gap-2">
                    <Award className="h-4 w-4" />
                    {publishingBatch ? 'در حال رندر PDF و صدور...' : 'صدور نهایی گواهی‌نامه‌ها و تولید PDF'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SINGLE / INSTRUCTOR LIVE GENERATOR OR UPLOAD */}
      {activeTab === 'single' && isSuperAdmin && (
        <div className="space-y-6">
          <form onSubmit={handleIssueSingle} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
                <FileCheck className="h-4 w-4 text-primary" />
                <span>صدور تکی گواهی‌نامه (دانش‌پژوه یا مدرس مهمان / عضو سایت)</span>
              </h3>
              <div className="flex gap-2">
                {[
                  { id: 'generate' as const, label: 'تولید خودکار PDF با قالب BioNOVA' },
                  { id: 'upload' as const, label: 'آپلود فایل PDF آماده' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSingleMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                      singleMode === m.id ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">رویداد / دوره</label>
                <select
                  value={singleCourseId}
                  onChange={(e) => {
                    setSingleCourseId(e.target.value)
                    const c = courses.find((item: any) => item.id === e.target.value) as any
                    if (c?.englishTitle) {
                      setSingleCourseNameEn(c.englishTitle)
                      setCourseCode(deriveCourseCodeClient(c.englishTitle, c.id))
                    }
                  }}
                  className={FIELD_CLS}
                >
                  <option value="manual">صدور دستی / بدون رویداد سایت</option>
                  {courses.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {singleCourseId === 'manual' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">نام فارسی رویداد</label>
                  <Input value={singleCustomCourseTitle} onChange={(e) => setSingleCustomCourseTitle(e.target.value)} className="h-10 text-xs" />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">نام انگلیسی دوره (درج روی PDF)</label>
                <Input
                  dir="ltr"
                  value={singleCourseNameEn}
                  onChange={(e) => {
                    setSingleCourseNameEn(e.target.value)
                    setCourseCode(deriveCourseCodeClient(e.target.value, singleCourseId))
                  }}
                  className="h-10 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع نقش و قالب مدرک</label>
                <select
                  value={singleRole}
                  onChange={(e) => {
                    const roleVal = e.target.value as 'student' | 'instructor'
                    setSingleRole(roleVal)
                    setCustomization((c) => ({ ...c, templateStyle: roleVal === 'instructor' ? 'instructor' : 'completion' }))
                  }}
                  className={FIELD_CLS}
                >
                  <option value="student">دانش‌پژوه / شرکت‌کننده (Certificate of Completion)</option>
                  <option value="instructor">مدرس کارگاه (Certificate of Appreciation)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">انتخاب گیرنده گواهی</label>
                <select value={singleRecipientSource} onChange={(e) => setSingleRecipientSource(e.target.value as 'user' | 'manual')} className={FIELD_CLS}>
                  <option value="user">کاربر ثبت‌نام‌شده در سایت</option>
                  <option value="manual">وارد کردن دستی (مثلاً مدرس مهمان / شرکت‌کننده خارجی)</option>
                </select>
              </div>

              {singleRecipientSource === 'user' ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">کاربر دریافت‌کننده</label>
                  <select value={singleUserId} onChange={(e) => setSingleUserId(e.target.value)} className={FIELD_CLS}>
                    <option value="">انتخاب کاربر...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">نام فارسی گیرنده</label>
                  <Input value={singleRecipientName} onChange={(e) => setSingleRecipientName(e.target.value)} placeholder="مثلاً دکتر پارسا وفایی" className="h-10 text-xs" />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">نام انگلیسی روی گواهی PDF</label>
                <Input dir="ltr" value={singleEnglishName} onChange={(e) => setSingleEnglishName(e.target.value)} placeholder="e.g. Dr. Parsa Vafaei" className="h-10 text-xs" />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">ایمیل گیرنده (اختیاری — برای ارسال جیمیل)</label>
                <Input dir="ltr" value={singleRecipientEmail} onChange={(e) => setSingleRecipientEmail(e.target.value)} placeholder="recipient@gmail.com" className="h-10 text-xs" />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">عنوان فارسی گواهی</label>
                <Input value={singleTitle} onChange={(e) => setSingleTitle(e.target.value)} className="h-10 text-xs" />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع سند و مرجع صادرکننده</label>
                <div className="flex gap-2">
                  <select value={singleDocType} onChange={(e) => setSingleDocType(e.target.value as 'certificate' | 'transcript')} className={`${FIELD_CLS} w-32`}>
                    <option value="certificate">گواهی‌نامه</option>
                    <option value="transcript">کارنامه</option>
                  </select>
                  <Input dir="ltr" value={singleIssuedBy} onChange={(e) => setSingleIssuedBy(e.target.value)} className="h-10 text-xs" />
                </div>
              </div>
            </div>

            {singleMode === 'upload' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="text-xs font-bold text-slate-600">آپلود فایل PDF آماده گواهی‌نامه</div>
                <AssetUpload
                  accept=".pdf"
                  onUploaded={(file) => {
                    setSingleFileUrl(file.url)
                    if (file.fileName) setSingleFileName(file.fileName)
                  }}
                />
                {singleFileUrl && (
                  <div className="text-[11px] font-mono text-emerald-600" dir="ltr">
                    Uploaded: {singleFileUrl}
                  </div>
                )}
                <Input value={singleFileName} onChange={(e) => setSingleFileName(e.target.value)} placeholder="نام فایل PDF" className="h-9 text-xs" />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input type="checkbox" checked={singleSendInApp} onChange={(e) => setSingleSendInApp(e.target.checked)} className="h-4 w-4 accent-primary" />
                  <span>ارسال اعلان در پنل کاربری</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-emerald-700 dark:text-emerald-300">
                  <input type="checkbox" checked={singleSendEmail} onChange={(e) => setSingleSendEmail(e.target.checked)} className="h-4 w-4 accent-primary" />
                  <span>ارسال فوری از طریق جیمیل / ایمیل همراه PDF</span>
                </label>
              </div>
              <Button type="submit" disabled={issuingSingle} className="gap-2">
                <Award className="h-4 w-4" />
                {issuingSingle ? 'در حال صدور و رندر PDF...' : singleMode === 'generate' ? 'تولید گواهی رسمی PDF و ثبت نهایی' : 'ثبت و انتشار فایل آپلودشده'}
              </Button>
            </div>
          </form>

          {singleMode === 'generate' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <CertificateCustomizerPanel
                customization={customization}
                onChange={setCustomization}
                idFormat={idFormat}
                onIdFormatChange={setIdFormat}
                idPattern={idPattern}
                onIdPatternChange={setIdPattern}
                courseCode={courseCode}
                onCourseCodeChange={setCourseCode}
                outputMode={outputMode}
                onOutputModeChange={setOutputMode}
                sampleRecipientNameEn={sampleSingleName}
                sampleCourseNameEn={singleCourseNameEn}
                sampleRole={singleRole}
                themesMap={engine?.themes}
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GMAIL & IN-APP NOTIFICATION CENTER */}
      {activeTab === 'notify' && (
        <CertificateEmailNotificationCenter
          certificates={certificates}
          courses={courses}
          batches={batches}
          engine={engine}
          emailConfig={settings.email}
          onEmailConfigChange={(nextEmail) => setSettings((s) => ({ ...s, email: nextEmail }))}
          canSaveSettings={isSuperAdmin}
          onSaveEmailConfig={() => saveSettings()}
          onRefreshData={() => loadData()}
        />
      )}

      {/* TAB 4: ARCHIVE, TIMED AUTO-REMOVAL & EVENT/PARTICIPANT CLEANUP */}
      {activeTab === 'archive' && (
        <CertificateRetentionCleanupTab
          isSuperAdmin={isSuperAdmin}
          certificates={certificates}
          courses={courses}
          batches={batches}
          settings={settings}
          onSettingsChange={setSettings}
          onSaveSettings={saveSettings}
          breakdown={breakdown}
          onRefreshData={() => loadData()}
        />
      )}
    </div>
  )
}
