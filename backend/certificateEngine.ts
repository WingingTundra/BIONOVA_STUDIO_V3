import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import {
  renderCertificateHtml,
  titleCaseEnglishName,
  formatEnglishIssueDate,
  type CertificateCustomization,
} from './certificateRenderer.ts';

export interface ParsedParticipantRow {
  rowIndex: number;
  name: string;
  englishName: string;
  email: string;
  phone: string;
  nationalCode: string;
  role: 'student' | 'instructor';
  customTitle: string;
  certificateId: string;
  extra: Record<string, string>;
}

export interface MatchedParticipant extends ParsedParticipantRow {
  matchedUserId: string | null;
  matchedUserName: string | null;
  matchedUserEmail: string | null;
  matchedUserPhone: string | null;
  matchedUserEnglishName: string | null;
  matchedBy: 'email' | 'phone' | 'nationalCode' | 'name' | null;
  eligible: boolean | null;
  alreadyIssued: boolean;
}

export interface CertificateEngineStatus {
  installed: boolean;
  mode: 'python_active' | 'slot_ready';
  scriptRelativePath: string;
  pythonBinary: string;
  pythonAvailable: boolean;
  playwrightAvailable: boolean;
  templatesAvailable: boolean;
  verifyBaseUrl: string;
  storage: {
    certificatesCount: number;
    withPdfCount: number;
    olderThan30DaysCount: number;
    totalBytes: number;
    totalMB: number;
  };
}

export const MAX_SHEET_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_BATCH_ROWS = 2000;

function toLatinDigits(value: string): string {
  return String(value || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function normalizePhone(raw: string): string {
  const digits = toLatinDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('98') && digits.length === 12) return '0' + digits.slice(2);
  if (digits.startsWith('9') && digits.length === 10) return '0' + digits;
  return digits;
}

function normalizeKey(raw: string): string {
  return toLatinDigits(raw)
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\s_.-]+/g, '');
}

function normalizeName(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ');
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

/**
 * Minimal, zero-dependency ZIP central-directory reader for OOXML (.xlsx) files.
 * Enforces entry size guards to protect against zip bombs.
 */
function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  const MAX_DECOMPRESSED_TOTAL = 25 * 1024 * 1024;
  let totalOut = 0;

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const searchStart = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= searchStart; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('ساختار فایل اکسل (.xlsx) معتبر نیست.');

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  let pos = cdOffset;

  for (let idx = 0; idx < totalEntries && pos + 46 <= buffer.length; idx++) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
    const compression = buffer.readUInt16LE(pos + 10);
    const compressedSize = buffer.readUInt32LE(pos + 20);
    const uncompressedSize = buffer.readUInt32LE(pos + 24);
    const nameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);
    const name = buffer.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (!name.startsWith('xl/')) continue;
    if (uncompressedSize > MAX_DECOMPRESSED_TOTAL || totalOut + uncompressedSize > MAX_DECOMPRESSED_TOTAL) {
      throw new Error('حجم محتوای داخلی فایل اکسل بیش از حد مجاز است.');
    }

    if (localHeaderOffset + 30 > buffer.length || buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      continue;
    }
    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = buffer.subarray(dataStart, dataStart + compressedSize);

    let out: Buffer;
    if (compression === 0) {
      out = Buffer.from(rawSlice);
    } else if (compression === 8) {
      out = zlib.inflateRawSync(rawSlice, { maxOutputLength: MAX_DECOMPRESSED_TOTAL });
    } else {
      continue;
    }
    totalOut += out.length;
    entries.set(name, out);
  }
  return entries;
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function parseXlsxMatrix(buffer: Buffer): string[][] {
  const entries = readZipEntries(buffer);
  const sharedStrings: string[] = [];
  const ssBuf = entries.get('xl/sharedStrings.xml');
  if (ssBuf) {
    const ssXml = ssBuf.toString('utf8');
    const siMatches = ssXml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const textParts: string[] = [];
      const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let m: RegExpExecArray | null;
      while ((m = tRegex.exec(si)) !== null) {
        textParts.push(decodeXmlEntities(m[1]));
      }
      sharedStrings.push(textParts.join(''));
    }
  }

  const sheetEntry =
    entries.get('xl/worksheets/sheet1.xml') ||
    Array.from(entries.entries()).find(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))?.[1];
  if (!sheetEntry) {
    throw new Error('کاربرگ (Worksheet) معتبری در فایل اکسل یافت نشد.');
  }

  const sheetXml = sheetEntry.toString('utf8');
  const rows: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowContent = rowMatch[1];
    const rowCells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2];
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/i);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1].toUpperCase()) : rowCells.length;
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : '';

      let value = '';
      if (cellType === 's') {
        const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
        const sIdx = vMatch ? Number(vMatch[1]) : -1;
        value = sharedStrings[sIdx] ?? '';
      } else if (cellType === 'inlineStr') {
        const tParts: string[] = [];
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRegex.exec(inner)) !== null) tParts.push(decodeXmlEntities(tm[1]));
        value = tParts.join('');
      } else {
        const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
        value = vMatch ? decodeXmlEntities(vMatch[1]) : '';
      }
      rowCells[colIdx] = value.trim();
    }
    if (rowCells.some((c) => c && c.trim().length > 0)) {
      rows.push(rowCells.map((c) => c || ''));
    }
    if (rows.length > MAX_BATCH_ROWS + 5) break;
  }
  return rows;
}

