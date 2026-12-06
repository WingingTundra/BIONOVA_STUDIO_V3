import fs from 'node:fs';
import path from 'node:path';
import {
  collectReferencedUploadUrls,
  safeUnlinkCertificateFile,
  type CertificateIdFormat,
} from './certificateEngine.ts';
import type { CertificateCustomization } from './certificateRenderer.ts';
import {
  DEFAULT_CERTIFICATE_EMAIL_CONFIG,
  normalizeCertificateEmailConfig,
  type CertificateEmailTemplateConfig,
} from './certificateNotifications.ts';

export type RetentionUnit = 'hours' | 'days' | 'weeks' | 'months';
export type RetentionMode = 'full' | 'files_only';

export interface CertificateRetentionRule {
  enabled: boolean;
  afterValue: number;
  afterUnit: RetentionUnit;
  mode: RetentionMode;
  purgeParticipantLists: boolean;
  purgeNotifications: boolean;
}

export interface CertificateSettings {
  defaultCustomization: CertificateCustomization;
  defaultIdFormat: CertificateIdFormat;
  defaultIdPattern: string;
  email: CertificateEmailTemplateConfig;
  retention: CertificateRetentionRule;
  eventOverrides: Record<string, CertificateRetentionRule>;
  lastSweepAt?: string;
  lastSweepSummary?: {
    removedCount: number;
    cleanedFileCount: number;
    bytesFreed: number;
    batchesRemovedCount: number;
    notificationsRemovedCount: number;
  };
}

export const DEFAULT_RETENTION_RULE: CertificateRetentionRule = {
  enabled: false,
  afterValue: 30,
  afterUnit: 'days',
  mode: 'full',
  purgeParticipantLists: true,
  purgeNotifications: true,
};

export const DEFAULT_CUSTOMIZATION: CertificateCustomization = {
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
  qrPosition: 'meta_beside',
  qrLabel: 'SCAN TO VERIFY',
  showSecondSigner: false,
  secondSignerName: '',
  secondSignerTitle: 'LEAD WORKSHOP INSTRUCTOR',
  showInstructorSeal: false,
  instructorSealText: 'BIONOVA • INSTRUCTOR SEAL • ',
  showPhysicalStampGuide: false,
  nameFontScale: 1,
  courseFontSize: 33,
  descFontSize: 19,
};

export function durationToMs(value: number, unit: RetentionUnit): number {
  const safeVal = Math.max(1, Math.min(3650, Number(value) || 30));
  switch (unit) {
    case 'hours':
      return safeVal * 3600_000;
    case 'weeks':
      return safeVal * 7 * 86400_000;
    case 'months':
      return safeVal * 30 * 86400_000;
    case 'days':
    default:
      return safeVal * 86400_000;
  }
}

export function normalizeRetentionRule(
  raw?: Partial<CertificateRetentionRule> | null,
  fallback: CertificateRetentionRule = DEFAULT_RETENTION_RULE
): CertificateRetentionRule {
  const input = raw && typeof raw === 'object' ? raw : {};
  const validUnits: RetentionUnit[] = ['hours', 'days', 'weeks', 'months'];
  const afterUnit = validUnits.includes(input.afterUnit as RetentionUnit)
    ? (input.afterUnit as RetentionUnit)
    : fallback.afterUnit;
  const afterValue = Math.max(1, Math.min(3650, Number(input.afterValue ?? fallback.afterValue) || fallback.afterValue));
  const mode: RetentionMode = input.mode === 'files_only' ? 'files_only' : 'full';
  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : fallback.enabled,
    afterValue,
    afterUnit,
    mode,
    purgeParticipantLists:
      typeof input.purgeParticipantLists === 'boolean' ? input.purgeParticipantLists : fallback.purgeParticipantLists,
    purgeNotifications:
      typeof input.purgeNotifications === 'boolean' ? input.purgeNotifications : fallback.purgeNotifications,
  };
}

