import { useEffect, useRef, useState } from 'react'
import { Eye, Palette, Printer, RefreshCw, Save, Sliders, Sparkles, Stamp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AssetUpload } from '@/components/AssetUpload'
import { apiFetch } from '@/lib/api'
import {
  FIELD_CLS,
  TEMPLATE_OPTIONS,
  THEME_OPTIONS,
  type CertificateCustomization,
  type CertificateIdFormat,
  type CertificateTemplateStyle,
  type CertificateThemeColors,
  type CertificateVariantMode,
} from './types'

interface Props {
  customization: CertificateCustomization
  onChange: (next: CertificateCustomization) => void
  idFormat: CertificateIdFormat
  onIdFormatChange: (fmt: CertificateIdFormat) => void
  idPattern: string
  onIdPatternChange: (pat: string) => void
  courseCode: string
  onCourseCodeChange: (code: string) => void
  outputMode?: CertificateVariantMode
  onOutputModeChange?: (mode: CertificateVariantMode) => void
  sampleRecipientNameEn: string
  sampleCourseNameEn: string
  sampleRole?: 'student' | 'instructor'
  themesMap?: Record<string, CertificateThemeColors>
  canSaveDefaults?: boolean
  onSaveDefaults?: () => Promise<void> | void
}

const DEFAULT_CLASSIC_COLORS: CertificateThemeColors = {
  navy: '#0a1628',
  navy2: '#12284a',
  goldLight: '#f6e7b8',
  gold: '#d4af37',
  goldDark: '#9a731f',
  paper: '#fbf6e9',
  ink: '#14203b',
  soft: '#4d5573',
}

