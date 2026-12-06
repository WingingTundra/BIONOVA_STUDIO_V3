import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  renderCertificateHtml,
  formatEnglishIssueDate,
  titleCaseEnglishName,
} from '../backend/certificateRenderer.ts';
import {
  parseParticipantSpreadsheet,
  parseTelegramParticipantText,
  matchParticipantsToUsers,
  generateVerificationCode,
  generateFormattedCertificateId,
  deriveCourseCode,
  getCertificateEngineStatus,
  invokePythonCertificateModule,
  mergeCertificatePdfs,
  safeUnlinkCertificateFile,
} from '../backend/certificateEngine.ts';
import { sendCustomEmail } from '../backend/authV5.ts';
import {
  buildCertificateEmailContent,
  dispatchCertificateNotifications,
} from '../backend/certificateNotifications.ts';
import {
  computeCertificateExpiresAt,
  getCertificateStorageBreakdown,
  executeCertificatePurge,
  executeCertificateRetentionSweep,
  createCertificateRetentionWorker,
} from '../backend/certificateRetention.ts';

const REPO_ROOT = process.cwd();

function makeTempProjectRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bionova-cert-v6-'));
  fs.mkdirSync(path.join(dir, 'public', 'uploads'), { recursive: true });
  fs.symlinkSync(path.join(REPO_ROOT, 'scripts'), path.join(dir, 'scripts'), 'dir');
  return dir;
}

test('renderCertificateHtml supports completion, constellation, instructor, custom colors, QR & signature toggles', () => {
  const completionHtml = renderCertificateHtml(REPO_ROOT, {
    recipientNameEn: 'Mobina Alizade',
    courseNameEn: 'Absolute Zero of Research',
    certificateNo: 'BN-26-AZR-1001',
    issueDateText: 'December 03, 2026',
    role: 'student',
    customization: { templateStyle: 'completion', themePreset: 'classic_navy_gold' },
  });
  assert.ok(completionHtml.includes('CERTIFICATE'));
  assert.ok(completionHtml.includes('OF COMPLETION'));
  assert.ok(completionHtml.includes('<span class="cap">M</span>obina <span class="cap">A</span>lizade'));
  assert.ok(completionHtml.includes('BN-26-AZR-1001'));
  assert.ok(completionHtml.includes('data:image/png;base64,'));
  assert.ok(!completionHtml.includes('<g id="cl">'));

  const constellationQrHtml = renderCertificateHtml(REPO_ROOT, {
    recipientNameEn: 'Mohammadali Khodabandeloo',
    courseNameEn: 'Computational Genomics',
    certificateNo: 'BN-26-CG-1002',
    qrDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
    customization: {
      templateStyle: 'completion_constellation',
      themePreset: 'emerald_gold',
      showQrCode: true,
      qrPosition: 'top_right',
      showWatermark: false,
    },
  });
  assert.ok(constellationQrHtml.includes('<g id="cl">'));
  assert.ok(constellationQrHtml.includes('#08251d'));
  assert.ok(constellationQrHtml.includes('bn-qr-top_right'));
  assert.ok(constellationQrHtml.includes('.watermark { display: none !important; }'));

  const instructorHtml = renderCertificateHtml(REPO_ROOT, {
    recipientNameEn: 'Dr. Parsa Vafaei',
    courseNameEn: 'Absolute Zero of Research',
    certificateNo: 'BN-26-AZR-INS-01',
    role: 'instructor',
    customization: { templateStyle: 'instructor' },
  });
  assert.ok(instructorHtml.includes('OF APPRECIATION'));
  assert.ok(instructorHtml.includes('<b>Instructor</b>'));
  assert.ok(instructorHtml.includes('BN-26-AZR-INS-01'));
  assert.equal(titleCaseEnglishName('sARA   moHAMMADI'), 'Sara Mohammadi');
  assert.ok(formatEnglishIssueDate('2026-12-03T00:00:00Z').includes('2026'));
});