export function normalizeCertificateSettings(raw?: Partial<CertificateSettings> | null): CertificateSettings {
  const input = raw && typeof raw === 'object' ? raw : {};
  const retention = normalizeRetentionRule(input.retention, DEFAULT_RETENTION_RULE);
  const rawOverrides = input.eventOverrides && typeof input.eventOverrides === 'object' ? input.eventOverrides : {};
  const eventOverrides: Record<string, CertificateRetentionRule> = {};
  for (const [courseId, rule] of Object.entries(rawOverrides)) {
    const cleanId = String(courseId || '').trim();
    if (cleanId && rule && typeof rule === 'object') {
      eventOverrides[cleanId] = normalizeRetentionRule(rule, retention);
    }
  }

  const validFormats: CertificateIdFormat[] = ['bionova_seq', 'legacy_bnv', 'custom'];
  const defaultIdFormat = validFormats.includes(input.defaultIdFormat as CertificateIdFormat)
    ? (input.defaultIdFormat as CertificateIdFormat)
    : 'bionova_seq';

  return {
    defaultCustomization: {
      ...DEFAULT_CUSTOMIZATION,
      ...(input.defaultCustomization && typeof input.defaultCustomization === 'object' ? input.defaultCustomization : {}),
    },
    defaultIdFormat,
    defaultIdPattern: String(input.defaultIdPattern || 'BN-{YY}-{CODE}-{SEQ}').slice(0, 80),
    email: normalizeCertificateEmailConfig(input.email || DEFAULT_CERTIFICATE_EMAIL_CONFIG),
    retention,
    eventOverrides,
    lastSweepAt: input.lastSweepAt ? String(input.lastSweepAt) : undefined,
    lastSweepSummary: input.lastSweepSummary,
  };
}

export function computeCertificateExpiresAt(
  issuedAt: string,
  rule?: Partial<CertificateRetentionRule> | null
): string | undefined {
  if (!rule?.enabled) return undefined;
  const issuedMs = Date.parse(issuedAt || '');
  const baseMs = Number.isFinite(issuedMs) ? issuedMs : Date.now();
  const unit: RetentionUnit =
    rule.afterUnit && ['hours', 'days', 'weeks', 'months'].includes(rule.afterUnit)
      ? rule.afterUnit
      : 'days';
  const val = Math.max(1, Number(rule.afterValue) || 30);
  return new Date(baseMs + durationToMs(val, unit)).toISOString();
}

export function getEffectiveRetentionRule(
  settings: CertificateSettings,
  cert: any
): CertificateRetentionRule | null {
  const courseId = String(cert?.courseId || '').trim();
  if (courseId && settings.eventOverrides[courseId]) {
    return settings.eventOverrides[courseId];
  }
  if (cert?.retentionRule && typeof cert.retentionRule === 'object') {
    return normalizeRetentionRule(cert.retentionRule, settings.retention);
  }
  if (settings.retention.enabled) {
    return settings.retention;
  }
  return null;
}

export interface EventStorageBreakdownRow {
  courseId: string;
  courseTitle: string;
  certificatesCount: number;
  withPdfCount: number;
  emailSentCount: number;
  totalBytes: number;
  totalMB: number;
  batchesCount: number;
  participantRowsCount: number;
  oldestIssuedAt: string | null;
  newestIssuedAt: string | null;
  nextExpiryAt: string | null;
  overrideRule: CertificateRetentionRule | null;
}

