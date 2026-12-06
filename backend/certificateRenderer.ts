import fs from 'node:fs';
import path from 'node:path';

export type CertificateTemplateStyle = 'completion' | 'completion_constellation' | 'instructor';
export type CertificateThemePreset =
  | 'classic_navy_gold'
  | 'emerald_gold'
  | 'royal_burgundy'
  | 'obsidian_platinum'
  | 'custom';

export interface CertificateThemeColors {
  navy: string;
  navy2: string;
  goldLight: string;
  gold: string;
  goldDark: string;
  paper: string;
  ink: string;
  soft: string;
}

export interface CertificateCustomization {
  templateStyle?: CertificateTemplateStyle;
  themePreset?: CertificateThemePreset;
  colors?: Partial<CertificateThemeColors>;
  headerTitle?: string;
  headerSubtitle?: string;
  leadText?: string;
  brandHighlight?: string;
  leadSuffix?: string;
  forText?: string;
  courseNameEn?: string;
  descriptionText?: string;
  footerNote?: string;
  dateLabel?: string;
  issueDateText?: string;
  certNoLabel?: string;
  sealText?: string;
  signerName?: string;
  signerTitle?: string;
  signatureUrl?: string;
  // Second signer (Workshop Instructor) + Instructor Seal
  showSecondSigner?: boolean;
  secondSignerName?: string;
  secondSignerTitle?: string;
  secondSignatureUrl?: string;
  showInstructorSeal?: boolean;
  instructorSealText?: string;
  instructorSealUrl?: string;
  // Printable In-Person Edition (blank space for pen signature & physical stamp)
  isPrintableEdition?: boolean;
  showPhysicalStampGuide?: boolean;
  // Visibility toggles
  showLogo?: boolean;
  showWatermark?: boolean;
  showSeal?: boolean;
  showSignature?: boolean;
  showConstellations?: boolean;
  showGuilloche?: boolean;
  showCornerOrnaments?: boolean;
  showQrCode?: boolean;
  qrPosition?: 'meta_beside' | 'top_right' | 'top_left' | 'footer_center_left';
  qrLabel?: string;
  nameFontScale?: number;
  courseFontSize?: number;
  descFontSize?: number;
}

export interface CertificateRenderInput {
  recipientNameEn: string;
  courseNameEn?: string;
  certificateNo: string;
  issueDateText?: string;
  verifyUrl?: string;
  qrDataUrl?: string;
  role?: 'student' | 'instructor';
  extraMetaLine?: string;
  isPrintableEdition?: boolean;
  customization?: CertificateCustomization;
}

export const CERTIFICATE_THEMES: Record<Exclude<CertificateThemePreset, 'custom'>, CertificateThemeColors> = {
  classic_navy_gold: {
    navy: '#0a1628',
    navy2: '#12284a',
    goldLight: '#f6e7b8',
    gold: '#d4af37',
    goldDark: '#9a731f',
    paper: '#fbf6e9',
    ink: '#14203b',
    soft: '#4d5573',
  },
  emerald_gold: {
    navy: '#08251d',
    navy2: '#114436',
    goldLight: '#f6e7b8',
    gold: '#d4af37',
    goldDark: '#8e6b1d',
    paper: '#faf8f0',
    ink: '#0d2b22',
    soft: '#425e55',
  },
  royal_burgundy: {
    navy: '#2a0b16',
    navy2: '#4b162a',
    goldLight: '#f7e7ba',
    gold: '#d4af37',
    goldDark: '#96701e',
    paper: '#fcf6ef',
    ink: '#2d111b',
    soft: '#63434e',
  },
  obsidian_platinum: {
    navy: '#111827',
    navy2: '#1f2937',
    goldLight: '#e2e8f0',
    gold: '#94a3b8',
    goldDark: '#475569',
    paper: '#f8fafc',
    ink: '#0f172a',
    soft: '#475569',
  },
};

