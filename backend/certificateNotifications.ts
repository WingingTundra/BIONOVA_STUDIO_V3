import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { emailTransportConfig, sendCustomEmail, type EmailAttachmentInput } from './authV5.ts';
import { resolveEffectiveEmailEnv } from './integrationsConfig.ts';

export interface CertificateEmailTemplateConfig {
  subjectTemplate: string;
  bodyTemplate: string;
  offlineResourceUrl: string;
  includeOfflineLink: boolean;
  attachPdf: boolean;
  sendInAppByDefault: boolean;
  sendEmailByDefault: boolean;
  replyTo?: string;
}

export const DEFAULT_CERTIFICATE_EMAIL_CONFIG: CertificateEmailTemplateConfig = {
  subjectTemplate: 'Your BioNOVA Certificate is Ready | {courseTitleEn} ({certId})',
  bodyTemplate: [
    'Dear {recipientNameEn}،',
    '',
    'با سلام و احترام و تبریک صمیمانه،',
    'گواهی‌نامه رسمی BioNOVA شما برای رویداد/کارگاه «{courseTitle}» ({courseTitleEn}) با شماره گواهی {certId} صادر و آماده دریافت است.',
    '',
    'مشخصات گواهی‌نامه:',
    '• شماره گواهی / کد استعلام: {certId}',
    '• نقش: {roleLabel}',
    '• لینک استعلام و اعتبارسنجی آنلاین: {verifyUrl}',
    '• دانلود مستقیم فایل PDF: {downloadUrl}',
    '• پروفایل کاربری (بخش گواهی‌نامه‌ها): {dashboardUrl}',
    '{offlineLine}',
    '{expiryLine}',
    '',
    'فایل PDF گواهی‌نامه نیز (در صورت فعال بودن پیوست) به همین ایمیل ضمیمه شده است.',
    '',
    'Warm regards,',
    'BioNOVA Academy & Research Network',
    'https://bionovaac.ir',
  ].join('\n'),
  offlineResourceUrl: '',
  includeOfflineLink: false,
  attachPdf: true,
  sendInAppByDefault: true,
  sendEmailByDefault: true,
  replyTo: '',
};

export const CERTIFICATE_EMAIL_PRESETS: Array<{
  id: string;
  label: string;
  subjectTemplate: string;
  bodyTemplate: string;
}> = [
  {
    id: 'bionova_bilingual',
    label: 'دوزبانه رسمی BioNOVA (پیش‌فرض)',
    subjectTemplate: DEFAULT_CERTIFICATE_EMAIL_CONFIG.subjectTemplate,
    bodyTemplate: DEFAULT_CERTIFICATE_EMAIL_CONFIG.bodyTemplate,
  },
  {
    id: 'bionova_mailer_en',
    label: 'الگوی انگلیسی BioNova-Certificate-Gen + لینک آفلاین',
    subjectTemplate: 'BioNOVA Official Certificate — {courseTitleEn} ({certId})',
    bodyTemplate: [
      'Dear {recipientNameEn},',
      '',
      'Congratulations on completing "{courseTitleEn}" with BioNOVA!',
      'Your official Certificate of Completion has been issued and verified.',
      '',
      'Certificate ID: {certId}',
      'Verify Online: {verifyUrl}',
      'Download PDF: {downloadUrl}',
      '{offlineLine}',
      '{expiryLine}',
      '',
      'Your official certificate PDF is attached to this email for your academic and professional portfolio.',
      '',
      'Best regards,',
      'BioNOVA Team — https://bionovaac.ir',
    ].join('\n'),
  },
  {
    id: 'bionova_instructor_en',
    label: 'گواهی تقدیر مدرسان (Certificate of Appreciation)',
    subjectTemplate: 'BioNOVA Certificate of Appreciation — {courseTitleEn} ({certId})',
    bodyTemplate: [
      'Dear {recipientNameEn},',
      '',
      'On behalf of BioNOVA, we sincerely thank you for your outstanding contribution as an Instructor for "{courseTitleEn}".',
      'Your Certificate of Appreciation ({certId}) is attached to this email and verified on our official portal.',
      '',
      'Verification Link: {verifyUrl}',
      'Direct Download: {downloadUrl}',
      '{offlineLine}',
      '',
      'With deepest appreciation,',
      'BioNOVA Leadership Team',
    ].join('\n'),
  },
];

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function normalizeCertificateEmailConfig(
  raw?: Partial<CertificateEmailTemplateConfig> | null
): CertificateEmailTemplateConfig {
  const input = raw && typeof raw === 'object' ? raw : {};
  return {
    subjectTemplate: String(input.subjectTemplate || DEFAULT_CERTIFICATE_EMAIL_CONFIG.subjectTemplate).slice(0, 240),
    bodyTemplate: String(input.bodyTemplate || DEFAULT_CERTIFICATE_EMAIL_CONFIG.bodyTemplate).slice(0, 5000),
    offlineResourceUrl: String(input.offlineResourceUrl || '').trim().slice(0, 500),
    includeOfflineLink: Boolean(input.includeOfflineLink),
    attachPdf: input.attachPdf !== false,
    sendInAppByDefault: input.sendInAppByDefault !== false,
    sendEmailByDefault: input.sendEmailByDefault !== false,
    replyTo: String(input.replyTo || '').trim().slice(0, 180),
  };
}