function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  // Auto-detect delimiter (comma or semicolon or tab) from header line
  const firstLine = clean.split(/\r?\n/, 1)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const delim = tabCount > commaCount && tabCount >= semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      if (rows.length > MAX_BATCH_ROWS + 5) break;
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

const ENGLISH_NAME_HEADERS = new Set([
  'englishname',
  'fullnameenglish',
  'nameen',
  'nameenglish',
  'englishfullname',
  'latinname',
  'نامانگلیسی',
  'نامکاملبهانگلیسی',
  'نامونامخانوادگیانگلیسی',
  'نامونامخانوادگیبهانگلیسی',
]);
const NAME_HEADERS = new Set([
  'name',
  'fullname',
  'participant',
  'student',
  'نام',
  'نامونامخانوادگی',
  'نامونامخانوادگیبهفارسی',
  'نامکامل',
  'نامکاملبهفارسی',
  'نامشرکتکننده',
  'نامدانشپژوه',
]);
const FIRST_NAME_HEADERS = new Set(['firstname', 'fname', 'نامکوچک']);
const LAST_NAME_HEADERS = new Set(['lastname', 'lname', 'family', 'نامخانوادگی']);
const EMAIL_HEADERS = new Set(['email', 'mail', 'emailaddress', 'ایمیل', 'پستالکترونیک', 'پستالکترونیکی', 'آدرسایمیل']);
const PHONE_HEADERS = new Set(['phone', 'mobile', 'tel', 'phonenumber', 'موبایل', 'تلفن', 'شمارهتماس', 'شمارهموبایل', 'شمارههمراه']);
const NATIONAL_HEADERS = new Set(['nationalcode', 'nationalid', 'nid', 'کدملی', 'شناسه']);
const TITLE_HEADERS = new Set(['certificatetitle', 'certtitle', 'course', 'coursename', 'عنوانگواهی', 'عنوانمدرک', 'دوره']);
const ROLE_HEADERS = new Set(['role', 'نقش', 'سمت', 'نوعگواهی']);
const CERT_ID_HEADERS = new Set(['certid', 'certificateid', 'certificateno', 'certno', 'verificationcode', 'کدگواهی', 'شمارهگواهی']);

function matchHeaderIndex(normHeaders: string[], exactSet: Set<string>, fuzzyTest?: (norm: string, idx: number) => boolean): number {
  const exact = normHeaders.findIndex((h) => exactSet.has(h));
  if (exact >= 0) return exact;
  if (!fuzzyTest) return -1;
  return normHeaders.findIndex((h, i) => fuzzyTest(h, i));
}

function normalizeRoleValue(raw: string): 'student' | 'instructor' {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('instruct') || s.includes('teach') || s.includes('مدرس') || s.includes('استاد')) {
    return 'instructor';
  }
  return 'student';
}

export function parseParticipantSpreadsheet(fileName: string, bytes: Buffer): {
  headers: string[];
  rows: ParsedParticipantRow[];
} {
  if (!bytes || bytes.length === 0 || bytes.length > MAX_SHEET_BYTES) {
    throw new Error('حجم فایل ورودی باید کمتر از ۱۰ مگابایت و غیرخالی باشد.');
  }
  const ext = path.extname(fileName || '').toLowerCase();
  let matrix: string[][] = [];

  if (ext === '.xlsx') {
    if (!(bytes[0] === 80 && bytes[1] === 75)) {
      throw new Error('فایل انتخاب‌شده ساختار واقعی اکسل (.xlsx) ندارد.');
    }
    matrix = parseXlsxMatrix(bytes);
  } else if (ext === '.csv' || ext === '.txt') {
    if (bytes.includes(0)) {
      throw new Error('فایل CSV باید متنی با کدگذاری UTF-8 باشد.');
    }
    matrix = parseCsvMatrix(bytes.toString('utf8'));
  } else {
    throw new Error('فرمت مجاز فایل فهرست شرکت‌کنندگان، اکسل (.xlsx) یا CSV (.csv) است.');
  }

  if (matrix.length < 2) {
    throw new Error('فایل باید شامل ردیف سرستون و حداقل یک ردیف شرکت‌کننده باشد.');
  }

  const rawHeaders = matrix[0].map((h, i) => (h || `col_${i + 1}`).trim());
  const normHeaders = rawHeaders.map(normalizeKey);

  const enNameIdx = matchHeaderIndex(
    normHeaders,
    ENGLISH_NAME_HEADERS,
    (h) => h.includes('english') || h.includes('انگلیسی') || h.includes('latin')
  );
  const nameIdx = matchHeaderIndex(
    normHeaders,
    NAME_HEADERS,
    (h, idx) => idx !== enNameIdx && (h.includes('نامونامخانوادگی') || (h.includes('fullname') && !h.includes('english')))
  );
  const firstIdx = matchHeaderIndex(normHeaders, FIRST_NAME_HEADERS);
  const lastIdx = matchHeaderIndex(normHeaders, LAST_NAME_HEADERS);
  const emailIdx = matchHeaderIndex(normHeaders, EMAIL_HEADERS, (h) => h.includes('email') || h.includes('ایمیل'));
  const phoneIdx = matchHeaderIndex(normHeaders, PHONE_HEADERS, (h) => h.includes('phone') || h.includes('موبایل') || h.includes('تماس') || h.includes('همراه'));
  const nationalIdx = matchHeaderIndex(normHeaders, NATIONAL_HEADERS, (h) => h.includes('کدملی') || h.includes('national'));
  const titleIdx = matchHeaderIndex(normHeaders, TITLE_HEADERS);
  const roleIdx = matchHeaderIndex(normHeaders, ROLE_HEADERS);
  const certIdIdx = matchHeaderIndex(normHeaders, CERT_ID_HEADERS);

  const parsed: ParsedParticipantRow[] = [];
  const dataRows = matrix.slice(1, MAX_BATCH_ROWS + 1);

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const nameFromSingle = nameIdx >= 0 ? (r[nameIdx] || '').trim() : '';
    const nameFromParts = [firstIdx >= 0 ? r[firstIdx] || '' : '', lastIdx >= 0 ? r[lastIdx] || '' : '']
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' ');
    const englishName = enNameIdx >= 0 ? titleCaseEnglishName((r[enNameIdx] || '').trim()).slice(0, 140) : '';
    const fallbackFirst = nameIdx < 0 && firstIdx < 0 && lastIdx < 0 && enNameIdx < 0 ? (r[0] || '').trim() : '';
    const name = (nameFromSingle || nameFromParts || englishName || fallbackFirst).slice(0, 140);
    const email = (emailIdx >= 0 ? r[emailIdx] || '' : '').trim().toLowerCase().slice(0, 180);
    const phone = normalizePhone(phoneIdx >= 0 ? r[phoneIdx] || '' : '').slice(0, 20);
    const nationalCode = toLatinDigits(nationalIdx >= 0 ? r[nationalIdx] || '' : '').replace(/\D/g, '').slice(0, 20);
    const customTitle = (titleIdx >= 0 ? r[titleIdx] || '' : '').trim().slice(0, 200);
    const role = roleIdx >= 0 ? normalizeRoleValue(r[roleIdx] || '') : 'student';
    const certificateId = certIdIdx >= 0 ? (r[certIdIdx] || '').trim().slice(0, 64) : '';

    if (!name && !englishName && !email && !phone && !nationalCode) continue;

    const extra: Record<string, string> = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      const val = (r[c] || '').trim();
      if (val) extra[rawHeaders[c]] = val.slice(0, 400);
    }

    parsed.push({
      rowIndex: i + 2,
      name: name || englishName || email || phone || `ردیف ${i + 2}`,
      englishName,
      email,
      phone,
      nationalCode,
      role,
      customTitle,
      certificateId,
      extra,
    });
  }

  if (!parsed.length) {
    throw new Error('هیچ ردیف شرکت‌کننده معتبری در فایل یافت نشد.');
  }

  return { headers: rawHeaders, rows: parsed };
}