export function getCertificateStorageBreakdown(rootDir: string, db: any): {
  events: EventStorageBreakdownRow[];
  totalCertificates: number;
  totalBatches: number;
  totalNotifications: number;
  totalBytes: number;
  totalMB: number;
} {
  const certs: any[] = Array.isArray(db?.certificates) ? db.certificates : [];
  const batches: any[] = Array.isArray(db?.certificateBatches) ? db.certificateBatches : [];
  const courses: any[] = Array.isArray(db?.courses) ? db.courses : [];
  const notifs: any[] = Array.isArray(db?.notifications) ? db.notifications : [];
  const settings = normalizeCertificateSettings(db?.certificateSettings);
  const uploadsDir = path.resolve(rootDir, 'public/uploads');

  const courseTitleMap = new Map<string, string>();
  for (const c of courses) {
    if (c?.id) courseTitleMap.set(String(c.id), String(c.title || c.id));
  }

  const buckets = new Map<string, {
    courseId: string;
    courseTitle: string;
    certificatesCount: number;
    withPdfCount: number;
    emailSentCount: number;
    seenFiles: Set<string>;
    totalBytes: number;
    batchesCount: number;
    participantRowsCount: number;
    oldestMs: number | null;
    newestMs: number | null;
    nextExpiryMs: number | null;
  }>();

  const ensureBucket = (courseIdRaw: string, fallbackTitle?: string) => {
    const cid = String(courseIdRaw || '').trim() || 'manual';
    let b = buckets.get(cid);
    if (!b) {
      b = {
        courseId: cid,
        courseTitle: courseTitleMap.get(cid) || fallbackTitle || (cid === 'manual' ? 'صدور تکی / دستی' : cid),
        certificatesCount: 0,
        withPdfCount: 0,
        emailSentCount: 0,
        seenFiles: new Set<string>(),
        totalBytes: 0,
        batchesCount: 0,
        participantRowsCount: 0,
        oldestMs: null,
        newestMs: null,
        nextExpiryMs: null,
      };
      buckets.set(cid, b);
    }
    return b;
  };

  for (const cert of certs) {
    const b = ensureBucket(cert.courseId || 'manual', cert.courseTitle || cert.title);
    b.certificatesCount++;
    if (cert.emailSent) b.emailSentCount++;

    const issuedMs = Date.parse(cert.issuedAt || '');
    if (Number.isFinite(issuedMs)) {
      b.oldestMs = b.oldestMs === null ? issuedMs : Math.min(b.oldestMs, issuedMs);
      b.newestMs = b.newestMs === null ? issuedMs : Math.max(b.newestMs, issuedMs);
    }

    const effRule = getEffectiveRetentionRule(settings, cert);
    const expStr = cert.expiresAt || (effRule?.enabled ? computeCertificateExpiresAt(cert.issuedAt, effRule) : undefined);
    const expMs = expStr ? Date.parse(expStr) : NaN;
    if (Number.isFinite(expMs)) {
      b.nextExpiryMs = b.nextExpiryMs === null ? expMs : Math.min(b.nextExpiryMs, expMs);
    }

    let hasAnyPdf = false;
    for (const urlField of [cert.fileUrl, cert.printFileUrl]) {
      const url = typeof urlField === 'string' ? urlField : '';
      if (url.startsWith('/uploads/')) {
        const resolved = path.resolve(rootDir, 'public', '.' + url);
        if (resolved.startsWith(uploadsDir + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          hasAnyPdf = true;
          if (!b.seenFiles.has(resolved)) {
            b.seenFiles.add(resolved);
            b.totalBytes += fs.statSync(resolved).size;
          }
        }
      }
    }
    if (hasAnyPdf) b.withPdfCount++;
  }

  for (const batch of batches) {
    const b = ensureBucket(batch.courseId || 'manual', batch.courseTitle);
    b.batchesCount++;
    b.participantRowsCount += Array.isArray(batch.participants)
      ? batch.participants.length
      : Number(batch.totalCount || 0);
  }

  let totalBytes = 0;
  const events: EventStorageBreakdownRow[] = [];
  for (const b of buckets.values()) {
    totalBytes += b.totalBytes;
    events.push({
      courseId: b.courseId,
      courseTitle: b.courseTitle,
      certificatesCount: b.certificatesCount,
      withPdfCount: b.withPdfCount,
      emailSentCount: b.emailSentCount,
      totalBytes: b.totalBytes,
      totalMB: Number((b.totalBytes / (1024 * 1024)).toFixed(2)),
      batchesCount: b.batchesCount,
      participantRowsCount: b.participantRowsCount,
      oldestIssuedAt: b.oldestMs ? new Date(b.oldestMs).toISOString() : null,
      newestIssuedAt: b.newestMs ? new Date(b.newestMs).toISOString() : null,
      nextExpiryAt: b.nextExpiryMs ? new Date(b.nextExpiryMs).toISOString() : null,
      overrideRule: settings.eventOverrides[b.courseId] || null,
    });
  }

  events.sort((a, b) => b.totalBytes - a.totalBytes || b.certificatesCount - a.certificatesCount);

  return {
    events,
    totalCertificates: certs.length,
    totalBatches: batches.length,
    totalNotifications: notifs.filter((n) => n?.type === 'certificate_issued').length,
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  };
}

export interface CertificatePurgeCriteria {
  ids?: string[];
  courseId?: string;
  batchId?: string;
  olderThanMs?: number;
  olderThanHours?: number;
  olderThanDays?: number;
  mode?: RetentionMode;
  purgeParticipantLists?: boolean;
  purgeNotifications?: boolean;
  purgeEventWaitlist?: boolean;
  purgeEventAttendance?: boolean;
  dryRun?: boolean;
  nowMs?: number;
}

export interface CertificatePurgeResult {
  removedCount: number;
  cleanedFileCount: number;
  filesDeletedCount: number;
  bytesFreed: number;
  freedMB: number;
  batchesRemovedCount: number;
  participantRowsRemovedCount: number;
  notificationsRemovedCount: number;
  waitlistRemovedCount: number;
  attendanceRemovedCount: number;
  affectedCertificateIds: string[];
  affectedCourseIds: string[];
  dryRun: boolean;
}

/**
 * Purges certificates (and optionally their PDFs, imported participant lists,
 * notifications, waitlist, or event attendance records) with full dry-run support.
 */
export function executeCertificatePurge(
  rootDir: string,
  db: any,
  criteria: CertificatePurgeCriteria
): CertificatePurgeResult {
  const certs: any[] = Array.isArray(db?.certificates) ? db.certificates : [];
  const batches: any[] = Array.isArray(db?.certificateBatches) ? db.certificateBatches : [];
  const notifs: any[] = Array.isArray(db?.notifications) ? db.notifications : [];
  const waitlist: any[] = Array.isArray(db?.eventWaitlist) ? db.eventWaitlist : [];
  const nowMs = criteria.nowMs ?? Date.now();
  const mode: RetentionMode = criteria.mode === 'files_only' ? 'files_only' : 'full';

  let olderCutoffMs: number | null = null;
  if (typeof criteria.olderThanMs === 'number' && Number.isFinite(criteria.olderThanMs) && criteria.olderThanMs > 0) {
    olderCutoffMs = nowMs - criteria.olderThanMs;
  } else if (typeof criteria.olderThanHours === 'number' && criteria.olderThanHours > 0) {
    olderCutoffMs = nowMs - criteria.olderThanHours * 3600_000;
  } else if (typeof criteria.olderThanDays === 'number' && criteria.olderThanDays > 0) {
    olderCutoffMs = nowMs - criteria.olderThanDays * 86400_000;
  }

  const idSet = Array.isArray(criteria.ids) && criteria.ids.length ? new Set(criteria.ids.map(String)) : null;
  const cleanCourseId = criteria.courseId ? String(criteria.courseId).trim() : '';
  const cleanBatchId = criteria.batchId ? String(criteria.batchId).trim() : '';

  if (!idSet && !cleanCourseId && !cleanBatchId && olderCutoffMs === null) {
    throw new Error('حداقل یک معیار معتبر (شناسه، رویداد، دسته یا بازه زمانی) برای پاکسازی لازم است.');
  }

  const matchedCerts = certs.filter((c: any) => {
    if (idSet && !idSet.has(String(c.id))) return false;
    if (cleanCourseId) {
      if (cleanCourseId === 'manual') {
        if (c.courseId && String(c.courseId).trim()) return false;
      } else if (String(c.courseId || '') !== cleanCourseId) {
        return false;
      }
    }
    if (cleanBatchId && String(c.batchId || '') !== cleanBatchId) return false;
    if (olderCutoffMs !== null) {
      const issuedMs = Date.parse(c.issuedAt || '');
      if (!Number.isFinite(issuedMs) || issuedMs > olderCutoffMs) return false;
    }
    return true;
  });

  const matchedIds = new Set(matchedCerts.map((c) => String(c.id)));
  const matchedBatchIds = new Set(
    matchedCerts.map((c) => String(c.batchId || '')).filter(Boolean)
  );
  if (cleanBatchId) matchedBatchIds.add(cleanBatchId);
  const affectedCoursesSet = new Set<string>(
    matchedCerts.map((c) => String(c.courseId || '')).filter(Boolean)
  );
  if (cleanCourseId && cleanCourseId !== 'manual') affectedCoursesSet.add(cleanCourseId);

  const referencedUrls = collectReferencedUploadUrls(db, matchedIds);
  const uploadsDir = path.resolve(rootDir, 'public/uploads');

  let filesDeletedCount = 0;
  let bytesFreed = 0;
  const unlinkedPaths = new Set<string>();

  for (const cert of matchedCerts) {
    for (const targetUrl of [cert.fileUrl, cert.printFileUrl]) {
      if (!targetUrl) continue;
      if (criteria.dryRun) {
        if (
          typeof targetUrl === 'string' &&
          targetUrl.startsWith('/uploads/') &&
          !referencedUrls.has(targetUrl)
        ) {
          const resolved = path.resolve(rootDir, 'public', '.' + targetUrl);
          if (
            resolved.startsWith(uploadsDir + path.sep) &&
            !unlinkedPaths.has(resolved) &&
            fs.existsSync(resolved) &&
            fs.statSync(resolved).isFile()
          ) {
            unlinkedPaths.add(resolved);
            filesDeletedCount++;
            bytesFreed += fs.statSync(resolved).size;
          }
        }
      } else {
        const res = safeUnlinkCertificateFile(rootDir, targetUrl, referencedUrls);
        if (res.deleted) {
          filesDeletedCount++;
          bytesFreed += res.bytesFreed;
        }
      }
    }
  }

  let removedCount = 0;
  let cleanedFileCount = 0;
  if (mode === 'full') {
    removedCount = matchedCerts.length;
    if (!criteria.dryRun && matchedIds.size > 0) {
      db.certificates = certs.filter((c: any) => !matchedIds.has(String(c.id)));
    }
  } else {
    cleanedFileCount = matchedCerts.filter((c) => Boolean(c.fileUrl || c.printFileUrl)).length;
    if (!criteria.dryRun) {
      const cleanedAt = new Date(nowMs).toISOString();
      for (const cert of matchedCerts) {
        if (cert.fileUrl || cert.printFileUrl) {
          cert.fileUrl = '';
          cert.fileSize = 'پاکسازی خودکار انجام شد';
          cert.printFileUrl = '';
          cert.printFileSize = '';
          cert.fileCleanedAt = cleanedAt;
        }
      }
    }
  }

  // Participant lists (imported batches / Excel / Telegram snapshots)
  let batchesRemovedCount = 0;
  let participantRowsRemovedCount = 0;
  if (criteria.purgeParticipantLists) {
    const remainingBatchCertCounts = new Map<string, number>();
    const afterCerts = criteria.dryRun
      ? certs.filter((c: any) => !matchedIds.has(String(c.id)))
      : (db.certificates || []);
    for (const c of afterCerts) {
      if (c.batchId) {
        remainingBatchCertCounts.set(String(c.batchId), (remainingBatchCertCounts.get(String(c.batchId)) || 0) + 1);
      }
    }

    const nextBatches: any[] = [];
    for (const b of batches) {
      const bCourseMatch =
        cleanCourseId &&
        (cleanCourseId === 'manual' ? !b.courseId : String(b.courseId || '') === cleanCourseId) &&
        olderCutoffMs === null &&
        !cleanBatchId &&
        !idSet;
      const bIdMatch = cleanBatchId && String(b.id) === cleanBatchId;
      const emptiedBySweep = matchedBatchIds.has(String(b.id)) && !remainingBatchCertCounts.has(String(b.id));

      if (bCourseMatch || bIdMatch || emptiedBySweep) {
        batchesRemovedCount++;
        participantRowsRemovedCount += Array.isArray(b.participants) ? b.participants.length : Number(b.totalCount || 0);
      } else {
        nextBatches.push(b);
      }
    }
    if (!criteria.dryRun && batchesRemovedCount > 0) {
      db.certificateBatches = nextBatches;
    }
  }

  // Certificate-related In-App notifications
  let notificationsRemovedCount = 0;
  if (criteria.purgeNotifications) {
    const shouldDropNotif = (n: any) => {
      if (!n || n.type !== 'certificate_issued') return false;
      if (n.certificateId && matchedIds.has(String(n.certificateId))) return true;
      if (cleanCourseId && !idSet && !olderCutoffMs && !cleanBatchId && String(n.courseId || '') === cleanCourseId) {
        return true;
      }
      return false;
    };
    notificationsRemovedCount = notifs.filter(shouldDropNotif).length;
    if (!criteria.dryRun && notificationsRemovedCount > 0) {
      db.notifications = notifs.filter((n: any) => !shouldDropNotif(n));
    }
  }

  // Optional superadmin event-level waitlist & attendance list cleanup
  let waitlistRemovedCount = 0;
  if (criteria.purgeEventWaitlist && cleanCourseId && cleanCourseId !== 'manual') {
    waitlistRemovedCount = waitlist.filter((w: any) => String(w?.courseId || '') === cleanCourseId).length;
    if (!criteria.dryRun && waitlistRemovedCount > 0) {
      db.eventWaitlist = waitlist.filter((w: any) => String(w?.courseId || '') !== cleanCourseId);
    }
  }

  let attendanceRemovedCount = 0;
  if (criteria.purgeEventAttendance && cleanCourseId && cleanCourseId !== 'manual') {
    const v5Workshops: Record<string, any> =
      db?.v5?.attendanceWorkshops && typeof db.v5.attendanceWorkshops === 'object' ? db.v5.attendanceWorkshops : {};
    const v5Sessions: Record<string, any[]> =
      db?.v5?.attendanceSessions && typeof db.v5.attendanceSessions === 'object' ? db.v5.attendanceSessions : {};
    if (v5Workshops[cleanCourseId] || (Array.isArray(v5Sessions[cleanCourseId]) && v5Sessions[cleanCourseId].length)) {
      attendanceRemovedCount += Array.isArray(v5Sessions[cleanCourseId]) ? v5Sessions[cleanCourseId].length : 1;
      if (!criteria.dryRun) {
        delete v5Workshops[cleanCourseId];
        delete v5Sessions[cleanCourseId];
      }
    }
    if (Array.isArray(db?.attendance)) {
      const legacyCount = db.attendance.filter((a: any) => String(a?.courseId || '') === cleanCourseId).length;
      if (legacyCount > 0) {
        attendanceRemovedCount += legacyCount;
        if (!criteria.dryRun) {
          db.attendance = db.attendance.filter((a: any) => String(a?.courseId || '') !== cleanCourseId);
        }
      }
    }
  }

  return {
    removedCount,
    cleanedFileCount,
    filesDeletedCount,
    bytesFreed,
    freedMB: Number((bytesFreed / (1024 * 1024)).toFixed(2)),
    batchesRemovedCount,
    participantRowsRemovedCount,
    notificationsRemovedCount,
    waitlistRemovedCount,
    attendanceRemovedCount,
    affectedCertificateIds: Array.from(matchedIds),
    affectedCourseIds: Array.from(affectedCoursesSet),
    dryRun: Boolean(criteria.dryRun),
  };
}

/**
 * Evaluates all certificates against per-certificate `expiresAt`, per-event overrides,
 * and the global automatic retention rule, removing or stripping expired items to free space.
 */
export function executeCertificateRetentionSweep(
  rootDir: string,
  db: any,
  nowMs: number = Date.now()
): {
  changed: boolean;
  removedCount: number;
  cleanedFileCount: number;
  filesDeletedCount: number;
  bytesFreed: number;
  batchesRemovedCount: number;
  notificationsRemovedCount: number;
} {
  const settings = normalizeCertificateSettings(db?.certificateSettings);
  const certs: any[] = Array.isArray(db?.certificates) ? db.certificates : [];

  const fullDeleteIds: string[] = [];
  const filesOnlyIds: string[] = [];
  let wantsBatchCleanup = false;
  let wantsNotifCleanup = false;

  for (const cert of certs) {
    const courseId = String(cert?.courseId || '').trim();
    const override = courseId ? settings.eventOverrides[courseId] : undefined;
    const rule = override || (cert?.retentionRule ? normalizeRetentionRule(cert.retentionRule, settings.retention) : settings.retention);

    let isDue = false;
    const explicitExpMs = cert?.expiresAt ? Date.parse(cert.expiresAt) : NaN;

    if (override) {
      if (override.enabled) {
        const issuedMs = Date.parse(cert.issuedAt || '');
        if (Number.isFinite(issuedMs) && issuedMs + durationToMs(override.afterValue, override.afterUnit) <= nowMs) {
          isDue = true;
        }
      }
    } else if (Number.isFinite(explicitExpMs)) {
      if (explicitExpMs <= nowMs) isDue = true;
    } else if (rule?.enabled) {
      const issuedMs = Date.parse(cert.issuedAt || '');
      if (Number.isFinite(issuedMs) && issuedMs + durationToMs(rule.afterValue, rule.afterUnit) <= nowMs) {
        isDue = true;
      }
    }

    if (!isDue) continue;
    if (rule?.mode === 'files_only') {
      if (cert.fileUrl || cert.printFileUrl) filesOnlyIds.push(String(cert.id));
    } else {
      fullDeleteIds.push(String(cert.id));
      if (rule?.purgeParticipantLists !== false) wantsBatchCleanup = true;
      if (rule?.purgeNotifications !== false) wantsNotifCleanup = true;
    }
  }

  let removedCount = 0;
  let cleanedFileCount = 0;
  let filesDeletedCount = 0;
  let bytesFreed = 0;
  let batchesRemovedCount = 0;
  let notificationsRemovedCount = 0;

  if (fullDeleteIds.length > 0) {
    const res = executeCertificatePurge(rootDir, db, {
      ids: fullDeleteIds,
      mode: 'full',
      purgeParticipantLists: wantsBatchCleanup,
      purgeNotifications: wantsNotifCleanup,
      nowMs,
    });
    removedCount += res.removedCount;
    filesDeletedCount += res.filesDeletedCount;
    bytesFreed += res.bytesFreed;
    batchesRemovedCount += res.batchesRemovedCount;
    notificationsRemovedCount += res.notificationsRemovedCount;
  }

  if (filesOnlyIds.length > 0) {
    const res = executeCertificatePurge(rootDir, db, {
      ids: filesOnlyIds,
      mode: 'files_only',
      nowMs,
    });
    cleanedFileCount += res.cleanedFileCount;
    filesDeletedCount += res.filesDeletedCount;
    bytesFreed += res.bytesFreed;
  }

  const changed = removedCount > 0 || cleanedFileCount > 0 || filesDeletedCount > 0;
  if (changed) {
    settings.lastSweepAt = new Date(nowMs).toISOString();
    settings.lastSweepSummary = {
      removedCount,
      cleanedFileCount,
      bytesFreed,
      batchesRemovedCount,
      notificationsRemovedCount,
    };
    db.certificateSettings = settings;
  }

  return {
    changed,
    removedCount,
    cleanedFileCount,
    filesDeletedCount,
    bytesFreed,
    batchesRemovedCount,
    notificationsRemovedCount,
  };
}

export function createCertificateRetentionWorker(params: {
  rootDir: string;
  readDb: () => any;
  writeDb: (db: any) => void;
  addAuditLog?: (action: string, actor: string, details: string) => void;
  intervalMs?: number;
}) {
  const intervalMs = Math.max(5_000, params.intervalMs ?? 60_000);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let busy = false;

  const runOnce = (nowMs: number = Date.now()) => {
    if (busy || stopped) return null;
    busy = true;
    try {
      const db = params.readDb();
      const res = executeCertificateRetentionSweep(params.rootDir, db, nowMs);
      if (res.changed) {
        params.writeDb(db);
        params.addAuditLog?.(
          'AUTO_CERT_RETENTION_SWEEP',
          'سیستم زمان‌بند',
          `پاکسازی خودکار گواهی‌نامه‌ها: حذف ${res.removedCount} رکورد و ${res.filesDeletedCount} فایل (${(res.bytesFreed / (1024 * 1024)).toFixed(2)} MB آزاد شد).`
        );
      }
      return res;
    } catch (err) {
      console.error('Certificate retention worker sweep error:', err);
      return null;
    } finally {
      busy = false;
    }
  };

  const scheduleNext = (delay: number = intervalMs) => {
    if (stopped || timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      runOnce();
      scheduleNext(intervalMs);
    }, delay);
    timer.unref?.();
  };

  return {
    start() {
      stopped = false;
      runOnce();
      scheduleNext(intervalMs);
    },
    kick() {
      runOnce();
    },
    runOnce,
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      timer = undefined;
    },
  };
}