function interpolateTemplate(template: string, vars: Record<string, string>): string {
  let out = String(template || '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out
    .split('\n')
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '' && arr[idx - 2] === ''))
    .join('\n')
    .trim();
}

function formatExpiryReadable(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function buildCertificateEmailContent(
  cert: any,
  opts: {
    templateCfg: CertificateEmailTemplateConfig;
    publicOrigin: string;
    senderEmail: string;
    offlineUrlOverride?: string;
  }
): { subject: string; text: string; html: string; verifyUrl: string; downloadUrl: string } {
  const origin = String(opts.publicOrigin || 'https://bionovaac.ir').replace(/\/+$/, '');
  const code = String(cert.certificateNo || cert.verificationCode || '').trim();
  const verifyCode = String(cert.verificationCode || code).trim();
  const verifyUrl = `${origin}/verify-certificate/${encodeURIComponent(verifyCode)}`;
  const downloadUrl = cert.downloadToken
    ? `${origin}/api/certificates/download/${encodeURIComponent(verifyCode)}?token=${encodeURIComponent(cert.downloadToken)}`
    : verifyUrl;
  const dashboardUrl = `${origin}/dashboard?tab=certificates`;
  const offlineUrl = String(opts.offlineUrlOverride ?? opts.templateCfg.offlineResourceUrl ?? '').trim();
  const offlineLine =
    (opts.templateCfg.includeOfflineLink || Boolean(opts.offlineUrlOverride)) && offlineUrl
      ? `• لینک دسترسی به فایل ضبط‌شده و منابع آفلاین دوره: ${offlineUrl}`
      : '';
  const expiryReadable = formatExpiryReadable(cert.expiresAt);
  const expiryLine = expiryReadable
    ? `• توجه: این گواهی‌نامه تا تاریخ ${expiryReadable} در سامانه برای دانلود مستقیم نگهداری می‌شود.`
    : '';

  const roleLabel =
    cert.role === 'instructor' ? 'مدرس رویداد (Instructor)' : 'دانش‌پژوه / شرکت‌کننده (Participant)';

  const vars: Record<string, string> = {
    recipientName: String(cert.recipientName || cert.englishName || 'Participant'),
    recipientNameEn: String(cert.englishName || cert.recipientName || 'Participant'),
    courseTitle: String(cert.courseTitle || cert.title || 'رویداد بایونوا'),
    courseTitleEn: String(cert.courseNameEn || cert.courseTitle || 'BioNOVA Workshop'),
    certId: code || verifyCode,
    verificationCode: verifyCode,
    verifyUrl,
    downloadUrl,
    dashboardUrl,
    offlineResourceUrl: offlineUrl,
    offlineLine,
    expiryLine,
    expiresAtText: expiryReadable || 'بدون محدودیت',
    roleLabel,
  };

  const subject = interpolateTemplate(opts.templateCfg.subjectTemplate, vars);
  const text = interpolateTemplate(opts.templateCfg.bodyTemplate, vars);

  const safeBodyHtml = text
    .split('\n')
    .map((line) => (line.trim() ? `<p style="margin:0 0 10px 0;">${escapeHtml(line)}</p>` : '<div style="height:6px;"></div>'))
    .join('');

  const isRtl = /[\u0600-\u06FF]/.test(text);
  const html = `
  <div dir="${isRtl ? 'rtl' : 'ltr'}" style="font-family:Tahoma,Arial,sans-serif;max-width:640px;margin:20px auto;background:#091124;color:#f8fafc;border-radius:16px;overflow:hidden;border:1px solid #d4af37;">
    <div style="background:linear-gradient(135deg,#0a1628,#12284a);padding:22px 26px;border-bottom:1px solid rgba(212,175,55,0.45);display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-size:12px;letter-spacing:2px;color:#d4af37;font-weight:700;">BIONOVA ACADEMY</div>
        <h2 style="margin:4px 0 0;font-size:19px;color:#ffffff;">${escapeHtml(subject)}</h2>
      </div>
    </div>
    <div style="padding:26px;background:#ffffff;color:#0f172a;line-height:1.85;font-size:14px;">
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px 16px;margin-bottom:18px;">
        <div style="font-size:12px;color:#475569;">Certificate ID</div>
        <div style="font-family:monospace;font-size:16px;font-weight:700;color:#0a1628;">${escapeHtml(vars.certId)}</div>
      </div>
      ${safeBodyHtml}
      <div style="margin-top:22px;display:flex;flex-wrap:wrap;gap:10px;">
        ${
          cert.fileUrl
            ? `<a href="${escapeHtml(downloadUrl)}" style="display:inline-block;background:#0a1628;color:#f6e7b8;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:700;font-size:13px;border:1px solid #d4af37;">Download Certificate PDF</a>`
            : ''
        }
        <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:#f8fafc;color:#0a1628;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:700;font-size:13px;border:1px solid #94a3b8;">Verify Online</a>
      </div>
    </div>
    <div style="padding:14px 26px;background:#091124;color:#94a3b8;font-size:12px;text-align:center;">
      Sent from BioNOVA Official Notification Center (${escapeHtml(opts.senderEmail)})
    </div>
  </div>`;

  return { subject, text, html, verifyUrl, downloadUrl };
}

function resolveConfinedCertificatePdf(rootDir: string, fileUrl?: string): EmailAttachmentInput | null {
  if (!fileUrl || typeof fileUrl !== 'string' || !fileUrl.startsWith('/uploads/')) return null;
  const uploadsDir = path.resolve(rootDir, 'public/uploads');
  const candidate = path.resolve(rootDir, 'public', '.' + fileUrl);
  if (!candidate.startsWith(uploadsDir + path.sep)) return null;
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) return null;
  return {
    filename: path.basename(candidate),
    path: candidate,
    contentType: 'application/pdf',
  };
}