/**
 * Parses the 4-line Telegram block format used by BioNova-Certificate-Gen (`data.txt` & `data teaching.txt`):
 *   Line 1: Persian name
 *   Line 2: English name
 *   Line 3: Phone number
 *   Line 4: Email address
 * Also tolerates key:value prefixes or reordered lines inside each blank-line-separated block.
 */
export function parseTelegramParticipantText(rawText: string, defaultRole: 'student' | 'instructor' = 'student'): ParsedParticipantRow[] {
  const normalized = String(rawText || '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    throw new Error('متن ورودی فهرست تلگرام خالی است.');
  }

  let rawBlocks = normalized
    .split(/\n\s*\n+/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length > 0);

  // If no blank lines separate blocks and total lines are a clean multiple of 4, chunk into 4-line records
  if (rawBlocks.length === 1 && rawBlocks[0].length >= 8 && rawBlocks[0].length % 4 === 0) {
    const lines = rawBlocks[0];
    rawBlocks = [];
    for (let i = 0; i < lines.length; i += 4) {
      rawBlocks.push(lines.slice(i, i + 4));
    }
  }

  const emailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const phoneRe = /^(?:\+?98|0)?9\d{9}$/;
  const latinRe = /[A-Za-z]{2,}/;
  const persianRe = /[\u0600-\u06FF]/;

  const rows: ParsedParticipantRow[] = [];
  rawBlocks.slice(0, MAX_BATCH_ROWS).forEach((block, idx) => {
    let name = '';
    let englishName = '';
    let phone = '';
    let email = '';
    let role: 'student' | 'instructor' = defaultRole;

    for (const rawLine of block) {
      const cleaned = rawLine.replace(/^\d+[\.)\-:\s]+/, '').trim();
      const lower = cleaned.toLowerCase();
      if (lower.includes('instructor') || lower.includes('مدرس') || lower.includes('استاد')) {
        role = 'instructor';
      }
      const valuePart = cleaned.includes(':') ? cleaned.split(':').slice(1).join(':').trim() : cleaned;
      const emailMatch = cleaned.match(emailRe);
      if (emailMatch && !email) {
        email = emailMatch[0].toLowerCase().slice(0, 180);
        continue;
      }
      const digits = normalizePhone(valuePart || cleaned);
      if (phoneRe.test(digits) && !phone) {
        phone = digits.slice(0, 20);
        continue;
      }
      if (latinRe.test(valuePart || cleaned) && !persianRe.test(valuePart || cleaned) && !englishName) {
        englishName = titleCaseEnglishName(valuePart || cleaned).slice(0, 140);
        continue;
      }
      if (!name) {
        name = (valuePart || cleaned).slice(0, 140);
      } else if (!englishName && latinRe.test(valuePart || cleaned)) {
        englishName = titleCaseEnglishName(valuePart || cleaned).slice(0, 140);
      }
    }

    if (!name && !englishName && !email && !phone) return;

    rows.push({
      rowIndex: idx + 1,
      name: name || englishName || email || phone,
      englishName,
      email,
      phone,
      nationalCode: '',
      role,
      customTitle: '',
      certificateId: '',
      extra: { source: 'telegram_block', rawBlock: block.join(' | ').slice(0, 400) },
    });
  });

  if (!rows.length) {
    throw new Error('هیچ رکورد معتبری در متن تلگرامی شناسایی نشد.');
  }
  return rows;
}