const TEMPLATE_DEFAULTS: Record<
  CertificateTemplateStyle,
  {
    headerTitle: string;
    headerSubtitle: string;
    leadText: string;
    brandHighlight: string;
    leadSuffix: string;
    forText: string;
    descriptionText: string;
    dateLabel: string;
    certNoLabel: string;
    signerName: string;
    signerTitle: string;
    showConstellations: boolean;
  }
> = {
  completion: {
    headerTitle: 'CERTIFICATE',
    headerSubtitle: 'OF COMPLETION',
    leadText: 'This certificate is proudly presented by',
    brandHighlight: 'BioNOVA',
    leadSuffix: 'to',
    forText: 'for successfully completing the online workshop',
    descriptionText:
      'demonstrating dedication, rigor, and excellence in understanding the foundational skills of a researcher.',
    dateLabel: 'DATE OF ISSUE',
    certNoLabel: 'CERTIFICATE NO.',
    signerName: 'Arash Amadeh Taheri',
    signerTitle: 'Founder & CEO of BioNOVA',
    showConstellations: false,
  },
  completion_constellation: {
    headerTitle: 'CERTIFICATE',
    headerSubtitle: 'OF COMPLETION',
    leadText: 'This certificate is proudly presented by',
    brandHighlight: 'BioNOVA',
    leadSuffix: 'to',
    forText: 'for successfully completing the online workshop',
    descriptionText:
      'demonstrating dedication, rigor, and excellence in understanding the foundational skills of a researcher.',
    dateLabel: 'DATE OF ISSUE',
    certNoLabel: 'CERTIFICATE NO.',
    signerName: 'Arash Amadeh Taheri',
    signerTitle: 'AUTHORIZED SIGNATURE',
    showConstellations: true,
  },
  instructor: {
    headerTitle: 'Certificate',
    headerSubtitle: 'OF APPRECIATION',
    leadText: 'This certificate is proudly presented by',
    brandHighlight: 'BioNOVA',
    leadSuffix: 'to',
    forText: 'in grateful recognition of their outstanding contribution as an <b>Instructor</b> for the online workshop',
    descriptionText:
      'sharing valuable knowledge, expertise, and guiding students in understanding the foundational skills of a researcher.',
    dateLabel: 'DATE OF ISSUE',
    certNoLabel: 'CERTIFICATE NO.',
    signerName: 'Arash Amadeh Taheri',
    signerTitle: 'Founder & CEO of BioNOVA',
    showConstellations: false,
  },
};