test('spreadsheet English/role detection, 4-line Telegram parser, user matching & BioNova-Certificate-Gen ID sequences', () => {
  const csv = Buffer.from(
    '\uFEFFنام و نام خانوادگی,نام کامل به انگلیسی (برای درج روی گواهینامه),ایمیل,موبایل,Role\n' +
      'سارا محمدی,sara mohammadi,sara@example.com,09121112233,student\n' +
      'دکتر پارسا وفایی,Dr. Parsa Vafaei,parsa@example.com,09123334455,instructor\n' +
      'حساب ثبت‌شده سایت,,member@example.com,09129998877,student',
    'utf8'
  );
  const parsedCsv = parseParticipantSpreadsheet('responses.csv', csv);
  assert.equal(parsedCsv.rows.length, 3);
  assert.equal(parsedCsv.rows[0].englishName, 'Sara Mohammadi');
  assert.equal(parsedCsv.rows[0].role, 'student');
  assert.equal(parsedCsv.rows[1].englishName, 'Dr. Parsa Vafaei');
  assert.equal(parsedCsv.rows[1].role, 'instructor');

  const tgText = [
    'مبینا علیزاده',
    'Mobina Alizade',
    '+989121234567',
    'mobina@example.com',
    '',
    'دکتر آرش آماده',
    'Dr. Arash Amadeh',
    '09120001122',
    'arash@example.com',
  ].join('\n');
  const tgRows = parseTelegramParticipantText(tgText, 'student');
  assert.equal(tgRows.length, 2);
  assert.equal(tgRows[0].name, 'مبینا علیزاده');
  assert.equal(tgRows[0].englishName, 'Mobina Alizade');
  assert.equal(tgRows[0].phone, '09121234567');
  assert.equal(tgRows[0].email, 'mobina@example.com');

  const matched = matchParticipantsToUsers(
    parsedCsv.rows,
    [
      { id: 'u-sarah', name: 'سارا محمدی', email: 'sara@example.com', phone: '09121112233' },
      {
        id: 'u-mem',
        name: 'حساب ثبت‌شده سایت',
        englishFirstName: 'Reza',
        englishLastName: 'Karimi',
        email: 'member@example.com',
        phone: '09129998877',
      },
    ],
    []
  );
  assert.equal(matched[0].matchedUserId, 'u-sarah');
  assert.equal(matched[1].matchedUserId, null); // Unmatched external instructor remains issuable
  assert.equal(matched[2].englishName, 'Reza Karimi');

  const codes = new Set<string>();
  const legacy = generateVerificationCode(codes);
  assert.match(legacy, /^BNV-\d{4}-[A-F0-9]{8}$/);

  const code = deriveCourseCode('Absolute Zero of Research', 'ev-1');
  assert.equal(code, 'AZR');

  const s1 = generateFormattedCertificateId(codes, { format: 'bionova_seq', courseCode: code, role: 'student', year: 2026 });
  const s2 = generateFormattedCertificateId(codes, { format: 'bionova_seq', courseCode: code, role: 'student', year: 2026 });
  const i1 = generateFormattedCertificateId(codes, { format: 'bionova_seq', courseCode: code, role: 'instructor', year: 2026 });
  const c1 = generateFormattedCertificateId(codes, { format: 'custom', pattern: 'BIO-{YYYY}-{CODE}-{SEQ4}', courseCode: code, year: 2026 });
  assert.equal(s1, 'BN-26-AZR-1001');
  assert.equal(s2, 'BN-26-AZR-1002');
  assert.equal(i1, 'BN-26-AZR-INS-01');
  assert.equal(c1, 'BIO-2026-AZR-1001');
});