export function matchParticipantsToUsers(
  rows: ParsedParticipantRow[],
  users: any[],
  existingCourseCerts: any[],
  attendanceRows?: any[]
): MatchedParticipant[] {
  const byEmail = new Map<string, any>();
  const byPhone = new Map<string, any>();
  const byNational = new Map<string, any>();
  const byName = new Map<string, any>();

  for (const u of users || []) {
    if (u.email) byEmail.set(String(u.email).trim().toLowerCase(), u);
    if (u.phone) {
      const np = normalizePhone(u.phone);
      if (np) byPhone.set(np, u);
    }
    if (u.nationalCode) {
      const nc = toLatinDigits(String(u.nationalCode)).replace(/\D/g, '');
      if (nc) byNational.set(nc, u);
    }
    if (u.name) byName.set(normalizeName(u.name), u);
    const fullEn = [u.englishFirstName, u.englishLastName].filter(Boolean).join(' ').trim();
    if (fullEn) byName.set(normalizeName(fullEn), u);
  }

  const issuedUserIds = new Set((existingCourseCerts || []).map((c: any) => String(c.userId || '')));
  const issuedEmails = new Set(
    (existingCourseCerts || [])
      .map((c: any) => String(c.recipientEmail || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const attendanceMap = new Map<string, any>((attendanceRows || []).map((r: any) => [String(r.id), r]));

  return rows.map((row) => {
    let matched: any = null;
    let matchedBy: MatchedParticipant['matchedBy'] = null;

    if (row.email && byEmail.has(row.email)) {
      matched = byEmail.get(row.email);
      matchedBy = 'email';
    } else if (row.phone && byPhone.has(row.phone)) {
      matched = byPhone.get(row.phone);
      matchedBy = 'phone';
    } else if (row.nationalCode && byNational.has(row.nationalCode)) {
      matched = byNational.get(row.nationalCode);
      matchedBy = 'nationalCode';
    } else if (row.name && byName.has(normalizeName(row.name))) {
      matched = byName.get(normalizeName(row.name));
      matchedBy = 'name';
    } else if (row.englishName && byName.has(normalizeName(row.englishName))) {
      matched = byName.get(normalizeName(row.englishName));
      matchedBy = 'name';
    }

    const att = matched && attendanceMap.size > 0 ? attendanceMap.get(String(matched.id)) : null;
    const matchedUserEnglishName = matched
      ? [matched.englishFirstName, matched.englishLastName].filter(Boolean).join(' ').trim() || null
      : null;

    return {
      ...row,
      englishName: row.englishName || (matchedUserEnglishName ? titleCaseEnglishName(matchedUserEnglishName) : ''),
      matchedUserId: matched ? String(matched.id) : null,
      matchedUserName: matched ? String(matched.name || '') : null,
      matchedUserEmail: matched ? String(matched.email || '') : null,
      matchedUserPhone: matched ? String(matched.phone || '') : null,
      matchedUserEnglishName,
      matchedBy,
      eligible: att ? att.certificate === 'ELIGIBLE' : null,
      alreadyIssued: matched
        ? issuedUserIds.has(String(matched.id))
        : Boolean(row.email && issuedEmails.has(row.email)),
    };
  });
}

export function generateVerificationCode(existingCodes: Set<string>): string {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 20; attempt++) {
    const token = crypto.randomBytes(4).toString('hex').toUpperCase();
    const code = `BNV-${year}-${token}`;
    if (!existingCodes.has(code.toLowerCase())) {
      existingCodes.add(code.toLowerCase());
      return code;
    }
  }
  return `BNV-${year}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export type CertificateIdFormat = 'bionova_seq' | 'legacy_bnv' | 'custom';

export function deriveCourseCode(courseNameEn?: string, courseId?: string): string {
  const cleanEn = String(courseNameEn || '').replace(/[^A-Za-z0-9\s]/g, ' ').trim();
  if (cleanEn) {
    const stopWords = new Set(['of', 'the', 'and', 'in', 'for', 'to', 'a', 'an', 'on', 'with']);
    const words = cleanEn.split(/\s+/).filter(Boolean);
    const significant = words.filter((w) => !stopWords.has(w.toLowerCase()));
    const chosen = significant.length >= 2 ? significant : words;
    if (chosen.length >= 2) {
      return chosen
        .slice(0, 4)
        .map((w) => w[0].toUpperCase())
        .join('');
    }
    return chosen[0].slice(0, 4).toUpperCase();
  }
  const cleanId = String(courseId || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return cleanId ? cleanId.slice(0, 4) : 'GEN';
}

/**
 * Generates BioNova-Certificate-Gen formatted Certificate IDs (`BN-{YY}-{CODE}-{1001+}` for students,
 * `BN-{YY}-{CODE}-INS-{01+}` for instructors), legacy `BNV-{YYYY}-{HEX8}` codes, or custom patterns.
 */
export function generateFormattedCertificateId(
  existingCodes: Set<string>,
  opts?: {
    format?: CertificateIdFormat;
    pattern?: string;
    courseCode?: string;
    courseNameEn?: string;
    courseId?: string;
    role?: 'student' | 'instructor';
    preferredId?: string;
    year?: number;
    startSeq?: number;
  }
): string {
  const preferred = String(opts?.preferredId || '').trim();
  if (preferred && !existingCodes.has(preferred.toLowerCase())) {
    existingCodes.add(preferred.toLowerCase());
    return preferred;
  }

  const format = opts?.format || 'bionova_seq';
  if (format === 'legacy_bnv') {
    return generateVerificationCode(existingCodes);
  }

  const fullYear = opts?.year && opts.year > 1990 ? opts.year : new Date().getFullYear();
  const yy = String(fullYear).slice(-2);
  const code = (opts?.courseCode ? String(opts.courseCode).replace(/[^A-Za-z0-9]/g, '').toUpperCase() : '') ||
    deriveCourseCode(opts?.courseNameEn, opts?.courseId);
  const isInstructor = opts?.role === 'instructor';

  if (format === 'custom' && opts?.pattern) {
    const rawPattern = String(opts.pattern).trim();
    const defaultStart = isInstructor ? 1 : 1001;
    let seq = Number(opts?.startSeq) > 0 ? Number(opts?.startSeq) : defaultStart;
    for (let i = 0; i < 5000; i++) {
      const hex8 = crypto.randomBytes(4).toString('hex').toUpperCase();
      const candidate = rawPattern
        .replaceAll('{YYYY}', String(fullYear))
        .replaceAll('{YY}', yy)
        .replaceAll('{CODE}', code || 'GEN')
        .replaceAll('{ROLE}', isInstructor ? 'INS' : 'STD')
        .replaceAll('{SEQ}', isInstructor ? String(seq).padStart(2, '0') : String(seq))
        .replaceAll('{SEQ4}', String(seq).padStart(4, '0'))
        .replaceAll('{HEX8}', hex8);
      if (candidate && !existingCodes.has(candidate.toLowerCase())) {
        existingCodes.add(candidate.toLowerCase());
        return candidate;
      }
      seq++;
    }
  }

  // Exact BioNova-Certificate-Gen sequential pattern
  let seq = Number(opts?.startSeq) > 0 ? Number(opts?.startSeq) : isInstructor ? 1 : 1001;
  while (seq < 100000) {
    const candidate = isInstructor
      ? `BN-${yy}-${code}-INS-${String(seq).padStart(2, '0')}`
      : `BN-${yy}-${code}-${seq}`;
    if (!existingCodes.has(candidate.toLowerCase())) {
      existingCodes.add(candidate.toLowerCase());
      return candidate;
    }
    seq++;
  }
  return generateVerificationCode(existingCodes);
}

export function resolveCertificateScriptPath(rootDir: string): {
  scriptAbsPath: string;
  scriptRelativePath: string;
  installed: boolean;
} {
  const scriptsBase = path.resolve(rootDir, 'scripts/certificates');
  const configured = (process.env.CERTIFICATE_SCRIPT_PATH || 'scripts/certificates/generate_certificates.py').trim();
  const candidate = path.resolve(rootDir, configured);
  // Strict confinement: script must live inside scripts/certificates/
  const safePath = candidate.startsWith(scriptsBase + path.sep)
    ? candidate
    : path.resolve(scriptsBase, 'generate_certificates.py');
  const rel = path.relative(rootDir, safePath).replace(/\\/g, '/');
  const installed = fs.existsSync(safePath) && fs.statSync(safePath).isFile();
  return { scriptAbsPath: safePath, scriptRelativePath: rel, installed };
}

function getPythonBinary(): string {
  const raw = (process.env.CERTIFICATE_PYTHON_BIN || 'python3').trim();
  // Allow only clean binary names or safe absolute paths without shell metacharacters
  if (/^[a-zA-Z0-9_./-]+$/.test(raw)) return raw;
  return 'python3';
}

let cachedPlaywrightCheck: { bin: string; available: boolean; at: number } | null = null;

function isPythonAvailable(bin: string): boolean {
  try {
    execFileSync(bin, ['--version'], { shell: false, stdio: 'ignore', timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

function isPlaywrightAvailable(bin: string): boolean {
  const now = Date.now();
  if (cachedPlaywrightCheck && cachedPlaywrightCheck.bin === bin && now - cachedPlaywrightCheck.at < 60_000) {
    return cachedPlaywrightCheck.available;
  }
  let available = false;
  try {
    execFileSync(bin, ['-c', 'import playwright.sync_api'], { shell: false, stdio: 'ignore', timeout: 5000 });
    available = true;
  } catch {
    available = false;
  }
  cachedPlaywrightCheck = { bin, available, at: now };
  return available;
}

function areTemplatesAvailable(rootDir: string): boolean {
  const base = path.resolve(rootDir, 'scripts/certificates');
  const required = [
    path.join(base, 'templates/completion.html'),
    path.join(base, 'templates/completion_constellation.html'),
    path.join(base, 'templates/teaching.html'),
    path.join(base, 'signature.png'),
  ];
  return required.every((p) => fs.existsSync(p) && fs.statSync(p).isFile());
}

export function getCertificateStorageStats(rootDir: string, db: any) {
  const certs: any[] = Array.isArray(db?.certificates) ? db.certificates : [];
  const uploadsDir = path.resolve(rootDir, 'public/uploads');
  const seenFiles = new Set<string>();
  let totalBytes = 0;
  let withPdfCount = 0;
  let olderThan30DaysCount = 0;
  const thirtyDaysAgo = Date.now() - 30 * 86400000;

  for (const cert of certs) {
    const issuedMs = Date.parse(cert.issuedAt || '');
    if (Number.isFinite(issuedMs) && issuedMs <= thirtyDaysAgo) {
      olderThan30DaysCount++;
    }
    let hasAnyPdf = false;
    for (const urlField of [cert.fileUrl, cert.printFileUrl]) {
      const url = typeof urlField === 'string' ? urlField : '';
      if (url && url.startsWith('/uploads/')) {
        const resolved = path.resolve(rootDir, 'public', '.' + url);
        if (resolved.startsWith(uploadsDir + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          hasAnyPdf = true;
          if (!seenFiles.has(resolved)) {
            seenFiles.add(resolved);
            totalBytes += fs.statSync(resolved).size;
          }
        }
      }
    }
    if (hasAnyPdf) withPdfCount++;
  }

  return {
    certificatesCount: certs.length,
    withPdfCount,
    olderThan30DaysCount,
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  };
}

export function getCertificateEngineStatus(rootDir: string, db: any): CertificateEngineStatus {
  const { scriptRelativePath, installed } = resolveCertificateScriptPath(rootDir);
  const pythonBinary = getPythonBinary();
  const pythonAvailable = isPythonAvailable(pythonBinary);
  const playwrightAvailable = pythonAvailable ? isPlaywrightAvailable(pythonBinary) : false;
  const templatesAvailable = areTemplatesAvailable(rootDir);
  const verifyBaseUrl = (process.env.CERTIFICATE_VERIFY_BASE_URL || 'https://bionovaac.ir/verify-certificate').replace(/\/+$/, '');
  const storage = getCertificateStorageStats(rootDir, db);

  return {
    installed,
    mode: installed && pythonAvailable && playwrightAvailable && templatesAvailable ? 'python_active' : 'slot_ready',
    scriptRelativePath,
    pythonBinary,
    pythonAvailable,
    playwrightAvailable,
    templatesAvailable,
    verifyBaseUrl,
    storage,
  };
}

export type CertificateVariantMode = 'online_only' | 'print_only' | 'both';

export interface PythonBatchManifest {
  jobId: string;
  courseId: string;
  courseTitle: string;
  courseNameEn?: string;
  issueDateText?: string;
  title: string;
  docType: 'certificate' | 'transcript';
  issuedBy: string;
  issuedAt: string;
  verifyBaseUrl: string;
  outputDir: string;
  outputMode?: CertificateVariantMode;
  sourceExcelPath?: string;
  customization?: CertificateCustomization;
  recipients: Array<{
    rowIndex: number;
    participantId?: string;
    userId: string;
    name: string;
    englishName?: string;
    email: string;
    phone: string;
    nationalCode: string;
    role?: 'student' | 'instructor';
    certificateNo?: string;
    verificationCode: string;
    verifyUrl: string;
    outputFileName: string;
    printOutputFileName?: string;
    skipOnline?: boolean;
    issueDateText?: string;
    courseNameEn?: string;
    extraMetaLine?: string;
    renderedHtmlPath?: string;
    printHtmlPath?: string;
    customization?: CertificateCustomization;
    extra: Record<string, string>;
  }>;
}

export interface PythonGeneratedFile {
  fileUrl: string;
  fileName: string;
  fileSize: string;
  fileBytes: number;
}

function verifyGeneratedPdfInUploads(
  uploadsDir: string,
  uploadsReal: string,
  candidateFileName: string | undefined | null
): PythonGeneratedFile | null {
  if (!candidateFileName) return null;
  const baseName = path.basename(String(candidateFileName));
  if (!baseName.toLowerCase().endsWith('.pdf')) return null;
  const candidatePath = path.resolve(uploadsDir, baseName);
  if (!candidatePath.startsWith(uploadsDir + path.sep)) return null;
  if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) return null;
  if (!fs.realpathSync(candidatePath).startsWith(uploadsReal + path.sep)) return null;

  const head = Buffer.alloc(5);
  const fd = fs.openSync(candidatePath, 'r');
  try {
    fs.readSync(fd, head, 0, 5, 0);
  } finally {
    fs.closeSync(fd);
  }
  if (head.toString('ascii') !== '%PDF-') return null;

  const bytes = fs.statSync(candidatePath).size;
  const sizeLabel =
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return {
    fileUrl: `/uploads/${baseName}`,
    fileName: baseName,
    fileSize: sizeLabel,
    fileBytes: bytes,
  };
}

/**
 * Renders HTML certificates with full customization (plus optional QR codes & Printable blank-stamp variants)
 * and executes the Python/Playwright certificate generator module using safe execFileSync with shell: false.
 */
export async function invokePythonCertificateModule(
  rootDir: string,
  manifest: PythonBatchManifest,
  sourceSheet?: { fileName: string; bytes: Buffer }
): Promise<{
  executed: boolean;
  outputs: Record<string, PythonGeneratedFile>;
  printOutputs: Record<string, PythonGeneratedFile>;
  errors?: Array<{ index?: number; name?: string; error: string }>;
  note?: string;
}> {
  const { scriptAbsPath, installed } = resolveCertificateScriptPath(rootDir);
  const pythonBin = getPythonBinary();

  if (!installed) {
    return {
      executed: false,
      outputs: {},
      printOutputs: {},
      note: 'ماژول پایتون هنوز بارگذاری نشده است؛ رکوردها، کدهای استعلام و اعلان کاربران ثبت شد و پس از قرار دادن اسکریپت، تولید خودکار PDF فعال می‌شود.',
    };
  }
  if (!isPythonAvailable(pythonBin)) {
    throw new Error(`مفسر پایتون (${pythonBin}) روی سرور یافت نشد.`);
  }

  const uploadsDir = path.resolve(rootDir, 'public/uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const jobDir = path.resolve(rootDir, 'data/cert-jobs', manifest.jobId);
  const htmlDir = path.join(jobDir, 'html');
  fs.mkdirSync(htmlDir, { recursive: true });

  const outputMode: CertificateVariantMode =
    manifest.outputMode && ['online_only', 'print_only', 'both'].includes(manifest.outputMode)
      ? manifest.outputMode
      : 'both';
  const wantsOnline = outputMode === 'online_only' || outputMode === 'both';
  const wantsPrint = outputMode === 'print_only' || outputMode === 'both';

  try {
    let sourceExcelPath: string | undefined;
    if (sourceSheet) {
      const ext = path.extname(sourceSheet.fileName).toLowerCase() === '.csv' ? '.csv' : '.xlsx';
      sourceExcelPath = path.join(jobDir, `participants${ext}`);
      fs.writeFileSync(sourceExcelPath, sourceSheet.bytes, { mode: 0o600 });
    }

    const preparedRecipients = [];
    for (let idx = 0; idx < manifest.recipients.length; idx++) {
      const r = manifest.recipients[idx];
      const itemCustom: CertificateCustomization = {
        ...(manifest.customization || {}),
        ...(r.customization || {}),
        templateStyle:
          r.customization?.templateStyle ||
          manifest.customization?.templateStyle ||
          (r.role === 'instructor' ? 'instructor' : 'completion'),
      };

      let qrDataUrl: string | undefined;
      if (itemCustom.showQrCode && r.verifyUrl) {
        qrDataUrl = await QRCode.toDataURL(r.verifyUrl, {
          margin: 1,
          width: 148,
          color: { dark: '#0a1628', light: '#fffcf5' },
        });
      }

      const recipientNameEn =
        titleCaseEnglishName(r.englishName || r.name || 'Participant') || r.name || 'Participant';
      const certNo = r.certificateNo || r.verificationCode;
      const baseRenderArgs = {
        recipientNameEn,
        courseNameEn: r.courseNameEn || manifest.courseNameEn || manifest.courseTitle,
        certificateNo: certNo,
        issueDateText: r.issueDateText || manifest.issueDateText || formatEnglishIssueDate(manifest.issuedAt),
        verifyUrl: r.verifyUrl,
        qrDataUrl,
        role: r.role || ('student' as const),
        extraMetaLine: r.extraMetaLine,
        customization: itemCustom,
      };

      let renderedHtmlPath: string | undefined;
      if (wantsOnline) {
        const htmlContent = renderCertificateHtml(rootDir, {
          ...baseRenderArgs,
          isPrintableEdition: false,
        });
        renderedHtmlPath = path.join(htmlDir, `cert_${idx + 1}.html`);
        fs.writeFileSync(renderedHtmlPath, htmlContent, { encoding: 'utf8', mode: 0o600 });
      }

      let printHtmlPath: string | undefined;
      const printOutName =
        r.printOutputFileName ||
        `${path.basename(r.outputFileName, '.pdf')}_PRINT.pdf`;
      if (wantsPrint) {
        const printHtml = renderCertificateHtml(rootDir, {
          ...baseRenderArgs,
          isPrintableEdition: true,
        });
        printHtmlPath = path.join(htmlDir, `cert_${idx + 1}_print.html`);
        fs.writeFileSync(printHtmlPath, printHtml, { encoding: 'utf8', mode: 0o600 });
      }

      preparedRecipients.push({
        ...r,
        certificateNo: certNo,
        englishName: recipientNameEn,
        skipOnline: !wantsOnline,
        renderedHtmlPath,
        printHtmlPath,
        printOutputFileName: printOutName,
      });
    }

    const fullManifest: PythonBatchManifest = {
      ...manifest,
      outputDir: uploadsDir,
      outputMode,
      sourceExcelPath,
      recipients: preparedRecipients,
    };
    const manifestPath = path.join(jobDir, 'manifest.json');
    const resultPath = path.join(jobDir, 'result.json');
    fs.writeFileSync(manifestPath, JSON.stringify(fullManifest, null, 2), { mode: 0o600 });

    const stdout = execFileSync(
      pythonBin,
      [scriptAbsPath, '--manifest', manifestPath, '--output-dir', uploadsDir, '--result', resultPath],
      {
        cwd: rootDir,
        shell: false,
        timeout: Math.max(120_000, preparedRecipients.length * 6000),
        maxBuffer: 20 * 1024 * 1024,
        encoding: 'utf8',
      }
    );

    let parsedResult: Record<string, any> = {};
    if (fs.existsSync(resultPath)) {
      parsedResult = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
    } else if (stdout && stdout.trim().startsWith('{')) {
      parsedResult = JSON.parse(stdout.trim());
    }

    const generatedList: any[] = Array.isArray(parsedResult?.generated) ? parsedResult.generated : [];
    const byCode = new Map<string, any>();
    for (const g of generatedList) {
      if (g?.verificationCode) byCode.set(String(g.verificationCode), g);
      if (g?.certificateNo) byCode.set(String(g.certificateNo), g);
    }

    const outputs: Record<string, PythonGeneratedFile> = {};
    const printOutputs: Record<string, PythonGeneratedFile> = {};
    const uploadsReal = fs.realpathSync(uploadsDir);

    for (const r of preparedRecipients) {
      const reported = byCode.get(r.verificationCode) || byCode.get(r.certificateNo) || parsedResult?.[r.verificationCode];
      if (wantsOnline) {
        const verifiedOnline = verifyGeneratedPdfInUploads(
          uploadsDir,
          uploadsReal,
          reported?.fileName || r.outputFileName
        );
        if (verifiedOnline) outputs[r.verificationCode] = verifiedOnline;
      }
      if (wantsPrint) {
        const verifiedPrint = verifyGeneratedPdfInUploads(
          uploadsDir,
          uploadsReal,
          reported?.printFileName || r.printOutputFileName
        );
        if (verifiedPrint) printOutputs[r.verificationCode] = verifiedPrint;
      }
    }

    const errors = Array.isArray(parsedResult?.errors) ? parsedResult.errors : undefined;
    return { executed: true, outputs, printOutputs, ...(errors?.length ? { errors } : {}) };
  } finally {
    // Clean up temporary job manifest, rendered HTMLs & uploaded excel sheet to save disk space
    fs.rmSync(jobDir, { recursive: true, force: true });
  }
}

/**
 * Merges multiple confined `/uploads/*.pdf` files (typically Printable In-Person Editions)
 * into one single temporary Print-Pack PDF using Python `pypdf`.
 */
export function mergeCertificatePdfs(rootDir: string, fileUrls: string[]): Buffer {
  const { scriptAbsPath, installed } = resolveCertificateScriptPath(rootDir);
  const pythonBin = getPythonBinary();
  if (!installed || !isPythonAvailable(pythonBin)) {
    throw new Error('موتور پایتون گواهی‌نامه در دسترس نیست.');
  }
  const uploadsDir = path.resolve(rootDir, 'public/uploads');
  const uploadsReal = fs.existsSync(uploadsDir) ? fs.realpathSync(uploadsDir) : uploadsDir;
  const resolvedFiles: string[] = [];
  for (const url of fileUrls) {
    if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) continue;
    const candidate = path.resolve(rootDir, 'public', '.' + url);
    if (
      candidate.startsWith(uploadsDir + path.sep) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile() &&
      fs.realpathSync(candidate).startsWith(uploadsReal + path.sep)
    ) {
      resolvedFiles.push(candidate);
    }
  }
  if (!resolvedFiles.length) {
    throw new Error('هیچ فایل PDF قابل چاپی برای ادغام یافت نشد.');
  }

  const jobDir = path.resolve(rootDir, 'data/cert-jobs', `merge-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`);
  fs.mkdirSync(jobDir, { recursive: true });
  try {
    const mergeManifestPath = path.join(jobDir, 'merge.json');
    const outPdfPath = path.join(jobDir, 'print-pack.pdf');
    fs.writeFileSync(mergeManifestPath, JSON.stringify({ files: resolvedFiles }, null, 2), { mode: 0o600 });
    execFileSync(pythonBin, [scriptAbsPath, '--merge-manifest', mergeManifestPath, '--merge-output', outPdfPath], {
      cwd: rootDir,
      shell: false,
      timeout: 60_000,
    });
    return fs.readFileSync(outPdfPath);
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true });
  }
}