const templateCache = new Map<string, string>();
let defaultSignatureDataUriCache: string | null = null;

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Allow only safe inline bold tags (`<b>...</b>`) in the `forText` line so the exact Instructor template emphasis renders cleanly without XSS risk.
function sanitizeForText(raw: string): string {
  const escaped = escapeHtml(raw);
  return escaped.replace(/&lt;(\/?)b&gt;/gi, '<$1b>').replace(/&lt;(\/?)strong&gt;/gi, '<$1strong>');
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  const s = String(raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s) || /^#[0-9a-fA-F]{3}$/.test(s)) return s.toLowerCase();
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function loadRawTemplate(rootDir: string, style: CertificateTemplateStyle): string {
  const fileName =
    style === 'instructor'
      ? 'teaching.html'
      : style === 'completion_constellation'
        ? 'completion_constellation.html'
        : 'completion.html';
  const fullPath = path.resolve(rootDir, 'scripts/certificates/templates', fileName);
  const cached = templateCache.get(fullPath);
  if (cached) return cached;
  const html = fs.readFileSync(fullPath, 'utf8');
  templateCache.set(fullPath, html);
  return html;
}

function resolveUploadedImageDataUri(
  rootDir: string,
  customUrl?: string,
  fallbackToDefaultSig = false
): string {
  if (customUrl && typeof customUrl === 'string' && customUrl.startsWith('/uploads/')) {
    const uploadsDir = path.resolve(rootDir, 'public/uploads');
    const candidate = path.resolve(rootDir, 'public', '.' + customUrl);
    if (
      candidate.startsWith(uploadsDir + path.sep) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
    ) {
      const ext = path.extname(candidate).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.jpg' || ext === '.jpeg'
              ? 'image/jpeg'
              : ext === '.svg'
                ? 'image/svg+xml'
                : '';
      if (mime) {
        const b64 = fs.readFileSync(candidate).toString('base64');
        return `data:${mime};base64,${b64}`;
      }
    }
  }
  if (!fallbackToDefaultSig) return '';
  if (!defaultSignatureDataUriCache) {
    const sigPath = path.resolve(rootDir, 'scripts/certificates/signature.png');
    if (fs.existsSync(sigPath)) {
      defaultSignatureDataUriCache = `data:image/png;base64,${fs.readFileSync(sigPath).toString('base64')}`;
    } else {
      defaultSignatureDataUriCache = '';
    }
  }
  return defaultSignatureDataUriCache;
}

function renderInstructorSealMarkup(
  rootDir: string,
  sealUrl: string | undefined,
  sealText: string,
  colors: CertificateThemeColors
): string {
  const imgUri = resolveUploadedImageDataUri(rootDir, sealUrl, false);
  if (imgUri) {
    return `<div class="ins-seal"><img src="${imgUri}" alt="Instructor Seal"></div>`;
  }
  const cleanText = escapeHtml((sealText || 'INSTRUCTOR • OFFICIAL VERIFIED • ').toUpperCase());
  return `<div class="ins-seal">
    <svg viewBox="0 0 92 92" aria-hidden="true">
      <defs>
        <path id="ins-sp" d="M46,12 A34,34 0 1,1 45.9,12"/>
      </defs>
      <circle cx="46" cy="46" r="43" fill="none" stroke="${colors.goldDark}" stroke-width="1.4" stroke-dasharray="3 2"/>
      <circle cx="46" cy="46" r="39" fill="${colors.navy}" fill-opacity=".95" stroke="${colors.gold}" stroke-width="1.6"/>
      <text font-family="Playfair Display,serif" font-weight="700" font-size="6.3" fill="${colors.goldLight}" letter-spacing="1.4">
        <textPath href="#ins-sp" textLength="198" lengthAdjust="spacing">${cleanText}</textPath>
      </text>
      <circle cx="46" cy="46" r="24" fill="${colors.navy2}" stroke="${colors.gold}" stroke-width=".9"/>
      <path d="M46 28 L49.5 39 L61 39 L51.8 45.8 L55.2 57 L46 50.2 L36.8 57 L40.2 45.8 L31 39 L42.5 39 Z" fill="${colors.goldLight}" fill-opacity=".9"/>
    </svg>
  </div>`;
}

export function formatEnglishIssueDate(isoOrDate?: string): string {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(d.getTime())) return String(isoOrDate || '');
  return d.toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' });
}

