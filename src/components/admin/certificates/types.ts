export type CertificateTemplateStyle = 'completion' | 'completion_constellation' | 'instructor'
export type CertificateThemePreset =
  | 'classic_navy_gold'
  | 'emerald_gold'
  | 'royal_burgundy'
  | 'obsidian_platinum'
  | 'custom'

export type RetentionUnit = 'hours' | 'days' | 'weeks' | 'months'
export type RetentionMode = 'full' | 'files_only'
export type CertificateIdFormat = 'bionova_seq' | 'legacy_bnv' | 'custom'
export type CertificateVariantMode = 'online_only' | 'print_only' | 'both'

export interface CertificateThemeColors {
  navy: string
  navy2: string
  goldLight: string
  gold: string
  goldDark: string
  paper: string
  ink: string
  soft: string
}

export interface CertificateCustomization {
  templateStyle?: CertificateTemplateStyle
  themePreset?: CertificateThemePreset
  colors?: Partial<CertificateThemeColors>
  headerTitle?: string
  headerSubtitle?: string
  leadText?: string
  brandHighlight?: string
  leadSuffix?: string
  forText?: string
  courseNameEn?: string
  descriptionText?: string
  footerNote?: string
  dateLabel?: string
  issueDateText?: string
  certNoLabel?: string
  sealText?: string
  signerName?: string
  signerTitle?: string
  signatureUrl?: string
  showSecondSigner?: boolean
  secondSignerName?: string
  secondSignerTitle?: string
  secondSignatureUrl?: string
  showInstructorSeal?: boolean
  instructorSealText?: string
  instructorSealUrl?: string
  isPrintableEdition?: boolean
  showPhysicalStampGuide?: boolean
  showLogo?: boolean
  showWatermark?: boolean
  showSeal?: boolean
  showSignature?: boolean
  showConstellations?: boolean
  showGuilloche?: boolean
  showCornerOrnaments?: boolean
  showQrCode?: boolean
  qrPosition?: 'meta_beside' | 'top_right' | 'top_left' | 'footer_center_left'
  qrLabel?: string
  nameFontScale?: number
  courseFontSize?: number
  descFontSize?: number
}

export interface CertificateRetentionRule {
  enabled: boolean
  afterValue: number
  afterUnit: RetentionUnit
  mode: RetentionMode
  purgeParticipantLists: boolean
  purgeNotifications: boolean
}

export interface CertificateEmailConfig {
  subjectTemplate: string
  bodyTemplate: string
  offlineResourceUrl: string
  includeOfflineLink: boolean
  attachPdf: boolean
  sendInAppByDefault: boolean
  sendEmailByDefault: boolean
  replyTo?: string
}

export interface CertificateSettings {
  defaultCustomization: CertificateCustomization
  defaultIdFormat: CertificateIdFormat
  defaultIdPattern: string
  email: CertificateEmailConfig
  retention: CertificateRetentionRule
  eventOverrides: Record<string, CertificateRetentionRule>
  lastSweepAt?: string
  lastSweepSummary?: {
    removedCount: number
    cleanedFileCount: number
    bytesFreed: number
    batchesRemovedCount: number
    notificationsRemovedCount: number
  }
}

export interface EngineStatus {
  installed: boolean
  mode: 'python_active' | 'slot_ready'
  scriptRelativePath: string
  pythonBinary: string
  pythonAvailable: boolean
  playwrightAvailable?: boolean
  templatesAvailable?: boolean
  verifyBaseUrl: string
  emailConfigured?: boolean
  emailTransport?: string
  emailFrom?: string
  emailHost?: string
  emailPresets?: Array<{ id: string; label: string; subjectTemplate: string; bodyTemplate: string }>
  themes?: Record<string, CertificateThemeColors>
  storage: {
    certificatesCount: number
    withPdfCount: number
    olderThan30DaysCount: number
    totalBytes: number
    totalMB: number
  }
}

export interface MatchedRow {
  rowIndex: number
  name: string
  englishName: string
  email: string
  phone: string
  nationalCode: string
  role: 'student' | 'instructor'
  customTitle: string
  certificateId: string
  extra: Record<string, string>
  matchedUserId: string | null
  matchedUserName: string | null
  matchedUserEmail: string | null
  matchedUserPhone: string | null
  matchedUserEnglishName?: string | null
  matchedBy: 'email' | 'phone' | 'nationalCode' | 'name' | null
  eligible: boolean | null
  alreadyIssued: boolean
}