/**
 * Safely deletes a certificate PDF from public/uploads/ if it is confined inside public/uploads/
 * and not referenced by any remaining record in the database.
 */
export function safeUnlinkCertificateFile(
  rootDir: string,
  fileUrl: string | undefined,
  referencedUrls: Set<string>
): { deleted: boolean; bytesFreed: number } {
  if (!fileUrl || typeof fileUrl !== 'string' || !fileUrl.startsWith('/uploads/')) {
    return { deleted: false, bytesFreed: 0 };
  }
  if (referencedUrls.has(fileUrl)) {
    return { deleted: false, bytesFreed: 0 };
  }
  const uploadsDir = path.resolve(rootDir, 'public/uploads');
  if (!fs.existsSync(uploadsDir)) return { deleted: false, bytesFreed: 0 };
  const resolved = path.resolve(rootDir, 'public', '.' + fileUrl);
  if (!resolved.startsWith(uploadsDir + path.sep)) {
    return { deleted: false, bytesFreed: 0 };
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return { deleted: false, bytesFreed: 0 };
  }
  const realUploads = fs.realpathSync(uploadsDir);
  const realTarget = fs.realpathSync(resolved);
  if (!realTarget.startsWith(realUploads + path.sep)) {
    return { deleted: false, bytesFreed: 0 };
  }
  const size = fs.statSync(realTarget).size;
  fs.unlinkSync(realTarget);
  return { deleted: true, bytesFreed: size };
}

export function collectReferencedUploadUrls(db: any, excludeCertIds: Set<string>): Set<string> {
  const refs = new Set<string>();
  const scan = (node: any) => {
    if (!node) return;
    if (typeof node === 'string') {
      if (node.startsWith('/uploads/')) refs.add(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) scan(item);
      return;
    }
    if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === 'certificates' && Array.isArray(v)) {
          for (const cert of v) {
            if (!excludeCertIds.has(String(cert?.id || ''))) {
              if (typeof cert?.fileUrl === 'string' && cert.fileUrl.startsWith('/uploads/')) {
                refs.add(cert.fileUrl);
              }
              if (typeof cert?.printFileUrl === 'string' && cert.printFileUrl.startsWith('/uploads/')) {
                refs.add(cert.printFileUrl);
              }
            }
          }
        } else {
          scan(v);
        }
      }
    }
  };
  scan(db);
  return refs;
}