export function titleCaseEnglishName(raw: string): string {
  return String(raw || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function formatNameWithCapSpans(name: string): string {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return escapeHtml('Participant');
  return words
    .map((w) => `<span class="cap">${escapeHtml(w.slice(0, 1))}</span>${escapeHtml(w.slice(1))}`)
    .join(' ');
}

const CONSTELLATION_SVG_SNIPPET = `
      <g id="cl">
        <g fill="none" stroke="var(--g2, #d4af37)" stroke-width="1" opacity=".55">
          <path d="M55 340L105 290L95 410L55 340M105 290L160 350L95 410M160 350L135 460L95 410M160 350L195 425L135 460M195 425L160 350L190 300L160 350"/>
          <path d="M195 425L230 470" stroke-dasharray="2 4"/>
          <path d="M55 340L28 372" stroke-dasharray="2 4"/>
        </g>
        <g fill="var(--g2, #d4af37)" opacity=".85">
          <circle cx="55" cy="340" r="3"/><circle cx="105" cy="290" r="3"/><circle cx="95" cy="410" r="3"/><circle cx="160" cy="350" r="3.4"/>
          <circle cx="135" cy="460" r="3"/><circle cx="195" cy="425" r="3"/><circle cx="190" cy="300" r="2.4"/>
        </g>
        <use href="#star" x="176" y="279" width="24" height="24" opacity=".9"/>
      </g>
      <use href="#cl" transform="translate(1120 0) scale(-1 1)"/>`;

/**
 * Renders the exact BioNova-Certificate-Gen HTML template with full customization support.
 * Returns a self-contained HTML document ready for both live browser preview and Playwright Chromium PDF rendering.
 */
export function renderCertificateHtml(rootDir: string, input: CertificateRenderInput): string {
  const custom = input.customization || {};
  const style: CertificateTemplateStyle =
    custom.templateStyle && ['completion', 'completion_constellation', 'instructor'].includes(custom.templateStyle)
      ? custom.templateStyle
      : input.role === 'instructor'
        ? 'instructor'
        : 'completion';

  const defaults = TEMPLATE_DEFAULTS[style];
  const presetKey =
    custom.themePreset && custom.themePreset !== 'custom' && CERTIFICATE_THEMES[custom.themePreset]
      ? custom.themePreset
      : 'classic_navy_gold';
  const basePalette = CERTIFICATE_THEMES[presetKey];
  const colors: CertificateThemeColors = {
    navy: sanitizeHexColor(custom.colors?.navy, basePalette.navy),
    navy2: sanitizeHexColor(custom.colors?.navy2, basePalette.navy2),
    goldLight: sanitizeHexColor(custom.colors?.goldLight, basePalette.goldLight),
    gold: sanitizeHexColor(custom.colors?.gold, basePalette.gold),
    goldDark: sanitizeHexColor(custom.colors?.goldDark, basePalette.goldDark),
    paper: sanitizeHexColor(custom.colors?.paper, basePalette.paper),
    ink: sanitizeHexColor(custom.colors?.ink, basePalette.ink),
    soft: sanitizeHexColor(custom.colors?.soft, basePalette.soft),
  };

  let html = loadRawTemplate(rootDir, style);

  const recipientName = String(input.recipientNameEn || '').trim() || 'Participant';
  const courseName = String(input.courseNameEn || custom.courseNameEn || 'Absolute Zero of Research').trim();
  const certId = String(input.certificateNo || '').trim() || 'BN-26-AZR-1001';
  const issueDate = String(input.issueDateText ?? custom.issueDateText ?? formatEnglishIssueDate()).trim();

  const headerTitle = String(custom.headerTitle ?? defaults.headerTitle).trim() || defaults.headerTitle;
  const headerSubtitle = String(custom.headerSubtitle ?? defaults.headerSubtitle).trim() || defaults.headerSubtitle;
  const leadText = String(custom.leadText ?? defaults.leadText).trim();
  const brandHighlight = String(custom.brandHighlight ?? defaults.brandHighlight).trim();
  const leadSuffix = String(custom.leadSuffix ?? defaults.leadSuffix).trim();
  const forText = String(custom.forText ?? defaults.forText).trim() || defaults.forText;
  const descriptionText = String(custom.descriptionText ?? defaults.descriptionText).trim();
  const footerNote = String(custom.footerNote || input.extraMetaLine || '').trim();
  const dateLabel = String(custom.dateLabel ?? defaults.dateLabel).trim() || defaults.dateLabel;
  const certNoLabel = String(custom.certNoLabel ?? defaults.certNoLabel).trim() || defaults.certNoLabel;
  const signerName = String(custom.signerName ?? defaults.signerName).trim() || defaults.signerName;
  const signerTitle = String(custom.signerTitle ?? defaults.signerTitle).trim() || defaults.signerTitle;
  const sealText = String(custom.sealText || `BIONOVA • ${courseName.toUpperCase()} • `).trim();

  const isPrintableEdition = Boolean(input.isPrintableEdition ?? custom.isPrintableEdition);
  const showPhysicalStampGuide = Boolean(isPrintableEdition && custom.showPhysicalStampGuide);

  const showLogo = custom.showLogo !== false;
  const showWatermark = custom.showWatermark !== false;
  const showSeal = !isPrintableEdition && custom.showSeal !== false;
  const showSignature = !isPrintableEdition && custom.showSignature !== false;
  const showSecondSigner = Boolean(custom.showSecondSigner);
  const secondSignerName = String(custom.secondSignerName || 'Workshop Instructor').trim();
  const secondSignerTitle = String(custom.secondSignerTitle || 'WORKSHOP INSTRUCTOR').trim();
  const showInstructorSeal = !isPrintableEdition && Boolean(custom.showInstructorSeal);
  const instructorSealText = String(custom.instructorSealText || `BIONOVA • INSTRUCTOR SEAL • `).trim();

  const showConstellations =
    typeof custom.showConstellations === 'boolean' ? custom.showConstellations : defaults.showConstellations;
  const showGuilloche = custom.showGuilloche !== false;
  const showCornerOrnaments = custom.showCornerOrnaments !== false;
  const showQrCode = Boolean(custom.showQrCode && input.qrDataUrl);
  const qrPosition = custom.qrPosition || 'meta_beside';
  const qrLabel = String(custom.qrLabel || 'SCAN TO VERIFY').trim();

  const nameLen = recipientName.length;
  const baseFontPx = nameLen <= 22 ? 80 : nameLen <= 30 ? 66 : 52;
  const nameScale = Math.max(0.7, Math.min(1.3, Number(custom.nameFontScale) || 1));
  const finalNameFontPx = Math.round(baseFontPx * nameScale);
  const courseFontPx = Math.max(20, Math.min(48, Number(custom.courseFontSize) || 33));
  const descFontPx = Math.max(13, Math.min(26, Number(custom.descFontSize) || 19));

  // Replace Jinja placeholders from the original template cleanly
  html = html.replace(/\{%\s*set\s+n\s*=\s*[^%]+%\}\s*/g, '');
  html = html.replace(
    /<div class="name"[^>]*>[\s\S]*?<\/div>/,
    `<div class="name" style="font-size:${finalNameFontPx}px;">${formatNameWithCapSpans(recipientName)}</div>`
  );
  html = html.replace(/<h1 class="title">[\s\S]*?<\/h1>/, `<h1 class="title">${escapeHtml(headerTitle)}</h1>`);
  html = html.replace(
    /<div class="sub">([\s\S]*?)<span class="t">[\s\S]*?<\/span>([\s\S]*?)<\/div>/,
    `<div class="sub">$1<span class="t">${escapeHtml(headerSubtitle)}</span>$2</div>`
  );
  html = html.replace(
    /<p class="lead">[\s\S]*?<\/p>/,
    `<p class="lead">${escapeHtml(leadText)} ${brandHighlight ? `<b>${escapeHtml(brandHighlight)}</b>` : ''} ${escapeHtml(leadSuffix)}</p>`
  );
  html = html.replace(/<p class="for">[\s\S]*?<\/p>/, `<p class="for">${sanitizeForText(forText)}</p>`);
  html = html.replace(
    /<p class="course">[\s\S]*?<\/p>/,
    `<p class="course" style="font-size:${courseFontPx}px;">“${escapeHtml(courseName)}”</p>`
  );
  const extraNoteHtml = footerNote
    ? `<p class="extra-note">${escapeHtml(footerNote)}</p>`
    : '';
  html = html.replace(
    /<p class="desc">[\s\S]*?<\/p>/,
    `<p class="desc" style="font-size:${descFontPx}px;">${escapeHtml(descriptionText)}</p>${extraNoteHtml}`
  );
  html = html.replace(
    /(<textPath[^>]*>)[\s\S]*?(<\/textPath>)/,
    `$1${escapeHtml(sealText)}$2`
  );

  // Extract existing center BioNOVA seal HTML so we can preserve it exactly or replace cleanly in Printable Edition
  const sealMatch = html.match(/<div class="seal-wrap">[\s\S]*?<\/div>\s*(?=<div class="sig">)/);
  const rawSealWrap = sealMatch ? sealMatch[0] : '<div class="seal-wrap"></div>';
  const sealSlotHtml = showSeal
    ? rawSealWrap
    : showPhysicalStampGuide
      ? `<div class="seal-wrap seal-print-guide"><span>OFFICIAL<br/>SEAL</span></div>`
      : `<div class="seal-wrap" style="visibility:hidden;"></div>`;

  // Signatures (data URIs for online edition; crisp empty pen-sign box for printable edition)
  const sigUri = showSignature ? resolveUploadedImageDataUri(rootDir, custom.signatureUrl, true) : '';
  const secondSigUri =
    showSecondSigner && showSignature
      ? resolveUploadedImageDataUri(rootDir, custom.secondSignatureUrl, false)
      : '';
  const instructorSealMarkup = showInstructorSeal
    ? renderInstructorSealMarkup(rootDir, custom.instructorSealUrl, instructorSealText, colors)
    : isPrintableEdition && showPhysicalStampGuide && custom.showInstructorSeal
      ? `<div class="ins-seal ins-seal-guide"><span>INSTRUCTOR<br/>SEAL</span></div>`
      : '';

  const buildSignerHtml = (
    name: string,
    title: string,
    imgUri: string,
    slotClass: string,
    extraSealHtml = ''
  ) => `<div class="sig-slot ${slotClass}">
      <div class="sig">
        ${imgUri ? `<img src="${imgUri}" alt="">` : '<div class="sig-blank-space"></div>'}
        <div class="line"><div class="n">${escapeHtml(name)}</div><div class="k">${escapeHtml(title)}</div></div>
      </div>
      ${extraSealHtml}
    </div>`;

  const primarySigHtml = buildSignerHtml(
    signerName,
    signerTitle,
    sigUri,
    'sig-primary',
    !showSecondSigner ? instructorSealMarkup : ''
  );
  const secondSigHtml = showSecondSigner
    ? buildSignerHtml(secondSignerName, secondSignerTitle, secondSigUri, 'sig-secondary', instructorSealMarkup)
    : '';

  // Verification Barcode / QR Box
  const qrBoxHtml =
    showQrCode && input.qrDataUrl
      ? `<div class="bn-qr bn-qr-${qrPosition}">
           <img src="${input.qrDataUrl}" alt="Verify QR" />
           <span class="bn-qr-lbl">${escapeHtml(qrLabel)}</span>
           <span class="bn-qr-code">${escapeHtml(certId)}</span>
         </div>`
      : '';

  const isInlineMetaQr = Boolean(qrBoxHtml && (qrPosition === 'meta_beside' || qrPosition === 'footer_center_left'));
  const cornerQrHtml = qrBoxHtml && !isInlineMetaQr ? qrBoxHtml : '';

  const metaRowsHtml = `<div class="meta">
      <div class="row"><span class="k">${escapeHtml(dateLabel)}</span><span class="v">${escapeHtml(issueDate)}</span></div>
      <div class="row"><span class="k">${escapeHtml(certNoLabel)}</span><span class="v">${escapeHtml(certId)}</span></div>
    </div>`;

  let footerReplacement = '';
  let bodyLedgerHtml = '';

  if (showSecondSigner) {
    // Dual-Signer Symmetrical Layout:
    // Verification Ledger sits inside .content flex flow right beneath .desc (mathematically zero overlap!),
    // while .footer-dual gives symmetrical [Instructor + Seal | BioNOVA Center Seal | Founder Signature].
    bodyLedgerHtml = `<div class="dual-ledger">
        <div class="ledger-item"><span class="k">${escapeHtml(dateLabel)}</span><span class="v">${escapeHtml(issueDate)}</span></div>
        <div class="ledger-sep"></div>
        <div class="ledger-item"><span class="k">${escapeHtml(certNoLabel)}</span><span class="v">${escapeHtml(certId)}</span></div>
        ${isInlineMetaQr ? `<div class="ledger-sep"></div>${qrBoxHtml}` : ''}
      </div>`;
    footerReplacement = `<div class="footer footer-dual">
      ${secondSigHtml}
      ${sealSlotHtml}
      ${primarySigHtml}
    </div>
  </div>
</div>`;
  } else {
    // Single-Signer Classic Layout with improved QR placement tucked harmoniously beside Meta (no seal crowding)
    const metaGroup = isInlineMetaQr
      ? `<div class="meta-group">${metaRowsHtml}${qrBoxHtml}</div>`
      : metaRowsHtml;
    footerReplacement = `<div class="footer">
      ${metaGroup}
      ${sealSlotHtml}
      ${primarySigHtml}
    </div>
  </div>
</div>`;
  }

  html = html.replace(/<div class="footer">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, footerReplacement);
  if (bodyLedgerHtml) {
    // Place .dual-ledger directly inside .content flow right after .desc (+ optional .extra-note)
    if (extraNoteHtml) {
      html = html.replace(extraNoteHtml, `${extraNoteHtml}\n      ${bodyLedgerHtml}`);
    } else {
      html = html.replace(/(<p class="desc"[^>]*>[\s\S]*?<\/p>)/, `$1\n      ${bodyLedgerHtml}`);
    }
  }

  // Constellation handling: if style didn't include #cl and user turned it ON, inject it; if turned OFF, remove it
  const hasConstellation = html.includes('<g id="cl">');
  if (showConstellations && !hasConstellation) {
    html = html.replace('<g fill="#d4af37" opacity=".5">', `${CONSTELLATION_SVG_SNIPPET}\n      <g fill="#d4af37" opacity=".5">`);
  } else if (!showConstellations && hasConstellation) {
    html = html.replace(/<g id="cl">[\s\S]*?<use href="#cl"[^>]*\/>/, '');
  }

  // Custom theme CSS variable overrides & visibility toggles
  const gRgb = hexToRgb(colors.gold);
  const gLightRgb = hexToRgb(colors.goldLight);
  const gDarkRgb = hexToRgb(colors.goldDark);
  const customStyleBlock = `
  <style id="bionova-custom-overrides">
    :root {
      --navy: ${colors.navy};
      --navy2: ${colors.navy2};
      --g1: ${colors.goldLight};
      --g2: ${colors.gold};
      --g3: ${colors.goldDark};
      --ink: ${colors.ink};
      --soft: ${colors.soft};
    }
    html, body { background: var(--navy); }
    .page {
      background:
        repeating-linear-gradient(45deg, rgba(${gRgb.r},${gRgb.g},${gRgb.b},.13) 0 1px, transparent 1px 9px),
        repeating-linear-gradient(-45deg, rgba(${gRgb.r},${gRgb.g},${gRgb.b},.13) 0 1px, transparent 1px 9px),
        linear-gradient(135deg, var(--navy), var(--navy2) 50%, var(--navy));
    }
    .band-line { border-color: rgba(${gLightRgb.r},${gLightRgb.g},${gLightRgb.b},.75); }
    .paper { background: ${colors.paper}; border-color: var(--g2); }
    .frame { border-color: var(--g2); }
    .frame2 { border-color: rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.45); }
    .tail { background: linear-gradient(180deg, var(--navy2), var(--navy)); }
    .extra-note { margin: 8px 0 0; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; color: var(--g3); font-weight: 600; }
    ${showSecondSigner ? '.content { padding-top: 26px !important; } .logo { width: 68px !important; margin-bottom: 3px !important; } .title { font-size: 52px !important; } .sub { margin-bottom: 8px !important; } .name { margin-top: 2px !important; } .name-rule { margin-bottom: 5px !important; } .for { margin: 3px 0 3px !important; } .course { margin-bottom: 6px !important; } .desc { line-height: 1.32 !important; }' : ''}
    ${!showLogo ? '.logo { display: none !important; }' : ''}
    ${!showWatermark ? '.watermark { display: none !important; }' : ''}
    ${!showGuilloche ? '.bg-svg > g:nth-child(1), .bg-svg > g:nth-child(2) { display: none !important; }' : ''}
    ${!showCornerOrnaments ? '.corner { display: none !important; }' : ''}

    .meta-group {
      display: flex;
      align-items: flex-end;
      gap: 14px;
      justify-self: start;
    }
    .meta-group .meta {
      width: 206px;
    }

    .sig-slot {
      display: flex;
      align-items: flex-end;
      gap: 12px;
      justify-self: end;
    }
    .sig-slot.sig-secondary {
      justify-self: start;
      flex-direction: row-reverse;
    }
    .sig-blank-space {
      height: 60px;
    }

    .ins-seal {
      width: 72px;
      height: 72px;
      flex: none;
      margin-bottom: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ins-seal svg { width: 72px; height: 72px; display: block; }
    .ins-seal img { max-width: 72px; max-height: 72px; width: auto; height: auto; object-fit: contain; display: block; }
    .ins-seal-guide {
      border: 1.5px dashed rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.45);
      border-radius: 999px;
      font-family: 'Playfair Display', serif;
      font-size: 8px;
      letter-spacing: .12em;
      color: rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.65);
      text-align: center;
      line-height: 1.3;
    }

    .seal-print-guide {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 106px !important;
      height: 106px !important;
      margin-bottom: 0 !important;
      border: 1.5px dashed rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.42);
      border-radius: 999px;
      text-align: center;
      font-family: 'Playfair Display', serif;
      font-size: 9px;
      letter-spacing: .16em;
      color: rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.6);
      font-weight: 600;
      line-height: 1.4;
    }

    .dual-ledger {
      position: relative;
      z-index: 5;
      margin-top: 9px;
      display: inline-flex;
      align-items: center;
      gap: 16px;
      padding: 4px 20px;
      border-top: 1px solid rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.35);
      border-bottom: 1px solid rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.35);
      background: rgba(${gLightRgb.r},${gLightRgb.g},${gLightRgb.b},.14);
    }
    .dual-ledger .ledger-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
    .dual-ledger .ledger-item .k {
      font-size: 9.5px;
      letter-spacing: .22em;
      color: var(--g3);
      font-weight: 700;
    }
    .dual-ledger .ledger-item .v {
      font-family: 'Playfair Display', serif;
      font-size: 13.5px;
      color: var(--ink);
      font-weight: 600;
    }
    .dual-ledger .ledger-sep {
      width: 1px;
      height: 26px;
      background: rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.3);
    }

    .bn-qr {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      padding: 5px 6px 4px;
      border: 1px solid rgba(${gDarkRgb.r},${gDarkRgb.g},${gDarkRgb.b},.48);
      outline: 1px solid rgba(${gRgb.r},${gRgb.g},${gRgb.b},.2);
      outline-offset: 2px;
      background: rgba(255, 252, 245, 0.9);
      border-radius: 4px;
      z-index: 6;
    }
    .bn-qr img { width: 58px; height: 58px; display: block; }
    .bn-qr .bn-qr-lbl {
      font-family: 'Playfair Display', serif;
      font-size: 6.5px;
      letter-spacing: .16em;
      color: var(--g3);
      font-weight: 700;
      margin-top: 1px;
    }
    .bn-qr .bn-qr-code {
      font-family: 'Playfair Display', serif;
      font-size: 7px;
      letter-spacing: .04em;
      color: var(--navy);
      font-weight: 700;
    }
    .dual-ledger .bn-qr img { width: 42px; height: 42px; }
    .dual-ledger .bn-qr { padding: 3px 4px; }
    .dual-ledger .bn-qr .bn-qr-code { display: none; }
    .bn-qr-top_right { position: absolute; top: 44px; right: 124px; }
    .bn-qr-top_left { position: absolute; top: 44px; left: 124px; }
    .bn-qr-top_right img, .bn-qr-top_left img { width: 62px; height: 62px; }
  </style>`;

  html = html.replace('</head>', `${customStyleBlock}\n</head>`);
  if (cornerQrHtml) {
    html = html.replace(/<div class="footer[\s\S]*?">/, `${cornerQrHtml}\n    $&`);
  }

  // Update dynamic SVG strokes/fills to follow custom theme colors when non-classic theme is selected
  if (presetKey !== 'classic_navy_gold' || custom.colors) {
    html = html
      .replaceAll('#0a1628', colors.navy)
      .replaceAll('#0f2547', colors.navy2)
      .replaceAll('#f6e7b8', colors.goldLight)
      .replaceAll('#d4af37', colors.gold)
      .replaceAll('#c9a13c', colors.gold)
      .replaceAll('#9a731f', colors.goldDark);
  }

  return html;
}