export interface EventStorageBreakdownRow {
  courseId: string
  courseTitle: string
  certificatesCount: number
  withPdfCount: number
  emailSentCount: number
  totalBytes: number
  totalMB: number
  batchesCount: number
  participantRowsCount: number
  oldestIssuedAt: string | null
  newestIssuedAt: string | null
  nextExpiryAt: string | null
  overrideRule: CertificateRetentionRule | null
}

export interface StorageBreakdownResponse {
  events: EventStorageBreakdownRow[]
  totalCertificates: number
  totalBatches: number
  totalNotifications: number
  totalBytes: number
  totalMB: number
  lastSweepAt: string | null
  lastSweepSummary: CertificateSettings['lastSweepSummary'] | null
}

export interface BatchRecord {
  id: string
  courseId: string
  courseTitle: string
  courseNameEn?: string
  courseCode?: string
  title: string
  sourceType: string
  sourceFileName?: string
  createdBy: string
  createdAt: string
  totalCount: number
  participants: Array<{
    name: string
    englishName: string
    email: string
    phone: string
    role: 'student' | 'instructor'
    certificateNo: string
    matchedUserId: string | null
  }>
}

export const FIELD_CLS =
  'w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-navy dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary'

export const THEME_OPTIONS: Array<{ id: CertificateThemePreset; label: string; swatch: string }> = [
  { id: 'classic_navy_gold', label: 'کلاسیک سرمه‌ای و طلایی (اصلی)', swatch: '#0a1628' },
  { id: 'emerald_gold', label: 'زمردی و طلایی', swatch: '#08251d' },
  { id: 'royal_burgundy', label: 'زرشکی سلطنتی و طلایی', swatch: '#2a0b16' },
  { id: 'obsidian_platinum', label: 'مشکی و پلاتینیوم', swatch: '#111827' },
  { id: 'custom', label: 'رنگ‌بندی کاملاً سفارشی', swatch: '#d4af37' },
]

export const TEMPLATE_OPTIONS: Array<{ id: CertificateTemplateStyle; label: string; desc: string }> = [
  {
    id: 'completion',
    label: 'گواهی تکمیل دوره (کلاسیک BioNOVA)',
    desc: 'الگوی رسمی هنرجویان — Certificate of Completion',
  },
  {
    id: 'completion_constellation',
    label: 'گواهی تکمیل دوره (طرح صورت فلکی / Constellation)',
    desc: 'همراه با خطوط ستاره‌شناسی طلایی در طرفین کارت',
  },
  {
    id: 'instructor',
    label: 'گواهی تقدیر مدرس (Certificate of Appreciation)',
    desc: 'مخصوص اساتید و مدرسان کارگاه — فرمت BN-YY-CODE-INS-01',
  },
]

export const UNIT_LABELS: Record<RetentionUnit, string> = {
  hours: 'ساعت',
  days: 'روز',
  weeks: 'هفته',
  months: 'ماه',
}

export function deriveCourseCodeClient(courseNameEn?: string, courseId?: string): string {
  const cleanEn = String(courseNameEn || '').replace(/[^A-Za-z0-9\s]/g, ' ').trim()
  if (cleanEn) {
    const stop = new Set(['of', 'the', 'and', 'in', 'for', 'to', 'a', 'an', 'on', 'with'])
    const words = cleanEn.split(/\s+/).filter(Boolean)
    const sig = words.filter((w) => !stop.has(w.toLowerCase()))
    const chosen = sig.length >= 2 ? sig : words
    if (chosen.length >= 2) {
      return chosen
        .slice(0, 4)
        .map((w) => w[0].toUpperCase())
        .join('')
    }
    return chosen[0].slice(0, 4).toUpperCase()
  }
  const cleanId = String(courseId || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return cleanId ? cleanId.slice(0, 4) : 'AZR'
}

function escapeCsvCell(raw: unknown): string {
  let s = String(raw ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replaceAll('"', '""')}"`
}

export function downloadSafeCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))]
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