export function CertificateCustomizerPanel({
  customization,
  onChange,
  idFormat,
  onIdFormatChange,
  idPattern,
  onIdPatternChange,
  courseCode,
  onCourseCodeChange,
  outputMode = 'both',
  onOutputModeChange,
  sampleRecipientNameEn,
  sampleCourseNameEn,
  sampleRole = 'student',
  themesMap,
  canSaveDefaults = false,
  onSaveDefaults,
}: Props) {
  const [previewHtml, setPreviewHtml] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [showAdvancedText, setShowAdvancedText] = useState(false)
  const [previewPrintable, setPreviewPrintable] = useState(outputMode === 'print_only')
  const [savingDefaults, setSavingDefaults] = useState(false)
  const [previewScale, setPreviewScale] = useState(0.45)
  const previewBoxRef = useRef<HTMLDivElement | null>(null)

  const patch = (partial: Partial<CertificateCustomization>) => {
    onChange({ ...customization, ...partial })
  }

  const activeColors: CertificateThemeColors = {
    ...(themesMap?.[customization.themePreset || 'classic_navy_gold'] || DEFAULT_CLASSIC_COLORS),
    ...(customization.colors || {}),
  }

  const patchColor = (key: keyof CertificateThemeColors, val: string) => {
    onChange({
      ...customization,
      themePreset: 'custom',
      colors: { ...activeColors, [key]: val },
    })
  }

  // Responsive 1180x786 preview scaling
  useEffect(() => {
    const el = previewBoxRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const updateScale = () => {
      const w = el.clientWidth
      if (w > 100) setPreviewScale(Math.min(0.68, Math.max(0.24, w / 1180)))
    }
    updateScale()
    const obs = new ResizeObserver(updateScale)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const sampleCertNo =
    idFormat === 'legacy_bnv'
      ? `BNV-${new Date().getFullYear()}-A1B2C3D4`
      : sampleRole === 'instructor'
        ? `BN-${String(new Date().getFullYear()).slice(-2)}-${courseCode || 'AZR'}-INS-01`
        : `BN-${String(new Date().getFullYear()).slice(-2)}-${courseCode || 'AZR'}-1001`

  const refreshPreview = async () => {
    setPreviewLoading(true)
    try {
      const res = await apiFetch('/api/admin/certificates/preview-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientNameEn: sampleRecipientNameEn || 'Mobina Alizade',
          courseNameEn: sampleCourseNameEn || customization.courseNameEn || 'Absolute Zero of Research',
          certificateNo: sampleCertNo,
          issueDateText: customization.issueDateText || undefined,
          role: sampleRole,
          isPrintableEdition: previewPrintable,
          customization,
        }),
      })
      const data = await res.json()
      if (res.ok && data?.html) setPreviewHtml(data.html)
    } catch {
      // Quietly ignore transient preview aborts
    } finally {
      setPreviewLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void refreshPreview()
    }, 320)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    JSON.stringify(customization),
    idFormat,
    courseCode,
    previewPrintable,
    sampleRecipientNameEn,
    sampleCourseNameEn,
    sampleRole,
  ])

  const handleStyleChange = (style: CertificateTemplateStyle) => {
    patch({
      templateStyle: style,
      showConstellations: style === 'completion_constellation' ? true : style === 'completion' ? false : customization.showConstellations,
    })
  }

  return (
    <div className="grid xl:grid-cols-12 gap-5 items-start">
      {/* Left column: High-customization controls */}
      <div className="xl:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-navy dark:text-white">
              <Palette className="h-4 w-4 text-amber-600" />
              <span>قالب، رنگ‌بندی و شناسه گواهی (BioNova-Certificate-Gen)</span>
            </div>
            {canSaveDefaults && onSaveDefaults && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
                disabled={savingDefaults}
                onClick={async () => {
                  setSavingDefaults(true)
                  try {
                    await onSaveDefaults()
                  } finally {
                    setSavingDefaults(false)
                  }
                }}
              >
                <Save className="h-3.5 w-3.5" />
                {savingDefaults ? 'در حال ذخیره...' : 'ذخیره به عنوان پیش‌فرض سیستم'}
              </Button>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-2">
            {TEMPLATE_OPTIONS.map((tpl) => {
              const active = (customization.templateStyle || 'completion') === tpl.id
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleStyleChange(tpl.id)}
                  className={`text-right rounded-xl border p-2.5 transition-all ${
                    active
                      ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/30 ring-1 ring-amber-400'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold text-navy dark:text-white">{tpl.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-4">{tpl.desc}</div>
                </button>
              )
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">تم رنگی گواهی‌نامه</label>
              <select
                value={customization.themePreset || 'classic_navy_gold'}
                onChange={(e) => {
                  const preset = e.target.value as CertificateCustomization['themePreset']
                  const presetPalette = preset && preset !== 'custom' ? themesMap?.[preset] : undefined
                  onChange({
                    ...customization,
                    themePreset: preset,
                    ...(presetPalette ? { colors: { ...presetPalette } } : {}),
                  })
                }}
                className={FIELD_CLS}
              >
                {THEME_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">فرمت شماره / کد گواهی</label>
              <select
                value={idFormat}
                onChange={(e) => onIdFormatChange(e.target.value as CertificateIdFormat)}
                className={FIELD_CLS}
              >
                <option value="bionova_seq">فرمت استاندارد مخزن (BN-26-CODE-1001 / -INS-01)</option>
                <option value="legacy_bnv">فرمت کد رندوم امنیتی (BNV-2026-XXXXXXXX)</option>
                <option value="custom">الگوی کاملاً دلخواه ({'{YY}'}, {'{CODE}'}, {'{SEQ}'})</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">کد اختصاری رویداد (Course Code)</label>
              <input
                type="text"
                dir="ltr"
                value={courseCode}
                onChange={(e) => onCourseCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                placeholder="AZR"
                className={`${FIELD_CLS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">تاریخ درج روی گواهی (انگلیسی)</label>
              <input
                type="text"
                dir="ltr"
                value={customization.issueDateText || ''}
                onChange={(e) => patch({ issueDateText: e.target.value })}
                placeholder="خودکار (مثلاً December 03, 2026)"
                className={FIELD_CLS}
              />
            </div>

            {idFormat === 'custom' ? (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">الگوی دلخواه شناسه</label>
                <input
                  type="text"
                  dir="ltr"
                  value={idPattern}
                  onChange={(e) => onIdPatternChange(e.target.value)}
                  placeholder="BN-{YY}-{CODE}-{SEQ}"
                  className={`${FIELD_CLS} font-mono`}
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">پیشنمایش کد خروجی</label>
                <div className="h-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 flex items-center text-xs font-mono text-primary" dir="ltr">
                  {sampleCertNo}
                </div>
              </div>
            )}
          </div>

          {/* Custom color palette */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-1">
            {(
              [
                ['navy', 'سرمه‌ای'],
                ['navy2', 'سرمه‌ای ۲'],
                ['gold', 'طلایی'],
                ['goldLight', 'طلایی روشن'],
                ['goldDark', 'طلایی تیره'],
                ['paper', 'زمینه کاغذ'],
                ['ink', 'متن اصلی'],
                ['soft', 'متن فرعی'],
              ] as Array<[keyof CertificateThemeColors, string]>
            ).map(([k, label]) => (
              <label key={k} className="flex flex-col items-center gap-1 cursor-pointer">
                <input
                  type="color"
                  value={activeColors[k]}
                  onChange={(e) => patchColor(k, e.target.value)}
                  className="h-7 w-full rounded border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent"
                />
                <span className="text-[10px] text-slate-500 text-center leading-3">{label}</span>
              </label>
            ))}
          </div>

          {/* Visual Layer Toggles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
            {(
              [
                ['showLogo', 'لوگو BioNOVA'],
                ['showWatermark', 'واترمارک مرکزی'],
                ['showSeal', 'مهر طلایی و ریبون'],
                ['showSignature', 'امضای دیجیتال'],
                ['showConstellations', 'خطوط صورت فلکی'],
                ['showGuilloche', 'بافت گیلوشه زمینه'],
                ['showCornerOrnaments', 'حاشیه و نقوش گوشه'],
                ['showQrCode', 'کیو‌آر کد استعلام (QR)'],
              ] as Array<[keyof CertificateCustomization, string]>
            ).map(([k, label]) => {
              const checked =
                k === 'showQrCode'
                  ? Boolean(customization[k])
                  : k === 'showConstellations'
                    ? typeof customization.showConstellations === 'boolean'
                      ? customization.showConstellations
                      : customization.templateStyle === 'completion_constellation'
                    : customization[k] !== false
              return (
                <label
                  key={k}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => patch({ [k]: e.target.checked })}
                    className="h-3.5 w-3.5 accent-amber-600"
                  />
                  <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">{label}</span>
                </label>
              )
            })}
          </div>

          {customization.showQrCode && (
            <div className="grid sm:grid-cols-2 gap-3 items-center rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-indigo-900 dark:text-indigo-200 mb-1">موقعیت باکس بارکد / کیو‌آر کد:</label>
                <select
                  value={customization.qrPosition || 'meta_beside'}
                  onChange={(e) => patch({ qrPosition: e.target.value as CertificateCustomization['qrPosition'] })}
                  className={FIELD_CLS}
                >
                  <option value="meta_beside">کنار تاریخ و شماره گواهی (بهترین چیدمان)</option>
                  <option value="top_right">گوشه بالا راست (کادر دکوراتیو)</option>
                  <option value="top_left">گوشه بالا چپ (کادر دکوراتیو)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-indigo-900 dark:text-indigo-200 mb-1">متن زیر بارکد (QR Label):</label>
                <input
                  type="text"
                  dir="ltr"
                  value={customization.qrLabel ?? 'SCAN TO VERIFY'}
                  onChange={(e) => patch({ qrLabel: e.target.value })}
                  placeholder="SCAN TO VERIFY"
                  className={`${FIELD_CLS} font-mono`}
                />
              </div>
            </div>
          )}

          {/* Output Versions & Printable Physical-Stamp Edition */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold text-amber-900 dark:text-amber-200">
                <Printer className="h-4 w-4 text-amber-600" />
                <span>نسخه‌های خروجی PDF (نسخه آنلاین با مهر/امضا + نسخه پرینتی حضوری)</span>
              </div>
            </div>

            {onOutputModeChange && (
              <div className="grid sm:grid-cols-3 gap-2">
                {[
                  { id: 'both' as CertificateVariantMode, title: 'هر دو نسخه (توصیه‌شده)', desc: 'آنلاین برای کاربر + پرینتی بدون مهر و امضا برای شما' },
                  { id: 'online_only' as CertificateVariantMode, title: 'فقط نسخه آنلاین', desc: 'همراه با مهر و امضای دیجیتال' },
                  { id: 'print_only' as CertificateVariantMode, title: 'فقط نسخه پرینتی', desc: 'بدون مهر و امضا جهت چاپ و خودکار' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onOutputModeChange(opt.id)
                      setPreviewPrintable(opt.id === 'print_only')
                    }}
                    className={`text-right rounded-xl border p-2 transition-all ${
                      outputMode === opt.id
                        ? 'border-amber-500 bg-white dark:bg-slate-900 ring-1 ring-amber-400'
                        : 'border-amber-200/70 dark:border-amber-900/50 bg-white/60 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="font-bold text-[11px] text-navy dark:text-white">{opt.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-4">{opt.desc}</div>
                  </button>
                ))}
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer text-[11px] font-medium text-amber-900 dark:text-amber-200 pt-0.5">
              <input
                type="checkbox"
                checked={Boolean(customization.showPhysicalStampGuide)}
                onChange={(e) => patch({ showPhysicalStampGuide: e.target.checked })}
                className="h-3.5 w-3.5 accent-amber-600"
              />
              <span>در نسخه پرینتی، جایگاه خط‌چین راهنمای محل مهر فیزیکی نمایش داده شود (در حالت خاموش، صفحه کاملاً سفید/تمیز برای مهر زدن می‌ماند)</span>
            </label>
          </div>

          {/* Instructor Signature & Instructor Seal Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold text-navy dark:text-white">
                <Stamp className="h-4 w-4 text-primary" />
                <span>امضا و مهر مدرس رویداد (دومین امضاکننده و مهر اختصاصی مدرس)</span>
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(customization.showSecondSigner)}
                    onChange={(e) => patch({ showSecondSigner: e.target.checked })}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span>درج امضای مدرس</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(customization.showInstructorSeal)}
                    onChange={(e) => patch({ showInstructorSeal: e.target.checked })}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span>درج مهر مدرس</span>
                </label>
              </div>
            </div>

            {customization.showSecondSigner && (
              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">نام مدرس (خط زیر امضا — انگلیسی)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={customization.secondSignerName ?? ''}
                    onChange={(e) => patch({ secondSignerName: e.target.value })}
                    placeholder="e.g. Dr. Parsa Vafaei"
                    className={FIELD_CLS}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">سمت مدرس (انگلیسی)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={customization.secondSignerTitle ?? 'LEAD WORKSHOP INSTRUCTOR'}
                    onChange={(e) => patch({ secondSignerTitle: e.target.value })}
                    placeholder="LEAD WORKSHOP INSTRUCTOR"
                    className={FIELD_CLS}
                  />
                </div>
                <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">تصویر امضای دیجیتال مدرس (PNG بدون پس‌زمینه — در نسخه پرینتی حذف می‌شود تا با خودکار امضا کنند)</span>
                    {customization.secondSignatureUrl && (
                      <button type="button" onClick={() => patch({ secondSignatureUrl: '' })} className="text-[11px] text-rose-600 hover:underline">
                        حذف تصویر امضا
                      </button>
                    )}
                  </div>
                  <AssetUpload accept=".png,.webp,.jpg,.jpeg" onUploaded={(file) => patch({ secondSignatureUrl: file.url })} />
                  {customization.secondSignatureUrl && (
                    <div className="text-[11px] font-mono text-emerald-600 truncate" dir="ltr">
                      Instructor Signature: {customization.secondSignatureUrl}
                    </div>
                  )}
                </div>
              </div>
            )}

            {customization.showInstructorSeal && (
              <div className="grid sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">متن دور مهر مدرس (مهر طلایی-سرمه‌ای وکتوری خودکار)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={customization.instructorSealText ?? 'BIONOVA • INSTRUCTOR SEAL • '}
                    onChange={(e) => patch({ instructorSealText: e.target.value })}
                    placeholder="BIONOVA • INSTRUCTOR SEAL • "
                    className={FIELD_CLS}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-slate-600">یا آپلود مهر PNG سفارشی مدرس (اختیاری)</label>
                    {customization.instructorSealUrl && (
                      <button type="button" onClick={() => patch({ instructorSealUrl: '' })} className="text-[10px] text-rose-600 hover:underline">
                        حذف عکس مهر
                      </button>
                    )}
                  </div>
                  <AssetUpload accept=".png,.webp,.svg,.jpg" onUploaded={(file) => patch({ instructorSealUrl: file.url })} />
                  {customization.instructorSealUrl && (
                    <div className="text-[10px] font-mono text-emerald-600 truncate" dir="ltr">
                      Seal Image: {customization.instructorSealUrl}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Expandable Typography & Full Text Customization */}
          <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowAdvancedText((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              <Sliders className="h-3.5 w-3.5" />
              {showAdvancedText ? 'بستن تنظیمات پیشرفته متون، فونت، مهر و امضای سفارشی' : 'تنظیمات پیشرفته متون، فونت، مهر و امضای سفارشی'}
            </button>

            {showAdvancedText && (
              <div className="mt-3 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">تیتر اصلی (Header Title)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={customization.headerTitle ?? ''}
                      onChange={(e) => patch({ headerTitle: e.target.value })}
                      placeholder="CERTIFICATE"
                      className={FIELD_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">زیرتیتر (Subtitle)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={customization.headerSubtitle ?? ''}
                      onChange={(e) => patch({ headerSubtitle: e.target.value })}
                      placeholder="OF COMPLETION"
                      className={FIELD_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">نام امضاکننده (Signer Name)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={customization.signerName ?? ''}
                      onChange={(e) => patch({ signerName: e.target.value })}
                      placeholder="Arash Amadeh Taheri"
                      className={FIELD_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">سمت امضاکننده (Signer Title)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={customization.signerTitle ?? ''}
                      onChange={(e) => patch({ signerTitle: e.target.value })}
                      placeholder="Founder & CEO of BioNOVA"
                      className={FIELD_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">عبارت نقش (For Line — مجاز به استفاده از &lt;b&gt;...&lt;/b&gt;)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={customization.forText ?? ''}
                    onChange={(e) => patch({ forText: e.target.value })}
                    placeholder="for successfully completing the online workshop"
                    className={FIELD_CLS}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">متن توضیح زیر عنوان دوره (Description)</label>
                  <textarea
                    dir="ltr"
                    rows={2}
                    value={customization.descriptionText ?? ''}
                    onChange={(e) => patch({ descriptionText: e.target.value })}
                    placeholder="demonstrating dedication, rigor, and excellence in understanding the foundational skills of a researcher."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs text-navy dark:text-white"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">متن دور مهر طلایی (Seal Text)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={customization.sealText ?? ''}
                      onChange={(e) => patch({ sealText: e.target.value })}
                      placeholder="BIONOVA • COURSE TITLE • "
                      className={FIELD_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">یادداشت/نمره تکمیلی زیر متن (اختیاری)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={customization.footerNote ?? ''}
                      onChange={(e) => patch({ footerNote: e.target.value })}
                      placeholder="e.g. Total Duration: 16 Hours • Grade: A+"
                      className={FIELD_CLS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      مقیاس فونت نام ({Math.round((customization.nameFontScale ?? 1) * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.75}
                      max={1.25}
                      step={0.05}
                      value={customization.nameFontScale ?? 1}
                      onChange={(e) => patch({ nameFontScale: Number(e.target.value) })}
                      className="w-full accent-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      سایز عنوان دوره ({customization.courseFontSize ?? 33}px)
                    </label>
                    <input
                      type="range"
                      min={22}
                      max={44}
                      step={1}
                      value={customization.courseFontSize ?? 33}
                      onChange={(e) => patch({ courseFontSize: Number(e.target.value) })}
                      className="w-full accent-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      سایز توضیحات ({customization.descFontSize ?? 19}px)
                    </label>
                    <input
                      type="range"
                      min={14}
                      max={24}
                      step={1}
                      value={customization.descFontSize ?? 19}
                      onChange={(e) => patch({ descFontSize: Number(e.target.value) })}
                      className="w-full accent-primary"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">امضای دیجیتال سفارشی (اختیاری — جایگزین signature.png اصلی)</span>
                    {customization.signatureUrl && (
                      <button
                        type="button"
                        onClick={() => patch({ signatureUrl: '' })}
                        className="text-[11px] text-rose-600 hover:underline"
                      >
                        بازگشت به امضای پیش‌فرض مخزن
                      </button>
                    )}
                  </div>
                  <AssetUpload
                    accept=".png,.webp,.jpg,.jpeg"
                    onUploaded={(file) => patch({ signatureUrl: file.url })}
                  />
                  {customization.signatureUrl && (
                    <div className="text-[11px] font-mono text-emerald-600 truncate" dir="ltr">
                      Active signature: {customization.signatureUrl}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right column: Live Exact HTML Certificate Preview (sticky beside controls) */}
      <div className="xl:col-span-6 space-y-2.5 xl:sticky xl:top-24 xl:self-start">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-navy dark:text-white">
            <Eye className="h-4 w-4 text-primary" />
            <span>پیش‌نمایش زنده گواهی (1180×786)</span>
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewPrintable(false)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                !previewPrintable
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600'
              }`}
            >
              نسخه آنلاین (با مهر و امضا)
            </button>
            <button
              type="button"
              onClick={() => setPreviewPrintable(true)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors flex items-center gap-1 ${
                previewPrintable
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600'
              }`}
            >
              <Printer className="h-3 w-3" />
              نسخه پرینتی مدیریت (بدون مهر و امضا)
            </button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshPreview()}
              disabled={previewLoading}
              className="h-7 text-[11px] gap-1"
            >
              <RefreshCw className={`h-3 w-3 ${previewLoading ? 'animate-spin' : ''}`} />
              بروزرسانی
            </Button>
          </div>
        </div>

        <div
          ref={previewBoxRef}
          dir="ltr"
          className="relative w-full overflow-hidden rounded-2xl border-2 border-amber-400/50 bg-[#0a1628] shadow-xl"
          style={{ height: `${Math.round(786 * previewScale)}px` }}
        >
          {previewHtml ? (
            <iframe
              title="BioNOVA Certificate Live Preview"
              sandbox="allow-same-origin"
              srcDoc={previewHtml}
              className="pointer-events-none border-0 bg-[#0a1628]"
              style={{
                width: '1180px',
                height: '786px',
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
                position: 'absolute',
                top: 0,
                left: 0,
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-300">
              در حال بارگذاری پیش‌نمایش گواهی‌نامه...
            </div>
          )}
        </div>
        <p className="text-[11px] text-slate-500">
          فایل‌های PDF نهایی دقیقاً با همین قالب، فونت‌های خطاطی <span className="font-mono">Allura</span> و <span className="font-mono">Playfair Display</span> و موتور Playwright Chromium تولید می‌شوند.
        </p>
      </div>
    </div>
  )
}