export interface DispatchCertificateNotificationOptions {
  sendInApp?: boolean;
  sendEmail?: boolean;
  attachPdf?: boolean;
  subjectTemplate?: string;
  bodyTemplate?: string;
  offlineResourceUrl?: string;
  replyTo?: string;
  forceResendInApp?: boolean;
}

export interface DispatchCertificateNotificationResult {
  inAppSentCount: number;
  emailSentCount: number;
  emailFailedCount: number;
  emailSkippedNoAddress: number;
  emailConfigured: boolean;
  results: Array<{
    certificateId: string;
    recipientName: string;
    recipientEmail: string;
    inAppSent: boolean;
    emailStatus: 'sent' | 'failed' | 'skipped_no_email' | 'skipped_unconfigured' | 'disabled';
    error?: string;
  }>;
}

/**
 * Dispatches In-App Notifications and Gmail/SMTP/API Emails (with optional PDF attachment)
 * for one or more generated certificates, updating email tracking flags (`emailSent`, `emailSentAt`,
 * `emailError`) and logging to both `db.sentEmails` and `db.dispatchedMessages`.
 */
export async function dispatchCertificateNotifications(params: {
  rootDir: string;
  db: any;
  certificates: any[];
  options: DispatchCertificateNotificationOptions;
  actorName: string;
  publicOrigin: string;
  env?: Record<string, any>;
  fetcher?: typeof fetch;
  smtpSendMail?: (transportOpts: any, mailOpts: any) => Promise<any>;
}): Promise<DispatchCertificateNotificationResult> {
  const { rootDir, db, certificates, options, actorName, publicOrigin, fetcher, smtpSendMail } = params;
  const baseEnv = params.env || process.env;
  const effectiveEnv = resolveEffectiveEmailEnv(db, baseEnv);
  const emailCfg = emailTransportConfig(effectiveEnv);
  const senderEmail = String(effectiveEnv.EMAIL_FROM || 'noreply@bionovaac.ir');

  const storedCfg = normalizeCertificateEmailConfig(db?.certificateSettings?.email);
  const mergedCfg: CertificateEmailTemplateConfig = {
    ...storedCfg,
    ...(options.subjectTemplate ? { subjectTemplate: options.subjectTemplate } : {}),
    ...(options.bodyTemplate ? { bodyTemplate: options.bodyTemplate } : {}),
    ...(options.offlineResourceUrl !== undefined ? { offlineResourceUrl: options.offlineResourceUrl, includeOfflineLink: Boolean(options.offlineResourceUrl) } : {}),
    ...(typeof options.attachPdf === 'boolean' ? { attachPdf: options.attachPdf } : {}),
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
  };

  db.notifications = Array.isArray(db.notifications) ? db.notifications : [];
  db.sentEmails = Array.isArray(db.sentEmails) ? db.sentEmails : [];
  db.dispatchedMessages = Array.isArray(db.dispatchedMessages) ? db.dispatchedMessages : [];

  const sendInApp = options.sendInApp !== false;
  const sendEmail = Boolean(options.sendEmail);

  let inAppSentCount = 0;
  let emailSentCount = 0;
  let emailFailedCount = 0;
  let emailSkippedNoAddress = 0;
  const results: DispatchCertificateNotificationResult['results'] = [];

  for (const cert of certificates) {
    const now = new Date().toISOString();
    const userMatch = cert.userId ? (db.users || []).find((u: any) => u.id === cert.userId) : null;
    const recipientEmail = String(cert.recipientEmail || userMatch?.email || '').trim().toLowerCase();
    const recipientName = String(cert.recipientName || cert.englishName || userMatch?.name || 'شرکت‌کننده');
    let inAppSent = false;

    if (sendInApp && cert.userId && (!cert.notificationSent || options.forceResendInApp)) {
      const code = cert.certificateNo || cert.verificationCode;
      db.notifications.unshift({
        id: 'notif-' + crypto.randomUUID(),
        userId: cert.userId,
        certificateId: cert.id,
        courseId: cert.courseId || undefined,
        title: `گواهی‌نامه جدید شما آماده است: ${cert.title}`,
        message: cert.fileUrl
          ? `گواهی‌نامه رسمی شما برای «${cert.courseTitle || cert.title}» با کد ${code} صادر شد و هم‌اکنون از پروفایل قابل دانلود است.`
          : `گواهی‌نامه رسمی شما برای «${cert.courseTitle || cert.title}» با کد ${code} ثبت و قابل استعلام شد.`,
        type: 'certificate_issued',
        link: '/dashboard?tab=certificates',
        read: false,
        createdAt: now,
      });
      cert.notificationSent = true;
      cert.notifiedAt = now;
      inAppSent = true;
      inAppSentCount++;
    }

    let emailStatus: DispatchCertificateNotificationResult['results'][number]['emailStatus'] = 'disabled';
    let emailErrorMsg: string | undefined;

    if (sendEmail) {
      if (!recipientEmail) {
        emailStatus = 'skipped_no_email';
        emailSkippedNoAddress++;
      } else if (!emailCfg.configured) {
        emailStatus = 'skipped_unconfigured';
        emailErrorMsg = 'تنظیمات ارسال ایمیل/Gmail در مرکز یکپارچه‌سازی پیکربندی نشده است.';
      } else {
        const rendered = buildCertificateEmailContent(cert, {
          templateCfg: mergedCfg,
          publicOrigin,
          senderEmail,
          offlineUrlOverride: options.offlineResourceUrl,
        });
        const pdfAttachment = mergedCfg.attachPdf ? resolveConfinedCertificatePdf(rootDir, cert.fileUrl) : null;
        try {
          const delivery = await sendCustomEmail(
            {
              to: recipientEmail,
              subject: rendered.subject,
              text: rendered.text,
              html: rendered.html,
              replyTo: mergedCfg.replyTo || effectiveEnv.EMAIL_REPLY_TO || undefined,
              attachments: pdfAttachment ? [pdfAttachment] : undefined,
            },
            effectiveEnv,
            fetcher,
            smtpSendMail
          );

          cert.emailSent = true;
          cert.emailSentAt = now;
          cert.emailError = undefined;
          cert.emailTransport = delivery.transport;
          emailStatus = 'sent';
          emailSentCount++;

          db.sentEmails.push({
            id: crypto.randomUUID(),
            from: senderEmail,
            to: recipientEmail,
            subject: rendered.subject,
            preview: `گواهی ${cert.certificateNo || cert.verificationCode} (${cert.courseTitle || cert.title})`,
            sentBy: actorName,
            status: 'sent',
            kind: 'certificate_ready',
            certificateId: cert.id,
            hasAttachment: Boolean(pdfAttachment),
            sentAt: now,
          });
          if (db.sentEmails.length > 250) db.sentEmails = db.sentEmails.slice(-250);

          db.dispatchedMessages.unshift({
            id: crypto.randomUUID(),
            content: `${rendered.subject} — کد ${cert.certificateNo || cert.verificationCode}${pdfAttachment ? ' (همراه با PDF)' : ''}`,
            recipientName: `${recipientName} (${recipientEmail})`,
            channel: delivery.transport === 'smtp' ? 'email_smtp_gmail' : 'email_api',
            status: 'sent',
            deliveredCount: 1,
            createdAt: now,
            certificateId: cert.id,
            courseId: cert.courseId || undefined,
          });
        } catch (err: any) {
          emailErrorMsg = String(err?.message || 'ارسال ایمیل با خطا مواجه شد.');
          cert.emailSent = false;
          cert.emailError = emailErrorMsg;
          emailStatus = 'failed';
          emailFailedCount++;

          db.sentEmails.push({
            id: crypto.randomUUID(),
            from: senderEmail,
            to: recipientEmail,
            subject: rendered.subject,
            preview: `گواهی ${cert.certificateNo || cert.verificationCode}`,
            sentBy: actorName,
            status: 'failed',
            kind: 'certificate_ready',
            certificateId: cert.id,
            error: emailErrorMsg,
            sentAt: now,
          });
          if (db.sentEmails.length > 250) db.sentEmails = db.sentEmails.slice(-250);

          db.dispatchedMessages.unshift({
            id: crypto.randomUUID(),
            content: `خطا در ارسال گواهی ${cert.certificateNo || cert.verificationCode}: ${emailErrorMsg}`,
            recipientName: `${recipientName} (${recipientEmail})`,
            channel: 'email',
            status: 'failed',
            deliveredCount: 0,
            createdAt: now,
            certificateId: cert.id,
          });
        }
      }
    }

    results.push({
      certificateId: cert.id,
      recipientName,
      recipientEmail,
      inAppSent,
      emailStatus,
      ...(emailErrorMsg ? { error: emailErrorMsg } : {}),
    });
  }

  return {
    inAppSentCount,
    emailSentCount,
    emailFailedCount,
    emailSkippedNoAddress,
    emailConfigured: emailCfg.configured,
    results,
  };
}