test('Playwright Python certificate generator renders real single-page PDFs with Gmail/API notification attachment', async () => {
  const rootDir = makeTempProjectRoot();
  try {
    const engineStatus = getCertificateEngineStatus(rootDir, { certificates: [] });
    assert.equal(engineStatus.installed, true);
    assert.equal(engineStatus.templatesAvailable, true);
    assert.equal(engineStatus.mode, 'python_active');

    const engineRun = await invokePythonCertificateModule(rootDir, {
      jobId: 'test-job-1',
      courseId: 'ev-azr',
      courseTitle: 'صفر مطلق پژوهش',
      courseNameEn: 'Absolute Zero of Research',
      issueDateText: 'December 03, 2026',
      title: 'گواهی رسمی کارگاه',
      docType: 'certificate',
      issuedBy: 'Arash Amadeh Taheri',
      issuedAt: '2026-12-03T10:00:00.000Z',
      verifyBaseUrl: 'https://bionovaac.ir/verify-certificate',
      outputDir: path.join(rootDir, 'public', 'uploads'),
      customization: { templateStyle: 'completion', showQrCode: true },
      recipients: [
        {
          rowIndex: 2,
          userId: 'u1',
          name: 'مبینا علیزاده',
          englishName: 'Mobina Alizade',
          email: 'mobina@example.com',
          phone: '09121112233',
          nationalCode: '',
          role: 'student',
          certificateNo: 'BN-26-AZR-1001',
          verificationCode: 'BN-26-AZR-1001',
          verifyUrl: 'https://bionovaac.ir/verify-certificate/BN-26-AZR-1001',
          outputFileName: 'Mobina_Alizade_BN-26-AZR-1001.pdf',
          extra: {},
        },
        {
          rowIndex: 3,
          userId: '',
          name: 'دکتر پارسا وفایی',
          englishName: 'Dr. Parsa Vafaei',
          email: 'parsa@example.com',
          phone: '09123334455',
          nationalCode: '',
          role: 'instructor',
          certificateNo: 'BN-26-AZR-INS-01',
          verificationCode: 'BN-26-AZR-INS-01',
          verifyUrl: 'https://bionovaac.ir/verify-certificate/BN-26-AZR-INS-01',
          outputFileName: 'Parsa_Vafaei_BN-26-AZR-INS-01.pdf',
          customization: { templateStyle: 'instructor', showQrCode: false },
          extra: {},
        },
      ],
    });

    assert.equal(engineRun.executed, true);
    const stdOut = engineRun.outputs['BN-26-AZR-1001'];
    const insOut = engineRun.outputs['BN-26-AZR-INS-01'];
    assert.ok(stdOut && stdOut.fileUrl.startsWith('/uploads/'));
    assert.ok(insOut && insOut.fileUrl.startsWith('/uploads/'));
    assert.ok(stdOut.fileBytes > 100_000);
    const stdPdfAbs = path.join(rootDir, 'public', stdOut.fileUrl);
    assert.equal(fs.readFileSync(stdPdfAbs).subarray(0, 5).toString('ascii'), '%PDF-');

    // Verify sendCustomEmail attachments support across BOTH Gmail SMTP mock & API fetcher mock
    const smtpCaptured: Array<{ transportOpts: any; mailOpts: any }> = [];
    const certRecord1 = {
      id: 'c1',
      courseId: 'ev-azr',
      courseTitle: 'صفر مطلق پژوهش',
      courseNameEn: 'Absolute Zero of Research',
      certificateNo: 'BN-26-AZR-1001',
      verificationCode: 'BN-26-AZR-1001',
      userId: 'u1',
      recipientName: 'مبینا علیزاده',
      englishName: 'Mobina Alizade',
      recipientEmail: 'mobina@example.com',
      fileUrl: stdOut.fileUrl,
      title: 'گواهی کارگاه',
      downloadToken: 'tok_cert_demo_1',
      role: 'student',
      issuedAt: '2026-12-03T10:00:00.000Z',
    };
    const certRecord2 = {
      id: 'c2',
      courseId: 'ev-azr',
      courseTitle: 'صفر مطلق پژوهش',
      courseNameEn: 'Absolute Zero of Research',
      certificateNo: 'BN-26-AZR-INS-01',
      verificationCode: 'BN-26-AZR-INS-01',
      userId: null,
      recipientName: 'دکتر پارسا وفایی',
      englishName: 'Dr. Parsa Vafaei',
      recipientEmail: 'parsa@example.com',
      fileUrl: insOut.fileUrl,
      title: 'گواهی مدرس',
      downloadToken: 'tok_cert_demo_2',
      role: 'instructor',
      issuedAt: '2026-12-03T10:00:00.000Z',
    };

    const db: any = {
      users: [{ id: 'u1', name: 'مبینا علیزاده', email: 'mobina@example.com' }],
      courses: [{ id: 'ev-azr', title: 'صفر مطلق پژوهش' }],
      certificates: [certRecord1, certRecord2],
      notifications: [],
      sentEmails: [],
      dispatchedMessages: [],
      integrations: {},
    };

    const notifyRes = await dispatchCertificateNotifications({
      rootDir,
      db,
      certificates: [certRecord1, certRecord2],
      options: {
        sendInApp: true,
        sendEmail: true,
        attachPdf: true,
        offlineResourceUrl: 'https://bionovaac.ir/events/ev-azr/offline',
      },
      actorName: 'Admin',
      publicOrigin: 'https://bionovaac.ir',
      env: {
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PORT: '465',
        SMTP_SECURE: 'true',
        SMTP_USER: 'bionova@gmail.com',
        SMTP_PASSWORD: 'app-password-demo',
        EMAIL_FROM: 'BioNOVA <bionova@gmail.com>',
      },
      smtpSendMail: async (transportOpts, mailOpts) => {
        smtpCaptured.push({ transportOpts, mailOpts });
        return { messageId: '<msg@gmail.com>' };
      },
    });

    assert.equal(notifyRes.inAppSentCount, 1); // only u1 has website account
    assert.equal(notifyRes.emailSentCount, 2); // BOTH student + external instructor received Gmail email!
    assert.equal(notifyRes.emailFailedCount, 0);
    assert.equal(smtpCaptured.length, 2);
    assert.equal(smtpCaptured[0].transportOpts.host, 'smtp.gmail.com');
    assert.equal(smtpCaptured[0].transportOpts.port, 465);
    assert.equal(smtpCaptured[0].mailOpts.attachments.length, 1);
    assert.ok(smtpCaptured[0].mailOpts.text.includes('https://bionovaac.ir/events/ev-azr/offline'));
    assert.ok(smtpCaptured[0].mailOpts.text.includes('tok_cert_demo_1'));
    assert.equal((certRecord1 as any).emailSent, true);
    assert.equal((certRecord2 as any).emailSent, true);
    assert.equal(db.notifications.length, 1);
    assert.equal(db.sentEmails.length, 2);
    assert.equal(db.dispatchedMessages.length, 2);

    // Verify API email transport also encodes base64 PDF attachment cleanly
    let apiPayload: any = null;
    await sendCustomEmail(
      {
        to: 'mobina@example.com',
        subject: 'Cert Ready',
        text: 'Attached',
        html: '<p>Attached</p>',
        attachments: [{ filename: 'cert.pdf', path: stdPdfAbs }],
      },
      {
        EMAIL_API_URL: 'https://api.resend.com/emails',
        EMAIL_API_KEY: 're_test_123',
        EMAIL_FROM: 'BioNOVA <noreply@bionovaac.ir>',
      },
      (async (_url: any, init: any) => {
        apiPayload = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: 'res_1' }), { status: 200 });
      }) as any
    );
    assert.equal(apiPayload.attachments.length, 1);
    assert.equal(apiPayload.attachments[0].filename, 'cert.pdf');
    assert.ok(Buffer.from(apiPayload.attachments[0].content, 'base64').subarray(0, 5).toString('ascii') === '%PDF-');
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('timed auto-retention worker & manual event + participant-list purge cleanly free space without touching other events', () => {
  const rootDir = makeTempProjectRoot();
  try {
    const makeFakePdf = (name: string) => {
      const p = path.join(rootDir, 'public', 'uploads', name);
      fs.writeFileSync(p, `%PDF-1.4\n${'x'.repeat(2048)}`);
      return `/uploads/${name}`;
    };

    const oldIso = '2026-10-01T00:00:00.000Z';
    const freshIso = new Date().toISOString();

    const db: any = {
      courses: [
        { id: 'ev-1', title: 'رویداد ۱ (منقضی)' },
        { id: 'ev-2', title: 'رویداد ۲ (فعال)' },
      ],
      certificates: [
        {
          id: 'c-old',
          verificationCode: 'BN-26-EV1-1001',
          courseId: 'ev-1',
          courseTitle: 'رویداد ۱',
          batchId: 'b-ev1',
          userId: 'u1',
          fileUrl: makeFakePdf('ev1-1001.pdf'),
          issuedAt: oldIso,
          expiresAt: computeCertificateExpiresAt(oldIso, { enabled: true, afterValue: 7, afterUnit: 'days' }),
        },
        {
          id: 'c-fresh',
          verificationCode: 'BN-26-EV2-1001',
          courseId: 'ev-2',
          courseTitle: 'رویداد ۲',
          batchId: 'b-ev2',
          userId: 'u2',
          fileUrl: makeFakePdf('ev2-1001.pdf'),
          issuedAt: freshIso,
        },
      ],
      certificateBatches: [
        { id: 'b-ev1', courseId: 'ev-1', courseTitle: 'رویداد ۱', participants: [{ name: 'A' }], createdAt: oldIso, totalCount: 1 },
        { id: 'b-ev2', courseId: 'ev-2', courseTitle: 'رویداد ۲', participants: [{ name: 'B' }, { name: 'C' }], createdAt: freshIso, totalCount: 2 },
      ],
      notifications: [
        { id: 'n1', type: 'certificate_issued', certificateId: 'c-old', courseId: 'ev-1' },
        { id: 'n2', type: 'certificate_issued', certificateId: 'c-fresh', courseId: 'ev-2' },
      ],
      eventWaitlist: [
        { id: 'w1', courseId: 'ev-1', email: 'w1@example.com' },
        { id: 'w2', courseId: 'ev-2', email: 'w2@example.com' },
      ],
      certificateSettings: {
        retention: { enabled: true, afterValue: 30, afterUnit: 'days', mode: 'full', purgeParticipantLists: true, purgeNotifications: true },
        eventOverrides: {},
      },
    };

    const breakdownBefore = getCertificateStorageBreakdown(rootDir, db);
    assert.equal(breakdownBefore.events.length, 2);
    assert.ok(breakdownBefore.totalBytes > 4000);

    // 1. Timed auto-retention worker sweep removes ONLY expired ev-1 cert + PDF + batch + notif, keeping ev-2 untouched
    let writes = 0;
    const worker = createCertificateRetentionWorker({
      rootDir,
      readDb: () => db,
      writeDb: () => {
        writes++;
      },
    });
    const sweepRes = worker.runOnce(Date.parse('2026-11-01T00:00:00.000Z'));
    assert.ok(sweepRes && sweepRes.changed);
    assert.equal(sweepRes!.removedCount, 1);
    assert.equal(sweepRes!.filesDeletedCount, 1);
    assert.equal(sweepRes!.batchesRemovedCount, 1);
    assert.equal(sweepRes!.notificationsRemovedCount, 1);
    assert.equal(writes, 1);
    assert.equal(db.certificates.length, 1);
    assert.equal(db.certificates[0].id, 'c-fresh');
    assert.equal(db.certificateBatches.length, 1);
    assert.equal(db.certificateBatches[0].id, 'b-ev2');
    assert.equal(fs.existsSync(path.join(rootDir, 'public', 'uploads', 'ev1-1001.pdf')), false);
    assert.equal(fs.existsSync(path.join(rootDir, 'public', 'uploads', 'ev2-1001.pdf')), true);
    worker.stop();

    // 2. Manual dry-run preview & full event cleanup on ev-2 (certificates + participant lists + notifications + waitlist)
    const dry = executeCertificatePurge(rootDir, db, {
      courseId: 'ev-2',
      mode: 'full',
      purgeParticipantLists: true,
      purgeNotifications: true,
      purgeEventWaitlist: true,
      dryRun: true,
    });
    assert.equal(dry.dryRun, true);
    assert.equal(dry.removedCount, 1);
    assert.equal(dry.batchesRemovedCount, 1);
    assert.equal(dry.waitlistRemovedCount, 1);
    // Dry run must NOT mutate DB or delete PDF!
    assert.equal(db.certificates.length, 1);
    assert.equal(fs.existsSync(path.join(rootDir, 'public', 'uploads', 'ev2-1001.pdf')), true);

    const livePurge = executeCertificatePurge(rootDir, db, {
      courseId: 'ev-2',
      mode: 'full',
      purgeParticipantLists: true,
      purgeNotifications: true,
      purgeEventWaitlist: true,
      dryRun: false,
    });
    assert.equal(livePurge.removedCount, 1);
    assert.equal(livePurge.batchesRemovedCount, 1);
    assert.equal(livePurge.notificationsRemovedCount, 1);
    assert.equal(livePurge.waitlistRemovedCount, 1);
    assert.equal(db.certificates.length, 0);
    assert.equal(db.certificateBatches.length, 0);
    assert.equal(db.notifications.length, 0);
    assert.equal(db.eventWaitlist.length, 1); // ev-1 waitlist wasn't touched when purging ev-2
    assert.equal(fs.existsSync(path.join(rootDir, 'public', 'uploads', 'ev2-1001.pdf')), false);

    // Path traversal guard verification
    assert.equal(safeUnlinkCertificateFile(rootDir, '/uploads/../../etc/passwd', new Set()).deleted, false);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('buildCertificateEmailContent constructs verify, token download & offline links cleanly', () => {
  const email = buildCertificateEmailContent(
    {
      id: 'c1',
      certificateNo: 'BN-26-AZR-1005',
      verificationCode: 'BN-26-AZR-1005',
      downloadToken: 'tok_secret_123',
      recipientName: 'سارا محمدی',
      englishName: 'Sara Mohammadi',
      courseTitle: 'دوره پژوهش',
      courseNameEn: 'Absolute Zero of Research',
      fileUrl: '/uploads/test.pdf',
      role: 'student',
      expiresAt: '2026-12-31T00:00:00.000Z',
    },
    {
      templateCfg: {
        subjectTemplate: 'Ready: {courseTitleEn} ({certId})',
        bodyTemplate: 'Hi {recipientNameEn}\nVerify: {verifyUrl}\nDL: {downloadUrl}\n{offlineLine}\n{expiryLine}',
        offlineResourceUrl: 'https://bionovaac.ir/video/1',
        includeOfflineLink: true,
        attachPdf: true,
        sendInAppByDefault: true,
        sendEmailByDefault: true,
      },
      publicOrigin: 'https://bionovaac.ir',
      senderEmail: 'team@gmail.com',
    }
  );
  assert.equal(email.subject, 'Ready: Absolute Zero of Research (BN-26-AZR-1005)');
  assert.ok(email.text.includes('https://bionovaac.ir/verify-certificate/BN-26-AZR-1005'));
  assert.ok(email.text.includes('/api/certificates/download/BN-26-AZR-1005?token=tok_secret_123'));
  assert.ok(email.text.includes('https://bionovaac.ir/video/1'));
  assert.ok(email.html.includes('BN-26-AZR-1005'));
});

test('renderCertificateHtml supports Printable Admin Edition, QR positions & second instructor signature/seal', () => {
  const sampleQrDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  // Online edition with QR beside ledger + dual instructor signer & SVG circular seal
  const dualOnlineHtml = renderCertificateHtml(REPO_ROOT, {
    recipientNameEn: 'Ali Rezaei',
    courseNameEn: 'Clinical Biostatistics',
    certificateNo: 'BN-26-BIO-2001',
    issueDateText: 'December 04, 2026',
    role: 'student',
    qrDataUrl: sampleQrDataUrl,
    isPrintableEdition: false,
    customization: {
      templateStyle: 'completion',
      showQrCode: true,
      qrPosition: 'meta_beside',
      qrLabel: 'SCAN TO VERIFY',
      showSecondSigner: true,
      secondSignerName: 'Dr. Mina Hashemi',
      secondSignerTitle: 'LEAD WORKSHOP INSTRUCTOR',
      showInstructorSeal: true,
      instructorSealText: 'INSTRUCTOR SEAL · DR. HASHEMI',
    },
  });
  assert.ok(dualOnlineHtml.includes('dual-ledger'));
  assert.ok(dualOnlineHtml.includes('footer-dual'));
  assert.ok(dualOnlineHtml.includes('Dr. Mina Hashemi'));
  assert.ok(dualOnlineHtml.includes('INSTRUCTOR SEAL · DR. HASHEMI'));
  assert.ok(dualOnlineHtml.includes('SCAN TO VERIFY'));
  assert.ok(dualOnlineHtml.includes('data:image/png;base64,')); // digital signatures/seals included

  // Top-right QR variant
  const topRightHtml = renderCertificateHtml(REPO_ROOT, {
    recipientNameEn: 'Sara Kiani',
    courseNameEn: 'Genomic Data',
    certificateNo: 'BN-26-GEN-2002',
    issueDateText: 'December 04, 2026',
    role: 'student',
    qrDataUrl: sampleQrDataUrl,
    customization: {
      showQrCode: true,
      qrPosition: 'top_right',
    },
  });
  assert.ok(topRightHtml.includes('bn-qr-top_right'));

  // Printable Admin Edition: strips digital signature/seal images while keeping crisp blank pen rules & titles
  const printableHtml = renderCertificateHtml(REPO_ROOT, {
    recipientNameEn: 'Ali Rezaei',
    courseNameEn: 'Clinical Biostatistics',
    certificateNo: 'BN-26-BIO-2001',
    issueDateText: 'December 04, 2026',
    role: 'student',
    isPrintableEdition: true,
    customization: {
      showSignature: true,
      showSeal: true,
      showSecondSigner: true,
      secondSignerName: 'Dr. Mina Hashemi',
      secondSignerTitle: 'LEAD WORKSHOP INSTRUCTOR',
      showInstructorSeal: true,
      instructorSealText: 'DR. HASHEMI SEAL',
      showPhysicalStampGuide: true,
    },
  });
  assert.ok(!printableHtml.includes('<img class="sig-img"'));
  assert.ok(!printableHtml.includes('class="seal-img"'));
  assert.ok(!printableHtml.includes('DR. HASHEMI SEAL'));
  assert.ok(printableHtml.includes('sig-blank-space'));
  assert.ok(printableHtml.includes('Dr. Mina Hashemi'));
  assert.ok(printableHtml.includes('seal-print-guide'));
  assert.ok(printableHtml.includes('ins-seal-guide'));

  // Guard: empty purge criteria must throw cleanly instead of wiping everything
  assert.throws(() =>
    executeCertificatePurge(REPO_ROOT, { certificates: [] }, { olderThanDays: 0 })
  );
});

test('Dual-mode Playwright generator outputs online + blank print PDFs and merges Print Pack via pypdf', async () => {
  const rootDir = makeTempProjectRoot();
  try {
    const dualRun = await invokePythonCertificateModule(rootDir, {
      jobId: 'job-dual-1',
      courseId: 'ev-bio',
      courseTitle: 'آمار زیستی بالینی',
      courseNameEn: 'Clinical Biostatistics',
      issueDateText: 'December 04, 2026',
      title: 'گواهی کارگاه آمار زیستی',
      docType: 'certificate',
      issuedBy: 'آکادمی بایونوا',
      issuedAt: '2026-12-04T10:00:00.000Z',
      verifyBaseUrl: 'https://bionovaac.ir/verify-certificate',
      outputDir: path.join(rootDir, 'public', 'uploads'),
      outputMode: 'both',
      customization: { showSecondSigner: true, secondSignerName: 'Dr. Mina Hashemi' },
      recipients: [
        {
          rowIndex: 2,
          userId: 'u-bio-1',
          verificationCode: 'BN-26-BIO-101',
          certificateNo: 'BN-26-BIO-101',
          name: 'دانشجو یک',
          englishName: 'Student One',
          email: 's1@example.com',
          phone: '09121112233',
          nationalCode: '',
          role: 'student',
          verifyUrl: 'https://bionovaac.ir/verify-certificate/BN-26-BIO-101',
          outputFileName: 'Student_One_BN-26-BIO-101.pdf',
          printOutputFileName: 'Student_One_BN-26-BIO-101_PRINT.pdf',
          customization: { showSecondSigner: true, secondSignerName: 'Dr. Mina Hashemi' },
          extra: {},
        },
        {
          rowIndex: 3,
          userId: 'u-bio-2',
          verificationCode: 'BN-26-BIO-102',
          certificateNo: 'BN-26-BIO-102',
          name: 'دانشجو دو',
          englishName: 'Student Two',
          email: 's2@example.com',
          phone: '09121112244',
          nationalCode: '',
          role: 'student',
          verifyUrl: 'https://bionovaac.ir/verify-certificate/BN-26-BIO-102',
          outputFileName: 'Student_Two_BN-26-BIO-102.pdf',
          printOutputFileName: 'Student_Two_BN-26-BIO-102_PRINT.pdf',
          customization: { showSecondSigner: true, secondSignerName: 'Dr. Mina Hashemi' },
          extra: {},
        },
      ],
    });
    assert.equal(dualRun.executed, true);
    assert.ok(dualRun.outputs['BN-26-BIO-101']?.fileUrl.endsWith('.pdf'));
    assert.ok(dualRun.printOutputs['BN-26-BIO-101']?.fileUrl.endsWith('_PRINT.pdf'));
    assert.ok(dualRun.printOutputs['BN-26-BIO-102']?.fileUrl.endsWith('_PRINT.pdf'));

    const merged = mergeCertificatePdfs(rootDir, [
      dualRun.printOutputs['BN-26-BIO-101'].fileUrl,
      dualRun.printOutputs['BN-26-BIO-102'].fileUrl,
    ]);
    assert.equal(merged.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(merged.length > 50_000);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});
