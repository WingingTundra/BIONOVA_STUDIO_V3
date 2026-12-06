import {registerStudyV5} from './backend/studyV5.ts'
import {matchesScope} from './backend/accessV5.ts'
import {registerExamsV5} from './backend/examsV5.ts'
import {registerPlansV5} from './backend/plansV5.ts'
import {registerAuthV5,sendCustomEmail,emailTransportConfig} from './backend/authV5.ts'
import {AttendanceStore,registerAttendanceV5} from './backend/attendanceV5.ts'
import {registerOperationsV5} from './backend/operationsV5.ts'
import {canSeeNotification} from './backend/notificationAudience.ts'
import {automaticSmsEnabled,captureNotificationSms,createNotificationSmsWorker,registerAutomaticSms} from './backend/notificationSms.ts'
import {registerTeamCms} from './backend/teamCms.ts'
import {registerSms} from './backend/sms.ts'
import {registerAdminActions} from './backend/adminActions.ts'
import {registerAdminWorkspaceV6,resolveMaintenanceConfig} from './backend/adminWorkspaceV6.ts'
import {ADMIN_SCOPES,canAdmin,adminRequestDenied,adminScopes} from './src/lib/adminPermissions.ts'
import {registerIntegrationsRoutes,resolveEffectiveEmailEnv,isPublicHost} from './backend/integrationsConfig.ts'
import {normalizeBankDetails} from './src/lib/bankDetails.ts'
import {registerLearning} from './backend/learning.ts'
import {validContactMessage} from './backend/contactValidation.ts'
import {retireStudentMessenger} from './backend/retiredMessenger.ts'
import {squareImageError,squareBytesError,podcastDurationError} from './backend/mediaValidation.ts'
import {sealCore,openCore} from './backend/v3Vault.ts';
import {registerReleaseV3} from './backend/releaseV3.ts';
import {registerPlatformV3, syncTaxonomyMemory, buildUnifiedTaxonomy} from './backend/platformV3.ts';
import {registerEventsCenterV5} from './backend/eventsCenterV5.ts';
import {registerServicesCenterV5, ensureServicesCenter, syncServiceRequestFromOrder} from './backend/servicesCenterV5.ts';
import {registerArchivesRoutes, ensureArchives} from './backend/archives.ts';
import {researchCoverError, researchCoverBytesError} from './backend/researchImages.ts';
import {researchEditorialError, withResearchAuthor, researchKeywords, researchKeywordError, keywordKey} from './src/lib/researchEditorial.ts';
import {calculateResearchArticleReadTime, calculateDepartmentResourceReadTime} from './src/lib/readTime.ts';
import {DEFAULT_TAX_RATE_PERCENT, normalizeTaxRatePercent, calculateTaxBreakdown} from './src/lib/tax.ts';
import {OWNER_EMAIL,OFFICIAL_COMPANY_NAME,randomPassword,validEmail,validPassword,requestIp,bootstrapStaff,migrateV2,migrateCompanyIdentity,migrateChatFiles,registerV2Routes} from './backend/productionV2.ts';
import 'dotenv/config';
import { FullBackups } from './backend/backups.ts';
import { saveUpload, dataUrlUpload, localAsset, isSafeExternalHttpsUrl, isLocalOrExternalAsset, validateFileReferences } from './backend/storage.ts';
import { registerPaymentGateway } from './backend/paymentGateway.ts';
import { USER_ROLES } from './backend/roles.ts';
import { questionOrgans, normalizeText } from './src/lib/questionBank.ts';
import { subscriptionPlans, collectionScopes, questionAccess, activateQuestionSubscription, canTransitionSubscriptionStatus, getSubscriptionLifecycleState, SUBSCRIPTION_ORDER_STATUSES, QUESTION_SERVICE_PREFIX } from './backend/questionAccess.ts';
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
  collectReferencedUploadUrls,
  MAX_SHEET_BYTES,
  MAX_BATCH_ROWS,
  type CertificateIdFormat,
  type CertificateVariantMode,
} from './backend/certificateEngine.ts';
import {
  renderCertificateHtml,
  formatEnglishIssueDate,
  titleCaseEnglishName,
  CERTIFICATE_THEMES,
} from './backend/certificateRenderer.ts';
import {
  dispatchCertificateNotifications,
  CERTIFICATE_EMAIL_PRESETS,
} from './backend/certificateNotifications.ts';
import {
  normalizeCertificateSettings,
  normalizeRetentionRule,
  computeCertificateExpiresAt,
  getCertificateStorageBreakdown,
  executeCertificatePurge,
  executeCertificateRetentionSweep,
  createCertificateRetentionWorker,
} from './backend/certificateRetention.ts';
import QRCode from 'qrcode';
import { QuestionStore, QuestionError } from './backend/questionStore.ts';
import { hashPassword, verifyPassword, verifyPasswordConstantTime, digestToken, demoMode, safeUser } from './backend/security.ts';
import { SystemLogger, BoundedRateLimiter, registerSystemLogsRoutes, sanitizeObjectKeys, generateRequestId } from './backend/systemLogger.ts';
import { registerAdminPresence, type AdminPresenceHub } from './backend/adminPresence.ts';
import { clearDemoData } from './backend/demo.ts';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import http from 'http';
import fs from 'fs';
import crypto from 'crypto';
import dns from 'node:dns/promises';
import { isIP } from 'node:net';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
const INITIAL_DEPARTMENT_RESOURCES = [
  {
    id: 'res-nursing-aortic-coarctation',
    slug: 'aortic-coarctation',
    title: 'کوآرکتاسیون آئورت: راهنمای جامع پاتوفیزیولوژی، ارزیابی بالینی و تدابیر پرستاری',
    subtitle: 'بررسی بالینی بر اساس فصول قلب و عروق کتاب برونر و سودارث (Brunner & Suddarth)',
    summary: 'کوآرکتاسیون آئورت (Coarctation of the Aorta) یکی از نقایص مادرزادی شایع قلبی-عروقی است که با تنگی موضعی مجرای آئورت در نزدیکی لیگامان شریانی مشخص می‌گردد. این راهنما پاتوفیزیولوژی، تظاهرات مشخصه (اختلاف فشار خون اندام فوقانی و تحتانی)، اولویت‌های مراقبت پرستاری و تدابیر قبل و بعد از عمل جراحی/آنژیوپلاستی را تبیین می‌نماید.',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'disease_education',
    intendedAudience: 'professional',
    readTimeMinutes: 8,
    primarySource: "Brunner & Suddarth's Textbook of Medical-Surgical Nursing (15th Edition), Chapter: Assessment and Management of Patients with Vascular Disorders and Congenital Heart Anomalies.",
    reviewer: 'شورای علمی بایونوا',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-23T12:00:00.000Z',
    tags: ['پرستاری برونر', 'قلب و عروق', 'کوآرکتاسیون آئورت', 'نقص مادرزادی', 'مراقبت ویژه'],
    authorName: 'دپارتمان آموزش پرستاری بالینی بایونوا',
    sections: [
      {
        id: 'sec-1',
        title: '۱. تعریف و پاتوفیزیولوژی (Definition & Pathophysiology)',
        content: 'کوآرکتاسیون آئورت عبارت است از باریک‌شدگی لومن آئورت، معمولاً در محل اتصال قوس آئورت به آئورت نزولی و بلافاصله پس از جدا شدن شریان ساب‌کلاوین چپ (ناحیه جوکستاداکتال / Juxtaductal).\nاین تنگی مکانیکی سد مقاومتی قابل توجهی در برابر خروج خون از بطن چپ ایجاد می‌کند. در نتیجه، افترلود بطن چپ به شدت افزایش یافته و منجر به هیپرتروفی جبرانی بطن چپ (LVH) می‌گردد.',
        keyPoints: [
          'تنگی لومن در مجاورت لیگامان شریانی (محل داکتوس آرتریوزوس جنینی)',
          'افزایش شدید افترلود بطن چپ و بروز هایپرتروفی هم‌مرکز (Concentric LVH)',
          'ایجاد جریان فرعی کولترال از طریق شریان‌های بین‌دنده‌ای که در رادیوگرافی قفسه سینه علامت مشخصه Rib Notching را ایجاد می‌کند'
        ]
      },
      {
        id: 'sec-2',
        title: '۲. تظاهرات بالینی و ارزیابی تشخیصی (Clinical Manifestations & Assessment)',
        content: 'یافته شاخص بالینی در کوآرکتاسیون آئورت، عدم تقارن نبض‌ها و تفاوت معنادار در فشار خون بین اندام‌های فوقانی و تحتانی است:\n• فشار خون در بازوها به طور قابل توجهی بالاتر از فشار خون در ران‌ها و مچ پا است (اختلاف فشار سیستولیک بیش از ۲۰ میلی‌متر جیوه).\n• نبض‌های فمورال و پدال ضعیف، تاخیری یا کاملاً غیرقابل لمس هستند (Femoral-Radial Delay).',
        keyPoints: [
          'قانون طلایی ارزیابی: اندازه‌گیری فشار خون هر چهار اندام در تمام موارد پرفشاری خون مشکوک در جوانان',
          'علامت تاخیر نبض رادیال-فمورال (Radial-Femoral Delay)',
          'نمای کلاسیک عدد ۳ (Figure-of-3 sign) در گرافی قفسه سینه در محل تنگی آئورت'
        ]
      },
      {
        id: 'sec-3',
        title: '۳. تدابیر و فرایند مراقبت پرستاری برونر (Nursing Interventions & Care Process)',
        content: 'بر اساس اصول پرستاری داخلی-جراحی برونر و سودارث، اهداف مراقبتی شامل کاهش بار کاری قلب، پایش دقیق پرفیوژن محیطی و پیشگیری از عوارض همودینامیک است:\n۱. پایش مداوم همودینامیک: اندازه‌گیری دقیق و سریال فشار خون در هر دو دست و دست‌کم یک پا؛ مقایسه مداوم کیفیت نبض‌های محیطی.\n۲. کنترل درد و استرس: کاهش فعالیت‌های فیزیکی که فشار خون سیستمیک را ناگهانی بالا می‌برند.\n۳. مدیریت دارویی: تجویز دقیق داروهای کاهنده بار قلب از جمله بتا-بلوکرها، مهارکننده‌های ACE و در نوزادان، انفوزیون پروستاگلاندین E1 (آلپروستادیل).\n۴. آماده‌سازی قبل از عمل: بررسی دقیق آزمایش‌های انعقادی، سازگاری خونی و رادیولوژی.',
        keyPoints: [
          'پرهیز از اقدامات استرس‌زا که فشار سیستولیک مرکزی را افزایش می‌دهند',
          'مانیتورینگ دقیق افت فشار بعد از مداخله یا بازگشت فشار خون به سطوح بحرانی',
          'ثبت و گزارش فوری هرگونه علائم ایسکمی اندام‌های تحتانی'
        ]
      },
      {
        id: 'sec-4',
        title: '۴. مراقبت‌های پس از جراحی یا آنژیوپلاستی (Post-Procedural Nursing Care)',
        content: 'مداخلات درمانی شامل رزکسیون جراحی با آناستوموز انتها به انتها، پچ آئورتوپلاستی، یا آنژیوپلاستی با بالون همراه با تعبیه استنت در بزرگسالان است:\n• پایش هیپرتانسیون پارادوکسیکال (Paradoxical Hypertension): پس از اصلاح تنگی، فعال‌سازی رفلکس سمپاتیک و سیستم رنین-آنژیوتنسین ممکن است برای چند روز پرفشاری خون شدید ایجاد کند.\n• بررسی سندرم پس از کوآرکتاسیونکتومی (Post-Coarctectomy Syndrome): درد شکم، تب، لکوسیتوز و تندرنس ناشی از بازگشت ناگهانی جریان خون پرفشار به عروق مزانتریک.\n• پایش نبض‌های پا به صورت ساعتی.',
        keyPoints: [
          'پایش هوشیارانه هایپرتانسیون واکنشی (Paradoxical Hypertension)',
          'بررسی علائم حاد شکمی ناشی از آرتریت مزانتریک',
          'استراحت مطلق در بستر پس از آنژیوپلاستی فمورال و بررسی موضع خونریزی یا هماتوم'
        ]
      },
      {
        id: 'sec-5',
        title: '۵. آموزش‌های ترخیص و مراقبت‌های پایدار (Discharge Education)',
        content: '• آموزش شیوه مصرف منظم داروهای ضد فشار خون و عدم قطع ناگهانی آن‌ها.\n• نحوه خودپایشی فشار خون خانگی و ثبت جدول فشار روزانه.\n• آگاهی از علائم هشداردهنده از جمله تاری دید، تنگی نفس، سردرد شدید مقاوم و خستگی ناگهانی.\n• نیاز به پروفیلاکسی آنتی‌بیوتیکی جهت پیشگیری از اندوکاردیت عفونی در پروسیجرهای دندان‌پزشکی طبق آخرین دستورالعمل AHA.',
        keyPoints: [
          'آموزش اندازه‌گیری صحیح فشار خون در منزل',
          'یادآوری پروفیلاکسی آنتی‌بیوتیکی اندوکاردیت قبل از مداخلات دندان‌پزشکی',
          'تاکید بر پیگیری بلندمدت به علت احتمال ریسک تنگی مجدد در طول زمان'
        ]
      }
    ],
    references: [
      {
        id: 'ref-1',
        text: "Brunner & Suddarth's Textbook of Medical-Surgical Nursing, 15th Edition. Wolters Kluwer, 2022. Section: Cardiovascular Disorders.",
        type: 'primary'
      },
      {
        id: 'ref-2',
        text: 'Stout KK, et al. 2018 AHA/ACC Guideline for the Management of Adults With Congenital Heart Disease. Circulation. 2019;139:e698–e800.',
        doi: '10.1161/CIR.0000000000000603',
        type: 'secondary'
      }
    ]
  },
  {
    id: 'res-patient-aortic-coarctation',
    slug: 'aortic-coarctation',
    title: 'کوآرکتاسیون آئورت چیست؟ راهنمای ساده برای بیماران و خانواده‌ها',
    subtitle: 'آشنایی با تنگی شریان اصلی بدن، نشانه‌ها، نحوه درمان و مراقبت‌های ضروری در منزل',
    summary: 'این راهنما به زبان ساده و قابل فهم برای بیماران، والدین و اعضای خانواده توضیح می‌دهد که کوآرکتاسیون آئورت چیست، چه علائمی ایجاد می‌کند، درمان آن چگونه انجام می‌شود و پس از بازگشت به منزل چه مراقبت‌هایی لازم است.',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'disease_education',
    intendedAudience: 'patient',
    readTimeMinutes: 5,
    primarySource: 'شورای آموزش بیمار و سلامت عمومی بایونوا با همکاری انجمن قلب آمریکا (AHA Patient Education)',
    reviewer: 'دکتر سینا ضیائی (پزشک و پژوهشگر ارشد بایونوا)',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-23T12:00:00.000Z',
    tags: ['آموزش بیمار', 'سلامت قلب', 'کوآرکتاسیون', 'فشار خون', 'مراقبت در منزل'],
    authorName: 'هسته آموزش بیمار و سلامت عمومی بایونوا',
    sections: [
      {
        id: 'p-sec-1',
        title: 'کوآرکتاسیون آئورت به زبان ساده چیست؟',
        content: 'شریان آئورت بزرگ‌ترین رگ خونی بدن است که خون سرشار از اکسیژن را از قلب پمپاژ کرده و به تمام اندام‌های بدن می‌رساند.\nدر کوآرکتاسیون آئورت، بخشی از این رگ مانند یک شلنگ آب که فشرده شده باشد، دچار تنگی و باریکی موضعی است. در نتیجه فشار خون در نیمه بالایی بدن افزایش می‌یابد و خون کمتری به نیمه پایینی بدن می‌رسد.',
        keyPoints: [
          'تنگی موضعی در مسیر اصلی خون‌رسانی بدن از قلب',
          'ایجاد فشار بیشتر در دست‌ها و سر، و کاهش جریان خون در پاها',
          'یک بیماری قابل درمان است که اکثر افراد پس از درمان زندگی کاملاً عادی را ادامه می‌دهند'
        ]
      },
      {
        id: 'p-sec-2',
        title: 'چه علائمی ممکن است در بیمار دیده شود؟',
        content: 'در نوجوانان و بزرگسالان، شایع‌ترین نشانه‌ها عبارتند از:\n• سردردهای مکرر، به‌خصوص هنگام بیدار شدن یا فعالیت\n• خون‌دماغ شدن‌های مکرر (اپیستاکسی)\n• احساس سردی همیشگی در پاها یا درد و گرفتگی عضلات ساق پا هنگام پیاده‌روی (لنگش)\n• تفاوت محسوس در نبض دست‌ها در مقایسه با نبض کشاله ران و پاها',
        keyPoints: [
          'دست‌های گرم همراه با پاهای سرد و زودخسته شونده',
          'سردرد و تپش قلب ناشی از فشار خون بالا در نیمه فوقانی بدن',
          'کشف فشار خون بالا در سنین نوجوانی یا جوانی'
        ]
      },
      {
        id: 'p-sec-3',
        title: 'روش‌های درمان چگونه است؟',
        content: '۱. درمان با آنژیوپلاستی و فنر (استنت): در بسیاری از نوجوانان و بزرگسالان، پزشک فوق‌تخصص قلب با یک لوله باریک (کاتتر) از طریق شریان کشاله ران وارد رگ شده، تنگی را با بالون باز می‌کند و برای جلوگیری از بسته شدن مجدد، یک استنت در محل قرار می‌دهد.\n۲. عمل جراحی ترمیمی: در نوزادان یا مواردی که تنگی پیچیده است، جراح بخش باریک رگ را برداشته و دو سر سالم آئورت را به هم پیوند می‌دهد.',
        keyPoints: [
          'امکان درمان بدون جراحی باز از طریق استنت‌گذاری در بیشتر بیماران',
          'جراحی ترمیمی به عنوان درمان قطعی و ایمن در نوزادان و کودکان',
          'لزوم مصرف دقیق داروهای تجویزی پس از عمل'
        ]
      },
      {
        id: 'p-sec-4',
        title: 'مراقبت‌های لازم در منزل و فعالیت‌های روزمره',
        content: '• اندازه‌گیری منظم فشار خون: طبق دستور پزشک فشار خون خود را در منزل اندازه‌گیری کرده و ثبت کنید.\n• فعالیت‌های بدنی: پیاده‌روی سبک و فعالیت‌های هوازی ملایم بسیار مفید است. از ورزش‌های سنگین ایزومتریک بدون نظر پزشک خودداری کنید.\n• ویزیت‌های دوره‌ای دندان‌پزشکی: قبل از هرگونه مداخله دندان‌پزشکی، دندان‌پزشک را از سابقه قلبی خود مطلع سازید.',
        keyPoints: [
          'ثبت فشار خون روزانه در منزل',
          'پرهیز از ورزش‌های سنگین وزنه‌برداری بدون نظر پزشک',
          'اطلاع‌رسانی به دندان‌پزشک در مورد سابقه بیماری قلبی'
        ]
      },
      {
        id: 'p-sec-5',
        title: 'چه زمانی باید فوراً به اورژانس مراجعه کرد؟ (علائم خطر)',
        content: 'در صورت مشاهده هر یک از علائم زیر، بدون معطلی با اورژانس (۱۱۵) تماس بگیرید یا به نزدیک‌ترین بخش اورژانس بیمارستان مراجعه کنید:\n• احساس درد، فشار شدید یا سوزش در قفسه سینه، گردن یا پشت\n• تنگی نفس ناگهانی یا دشواری در نفس کشیدن\n• افزایش شدید و ناگهانی فشار خون همراه با تاری دید یا سرگیجه شدید\n• خونریزی، تورم ناگهانی یا تغییر رنگ در محل ورود کاتتر در کشاله ران\n• درد شدید و غیرمنتظره در شکم',
        keyPoints: [
          'درد سینه یا تنگی نفس شدید نیازمند اقدام اورژانسی است',
          'سردرد شدید همراه با تاری دید نشانه صعود ناگهانی فشار خون است',
          'شماره اورژانس در ایران: ۱۱۵'
        ]
      }
    ],
    references: [
      {
        id: 'pref-1',
        text: 'American Heart Association (AHA): Coarctation of the Aorta - Patient and Caregiver Information.',
        url: 'https://www.heart.org'
      }
    ]
  },
  {
    id: 'res-nursing-acs-guidelines',
    slug: 'acs-triage-nursing-guideline',
    title: 'گایدلاین بالینی پرستاری در ارزیابی و تریاژ سندرم حاد کرونری (ACS)',
    subtitle: 'پروتکل اقدام سریع در تریاژ اورژانس و بخش مراقبت‌های ویژه بر اساس AHA/ACC 2025',
    summary: 'دستورالعمل گام‌به‌گام پرستاری در برخورد با بیمار دچار درد قفسه سینه، ثبت نوار قلب در کمتر از ۱۰ دقیقه، مانیتورینگ بیومارکرهای قلبی و رژیم درمانی اولیه MONA.',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'guidelines',
    intendedAudience: 'professional',
    readTimeMinutes: 6,
    primarySource: 'AHA/ACC Clinical Guidelines for Management of Acute Coronary Syndromes',
    reviewer: 'دکتر سینا ضیائی',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-05T08:00:00.000Z',
    updatedAt: '2026-10-23T11:00:00.000Z',
    tags: ['تریاژ', 'سندرم کرونری', 'نوار قلب', 'پرستاری اورژانس'],
    sections: [
      {
        id: 'acs-1',
        title: 'هدف طلایی: نوار قلب در کمتر از ۱۰ دقیقه',
        content: 'در هر بیماری که با احساس سنگینی یا درد فشارنده در قفسه سینه، تعریق سرد، تنگی نفس یا حالت تهوع بدون علت واضح مراجعه می‌کند، اخذ نوار قلب ۱۲ لید (ECG) ظرف ۱۰ دقیقه اول ورود، اولویت قطعی پرستاری است.',
        keyPoints: ['بررسی فوری صعود قطعه ST (STEMI)', 'آماده‌سازی برای انتقال مستقیم به بخش کت‌لب']
      }
    ],
    references: [
      {
        id: 'ref-acs',
        text: '2025 AHA/ACC Guideline for the Evaluation and Diagnosis of Chest Pain. Circulation. 2025.',
        type: 'primary'
      }
    ]
  },
  {
    id: 'res-med-heart-failure-guideline',
    slug: 'heart-failure-reduced-ef',
    title: 'رویکرد فارماکوتراپی چهارگانه در نارسایی قلبی با کسر تخلیه‌ای کاهش‌یافته (HFrEF)',
    subtitle: 'مرور جامع گایدلاین‌های ESC و ACC در به‌کارگیری استراتژی چهار ستون اصلی درمان (Four Pillars)',
    summary: 'معرفی جامع درمان‌های استاندارد بهبوددهنده بقا در HFrEF شامل مهارکننده‌های SGLT2، ARNI (ساکوبیتریل/والسارتان)، بتا-بلوکرهای شواهدمحور و آنتاگونیست‌های گیرنده مینرالوکورتیکوئید (MRA).',
    department: 'medicine',
    bodySystem: 'cardiology',
    resourceType: 'guidelines',
    intendedAudience: 'professional',
    readTimeMinutes: 7,
    primarySource: '2024 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure',
    reviewer: 'دکتر سینا ضیائی',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-10T14:00:00.000Z',
    updatedAt: '2026-10-23T11:00:00.000Z',
    tags: ['نفرولوژی و قلب', 'HFrEF', 'داروهای نوین', 'SGLT2 inhibitors'],
    sections: [
      {
        id: 'hf-1',
        title: 'چهار ستون اصلی درمان بقا (Four Pillar Therapy)',
        content: 'بر خلاف رویکردهای سنتی پلکانی، دستورالعمل‌های نوین توصیه می‌کنند هر چهار دسته دارویی شامل ARNI، بتا-بلوکر، MRA و مهارکننده SGLT2 در سریع‌ترین زمان ممکن آغاز شوند.',
        keyPoints: ['کاهش مرگ‌ومیر قلبی-عروقی و بستری در بیمارستان تا بیش از ۶۰ درصد', 'پایش عملکرد کلیوی و پتاسیم سرم']
      }
    ],
    references: [
      {
        id: 'ref-hf',
        text: 'McDonagh TA, et al. 2023 Focused Update of the 2021 ESC Guidelines. Eur Heart J. 2023.',
        type: 'primary'
      }
    ]
  },
  {
    id: 'res-patient-diabetic-foot',
    slug: 'diabetic-foot-care-guide',
    title: 'مراقبت روزانه از پای دیابتی: اصول محافظت از زخم و سلامت پا',
    subtitle: 'راهنمای کاربردی برای افراد مبتلا به دیابت نوع ۱ و ۲ و مراقبان آنها',
    summary: 'دیابت به مرور زمان می‌تواند حس پاها را کاهش دهد و خون‌رسانی را ضعیف کند. در این راهنما یاد می‌گیرید چگونه با ۵ دقیقه وارسی روزانه، کفش مناسب و بهداشت اصولی، از ایجاد زخم‌های خطرناک پیشگیری نمایید.',
    department: 'nursing',
    bodySystem: 'endocrine',
    resourceType: 'disease_education',
    intendedAudience: 'patient',
    readTimeMinutes: 4,
    primarySource: 'شورای آموزش بیمار و پیشگیری از دیابت بایونوا',
    reviewer: 'دکتر سینا ضیائی',
    reviewStatus: 'reviewed',
    publicationStatus: 'published',
    createdAt: '2026-10-12T09:00:00.000Z',
    updatedAt: '2026-10-23T10:00:00.000Z',
    tags: ['دیابت', 'پای دیابتی', 'پیشگیری از زخم', 'مراقبت خانگی'],
    sections: [
      {
        id: 'dia-1',
        title: 'چرا وارسی هر روزه پا در افراد دیابتی حیاتی است؟',
        content: 'قند خون بالا در طول سال‌ها اعصاب حسی پا را تضعیف می‌کند (نوروپاتی دیابتی). این باعث می‌شود فرد ورود یک سنگ‌ریزه کوچک، تاول یا خراشیدگی را احساس نکند. اگر این خراشیدگی به موقع دیده نشود، می‌تواند به عفونت و زخم عمیق تبدیل شود.',
        keyPoints: ['هر شب با یک آینه کوچک کف پاها و لای انگشتان را بررسی کنید', 'در صورت مشاهده قرمزی، ترشح یا تاول فوراً به پزشک مراجعه کنید']
      }
    ],
    references: [
      {
        id: 'dia-ref',
        text: 'American Diabetes Association (ADA): Standards of Care in Diabetes - Foot Care.',
        url: 'https://diabetes.org'
      }
    ]
  }
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export interface CourseItem {
  id: string;
  title: string;
  description: string;
  level: string;
  format: string;
  duration: string;
  price: string;
  priceAmount: number;
  seasons: string[];
  deliveryFormat?: 'online' | 'physical' | 'hybrid';
  onlinePlatform?: string;
  onlineAccessUrl?: string;
  onlineLinkReleased?: boolean;
  releaseTimingNotes?: string;
  physicalAddress?: string;
  locationNotes?: string;
  physicalCapacity?: number;
  onlineCapacity?: number;
  sessionFiles?: any[];
  [key: string]: any;
}

export interface OrderItem {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  serviceId?: string;
  serviceTitle: string;
  amount: number;
  status: string;
  note?: string;
  createdAt: string;
  receipt?: any;
  trackingCode?: string;
  discountCode?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  rejectedAt?: string;
  [key: string]: any;
}

export interface DbSchema {
  users: any[];
  adminAllowlist: any[];
  elevationCodes: any[];
  departments: any[];
  team: any[];
  courses: CourseItem[];
  news: any[];
  podcasts: any[];
  notes: any[];
  discountCodes: any[];
  telegramLeads: any[];
  orders: OrderItem[];
  auditLogs: any[];
  apiKeys: any[];
  botConfig: any;
  companyBankDetails: any;
  notifications: any[];
  reviews: any[];
  socialLinks: any[];
  abandonedCheckouts: any[];
  [key: string]: any;
}

// Database Read/Write Helpers with In-Memory Caching, O(1) Indexes & Atomic Disk Write
let dbCache: DbSchema | null = null;
let notificationSmsWorker:ReturnType<typeof createNotificationSmsWorker>|undefined;
let certificateRetentionWorker:ReturnType<typeof createCertificateRetentionWorker>|undefined;

const dbIndexes = {
  userById: new Map<string, any>(),
  userByEmail: new Map<string, any>(),
  sessionByTokenHash: new Map<string, any>(),
  ipBanSet: new Set<string>(),
};

const syncDbIndexes = (data: DbSchema | null) => {
  dbIndexes.userById.clear();
  dbIndexes.userByEmail.clear();
  dbIndexes.sessionByTokenHash.clear();
  dbIndexes.ipBanSet.clear();
  if (!data) return;
  for (const u of data.users || []) {
    if (u?.id) dbIndexes.userById.set(u.id, u);
    if (u?.email) dbIndexes.userByEmail.set(String(u.email).trim().toLowerCase(), u);
  }
  const now = Date.now();
  for (const s of data.sessions || []) {
    if (s?.tokenHash && Number(s.expiresAt) > now) {
      dbIndexes.sessionByTokenHash.set(s.tokenHash, s);
    }
  }
  for (const b of (data as any).ipBans || []) {
    if (b?.ip) dbIndexes.ipBanSet.add(String(b.ip));
  }
};

const readDb = (): DbSchema => {
  if (dbCache) {
    if (!dbCache.companyBankDetails) {
      dbCache.companyBankDetails = normalizeBankDetails();
    }
    if (!dbCache.notifications) dbCache.notifications = [];
    if (!(dbCache as any).reviews) (dbCache as any).reviews = [];
    if (!(dbCache as any).socialLinks) (dbCache as any).socialLinks = [];
    if (!(dbCache as any).abandonedCheckouts) (dbCache as any).abandonedCheckouts = [];
    if (!(dbCache as any).attendance) (dbCache as any).attendance = [];
    if (!(dbCache as any).certificates) (dbCache as any).certificates = [];
    if (!(dbCache as any).certificateBatches) (dbCache as any).certificateBatches = [];
    if (!(dbCache as any).certificateSettings) (dbCache as any).certificateSettings = normalizeCertificateSettings();
    if (!(dbCache as any).tickets) (dbCache as any).tickets = [];
    if (!(dbCache as any).eventQuestions) (dbCache as any).eventQuestions = [];
    if (!(dbCache as any).adminChat) (dbCache as any).adminChat = [];
    if (!(dbCache as any).dispatchedMessages) (dbCache as any).dispatchedMessages = [];
    if (!(dbCache as any).contactMessages) (dbCache as any).contactMessages = [];
    if (!(dbCache as any).researchArticles) (dbCache as any).researchArticles = [];
    if (!(dbCache as any).siteContent) (dbCache as any).siteContent = {};
    if (!(dbCache as any).smsChallenges) (dbCache as any).smsChallenges = [];
    if (!Array.isArray((dbCache as any).departmentResources)) {
      (dbCache as any).departmentResources = [...INITIAL_DEPARTMENT_RESOURCES];
    }
    return structuredClone(dbCache);
  }
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      const storedCore = JSON.parse(data);
      if (storedCore?.encryptedV3 === true) {
        dbCache = openCore(storedCore);
      } else if (storedCore && typeof storedCore === 'object' && Array.isArray(storedCore.users)) {
        // Accept unencrypted legacy production db.json directly; startServer() will seal it automatically on first write.
        dbCache = storedCore as DbSchema;
      } else {
        throw Error('Unsupported database core format.');
      }
      if (!dbCache!.companyBankDetails) {
        dbCache!.companyBankDetails = normalizeBankDetails();
      }
      if (!dbCache!.notifications) dbCache!.notifications = [];
      if (!(dbCache as any)!.reviews) (dbCache as any)!.reviews = [];
      if (!(dbCache as any)!.socialLinks) (dbCache as any)!.socialLinks = [];
      if (!(dbCache as any)!.abandonedCheckouts) (dbCache as any)!.abandonedCheckouts = [];
      if (!(dbCache as any)!.attendance) (dbCache as any)!.attendance = [];
      if (!(dbCache as any)!.certificates) (dbCache as any)!.certificates = [];
      if (!(dbCache as any)!.certificateBatches) (dbCache as any)!.certificateBatches = [];
      if (!(dbCache as any)!.certificateSettings) (dbCache as any)!.certificateSettings = normalizeCertificateSettings();
      if (!(dbCache as any)!.tickets) (dbCache as any)!.tickets = [];
      if (!(dbCache as any)!.eventQuestions) (dbCache as any)!.eventQuestions = [];
      if (!(dbCache as any)!.adminChat) (dbCache as any)!.adminChat = [];
      if (!(dbCache as any)!.dispatchedMessages) (dbCache as any)!.dispatchedMessages = [];
      if (!(dbCache as any)!.contactMessages) (dbCache as any)!.contactMessages = [];
      if (!(dbCache as any)!.researchArticles) (dbCache as any)!.researchArticles = [];
      if (!(dbCache as any)!.siteContent) (dbCache as any)!.siteContent = {};
      if (!(dbCache as any)!.smsChallenges) (dbCache as any)!.smsChallenges = [];
      if (!Array.isArray((dbCache as any)!.departmentResources)) {
        (dbCache as any)!.departmentResources = [...INITIAL_DEPARTMENT_RESOURCES];
      }
      syncDbIndexes(dbCache);
      return structuredClone(dbCache!);
    }
  } catch (err) {
    throw new Error('خواندن پایگاه داده ناموفق بود؛ فایل موجود با دادهٔ نمونه جایگزین نشد.', { cause: err });
  }
  throw Error('Core database is missing. Initialize from release seed or restore a full backup.');
};

// Lightweight read-only cache accessor for high-frequency middleware lookups (ipBans, session lookup).
// Never mutate the object returned by peekDb().
const peekDb = (): DbSchema => {
  if (dbCache) return dbCache;
  return readDb();
};

const isSafeExternalUrl = (value: unknown, allowRelative = false): boolean => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048 || /[\x00-\x1f]/.test(trimmed)) return false;
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
};

const writeDb = (data: DbSchema, options?:{notificationSmsWorker?:boolean}) => {
  try {
    const queued=captureNotificationSms(data,dbCache,process.env,options?.notificationSmsWorker===true);
    const handles=new Set(data.users.map((u:any)=>u.username).filter(Boolean));for(const u of data.users as any[]){if(!u.username){let value;do{value='u'+crypto.randomBytes(8).toString('hex')}while(handles.has(value));u.username=value;handles.add(value)}}
    const logs=new Map<string,any>();for(const log of [...(dbCache?.auditLogs||[]),...(data.auditLogs||[])])logs.set(log.id,log);
    data.auditLogs=[...logs.values()].sort((a,b)=>String(b.timestamp).localeCompare(String(a.timestamp))).slice(0,5000);
    const tempFile = `${DB_FILE}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    const handle=fs.openSync(tempFile,'w',0o600);try{fs.writeFileSync(handle,JSON.stringify(sealCore(data)),'utf-8');fs.fsyncSync(handle)}finally{fs.closeSync(handle)}
    fs.renameSync(tempFile, DB_FILE);
    dbCache=structuredClone(data);
    syncDbIndexes(dbCache);
    if(queued)notificationSmsWorker?.kick();
  } catch (err) {
    throw new Error('ذخیرهٔ پایگاه داده ناموفق بود.', { cause: err });
  }
};

const addAuditLog = (action: string, performedBy: string, target: string, req?: Request) => {
  const db = readDb();
  const ip = req ? requestIp(req) : '127.0.0.1';
  const log = {
    id: crypto.randomUUID(),
    action,
    performedBy,
    actorId: (req as any)?.user?.id || null,
    actorRole: (req as any)?.user?.role || null,
    target,
    ip,
    timestamp: new Date().toISOString()
  };
  db.auditLogs.unshift(log);
  // Keep last 5000 logs
  if (db.auditLogs.length > 5000) {
    db.auditLogs = db.auditLogs.slice(0, 5000);
  }
  writeDb(db);
};

// Start Express Server
const rememberChatFiles=(db:any)=>{db.privateChatFiles=[...new Set([...(db.privateChatFiles||[]),...(db.adminChat||[]).map((m:any)=>m.attachmentUrl).filter(Boolean)])]};
const researchPublicationError=(article:any)=>researchEditorialError(article)||researchKeywordError(article.tags)||researchCoverError(__dirname,article);

const ensureRuntimeBootstrap = () => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const keyFile = path.join(DATA_DIR, 'vault-key.txt');
  const legacyKeyFile = path.join(DATA_DIR, '.vault-key');
  const questionsFile = path.join(DATA_DIR, 'questions.sqlite');
  const seedDir = path.resolve(__dirname, 'seed', 'data');
  const seedDb = path.join(seedDir, 'db.json');
  const seedQuestions = path.join(seedDir, 'questions.sqlite');

  if (!process.env.DATA_ENCRYPTION_KEY) {
    const existingKeyPath = fs.existsSync(keyFile)
      ? keyFile
      : fs.existsSync(legacyKeyFile)
        ? legacyKeyFile
        : null;

    if (existingKeyPath) {
      const savedKey = fs.readFileSync(existingKeyPath, 'utf-8').trim();
      if (/^[a-f0-9]{64}$/i.test(savedKey)) {
        process.env.DATA_ENCRYPTION_KEY = savedKey;
        if (existingKeyPath === legacyKeyFile && !fs.existsSync(keyFile)) {
          fs.writeFileSync(keyFile, `${savedKey}\n`, { mode: 0o600 });
        }
      }
    }

    if (!process.env.DATA_ENCRYPTION_KEY) {
      let isUnencryptedLegacyDb = false;
      if (fs.existsSync(DB_FILE)) {
        try {
          const parsedExisting = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
          if (parsedExisting?.encryptedV3 !== true && Array.isArray(parsedExisting?.users)) {
            isUnencryptedLegacyDb = true;
          }
        } catch {
          isUnencryptedLegacyDb = false;
        }
      }

      const hasOrphanedDevDb =
        !isUnencryptedLegacyDb &&
        fs.existsSync(DB_FILE) &&
        process.env.NODE_ENV !== 'production' &&
        fs.existsSync(seedDb);

      if (hasOrphanedDevDb) {
        try {
          fs.renameSync(DB_FILE, path.join(DATA_DIR, `db.orphaned-${Date.now()}.json.bak`));
        } catch {
          fs.rmSync(DB_FILE, { force: true });
        }
      }

      if (!fs.existsSync(DB_FILE) || isUnencryptedLegacyDb) {
        const generatedKey = crypto.randomBytes(32).toString('hex');
        fs.writeFileSync(keyFile, `${generatedKey}\n`, { mode: 0o600 });
        process.env.DATA_ENCRYPTION_KEY = generatedKey;
      }
    }
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    fs.existsSync(DB_FILE) &&
    fs.existsSync(seedDb) &&
    process.env.DATA_ENCRYPTION_KEY
  ) {
    try {
      const candidate = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      if (candidate?.encryptedV3 === true) openCore(candidate);
    } catch {
      try {
        fs.renameSync(DB_FILE, path.join(DATA_DIR, `db.orphaned-${Date.now()}.json.bak`));
      } catch {
        fs.rmSync(DB_FILE, { force: true });
      }
    }
  }

  if (!fs.existsSync(DB_FILE) && fs.existsSync(seedDb)) {
    const initial = JSON.parse(fs.readFileSync(seedDb, 'utf-8'));
    const sealed = initial?.encryptedV3 === true ? initial : sealCore(initial);
    fs.writeFileSync(DB_FILE, JSON.stringify(sealed), { mode: 0o600 });
  }

  if (!fs.existsSync(questionsFile) && fs.existsSync(seedQuestions)) {
    fs.rmSync(`${questionsFile}-shm`, { force: true });
    fs.rmSync(`${questionsFile}-wal`, { force: true });
    fs.copyFileSync(seedQuestions, questionsFile);
    fs.chmodSync(questionsFile, 0o600);
  }

  const seedUploads = path.resolve(__dirname, 'seed', 'uploads');
  const uploadsDir = path.resolve(__dirname, 'public', 'uploads');
  if (fs.existsSync(seedUploads)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.cpSync(seedUploads, uploadsDir, { recursive: true, force: false, errorOnExist: false });
  }
};

async function startServer() {
  const app = express();app.disable('x-powered-by');
  const PORT = Number(process.env.PORT) || 3000;
  ensureRuntimeBootstrap();
  const migrated = readDb();
  let v3Changed=false;for(const u of migrated.users){if(!(u as any).username){(u as any).username='u'+crypto.randomBytes(8).toString('hex');v3Changed=true}}
  if(v3Changed||!JSON.parse(fs.readFileSync(DB_FILE,'utf8')).encryptedV3)writeDb(migrated);
  syncTaxonomyMemory(migrated);
  const questionStore = new QuestionStore(path.join(__dirname, 'data', 'questions.sqlite'));
  const systemLogger = new SystemLogger(questionStore.db);
  const fullBackups=new FullBackups(__dirname,readDb,questionStore.db);
  if(!(migrated as any).productionV2)await fullBackups.create();
  if(migrateV2(migrated))writeDb(migrated);
  if(migrateCompanyIdentity(migrated))writeDb(migrated);
  if(bootstrapStaff(migrated,__dirname))writeDb(migrated);
  if(migrateChatFiles(migrated,__dirname))writeDb(migrated);
  if(!(migrated as any).servicesCenter || !Array.isArray((migrated as any).archives)){ensureServicesCenter(migrated);ensureArchives(migrated);writeDb(migrated);}
  questionStore.migrate(migrated.questions || [], false);
  if(!questionStore.db.prepare("SELECT value FROM metadata WHERE key='production-v2-cleanup'").get()){
    questionStore.clearDemo('production-v2');
    questionStore.db.prepare("INSERT INTO metadata(key,value) VALUES('production-v2-cleanup',?)").run(new Date().toISOString());
  }
  questionStore.backup();
  const scheduledBackup=()=>fullBackups.daily().catch(e=>console.error('Daily backup failed:',e.message));
  setTimeout(scheduledBackup,30000).unref();setInterval(scheduledBackup,60*60*1000).unref();

  // Retire before middleware that clones the database or parses large uploads.
  retireStudentMessenger(app);

  // Request Correlation ID + O(1) IP Ban + Automatic Latency/Error/Security Telemetry
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = generateRequestId('REQ');
    (req as any).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const startedAt = Date.now();
    const ip = requestIp(req);

    const reqRoute = (req.path === '/' ? '/' : req.path.replace(/\/+$/, '')).toLowerCase() || '/';

    if (reqRoute !== '/api/health') {
      peekDb();
      if (dbIndexes.ipBanSet.has(ip)) {
        systemLogger.log({
          requestId,
          level: 'warn',
          category: 'security',
          event: 'IP_BAN_BLOCKED',
          message: 'مسدودسازی درخواست از آدرس IP بن‌شده',
          ip,
          method: req.method,
          route: req.path,
          status: 403,
          userAgent: String(req.headers['user-agent'] || ''),
        });
        return res.status(403).json({ error: 'دسترسی این آدرس مسدود شده است.', requestId });
      }
    }

    if (reqRoute.startsWith('/api/')) {
      res.once('finish', () => {
        const durationMs = Date.now() - startedAt;
        const actor = (req as any).user || null;
        if (res.statusCode >= 500) {
          systemLogger.log({
            requestId,
            level: 'error',
            category: 'api_error',
            event: 'HTTP_5XX',
            message: `خطای سرور (${res.statusCode}) در مسیر ${req.method} ${req.path}`,
            userId: actor?.id || null,
            userEmail: actor?.email || null,
            userName: actor?.name || null,
            userRole: actor?.role || null,
            ip,
            method: req.method,
            route: req.path,
            status: res.statusCode,
            durationMs,
            userAgent: String(req.headers['user-agent'] || ''),
          });
        } else if (durationMs >= 1000 && req.path !== '/api/health') {
          systemLogger.log({
            requestId,
            level: 'warn',
            category: 'slow_request',
            event: 'SLOW_API_REQUEST',
            message: `پاسخ کند سرور (${durationMs}ms) در مسیر ${req.method} ${req.path}`,
            userId: actor?.id || null,
            userEmail: actor?.email || null,
            userName: actor?.name || null,
            userRole: actor?.role || null,
            ip,
            method: req.method,
            route: req.path,
            status: res.statusCode,
            durationMs,
          });
        }
      });
    }
    next();
  });

  // Zero-dependency Brotli/Gzip compression for JSON API, XML, and text responses
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'HEAD' || req.headers.range) return next();
    const accept = String(req.headers['accept-encoding'] || '');
    const useBr = /\bbr\b/i.test(accept);
    const useGzip = !useBr && /\bgzip\b/i.test(accept);
    if (!useBr && !useGzip) return next();

    const rawSend = res.send.bind(res);
    (res as any).send = (body: any) => {
      if (
        res.headersSent ||
        res.getHeader('Content-Encoding') ||
        res.statusCode === 204 ||
        res.statusCode === 304 ||
        body === undefined ||
        body === null
      ) {
        return rawSend(body);
      }
      const ct = String(res.getHeader('Content-Type') || '');
      const isTextLike =
        typeof body === 'string' ||
        /^(application\/(json|javascript|xml)|text\/|image\/svg\+xml)/i.test(ct);
      if (!isTextLike) return rawSend(body);
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
      if (buf.length < 1024) return rawSend(body);
      try {
        if (!ct && typeof body === 'string') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
        }
        const compressed = useBr
          ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
          : zlib.gzipSync(buf, { level: 6 });
        res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        return rawSend(compressed);
      } catch {
        return rawSend(body);
      }
    };
    next();
  });

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Prototype Pollution & Dangerous Object Key Sanitizer
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.body && typeof req.body === 'object') sanitizeObjectKeys(req.body);
    if (req.query && typeof req.query === 'object') sanitizeObjectKeys(req.query);
    next();
  });

  // Security Headers Middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const isProd = process.env.NODE_ENV === 'production';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', `default-src 'self'; script-src ${isProd ? "'self'" : "'self' 'unsafe-inline'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; media-src 'self' data: https:; frame-src 'self' https://www.aparat.com https://aparat.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com https://docs.google.com; font-src 'self' data:; connect-src 'self' https: ws: wss:; object-src 'none'; base-uri 'self'${isProd ? "; frame-ancestors 'self'" : ''}`);
    if (isProd) res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    if (isProd && process.env.COOKIE_SECURE === 'true') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public/Static directory


  // ─────────────────────────────────────────────
  // BOUNDED RATE LIMITING & ABUSE MITIGATION MIDDLEWARE
  // ─────────────────────────────────────────────
  const boundedLimiter = new BoundedRateLimiter(120_000);

  const rateLimiter = (prefix: string, maxRequests: number, windowMs: number) => {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = requestIp(req);
      const key = `${prefix}:${ip}`;
      const result = boundedLimiter.check(key, maxRequests, windowMs);

      if (!result.allowed) {
        systemLogger.log({
          requestId: (req as any).requestId,
          level: 'warn',
          category: 'security',
          event: 'RATE_LIMIT_EXCEEDED',
          message: `محدودیت نرخ درخواست (${prefix}) برای IP فعال شد`,
          ip,
          method: req.method,
          route: req.path,
          status: 429,
          userAgent: String(req.headers['user-agent'] || ''),
          metadata: { prefix, retryAfterSec: result.retryAfterSec },
        });
        return res.status(429).set('Retry-After', String(result.retryAfterSec)).json({
          error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً چند دقیقه بعد مجدداً تلاش فرمایید.',
          requestId: (req as any).requestId,
        });
      }

      next();
    };
  };

  // Anti-bot honeypot middleware
  const honeypotGuard = (req: Request, res: Response, next: NextFunction) => {
    if (req.body && (req.body.hp_code || req.body._gotcha || req.body.website_url_check)) {
      // Return synthetic success to prevent bot retry loops
      return res.json({ success: true, message: 'درخواست با موفقیت ثبت شد.' });
    }
    next();
  };

  let adminPresenceHub: AdminPresenceHub | null = null;
  const tokenFrom = (req: Request): string => {
    const bearer = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{40,})$/)?.[1];
    if (bearer) return bearer;
    return req.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('bionova_session_v3='))?.slice('bionova_session_v3='.length) || '';
  };
  const resolveUserFromToken = (token: string): any | null => {
    if (!token) return null;
    peekDb();
    const tokenHash = digestToken(token);
    const session = dbIndexes.sessionByTokenHash.get(tokenHash);
    if (!session || Number(session.expiresAt) <= Date.now()) return null;
    const user = dbIndexes.userById.get(session.userId);
    if (!user || user.disabled || ((user as any).temporaryPasswordExpiresAt&&(user as any).temporaryPasswordExpiresAt<Date.now()) || ((user as any).accessLimit==='suspended'&&(!(user as any).limitUntil||(user as any).limitUntil>Date.now())) || !USER_ROLES.includes(user.role as any) || (user.isDemo && !demoMode)) {
      return null;
    }
    return structuredClone(user);
  };
  const getAuthUser = (req: Request): any | null => {
    if ((req as any)._authResolved) return (req as any)._authUser;
    const token = tokenFrom(req);
    const resolved = resolveUserFromToken(token);
    (req as any)._authResolved = true;
    (req as any)._authUser = resolved;
    return resolved;
  };
  const createSession = (user: any, res: Response, req?: Request) => {
    const db = readDb();
    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    const active = (db.sessions || []).filter((item: any) => Number(item.expiresAt) > now);
    // Cap concurrent sessions per user at 20 (evict oldest) to stay lean at 50k+ users
    const userSessions = active.filter((item: any) => item.userId === user.id);
    const otherSessions = active.filter((item: any) => item.userId !== user.id);
    const keptUserSessions = userSessions.slice(-19);
    keptUserSessions.push({
      tokenHash: digestToken(token),
      userId: user.id,
      expiresAt: now + 12 * 60 * 60 * 1000,
      createdAt: new Date(now).toISOString(),
      ip: req ? requestIp(req) : undefined,
      userAgent: req ? String(req.headers['user-agent'] || '').slice(0, 180) : undefined,
    });
    db.sessions = [...otherSessions, ...keptUserSessions];
    writeDb(db);
    res.cookie('bionova_session_v3', token, { httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE !== 'false' && process.env.NODE_ENV === 'production', maxAge: 12 * 60 * 60 * 1000 });
    return token;
  };

  // RBAC Permission Guards
  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const user = getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'احراز هویت الزامی است. لطفاً ابتدا وارد حساب کاربری شوید.' });
    }
    (req as any).user = user;
    next();
  };

  const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
    const user = getAuthUser(req);
    if (!user || user.role !== 'superadmin') {
      return res.status(403).json({
        error: 'دسترسی غیرمجاز: تنها مدیر کل سامانه (Super Admin) مجاز به انجام این عملیات حساس مدیریتی است.'
      });
    }
    (req as any).user = user;
    next();
  };

  const requireLevel1Admin = (req: Request, res: Response, next: NextFunction) => {
    const user = getAuthUser(req);
    if (!user || (user.role !== 'superadmin' && user.role !== 'admin')) {
      return res.status(403).json({
        error: 'دسترسی غیرمجاز: تنها مدیران سطح ۱ و مدیر کل سامانه دارای مجوز ویرایش این بخش هستند.'
      });
    }
    (req as any).user = user;
    next();
  };

  const requireStaff = (req: Request, res: Response, next: NextFunction) => {
    const user = getAuthUser(req);
    if (!user || (!['superadmin','admin'].includes(user.role))) {
      return res.status(403).json({
        error: 'دسترسی غیرمجاز: برای دسترسی به این بخش، مجوز پرسنل سازمانی الزامی است.'
      });
    }
    (req as any).user = user;
    next();
  };

  app.use((req: Request, res: Response, next: NextFunction) => {
    const rawRoute = req.path === '/' ? '/' : req.path.replace(/\/+$/, '');
    const route = rawRoute.toLowerCase();
    if(/\.(?:sqlite(?:-wal|-shm)?|env|bak|vault-key)$/i.test(route)||/^\/(?:data|runtime|seed|backend|ops|backups)(?:\/|$)/.test(route))return res.sendStatus(404);
    if (['/bionova-website.zip', '/api/download-zip', '/download/bionova-website.zip'].includes(route)) return res.status(404).json({ error: 'فایل در دسترس نیست.' });
    if (!route.startsWith('/api/')) return next();
    const writing = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const rawHost = String(req.headers.host || '').trim();
    const isLoopbackHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost);
    const forwardedHost = isLoopbackHost ? String(req.headers['x-forwarded-host'] || '').split(',')[0].trim() : '';
    const allowedHosts = new Set([rawHost, forwardedHost].filter(Boolean));
    if (writing && req.headers.origin) {
      let origin:URL;try{origin=new URL(req.headers.origin)}catch{return res.status(403).json({error:'مبدأ درخواست معتبر نیست.'})}
      if (!allowedHosts.has(origin.host)) return res.status(403).json({ error: 'مبدأ درخواست مجاز نیست.' });
    } else if (writing && req.headers.referer) {
      let referer:URL;try{referer=new URL(req.headers.referer)}catch{return res.status(403).json({error:'ارجاع‌دهنده درخواست معتبر نیست.'})}
      if (!allowedHosts.has(referer.host)) return res.status(403).json({ error: 'مبدأ درخواست مجاز نیست.' });
    }
    const user = getAuthUser(req);
    if(user||route.startsWith('/api/auth/'))res.setHeader('Cache-Control','no-store');
    (req as any).user = user;
    if(writing&&route!=='/api/audit/page-view'&&route!=='/api/client-errors'&&user&&['superadmin','admin'].includes(user.role))res.once('finish',()=>{if(res.statusCode<400)try{addAuditLog('ADMIN_ACTION',user.name,`${req.method} ${route}`,req)}catch(e){console.error('Admin audit persistence failed',e)}});
    const staff = user && ['superadmin','admin'].includes(user.role);
    const authError = () => res.status(user ? 403 : 401).json({ error: user ? 'مجوز این عملیات را ندارید.' : 'ابتدا وارد حساب کاربری شوید.' });
    const allowed = (roles: string[]) => user && roles.includes(user.role);
    const superOnly = (route.startsWith('/api/cms/team')&&writing)||route.startsWith('/api/admin/security') || route.startsWith('/api/admin/integrations') || route.startsWith('/api/admin/staff') || route.startsWith('/api/admin/users') || route.startsWith('/api/bot/api-keys') || route.startsWith('/api/admin/demo');
    if (superOnly && !allowed(['superadmin'])) return authError();
    if (route.startsWith('/api/admin/') && !staff) return authError();
    const finance = route.startsWith('/api/admin/product-orders') || route.startsWith('/api/admin/abandoned-checkouts') || route.startsWith('/api/admin/expenses') || route.startsWith('/api/admin/ledger') || route.startsWith('/api/admin/financial') || /\/api\/orders\/[^/]+\/(verify-receipt|status)$/.test(route) || route === '/api/company/bank-details' && writing;
    if (finance && !(route === '/api/company/bank-details' ? allowed(['superadmin']) : canAdmin(user,'finance'))) return authError();
    if(adminRequestDenied(user,route,req.method))return authError();
    const editorial = route.startsWith('/api/uploads') || (route.startsWith('/api/cms/') || route.startsWith('/api/site/')) && writing || route.startsWith('/api/resources') && writing || route.startsWith('/api/social-links') && writing || route.startsWith('/api/discounts') && writing && route !== '/api/discounts/validate';
    if (editorial && !allowed(['superadmin','admin'])) return authError();
    if (route.startsWith('/api/bot/') && !['/api/bot/leads','/api/bot/courses','/api/bot/webhook'].includes(route) && !allowed(['superadmin'])) return authError();
    if (route === '/api/bot/leads' && req.method === 'GET' && !staff || route.startsWith('/api/bot/leads/') && !staff) return authError();
    if (route === '/api/bot/webhook') {
      const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
      if (!secret || req.headers['x-telegram-bot-api-secret-token'] !== secret) return res.status(403).json({ error: 'وب‌هوک تأیید نشده است.' });
    }
    const ownRoutes = writing && route === '/api/reviews' || writing && /^\/api\/events\/[^/]+\/(questions|waitlist)$/.test(route) || route.startsWith('/api/user/') || route.startsWith('/api/tickets') || route.startsWith('/api/orders') || route.startsWith('/api/audit/') || route === '/api/auth/elevate' || route === '/api/events/waitlist' || route === '/api/checkout/card-transfer' || route === '/api/payments/gateway/initiate' || route === '/api/payments/gateway/verify' || route.startsWith('/api/payments/gateway/tx/');
    if (ownRoutes && !user) return authError();
    // Bind ownership and message identities to the authenticated session.
    if (user && writing && req.body && typeof req.body === 'object') {
      if (route === '/api/orders' || route === '/api/orders/card-transfer' || route === '/api/tickets' || route === '/api/reviews' || route === '/api/audit/abandoned-checkout' || /^\/api\/events\/[^/]+\/(questions|waitlist)$/.test(route)) Object.assign(req.body, { userId: user.id, userName: user.name, userEmail: user.email, userPhone: user.phone, userAvatar: user.avatarUrl || '' });
      if (route === '/api/admin/chat') Object.assign(req.body, { senderId: user.id, senderName: user.name, senderRole: user.role });
      if (/^\/api\/tickets\/[^/]+\/reply$/.test(route)) Object.assign(req.body, { senderType: staff ? 'admin' : 'user', senderName: user.name });
    }
    if (route.startsWith('/api/tickets/') && user) {
      const id = rawRoute.split('/')[3];
      const ticket = (readDb().tickets || []).find((item: any) => item.id === id);
      if (ticket && !canAdmin(user, 'support') && ticket.userId !== user.id) return authError();
    }
    if (route.startsWith('/api/orders/') && route !== '/api/orders/card-transfer' && user && !staff) return authError();
    if (route === '/api/notifications' && writing && !staff) return authError();
    if (route.startsWith('/api/reviews/') && writing && !allowed(['superadmin','admin'])) return authError();
    if(user&&(user as any).accessLimit==='readonly'&&(!(user as any).limitUntil||(user as any).limitUntil>Date.now())&&writing&&!['/api/auth/logout','/api/user/password','/api/client-errors'].includes(route))return res.status(403).json({error:'حساب شما موقتاً فقط امکان مشاهده دارد.'});
    if(user?.mustChangePassword&&writing&&!['/api/user/password','/api/auth/logout','/api/client-errors'].includes(route))return res.status(403).json({error:'برای ادامه ابتدا رمز اولیه را در حساب کاربری تغییر دهید.',code:'PASSWORD_CHANGE_REQUIRED'});
    if (!staff && writing && !route.startsWith('/api/auth/') && !['/api/client-errors', '/api/audit/page-view'].includes(route)) {
      const maint = resolveMaintenanceConfig(peekDb());
      if (maint.enabled) {
        const isCheckoutRoute = route.startsWith('/api/orders') || route.startsWith('/api/checkout/') || route.startsWith('/api/payments/gateway/') || route === '/api/question-subscriptions/receipt';
        const isExamRoute = route.startsWith('/api/exams') || route.startsWith('/api/study/');
        if (maint.scope === 'all' || (maint.scope === 'checkout' && isCheckoutRoute) || (maint.scope === 'exams' && isExamRoute)) {
          return res.status(503).json({ error: maint.message, maintenance: true, scope: maint.scope });
        }
      }
    }
    next();
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    let decodedPath:string;try{decodedPath=path.posix.normalize(decodeURIComponent(req.path))}catch{return res.sendStatus(400)}
    const decodedLower = decodedPath.toLowerCase();
    if(decodedLower.startsWith('/assets/aistudio/')||decodedLower.startsWith('/public/assets/aistudio/')||decodedLower.endsWith('.psd'))return res.sendStatus(404);
    if (!/^\/(public\/)?assets\/docs\//.test(decodedLower) && !decodedLower.startsWith('/uploads/')) return next();
    const fileName = path.basename(decodedPath);
    const db = readDb(), user = getAuthUser(req);
    if(!['admin','superadmin'].includes(user?.role)){
      const related=questionStore.db.prepare("SELECT payload FROM questions WHERE json_extract(payload,'$.imageUrl')=?").all(decodedPath).map((r:any)=>JSON.parse(r.payload));
      if(related.length){
        const access=questionAccess(db,user),previews=new Set(questionStore.db.prepare("SELECT id FROM questions WHERE deleted=0 AND published=1 AND json_extract(payload,'$.freePreview')=1 ORDER BY id LIMIT 10").all().map((r:any)=>r.id));
        if(!related.some(q=>!q.deletedAt&&q.published&&(previews.has(q.id)||access.scopes.some(scope=>matchesScope(q,scope)))))return res.status(403).json({error:'تصویر سؤال به دسترسی معتبر بانک سؤال نیاز دارد.'});
      }
    }
    const receiptOwners=db.orders.filter((o:any)=>[o.receiptImageUrl,o.receipt?.receiptImageUrl].some(url=>url&&path.basename(url)===fileName));if(receiptOwners.length&&!(user&&(canAdmin(user,'finance')||receiptOwners.some(o=>o.userId===user.id))))return res.status(403).json({error:'رسید پرداخت خصوصی است.'});
    if((db as any).productPrivateFiles?.some((url:string)=>path.basename(url)===fileName)&&!['admin','superadmin'].includes(user?.role))return res.status(403).json({error:'دریافت محصول فقط از مسیر خرید معتبر ممکن است.'});
    if(((db as any).privateChatFiles?.some((url:string)=>path.basename(url)===fileName)||(db as any).adminChat?.some((m:any)=>m.attachmentUrl&&path.basename(m.attachmentUrl)===fileName))&&!['admin','superadmin'].includes(user?.role))return res.status(403).json({error:'پیوست گفتگو فقط برای مدیران قابل دریافت است.'});
    const courses = db.courses.filter((course: any) => (course.sessionFiles || []).some((file: any) => path.basename(file.fileUrl || '') === fileName || file.fileName === fileName) || (course.recordings || []).some((rec:any)=>rec.url&&path.basename(rec.url)===fileName));
    const certificate = (db.certificates || []).find(
      (cert: any) =>
        path.basename(cert.fileUrl || '') === fileName ||
        path.basename(cert.printFileUrl || '') === fileName
    );
    const isPrintFile = Boolean(certificate && certificate.printFileUrl && path.basename(certificate.printFileUrl) === fileName);
    const certDownloadToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const hasCertTokenAccess = Boolean(
      certificate &&
      certDownloadToken &&
      (isPrintFile
        ? certificate.printDownloadToken && certDownloadToken === certificate.printDownloadToken
        : certificate.downloadToken && certDownloadToken === certificate.downloadToken)
    );
    const paid = courses.some((course: any) => !course.isDemo && Number(course.priceAmount) > 0) || (certificate && !certificate.isDemo);
    const staff = user && ['superadmin', 'admin'].includes(user.role);
    if (isPrintFile && !staff && !hasCertTokenAccess) {
      return res.status(403).json({ error: 'نسخه چاپی بدون مهر و امضا فقط برای مدیریت مجاز است.' });
    }
    if (paid && !staff && !hasCertTokenAccess && !(user && (!isPrintFile && certificate?.userId === user.id || db.orders.some((order: any) => order.userId === user.id && courses.some(course => course.id === order.serviceId) && ['تأیید و پرداخت شد', 'تکمیل شده'].includes(order.status))))) return res.status(403).json({ error: 'دریافت این فایل به ثبت‌نام معتبر نیاز دارد.' });
    next();
  });
  app.use((req:Request,res:Response,next:NextFunction)=>{
    if(req.path.startsWith('/api/research/articles')&&req.body&&typeof req.body==='object'){
      if(req.body.statusRequest===undefined)req.body.statusRequest=req.body.status;
      for(const [old,key] of Object.entries({content:'body',coverImage:'coverUrl',imageCaption:'coverCaption',authorName:'author',authorTitle:'authorAffiliation',authorAvatar:'authorAvatarUrl'}))if(req.body[key]===undefined&&req.body[old]!==undefined)req.body[key]=req.body[old];
    }
    if(!['GET','HEAD','OPTIONS'].includes(req.method)&&!req.path.startsWith('/api/uploads')&&req.path!=='/api/client-errors'&&req.path!=='/api/admin/products'&&!/^\/api\/admin\/events\/[^/]+\/(files|recordings)$/.test(req.path)&&!/^\/api\/services-center\/requests\/[^/]+\/files$/.test(req.path)){
      const error=validateFileReferences(__dirname,req.body);if(error)return res.status(400).json({error});
    }
    next();
  });
  app.use((req:Request,res:Response,next:NextFunction)=>req.path.endsWith('.tmp')?res.sendStatus(404):next());

  // Dynamic SEO endpoints registered ahead of public/ static assets so live clean URLs are always served
  app.get('/robots.txt', (req: Request, res: Response) => {
    const base = String(process.env.SMS_SITE_URL || '').trim().replace(/\/+$/, '') || `https://${String(req.get('host') || 'bionovaac.ir').replace(/[^a-zA-Z0-9.:-]/g, '')}`;
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain; charset=utf-8').send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /admin',
      'Disallow: /superadmin',
      'Disallow: /dashboard',
      'Disallow: /account',
      'Disallow: /checkout',
      'Disallow: /attendance',
      'Disallow: /login',
      'Disallow: /register',
      'Disallow: /forgot-password',
      `Sitemap: ${base}/sitemap.xml`,
    ].join('\n'));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const base = String(process.env.SMS_SITE_URL || '').trim().replace(/\/+$/, '') || `https://${String(req.get('host') || 'bionovaac.ir').replace(/[^a-zA-Z0-9.:-]/g, '')}`;
    const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const db = peekDb();
    const staticRoutes = [
      '/', '/services', '/patient-education', '/departments', '/departments/questions',
      '/departments/subscriptions', '/departments/exams', '/departments/learn', '/departments/timed-exam',
      '/departments/shop', '/research-education', '/research', '/podcasts', '/novanotes',
      '/courses', '/archives', '/about', '/contact', '/verify-certificate', '/terms', '/privacy', '/faq'
    ];
    const courseRoutes = (db.courses || []).filter((c: any) => !c.deletedAt).map((c: any) => `/courses/${encodeURIComponent(c.id)}`);
    const articleRoutes = ((db as any).researchArticles || []).filter((a: any) => a.status === 'published' && !a.deletedAt).map((a: any) => `/research/${encodeURIComponent(a.id)}`);
    const deptRoutes = (db.departments || []).filter((d: any) => d.slug && !d.archived).map((d: any) => `/departments/${encodeURIComponent(d.slug)}`);
    const serviceRoutes = (((db as any).servicesCenter?.services || []) as any[]).filter((s: any) => s.published !== false && !s.archived).map((s: any) => `/services/${encodeURIComponent(s.slug || s.id)}`);
    const archiveRoutes = (((db as any).archives || []) as any[]).filter((a: any) => a.published !== false && !a.deletedAt).map((a: any) => `/archives/${encodeURIComponent(a.slug || a.id)}`);
    const allPaths = Array.from(new Set([...staticRoutes, ...deptRoutes, ...courseRoutes, ...articleRoutes, ...serviceRoutes, ...archiveRoutes]));
    const today = new Date().toISOString().slice(0, 10);
    const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allPaths.map((p) => `  <url><loc>${escXml(base + p)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>`;
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.type('application/xml; charset=utf-8').send(body);
  });

  app.use(express.static(path.resolve(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
      const normalized = filePath.replace(/\\/g, '/');
      if (normalized.includes('/public/fonts/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (normalized.includes('/public/team/') || normalized.includes('/public/assets/') || normalized.endsWith('/favicon.svg')) {
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      } else if (normalized.includes('/public/uploads/')) {
        res.setHeader('Cache-Control', 'private, max-age=3600');
      }
    }
  }));
  app.use('/api/audit/page-view',rateLimiter('page-view',60,60000));
  app.use('/api/auth/login', rateLimiter('login', 30, 15 * 60 * 1000));
  app.use('/api/auth/register', rateLimiter('register', 15, 15 * 60 * 1000));
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const db = readDb(); const token = tokenFrom(req);
    db.sessions = (db.sessions || []).filter((session: any) => session.tokenHash !== digestToken(token));
    writeDb(db); res.clearCookie('bionova_session_v3'); return res.json({ success: true });
  });
  app.use('/api/user/password',rateLimiter('password-change',10,15*60*1000));
  app.use('/api/user/profile',rateLimiter('profile-change',30,15*60*1000));
  app.use('/api/admin/users', (req:Request,res:Response,next:NextFunction)=>req.path.endsWith('/password')?rateLimiter('password-reset',10,15*60*1000)(req,res,next):next());
  app.use('/api/admin/staff',(req:Request,res:Response,next:NextFunction)=>['GET','HEAD'].includes(req.method)?next():res.status(410).json({error:'حساب‌ها را از پنل مدیران و کاربران مدیریت کنید.'}));
  registerV2Routes(app,{readDb,writeDb,requireAuth,requireSuperAdmin,tokenFrom,digestToken,addAuditLog,__dirname});
  app.post('/api/user/uploads/file',requireAuth,express.raw({type:'application/octet-stream',limit:'10mb'}),(req:Request,res:Response)=>{try{const name=String(req.query.name||'');if(!/\.(png|jpe?g|webp|gif)$/i.test(name))return res.status(400).json({error:'فقط تصویر PNG، JPEG، GIF یا WebP مجاز است.'});if(!Buffer.isBuffer(req.body))return res.sendStatus(400);if(req.query.purpose==='square-cover'){const issue=squareBytesError(req.body);if(issue)return res.status(400).json({error:issue});}if(req.query.purpose==='research-cover'){const error=researchCoverBytesError(req.body);if(error)return res.status(400).json({error});}res.status(201).json(saveUpload(__dirname,name,req.body))}catch(e:any){res.status(400).json({error:e.message})}});
  app.post('/api/user/course-progress',requireAuth,(req:Request,res:Response)=>{
    const authUser=(req as any).user;
    const courseId=String(req.body?.courseId||'').trim();
    if(!courseId)return res.status(400).json({error:'شناسه دوره الزامی است.'});
    const db=readDb();
    const course=(db.courses||[]).find((c:any)=>c.id===courseId);
    if(!course)return res.status(404).json({error:'دوره یافت نشد.'});
    const staff=['admin','superadmin'].includes(authUser.role);
    const enrolled=(db.orders||[]).some((o:any)=>o.userId===authUser.id&&o.serviceId===course.id&&['تأیید و پرداخت شد','تکمیل شده'].includes(o.status));
    if(!staff&&!enrolled)return res.status(403).json({error:'دسترسی فقط برای شرکت‌کنندگان تاییدشده این دوره فعال است.'});
    const target=db.users.find((u:any)=>u.id===authUser.id);
    if(!target)return res.status(404).json({error:'کاربر یافت نشد.'});
    target.progress=target.progress&&typeof target.progress==='object'?target.progress:{};
    (target as any).progressDetails=(target as any).progressDetails&&typeof (target as any).progressDetails==='object'?(target as any).progressDetails:{};
    const items:string[]=(course.sessionFiles||[]).length
      ? (course.sessionFiles||[]).map((f:any,idx:number)=>String(f.id||f.title||`session-${idx}`))
      : (course.recordings||[]).length
        ? (course.recordings||[]).map((r:any,idx:number)=>String(r.id||r.title||`rec-${idx}`))
        : ['session-0'];
    const currentList:string[]=Array.isArray((target as any).progressDetails[courseId])
      ? (target as any).progressDetails[courseId].filter((id:any)=>typeof id==='string')
      : [];
    let nextList:string[]=currentList;
    if(Array.isArray(req.body?.completedItemIds)){
      nextList=req.body.completedItemIds.filter((id:any)=>typeof id==='string'&&items.includes(id));
    }else if(typeof req.body?.itemId==='string'&&items.includes(req.body.itemId)){
      const itemId=req.body.itemId;
      const done=req.body.completed!==false;
      nextList=done?[...new Set([...currentList,itemId])]:currentList.filter(x=>x!==itemId);
    }
    const pct=items.length>0?Math.min(100,Math.round((nextList.length/items.length)*100)):0;
    (target as any).progressDetails[courseId]=nextList;
    target.progress[courseId]=pct;
    writeDb(db);
    return res.json({success:true,courseId,percent:pct,completedItemIds:nextList,progress:target.progress,progressDetails:(target as any).progressDetails});
  });
  app.post('/api/uploads/file', express.raw({type:'application/octet-stream',limit:'100mb'}), (req:Request,res:Response)=>{
    try { const actor=(req as any).user; if(actor?.role==='admin'&&!adminScopes(actor).some(s=>['content','events','support','finance'].includes(s))&&req.query.purpose!=='admin-chat')return res.status(403).json({error:'مجوز بارگذاری این نوع فایل را ندارید.'}); if(!Buffer.isBuffer(req.body))return res.status(400).json({error:'فایل باینری معتبر لازم است.'});if(req.query.purpose==='square-cover'){const issue=squareBytesError(req.body);if(issue)return res.status(400).json({error:issue});}if(req.query.purpose==='research-cover'){const error=researchCoverBytesError(req.body);if(error)return res.status(400).json({error});}if(req.query.purpose==='admin-chat'&&req.body.length>50*1024*1024)return res.status(400).json({error:'حداکثر حجم پیوست چت ۵۰ مگابایت است.'});const saved=saveUpload(__dirname,String(req.query.name||''),req.body);if(req.query.purpose==='admin-chat'){const db=readDb() as any;rememberChatFiles(db);db.privateChatFiles.push(saved.url);writeDb(db);}res.status(201).json(saved); }
    catch(e:any){res.status(400).json({error:e.message})}
  });
  app.post('/api/uploads', (req:Request,res:Response)=>{
    try { const actor=(req as any).user; if(actor?.role==='admin'&&!adminScopes(actor).some(s=>['content','events','support','finance'].includes(s)))return res.status(403).json({error:'مجوز بارگذاری فایل را ندارید.'}); if(typeof req.body.fileName!=='string'||typeof req.body.dataUrl!=='string')return res.status(400).json({error:'فایل معتبر لازم است.'});res.json(dataUrlUpload(__dirname,req.body.fileName,req.body.dataUrl)); }
    catch(e:any){res.status(400).json({error:e.message})}
  });
  app.get('/api/health', (_req: Request,res: Response)=>{ try { questionStore.db.prepare('SELECT 1').get(); res.json({ok:true}); } catch { res.status(503).json({ok:false}); } });
  app.get('/api/app/config', (_req:Request,res:Response)=>res.json({demoMode:false,hasDemoData:false,emailLoginRequired:resolveEffectiveEmailEnv(readDb(),process.env).EMAIL_LOGIN_REQUIRED==='true'}));

  app.use((error:any,_req:Request,res:Response,next:NextFunction)=>{if(error?.type==='entity.too.large')return res.status(413).json({error:'حجم فایل یا درخواست از سقف مجاز بیشتر است.'});if(error instanceof SyntaxError)return res.status(400).json({error:'ساختار JSON معتبر نیست.'});next(error)});

  // ─────────────────────────────────────────────
  // AUTHENTICATION & PERSONNEL RBAC API
  // ─────────────────────────────────────────────

  registerAuthV5(app,{readDb,writeDb,rateLimiter,createSession,systemLogger});
  registerOperationsV5(app,{readDb,writeDb,getAuthUser,root:__dirname,addAuditLog,questionStore,systemLogger,getScaleMetrics:()=>({indexedUsers:dbIndexes.userById.size,indexedSessions:dbIndexes.sessionByTokenHash.size,indexedIpBans:dbIndexes.ipBanSet.size,rateLimitBuckets:boundedLimiter.size,sqliteJournalMode:'WAL'})});
  registerSystemLogsRoutes(app,{systemLogger,requireLevel1Admin,requireSuperAdmin,addAuditLog});
  const attendanceStore=new AttendanceStore(questionStore.db,readDb);
  registerAttendanceV5(app,{store:attendanceStore,readDb,getAuthUser,rateLimiter});
  registerEventsCenterV5(app,{readDb,writeDb,getAuthUser,addAuditLog});
  registerServicesCenterV5(app,{readDb,writeDb,getAuthUser,addAuditLog,root:__dirname});
  registerArchivesRoutes(app,{readDb,writeDb,getAuthUser,addAuditLog,root:__dirname});
  registerIntegrationsRoutes(app,{readDb,writeDb,getAuthUser,requireSuperAdmin,rateLimiter,addAuditLog,deliverEmail:sendCustomEmail,onSmsConfigChanged:()=>notificationSmsWorker?.kick()});
  registerPaymentGateway(app,{readDb,writeDb,getAuthUser,addAuditLog,rateLimiter});
  // Register
  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const { name, email, password, phone, role, interests, persianFirstName, persianLastName, educationLevel, semester, major, englishFirstName, englishLastName, educationOther } = req.body;
      if (!email || !password || !name) {
        return res.status(400).json({ error: 'نام، ایمیل و رمز عبور الزامی است.' });
      }

      if (typeof email !== 'string' || typeof password !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8) return res.status(400).json({ error: 'ایمیل معتبر و رمز حداقل هشت‌کاراکتری الزامی است.' });
      if(!validEmail(email)||!validPassword(password))return res.status(400).json({error:'ایمیل معتبر و رمز عبوری با حداقل ۸ کاراکتر شامل یک حرف بزرگ انگلیسی (A–Z)، یک عدد (0–9) و یک نشانه خاص مانند !@#$% لازم است.'});
      const normalizedEmail = email.trim().toLowerCase();
      const db = readDb();

      if (db.users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        return res.status(400).json({ error: 'این ایمیل قبلاً ثبت نام شده است.' });
      }

      // Check if email is in personnel allowlist
      const allowlistEntry = db.adminAllowlist.find(a => a.email.toLowerCase() === normalizedEmail);
      const isStaff = false;
      const assignedRole = 'student';

      const passwordHash = hashPassword(password);

      const newUser = {
        id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: name.trim(),
        email: normalizedEmail,
        phone: phone || '',
        role: assignedRole,
        isStaff,
        createdAt: new Date().toISOString(),
        passwordHash,
        interests: interests || [],
        progress: {},
        persianFirstName,
        persianLastName,
        englishFirstName, englishLastName, educationOther,
        educationLevel,
        semester,
        major
      };

      db.users.push(newUser);
      writeDb(db);

      addAuditLog('USER_REGISTER', `${newUser.name} (${newUser.email})`, `نقش اختصاص یافته: ${newUser.role}`, req);

      const { passwordHash: _, ...safeUser } = newUser;
      const token = process.env.EMAIL_LOGIN_REQUIRED==='true'?'':createSession(newUser, res);

      return res.json({ user: safeUser, token, requiresLogin:!token });
    } catch (err: any) {
      return res.status(500).json({ error: 'انجام درخواست ناموفق بود.' });
    }
  });

  // Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'ایمیل و رمز عبور را وارد کنید.' });
      }

      if (typeof email !== 'string' || typeof password !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 1 || password.length > 128) return res.status(400).json({ error: 'ایمیل و رمز عبور معتبر را وارد کنید.' });
      const normalizedEmail = email.trim().toLowerCase();
      const db = readDb();
      const user = db.users.find(u => u.email?.toLowerCase() === normalizedEmail);
      const storedHash = user?.passwordHash || (user as any)?.password_hash || (user as any)?.password || '';
      const passwordMatched = verifyPasswordConstantTime(password, storedHash);

      if (!user || user.disabled || ((user as any).temporaryPasswordExpiresAt&&(user as any).temporaryPasswordExpiresAt<Date.now()) || ((user as any).accessLimit==='suspended'&&(!(user as any).limitUntil||(user as any).limitUntil>Date.now())) || !USER_ROLES.includes(user.role as any) || (user.isDemo && !demoMode) || !passwordMatched) {
        const failReason = !user
          ? 'account_not_found'
          : user.disabled
            ? 'account_disabled'
            : (user as any).temporaryPasswordExpiresAt && (user as any).temporaryPasswordExpiresAt < Date.now()
              ? 'temp_password_expired'
              : (user as any).accessLimit === 'suspended'
                ? 'account_suspended'
                : 'invalid_password';
        systemLogger.log({
          requestId: (req as any).requestId,
          level: 'warn',
          category: 'auth',
          event: 'LOGIN_FAILED',
          message: `تلاش ورود ناموفق (${failReason})`,
          userId: user?.id || null,
          userEmail: normalizedEmail,
          userName: user?.name || null,
          userRole: user?.role || null,
          ip: requestIp(req),
          method: req.method,
          route: req.path,
          status: 401,
          userAgent: String(req.headers['user-agent'] || ''),
          metadata: { reason: failReason },
        });
        return res.status(401).json({ error: 'ایمیل یا رمز عبور نامعتبر است.' });
      }

      if (!storedHash.startsWith('scrypt$')) {
        user.passwordHash = hashPassword(password);
        delete (user as any).password_hash;
        delete (user as any).password;
      }

      Object.assign(user,{lastLoginIp:requestIp(req),lastLoginAt:new Date().toISOString()});writeDb(db);
      addAuditLog('USER_LOGIN', `${user.name} (${user.email})`, `ورود موفقیت‌آمیز به عنوان ${user.role}`, req);
      systemLogger.log({
        requestId: (req as any).requestId,
        level: 'info',
        category: 'auth',
        event: 'LOGIN_SUCCESS',
        message: `ورود موفق کاربر با نقش ${user.role}`,
        userId: user.id,
        userEmail: user.email,
        userName: user.name,
        userRole: user.role,
        ip: requestIp(req),
        method: req.method,
        route: req.path,
        status: 200,
        userAgent: String(req.headers['user-agent'] || ''),
      });

      const publicUser = safeUser(user);
      const token = createSession(user, res, req);

      return res.json({ user: publicUser, token });
    } catch (err: any) {
      systemLogger.log({
        requestId: (req as any).requestId,
        level: 'error',
        category: 'auth',
        event: 'LOGIN_EXCEPTION',
        message: err?.message || 'خطای غیرمنتظره در فرایند ورود',
        ip: requestIp(req),
        method: req.method,
        route: req.path,
        status: 500,
      });
      return res.status(500).json({ error: 'انجام درخواست ناموفق بود.', requestId: (req as any).requestId });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => res.json({ user: safeUser((req as any).user) }));
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const u = getAuthUser(req);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ authenticated: Boolean(u), user: u ? safeUser(u) : null });
  });

  // Super-Admin Elevation with Elevation Code
  app.post('/api/auth/elevate',(_req:Request,res:Response)=>res.status(410).json({error:'تخصیص نقش فقط از پنل مدیر کل انجام می‌شود.'}));

  // ─────────────────────────────────────────────
  // ADMIN & PERSONNEL MANAGEMENT
  // ─────────────────────────────────────────────

  // Overview metrics
  app.get('/api/admin/overview', (req: Request, res: Response) => {
    const db = readDb();
    const metrics = {
      totalUsers: db.users.length,
      totalStaff: db.users.filter(u => u.isStaff || u.role === 'admin' || u.role === 'superadmin').length,
      totalOrders: db.orders.length,
      pendingOrders: db.orders.filter(o => o.status === 'در حال بررسی' || o.status === 'درخواست ثبت شد').length,
      totalRevenue: db.orders.filter(o=>['تأیید و پرداخت شد','تکمیل شده'].includes(o.status)).reduce((sum, o) => sum + (o.amount || 0), 0),
      totalLeads: db.telegramLeads.length,
      publishedNews: ((db as any).researchArticles||[]).filter((a:any)=>a.status==='published').length,
      activeCourses: db.courses.length,
      publishedPodcasts: db.podcasts.length,
      activeNotes: db.notes.length,
      recentAuditLogs: ((req as any).user?.role==='superadmin'?db.auditLogs:db.auditLogs.filter((log:any)=>log.actorId===(req as any).user?.id)).slice(0,10),
      allowlistCount: db.adminAllowlist.length,
      botSyncStatus: db.botConfig.status
    };
    if(!canAdmin(getAuthUser(req),'finance'))delete (metrics as any).totalRevenue;
    return res.json(metrics);
  });

  // Staff and allowlist
  app.get('/api/admin/staff', (req: Request, res: Response) => {
    const db = readDb();
    const staffUsers = db.users
      .filter(u => u.isStaff || u.role === 'admin' || u.role === 'superadmin')
      .map(({ passwordHash, ...safe }) => safe);

    return res.json({
      staffUsers,
      allowlist: db.adminAllowlist,
      elevationCodes: db.elevationCodes
    });
  });

  // Comprehensive Permissions Matrix (Available to Level 1 Admin & Super Admin)
  app.post('/api/admin/staff/allowlist', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const { email, role, notes, requesterEmail } = req.body;
      if (role && !['admin','superadmin'].includes(role)) return res.status(400).json({error:'نقش مدیریتی معتبر نیست.'});
      if (!email) return res.status(400).json({ error: 'ایمیل الزامی است.' });

      const normalizedEmail = email.trim().toLowerCase();
      const db = readDb();

      const existingIndex = db.adminAllowlist.findIndex(a => a.email.toLowerCase() === normalizedEmail);
      if (existingIndex >= 0) {
        db.adminAllowlist[existingIndex] = {
          email: normalizedEmail,
          role: role || 'admin',
          notes: notes || '',
          addedAt: new Date().toISOString(),
          addedBy: requesterEmail || 'مدیر ارشد'
        };
      } else {
        db.adminAllowlist.push({
          email: normalizedEmail,
          role: role || 'admin',
          notes: notes || '',
          addedAt: new Date().toISOString(),
          addedBy: requesterEmail || 'مدیر ارشد'
        });
      }

      // If user already exists, update role immediately
      const targetUser = db.users.find(u => u.email.toLowerCase() === normalizedEmail);
      if (targetUser) {
        targetUser.role = role || 'admin';
        targetUser.isStaff = true;
      }

      writeDb(db);
      addAuditLog('ALLOWLIST_ADD', (req as any).user.name, `افزودن ${normalizedEmail} به عنوان ${role}`, req);

      return res.json({ success: true, allowlist: db.adminAllowlist });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Remove email from allowlist (Guarded: Only Super Admin)
  app.delete('/api/admin/staff/allowlist/:email', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const email = decodeURIComponent(req.params.email).toLowerCase();
      if (email === OWNER_EMAIL) {
        return res.status(403).json({ error: 'حذف ایمیل مدیر اصلی سیستم غیرمجاز است.' });
      }

      const db = readDb();
      db.adminAllowlist = db.adminAllowlist.filter(a => a.email.toLowerCase() !== email);

      const targetUser = db.users.find(u => u.email.toLowerCase() === email);
      if (targetUser) {
        targetUser.role = 'student';
        targetUser.isStaff = false;
      }

      writeDb(db);
      addAuditLog('ALLOWLIST_REMOVE', (req as any).user.name, `حذف دسترسی پرسنل برای ${email}`, req);

      return res.json({ success: true, allowlist: db.adminAllowlist });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Generate elevation code (Guarded: Only Super Admin)
  app.post('/api/admin/staff/generate-code', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const { role, maxUses, expiresAt, requesterEmail } = req.body;
      if (role && !['admin','superadmin'].includes(role)) return res.status(400).json({error:'نقش مدیریتی معتبر نیست.'});
      const code = `BIO-${role?.toUpperCase() || 'ADMIN'}-${crypto.randomBytes(16).toString('hex').toUpperCase()}`;

      const db = readDb();
      const newCode = {
        code,
        role: role || 'admin',
        maxUses: Number(maxUses) || 5,
        usedCount: 0,
        createdBy: (req as any).user.name || requesterEmail || 'مدیر ارشد',
        expiresAt: expiresAt || '2027-12-31'
      };

      db.elevationCodes.push(newCode);
      writeDb(db);

      addAuditLog('GENERATE_ELEVATION_CODE', (req as any).user.name, `تولید کد ارتقای جدید با نقش ${role}`, req);

      return res.json({ success: true, code: newCode });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Audit logs (server-side filtering, role enrichment & strict auth)
  const AUDIT_CATEGORIES: Record<string, Set<string>> = {
    password: new Set(['PASSWORD_OVERRIDE', 'RESET_USER_PASSWORD', 'CHANGE_PASSWORD']),
    config: new Set([
      'UPDATE_SMS_INTEGRATION',
      'UPDATE_EMAIL_INTEGRATION',
      'SEND_OFFICIAL_EMAIL',
      'UPDATE_SITE_SETTINGS',
      'UPDATE_SITE_CONTENT',
      'UPDATE_BANK_DETAILS',
      'CREATE_API_KEY',
      'REVOKE_API_KEY',
    ]),
    users: new Set([
      'CREATE_USER',
      'EDIT_USER_PROFILE',
      'CHANGE_ROLE',
      'UPDATE_PERMISSIONS',
      'TOGGLE_USER_STATUS',
      'USER_LIMIT',
      'GENERATE_ELEVATION_CODE',
    ]),
    security: new Set([
      'BAN_IP',
      'UNBAN_IP',
      'REVOKE_SESSION',
      'REVOKE_ALL_OTHER_SESSIONS',
      'PASSWORD_OVERRIDE',
      'RESET_USER_PASSWORD',
      'PURGE_RECYCLE_BIN',
      'PURGE_QUESTION_TRASH',
    ]),
    content: new Set([
      'DEPARTMENT_CREATE',
      'DEPARTMENT_UPDATE',
      'DEPARTMENT_REORDER',
      'DEPARTMENT_ARCHIVE',
      'DEPARTMENT_DELETE',
      'DEPARTMENT_BULK_STATUS',
      'DEPARTMENT_BULK_DELETE',
      'CMS_UPDATE_DEPARTMENTS',
      'CMS_ADD_NOTE',
      'CMS_DELETE_NOTE',
      'CREATE_RESOURCE',
      'UPDATE_RESOURCE',
      'BATCH_UPDATE_RESOURCES',
      'DELETE_RESOURCE',
      'UPDATE_RESEARCH_ARTICLE',
      'DELETE_RESEARCH_ARTICLE',
    ]),
  };
  const SUPERADMIN_SENSITIVE_ACTIONS = new Set([
    ...AUDIT_CATEGORIES.password,
    ...AUDIT_CATEGORIES.config,
    ...AUDIT_CATEGORIES.users,
    ...AUDIT_CATEGORIES.security,
  ]);
  const classifyAuditCategory = (action: string): string => {
    const code = String(action || '');
    if (AUDIT_CATEGORIES.password.has(code)) return 'password';
    if (AUDIT_CATEGORIES.config.has(code)) return 'config';
    if (AUDIT_CATEGORIES.users.has(code)) return 'users';
    if (AUDIT_CATEGORIES.security.has(code)) return 'security';
    if (AUDIT_CATEGORIES.content.has(code) || code.startsWith('DEPARTMENT_') || code.startsWith('CMS_')) return 'content';
    return 'other';
  };

  app.get('/api/admin/audit-logs', (req: Request, res: Response) => {
    const actor = getAuthUser(req);
    if (!actor || !['superadmin', 'admin'].includes(actor.role)) {
      return res.status(401).json({ error: 'احراز هویت مدیر الزامی است.' });
    }
    res.setHeader('Cache-Control', 'no-store');
    const db = readDb();
    const roleByUserId = new Map<string, string>();
    for (const u of db.users || []) {
      if (u?.id && u?.role) roleByUserId.set(String(u.id), String(u.role));
    }

    const scopedRaw = actor.role === 'superadmin'
      ? (db.auditLogs || [])
      : (db.auditLogs || []).filter((log: any) => log.actorId === actor.id);

    const enriched = scopedRaw.map((log: any) => {
      const actorRole = log.actorRole || (log.actorId ? roleByUserId.get(String(log.actorId)) || null : null);
      return {
        ...log,
        actorRole,
        category: classifyAuditCategory(log.action),
      };
    });

    const rawQ = typeof req.query.q === 'string' ? req.query.q : typeof req.query.search === 'string' ? req.query.search : '';
    const q = rawQ.trim().slice(0, 120).toLowerCase();
    const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'all';
    const actionFilter = typeof req.query.action === 'string' ? req.query.action.trim().slice(0, 80) : 'all';
    const superadminOnly = req.query.superadminOnly === '1' || req.query.superadminOnly === 'true';
    const includeMeta = req.query.includeMeta === '1' || req.query.includeMeta === 'true';
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.floor(rawLimit)) : 0;

    const counts = {
      total: enriched.length,
      password: 0,
      config: 0,
      users: 0,
      security: 0,
      content: 0,
      superadmin: 0,
    };
    const actionTypeSet = new Set<string>();
    for (const log of enriched) {
      if (log.action) actionTypeSet.add(String(log.action));
      if (AUDIT_CATEGORIES.password.has(log.action)) counts.password++;
      if (AUDIT_CATEGORIES.config.has(log.action)) counts.config++;
      if (AUDIT_CATEGORIES.users.has(log.action)) counts.users++;
      if (AUDIT_CATEGORIES.security.has(log.action)) counts.security++;
      if (classifyAuditCategory(log.action) === 'content') counts.content++;
      if (log.actorRole === 'superadmin' || SUPERADMIN_SENSITIVE_ACTIONS.has(log.action)) counts.superadmin++;
    }

    let filtered = enriched.filter((log: any) => {
      if (superadminOnly) {
        const isSuper = log.actorRole === 'superadmin' || SUPERADMIN_SENSITIVE_ACTIONS.has(log.action);
        if (!isSuper) return false;
      }
      if (category && category !== 'all') {
        const set = AUDIT_CATEGORIES[category];
        if (category === 'content') {
          if (classifyAuditCategory(log.action) !== 'content') return false;
        } else if (set) {
          if (!set.has(log.action)) return false;
        } else if (category === 'other') {
          if (classifyAuditCategory(log.action) !== 'other') return false;
        }
      }
      if (actionFilter && actionFilter !== 'all' && log.action !== actionFilter) {
        return false;
      }
      if (q) {
        const haystack = `${log.action || ''} ${log.performedBy || ''} ${log.target || ''} ${log.ip || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const filteredCount = filtered.length;
    if (limit > 0) {
      filtered = filtered.slice(0, limit);
    }

    if (includeMeta) {
      return res.json({
        items: filtered,
        total: enriched.length,
        filteredCount,
        counts,
        actionTypes: [...actionTypeSet].sort(),
      });
    }
    return res.json(filtered);
  });

  // Centralized Client Runtime Error Monitoring
  const CLIENT_ERROR_SOURCES = new Set(['react_error_boundary', 'window_error', 'unhandled_rejection', 'manual']);
  const MAX_CLIENT_ERRORS_STORED = 500;
  const redactClientErrorField = (value: unknown, maxLen: number): string => {
    if (typeof value !== 'string') return '';
    return value
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
      .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]')
      .replace(/([?&](?:token|access_token|refresh_token|api_key|apikey|key|secret|password|passwd|auth|session|code)=)[^&#\s]+/gi, '$1[REDACTED]')
      .replace(/((?:password|passwd|secret|token|authorization|cookie)\s*[:=]\s*["']?)[^\s"',;}{]+/gi, '$1[REDACTED]')
      .trim()
      .slice(0, maxLen);
  };

  app.post('/api/client-errors', rateLimiter('client-errors', 20, 5 * 60 * 1000), (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'ساختار گزارش خطا معتبر نیست.' });
    }
    const source = typeof req.body.source === 'string' && CLIENT_ERROR_SOURCES.has(req.body.source)
      ? req.body.source
      : null;
    const message = redactClientErrorField(req.body.message, 500);
    if (!source || !message) {
      return res.status(400).json({ error: 'منبع و شرح خطا الزامی است.' });
    }

    const name = redactClientErrorField(req.body.name || 'Error', 120) || 'Error';
    const stack = redactClientErrorField(req.body.stack || '', 4000);
    // Ignore benign Vite dev-HMR WebSocket disconnect noise in proxied/disabled-HMR environments
    if (
      /websocket closed without opened|failed to connect to websocket/i.test(message) ||
      (/\/@vite\/client/i.test(stack) && /websocket|hmr/i.test(message))
    ) {
      return res.status(200).json({ accepted: false, ignored: true });
    }
    const componentStack = redactClientErrorField(req.body.componentStack || '', 3000);
    const rawRoute = redactClientErrorField(req.body.route || '/', 300).split(/[?#]/)[0] || '/';
    const route = rawRoute.startsWith('/') ? rawRoute : `/${rawRoute}`;
    const context = redactClientErrorField(req.body.context || '', 240);
    const viewport = redactClientErrorField(req.body.viewport || '', 32);
    const language = redactClientErrorField(req.body.language || '', 32);
    const userAgent = redactClientErrorField(req.headers['user-agent'] || '', 300);

    // Derive actor and IP strictly on the server (never trust client-provided user fields)
    const actor = getAuthUser(req);
    const ip = requestIp(req);
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    const db: any = readDb();
    if (!Array.isArray(db.clientErrors)) db.clientErrors = [];

    const existing = db.clientErrors.find((item: any) =>
      item.source === source &&
      item.name === name &&
      item.message === message &&
      item.route === route &&
      item.ip === ip &&
      nowMs - new Date(item.lastSeenAt || item.createdAt || 0).getTime() < 60_000
    );

    if (existing) {
      existing.occurrences = Number(existing.occurrences || 1) + 1;
      existing.lastSeenAt = nowIso;
      writeDb(db);
      return res.status(201).json({ accepted: true, id: existing.id });
    }

    const id = `ERR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const entry = {
      id,
      source,
      name,
      message,
      stack,
      componentStack,
      route,
      context,
      viewport,
      language,
      userAgent,
      ip,
      userId: actor ? actor.id : null,
      userRole: actor ? actor.role : 'guest',
      userName: actor ? actor.name : null,
      occurrences: 1,
      createdAt: nowIso,
      lastSeenAt: nowIso,
    };

    db.clientErrors.unshift(entry);
    if (db.clientErrors.length > MAX_CLIENT_ERRORS_STORED) {
      db.clientErrors = db.clientErrors.slice(0, MAX_CLIENT_ERRORS_STORED);
    }
    writeDb(db);
    systemLogger.log({
      requestId: id,
      level: source === 'react_error_boundary' ? 'error' : 'warn',
      category: 'client_error',
      event: `CLIENT_${source.toUpperCase()}`,
      message: `${name}: ${message}`,
      userId: actor ? actor.id : null,
      userEmail: actor ? actor.email : null,
      userName: actor ? actor.name : null,
      userRole: actor ? actor.role : 'guest',
      ip,
      method: 'CLIENT',
      route,
      status: 0,
      userAgent,
      metadata: { viewport, language, context, stack: stack.slice(0, 300) },
    });
    console.warn(`[CLIENT_ERROR] ${id} (${source}) ${route}: ${name}: ${message.slice(0, 140)}`);
    return res.status(201).json({ accepted: true, id });
  });

  app.get('/api/admin/client-errors', requireLevel1Admin, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const db: any = readDb();
    const all: any[] = Array.isArray(db.clientErrors) ? db.clientErrors : [];
    const sourceFilter = typeof req.query.source === 'string' && CLIENT_ERROR_SOURCES.has(req.query.source)
      ? req.query.source
      : null;
    const filtered = sourceFilter ? all.filter((item) => item.source === sourceFilter) : all;
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 100;
    return res.json({ items: filtered.slice(0, limit), total: filtered.length });
  });

  app.delete('/api/admin/client-errors', requireSuperAdmin, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const db: any = readDb();
    const cleared = Array.isArray(db.clientErrors) ? db.clientErrors.length : 0;
    db.clientErrors = [];
    writeDb(db);
    addAuditLog('CLIENT_ERRORS_CLEARED', (req as any).user.name, `پاک‌سازی ${cleared} گزارش خطای سمت کاربر`, req);
    return res.json({ success: true, cleared });
  });

  // ─────────────────────────────────────────────
  // CMS CONTENT ENDPOINTS
  // ─────────────────────────────────────────────

  // The question dataset is authoritative in SQLite. Legacy array replacement is intentionally disabled.
  const questionEditor = (req: Request, res: Response, next: NextFunction) => {
    const user = getAuthUser(req);
    if (!user || !['superadmin','admin'].includes(user.role)) return res.status(user ? 403 : 401).json({ error: 'دسترسی ویرایش بانک سؤال لازم است.' });
    (req as any).user = user; next();
  };
  const questionAction = (fn: (req: Request, res: Response) => any) => (req: Request, res: Response) => {
    try { return fn(req, res); } catch (err: any) { console.error('Question bank:', err.message); return res.status(err instanceof QuestionError ? err.status : 500).json({ error: err instanceof QuestionError ? err.message : 'ذخیره‌سازی سؤال ناموفق بود؛ دوباره تلاش کنید.' }); }
  };
  registerPlansV5(app,{readDb,writeDb,getAuthUser,questionStore});
  registerSms(app,{readDb,writeDb,getAuthUser});
  registerAutomaticSms(app,{readDb,getAuthUser});
  registerTeamCms(app,{readDb,writeDb,getAuthUser,addAuditLog});
  registerAdminActions(app,{readDb,writeDb,getAuthUser});
  registerAdminWorkspaceV6(app,{readDb,writeDb,getAuthUser,root:__dirname,addAuditLog,questionStore,systemLogger});
  registerExamsV5(app,{store:questionStore,readDb,getAuthUser,rateLimiter});
  registerStudyV5(app,{store:questionStore,readDb,getAuthUser});
  registerLearning(app,{store:questionStore,readDb,getAuthUser,rateLimiter});
  app.get('/api/questions/facets', questionAction((req, res) => res.json(questionStore.facets(req.query))));
  app.get('/api/questions', questionAction((req, res) => {
    const access = questionAccess(readDb(), getAuthUser(req));
    const { collectionScopes: _ignoredScopes, ...safeParams } = (req.query || {}) as Record<string, any>;
    const query={...safeParams,...(typeof req.query.collection==='string'?{collectionScopes:collectionScopes(readDb(),getAuthUser(req),req.query.collection)}:{})};
    const result = questionStore.list(query, false, access.staff ? null : access.scopes);
    const totalMatching = questionStore.list({ ...query, limit: 1 }).total;
    res.json({ ...result, access: { ...access, totalMatching, lockedCount: totalMatching-result.total } });
  }));
  app.get('/api/question-subscriptions', (req: Request, res: Response) => {
    const db=readDb(), user=getAuthUser(req), now=Date.now();
    res.json({
      plans: subscriptionPlans(db).map((p:any)=>({...p,matchingCount:questionStore.list({scope:p.scope||{system:p.system},limit:1},false,null).total})),
      access: questionAccess(db,user,now),
      orders: user
        ? db.orders
            .filter((o:any)=>o.userId===user.id && o.serviceType==='question_subscription')
            .map((o:any)=>({...o,lifecycleState:getSubscriptionLifecycleState(o,now)}))
        : []
    });
  });
  app.post('/api/question-subscriptions/receipt', requireAuth, rateLimiter('question-subscriptions',10,600000), (req: Request, res: Response) => {
    const db:any=readDb(), user=(req as any).user;
    const plan=subscriptionPlans(db).find(p=>p.system===req.body.system && p.enabled);
    if(!plan || !Number.isSafeInteger(plan.priceToman) || plan.priceToman<=0) return res.status(400).json({error:'این اشتراک اکنون قابل خرید نیست.'});
    let baseAfterDiscountToman=plan.priceToman;
    let appliedDiscountCode:string|undefined=undefined;
    const rawCode=String(req.body.discountCode||'').trim().toUpperCase();
    if(rawCode){
      const discount=(db.discountCodes||[]).find((item:any)=>String(item.code||'').trim().toUpperCase()===rawCode&&item.isActive!==false&&item.active!==false&&(!item.expiresAt||Number.isNaN(new Date(item.expiresAt).getTime())||new Date(item.expiresAt).getTime()>=Date.now())&&(!item.maxUses||Number(item.usedCount||0)<Number(item.maxUses)));
      if(!discount)return res.status(400).json({error:'کد تخفیف واردشده معتبر یا منقضی است.'});
      const pct=Math.max(0,Math.min(100,Number(discount.percent)||0));
      baseAfterDiscountToman=Math.max(0,baseAfterDiscountToman-Math.round((baseAfterDiscountToman*pct)/100));
      appliedDiscountCode=String(discount.code);
      discount.usedCount=Number(discount.usedCount||0)+1;
    }
    const taxRatePercent=normalizeTaxRatePercent(db?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT);
    const taxBreakdown=calculateTaxBreakdown(baseAfterDiscountToman, taxRatePercent);
    const finalToman=taxBreakdown.finalTotalToman;
    const trackingCode=normalizeText(req.body.trackingCode||'');
    const receiptImageUrl=typeof req.body.receiptImageUrl==='string'?req.body.receiptImageUrl.trim():'';
    if(finalToman>0&&!/^[0-9]{4,30}$/.test(trackingCode))return res.status(400).json({error:'شماره پیگیری بانکی معتبر (۴ تا ۳۰ رقم) لازم است.'});
    if(req.body.amount!==undefined && Number(req.body.amount)!==taxBreakdown.finalTotalRial)return res.status(400).json({error:'مبلغ سفارش با قیمت اشتراک و مالیات مطابقت ندارد.'});
    if(req.body.amountToman!==undefined && Number(req.body.amountToman)!==finalToman)return res.status(400).json({error:'مبلغ تومانی سفارش با قیمت اشتراک و مالیات مطابقت ندارد.'});
    if(finalToman>0&&db.orders.some((o:any)=>normalizeText(o.receipt?.trackingCode)===trackingCode))return res.status(409).json({error:'این شماره پیگیری قبلاً ثبت شده است.'});
    if(db.orders.some((o:any)=>o.userId===user.id && o.serviceType==='question_subscription' && o.subscriptionSystem===plan.system && ['در انتظار تأیید رسید','در حال بررسی'].includes(o.status)))return res.status(409).json({error:'درخواست همین عضو در انتظار بررسی مالی است. وضعیت را از سوابق خرید ببینید.'});
    const isFreeNow=finalToman===0;
    const order:any={id:crypto.randomUUID(),userId:user.id,userName:user.name,userEmail:user.email,userPhone:user.phone||'',serviceType:'question_subscription',serviceId:QUESTION_SERVICE_PREFIX+plan.system,serviceTitle:plan.title,subscriptionSystem:plan.system,subscriptionScope:structuredClone(plan.scope||{system:plan.system}),subscriptionDurationDays:plan.durationDays,subtotalBeforeTaxToman:taxBreakdown.baseToman,taxRatePercent:taxBreakdown.taxRatePercent,taxAmountToman:taxBreakdown.taxAmountToman,taxAmountRial:taxBreakdown.taxAmountRial,amount:taxBreakdown.finalTotalRial,amountToman:finalToman,discountCode:appliedDiscountCode,status:isFreeNow?'تأیید و پرداخت شد':'در انتظار تأیید رسید',receipt:{trackingCode:isFreeNow?(trackingCode||'FREE-DISCOUNT'):trackingCode,payerName:String(req.body.payerName||user.name).slice(0,120),payerCardEnd:String(req.body.payerCardEnd||'').slice(-4),receiptImageUrl:receiptImageUrl||undefined,submittedAt:new Date().toISOString()},note:String(req.body.note||'').slice(0,2000),createdAt:new Date().toISOString()};
    if(isFreeNow){activateQuestionSubscription(db,order,user.name||'سیستم تخفیف');}
    db.orders.unshift(order); writeDb(db); addAuditLog('QUESTION_SUBSCRIPTION_RECEIPT',user.name,order.id,req);
    res.status(201).json({order,message:isFreeNow?'اشتراک شما با تخفیف ۱۰۰٪ بلافاصله فعال شد.':'رسید ثبت شد. اشتراک پس از تأیید پرداخت توسط مسئول مالی فعال می‌شود.'});
  });
  app.use('/api/admin/questions', questionEditor);
  app.get('/api/admin/questions/subscription-plans', requireSuperAdmin, (req: Request, res: Response)=>res.json(subscriptionPlans(readDb())));
  app.put('/api/admin/questions/subscription-plans', requireSuperAdmin, (req: Request, res: Response)=>{
    const plans=req.body.plans;
    if(!Array.isArray(plans) || plans.length!==questionOrgans.length || new Set(plans.map(p=>p.system)).size!==questionOrgans.length || plans.some(p=>!questionOrgans.some(s=>s.id===p.system) || !Number.isSafeInteger(p.priceToman) || p.priceToman<1000 || p.priceToman>100000000 || !Number.isInteger(p.durationDays) || p.durationDays<1 || p.durationDays>3660 || typeof p.enabled!=='boolean'))return res.status(400).json({error:'پلن‌ها باید عضو معتبر، مبلغ تومانی و مدت روز معتبر داشته باشند.'});
    const db:any=readDb();db.questionSubscriptionPlans=Object.fromEntries(plans.map(p=>[p.system,{priceToman:p.priceToman,durationDays:p.durationDays,enabled:p.enabled}]));writeDb(db);addAuditLog('QUESTION_SUBSCRIPTION_PLANS',(req as any).user.name,'تنظیم اشتراک اعضا',req);res.json(subscriptionPlans(db));
  });
  app.get('/api/admin/questions/export', questionAction((_req, res) => {
    res.setHeader('Content-Disposition', `attachment; filename="bionova-questions-${Date.now()}.json"`);
    res.json(questionStore.export());
  }));
  app.post('/api/admin/questions/import/preview', questionAction((req, res) => {
    const { items, duplicates, errors } = questionStore.previewImport(req.body); res.json({ ready: items.length, duplicates, errors });
  }));
  app.post('/api/admin/questions/import', questionAction((req, res) => res.json(questionStore.import(req.body, (req as any).user.id))));
  app.get('/api/admin/questions', questionAction((req, res) => res.json(questionStore.list(req.query, true))));
  app.post('/api/admin/questions', questionAction((req, res) => { questionStore.backup(); res.status(201).json(questionStore.save(req.body, (req as any).user.id)); }));
  app.get('/api/admin/questions/:id/history', questionAction((req, res) => res.json(questionStore.history(req.params.id))));
  app.put('/api/admin/questions/:id', questionAction((req, res) => { questionStore.backup(); res.json(questionStore.save(req.body, (req as any).user.id, req.params.id)); }));
  app.delete('/api/admin/questions/:id', questionAction((req, res) => res.json(questionStore.setDeleted(req.params.id, req.body.version, true, (req as any).user.id))));
  app.post('/api/admin/questions/:id/restore', questionAction((req, res) => res.json(questionStore.setDeleted(req.params.id, req.body.version, false, (req as any).user.id))));
  app.put('/api/cms/questions', (_req: Request, res: Response) => res.status(409).json({ error: 'برای محافظت از دیتاست، ثبت و ویرایش سؤال را از فرم جدید بانک سؤال انجام دهید.' }));

  app.get('/api/cms/all', (req: Request, res: Response) => {
    const db = peekDb(); const user = getAuthUser(req); const staff = user && ['superadmin','admin'].includes(user.role);
    res.setHeader('Cache-Control', user ? 'private, no-cache' : 'public, max-age=15, stale-while-revalidate=60');
    const unifiedDeps = buildUnifiedTaxonomy(db).departments.map((d: any) => ({ id: d.id, title: d.label, titleEn: d.titleEn || '', slug: d.slug || d.id, description: d.description || '', image: d.image || '', icon: d.icon || '', visible: d.visible !== false, archived: Boolean(d.archived), order: d.order ?? 99 }));
    return res.json({ site: db.siteSettings || {}, departments: staff ? unifiedDeps : unifiedDeps.filter((d: any) => !d.archived && d.visible !== false), team: db.team || [], courses: (db.courses || []).map((course: any) => { const { onlineAccessUrl, sessionFiles, recordings, waitlist, ...safe } = course; const enrolled = user && db.orders.some((o: any) => o.userId === user.id && o.serviceId === course.id && ['تأیید و پرداخت شد','تکمیل شده'].includes(o.status)); const canRead = staff || enrolled; return { ...safe, onlineAccessUrl: canRead && course.onlineLinkReleased ? onlineAccessUrl : undefined, recordings: canRead ? recordings : [], sessionFiles: canRead ? sessionFiles : (sessionFiles || []).map(({ fileUrl, ...file }: any) => file) }; }), news: (db.researchArticles || []).filter((a: any) => a.status === 'published').map((a:any)=>withResearchAuthor(a,db.users)), podcasts: (db.podcasts || []).filter((p:any)=>staff || p.published!==false && !p.deletedAt), notes: db.notes || [], questions: [], departmentResources: ((db.departmentResources || []).filter((r: any) => staff || r.publicationStatus === 'published')).map((r: any) => ({ ...r, readTimeMinutes: calculateDepartmentResourceReadTime(r) })), discountCodes: staff ? db.discountCodes : [], telegramLeads: staff ? db.telegramLeads : [] });
  });

  for (const [endpoint, key] of [['courses', 'courses'], ['notes', 'notes'], ['discounts', 'discountCodes']] as const) {
    app.put(`/api/cms/${endpoint}`, (req: Request, res: Response) => {
      if (!Array.isArray(req.body)) return res.status(400).json({ error: 'فهرست معتبر الزامی است.' });
      const db = readDb();
      if(key==='courses')for(const c of req.body){const old=db.courses.find((v:any)=>v.id===c.id);if((!old||c.startsAt!==old.startsAt)&&(!c.startsAt||!Number.isFinite(Date.parse(c.startsAt))))return res.status(400).json({error:'تاریخ و ساعت شروع معتبر لازم است.'});if(!old||c.imageUrl!==old.imageUrl){const issue=squareImageError(__dirname,c.imageUrl);if(issue)return res.status(400).json({error:issue});}if(!old||c.bannerUrl!==old.bannerUrl){if(!c.bannerUrl)return res.status(400).json({error:'بنر کارگاه لازم است.'});const issue=researchCoverError(__dirname,{coverUrl:c.bannerUrl});if(issue)return res.status(400).json({error:issue});}}
      (db as any)[key] = key==='courses'?req.body.map((c:any)=>({...db.courses.find((v:any)=>v.id===c.id),...c})):req.body;
      writeDb(db); return res.json({ success: true, items: (db as any)[key] });
    });
  }
  app.put('/api/cms/media', (req: Request, res: Response) => {
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'فهرست محتوا معتبر نیست.' });
    const db = readDb();
    const requestedPodcasts=req.body.filter((item:any)=>item.type==='podcast');
    if(JSON.stringify(requestedPodcasts)!==JSON.stringify(db.podcasts||[]))return res.status(409).json({error:'پادکست را از پنل جداگانه پادکست ثبت و ویرایش کنید.'});
    const news = req.body.filter((item: any) => item.type === 'news');
    for(const item of news){
      const previous=(db.researchArticles||[]).find((a:any)=>a.id===item.id);
      const candidate={...item,body:item.content||item.body||item.description||''};
      const changed=!previous||previous.status!=='published'||item.coverUrl!==previous.coverUrl||item.coverImage!==previous.coverImage||JSON.stringify(item.tags||[])!==JSON.stringify(previous.tags||[])||candidate.body!==(previous.body||previous.content||'')||JSON.stringify(item.references||[])!==JSON.stringify(previous.references||[])||item.sourceUrl!==previous.sourceUrl;
      if(changed){const coverIssue=researchCoverError(__dirname,candidate);if(coverIssue)return res.status(400).json({error:coverIssue});}
      if(item.published!==false&&changed){const issue=researchPublicationError(candidate);if(issue)return res.status(400).json({error:issue});}
    }
    db.news = news;
    const pending = (db.researchArticles || []).filter((item: any) => item.status !== 'published');
    db.researchArticles = [...news.map((item:any)=>{
      const existing=(db.researchArticles||[]).find((a:any)=>a.id===item.id);
      const authorId=existing?.authorId||existing?.submittedBy||(req as any).user.id;
      const authorAccount=db.users.find((account:any)=>account.id===authorId);
      return {...item,tags:researchKeywords(item.tags),authorId,submittedBy:existing?.submittedBy||authorId,summary:item.description||item.summary||'',body:item.content||item.body||item.description||'',content:item.content||item.body||item.description||'',status:item.published===false?'draft':'published',references:item.references||[],authorName:authorAccount?.name||existing?.authorName||'نویسنده',authorAvatar:authorAccount?.avatarUrl||'',authorAvatarUrl:authorAccount?.avatarUrl||''};
    }), ...pending.filter((item:any)=>!news.some((n:any)=>n.id===item.id))];
    writeDb(db); return res.json({ success: true });
  });
  app.delete('/api/admin/demo-data', async(req: Request, res: Response) => {
    try{await fullBackups.create()}catch(e:any){return res.status(409).json({error:'پیش از پاکسازی باید بکاپ کامل ساخته شود: '+e.message})}
    const db = readDb(); questionStore.clearDemo((req as any).user.id); clearDemoData(db); writeDb(db);
    return res.json({ success: true, message: 'داده‌های نمونهٔ علامت‌گذاری‌شده حذف شدند.' });
  });
  app.get('/api/cms/media', (req: Request, res: Response) => { const db = peekDb(); const staff=['superadmin','admin'].includes(getAuthUser(req)?.role); return res.json({ news:(db.news||[]).filter((n:any)=>staff||n.published!==false), podcasts:(db.podcasts||[]).filter((p:any)=>staff||p.published!==false&&!p.deletedAt) }); });

  // News CRUD
  app.post('/api/cms/news', (req: Request, res: Response) => {
    const db = readDb();
    const item = { ...req.body, id: `news-${Date.now()}` };
    db.news.unshift(item);
    writeDb(db);
    addAuditLog('CMS_ADD_NEWS', 'مدیر محتوا', item.title, req);
    return res.json({ success: true, item, news: db.news });
  });

  app.put('/api/cms/news/:id', (req: Request, res: Response) => {
    const db = readDb();
    const index = db.news.findIndex(n => n.id === req.params.id);
    if (index >= 0) {
      db.news[index] = { ...db.news[index], ...req.body };
      writeDb(db);
      addAuditLog('CMS_UPDATE_NEWS', 'مدیر محتوا', db.news[index].title, req);
      return res.json({ success: true, item: db.news[index], news: db.news });
    }
    return res.status(404).json({ error: 'خبر یافت نشد' });
  });

  app.delete('/api/cms/news/:id', (req: Request, res: Response) => {
    const db = readDb();
    db.news = db.news.filter(n => n.id !== req.params.id);
    writeDb(db);
    addAuditLog('CMS_DELETE_NEWS', 'مدیر محتوا', req.params.id, req);
    return res.json({ success: true, news: db.news });
  });

  app.get('/api/cms/podcasts',(req:Request,res:Response)=>{const staff=['superadmin','admin'].includes(getAuthUser(req)?.role);res.json(peekDb().podcasts.filter((p:any)=>staff||p.published!==false&&!p.deletedAt))});
  // Podcasts CRUD
  app.post('/api/cms/podcasts', (req: Request, res: Response) => {
    const db = readDb();
    if(!String(req.body.title||'').trim())return res.status(400).json({error:'عنوان پادکست الزامی است.'});
    if(req.body.published!==false&&!(localAsset(__dirname,req.body.audioUrl)&&/\.(mp3|ogg)$/i.test(req.body.audioUrl)))return res.status(400).json({error:'برای انتشار، فایل MP3 یا OGG واقعی روی سرور بارگذاری کنید.'});
    const durationIssue=podcastDurationError(req.body);if(durationIssue)return res.status(400).json({error:durationIssue});
    const item = { ...req.body, type:'podcast', id: crypto.randomUUID(),createdAt:new Date().toISOString() };
    db.podcasts.unshift(item);
    writeDb(db);
    addAuditLog('CMS_ADD_PODCAST', 'مدیر محتوا', item.title, req);
    return res.json({ success: true, item, podcasts: db.podcasts });
  });

  app.put('/api/cms/podcasts/:id', (req: Request, res: Response) => {
    const db = readDb();
    const index = db.podcasts.findIndex(p => p.id === req.params.id);
    if (index >= 0) {
      const updated={...db.podcasts[index],...req.body,id:db.podcasts[index].id,type:'podcast'};const issue=podcastDurationError(updated);if(issue)return res.status(400).json({error:issue});
      if(updated.published!==false&&!(localAsset(__dirname,updated.audioUrl)&&/\.(mp3|ogg)$/i.test(updated.audioUrl)))return res.status(400).json({error:'فایل MP3 یا OGG واقعی روی سرور لازم است.'});
      db.podcasts[index] = updated;
      writeDb(db);
      addAuditLog('CMS_UPDATE_PODCAST', 'مدیر محتوا', db.podcasts[index].title, req);
      return res.json({ success: true, item: db.podcasts[index], podcasts: db.podcasts });
    }
    return res.status(404).json({ error: 'پادکست یافت نشد' });
  });

  app.delete('/api/cms/podcasts/:id', (req: Request, res: Response) => {
    const db = readDb();
    const podcast=db.podcasts.find(p=>p.id===req.params.id);if(!podcast)return res.status(404).json({error:'پادکست پیدا نشد.'});Object.assign(podcast,{published:false,deletedAt:new Date().toISOString()});
    writeDb(db);
    addAuditLog('CMS_DELETE_PODCAST', 'مدیر محتوا', req.params.id, req);
    return res.json({ success: true, podcasts: db.podcasts });
  });

  // Courses CRUD
  app.post('/api/cms/courses', (req: Request, res: Response) => {
    const db = readDb();
    const item = { ...req.body, id: `course-${Date.now()}` };
    db.courses.unshift(item);
    writeDb(db);
    addAuditLog('CMS_ADD_COURSE', 'مدیر آموزش', item.title, req);
    return res.json({ success: true, item, courses: db.courses });
  });

  app.delete('/api/cms/courses/:id', (req: Request, res: Response) => {
    const db = readDb();
    db.courses = db.courses.filter(c => c.id !== req.params.id);
    writeDb(db);
    addAuditLog('CMS_DELETE_COURSE', 'مدیر آموزش', req.params.id, req);
    return res.json({ success: true, courses: db.courses });
  });

  // Update Course / Event Details
  app.put('/api/cms/courses/:id', (req: Request, res: Response) => {
    const db = readDb();
    const idx = db.courses.findIndex(c => c.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'دوره مورد نظر یافت نشد.' });
    }
    db.courses[idx] = { ...db.courses[idx], ...req.body };
    writeDb(db);
    addAuditLog('CMS_UPDATE_COURSE', 'مدیر رویدادها', db.courses[idx].title, req);
    return res.json({ success: true, course: db.courses[idx], courses: db.courses });
  });

  // Release Online Meeting Platform Link (e.g. 3 hours before event or when ready)
  app.post('/api/admin/events/:id/release-link', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      const { onlineAccessUrl, notes } = req.body;
      if (onlineAccessUrl !== undefined && String(onlineAccessUrl).trim()) {
        if (!isSafeExternalUrl(onlineAccessUrl, false) || !/^https?:\/\//i.test(String(onlineAccessUrl).trim())) {
          return res.status(400).json({ error: 'لینک جلسه آنلاین باید با https:// یا http:// آغاز شود.' });
        }
        course.onlineAccessUrl = String(onlineAccessUrl).trim();
      }
      course.onlineLinkReleased = true;
      if (notes) course.releaseTimingNotes = notes;

      // Notify ONLY confirmed enrolled participants (never broadcast private meeting links to 'all')
      const enrolledUserIds = [...new Set(
        (db.orders || [])
          .filter((o: any) => o.serviceId === course.id && ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status) && o.userId && o.userId !== 'guest')
          .map((o: any) => String(o.userId))
      )];
      const nowIso = new Date().toISOString();
      for (const uid of enrolledUserIds) {
        db.notifications.unshift({
          id: 'notif-' + crypto.randomUUID(),
          userId: uid,
          title: `لینک ورود به جلسه فعال شد: ${course.title}`,
          message: `لینک ورود مستقیم به محیط آنلاین (${course.onlinePlatform || 'پلتفرم وبینار'}) فعال گردید. از طریق پنل کاربری وارد جلسه شوید.`,
          link: `/dashboard`,
          type: 'event_link_release',
          courseId: course.id,
          read: false,
          createdAt: nowIso
        });
      }
      writeDb(db);

      addAuditLog(
        'RELEASE_EVENT_LINK',
        (req as any).user?.name || 'مدیر رویدادها',
        `انتشار لینک جلسه «${course.title}» - پلتفرم: ${course.onlinePlatform || 'آنلاین'} (${enrolledUserIds.length} شرکت‌کننده تأییدشده)`,
        req
      );

      return res.json({
        success: true,
        notifiedCount: enrolledUserIds.length,
        message: 'لینک جلسه آنلاین با موفقیت منتشر و نوتیفیکیشن برای کاربران ارسال شد.',
        course
      });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Send "Today's Reminder" (یادآوری امروز)
  app.post('/api/admin/events/:id/send-reminder', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      const { customMessage, eventHour } = req.body;
      const defaultMsg = `کاربر گرامی، رویداد «${course.title}» امروز برگزار می‌شود.${eventHour ? ` ساعت شروع: ${eventHour}.` : ''} لطفاً به‌موقع در پلتفرم یا سالن برگزاری حضور به هم رسانید.`;

      const notif = {
        id: 'notif-'+crypto.randomUUID(),
        userId: 'all',
        title: `⏰ یادآوری برگزاری رویداد امروز: ${course.title}`,
        message: customMessage || defaultMsg,
        link: `/courses`,
        type: 'event_reminder',
        read: false,
        createdAt: new Date().toISOString()
      };
      db.notifications.unshift(notif);
      writeDb(db);

      addAuditLog(
        'EVENT_TODAY_REMINDER',
        'مدیر رویدادها',
        `ارسال یادآوری روز برگزاری رویداد: «${course.title}»`,
        req
      );

      return res.json({
        success: true,
        message: 'پیام یادآوری امروز با موفقیت برای شرکت‌کنندگان ارسال شد.'
      });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  const runAutomatedReminders = () => {
    const db = readDb();
    const now = Date.now();
    const paid = ['تأیید و پرداخت شد', 'تکمیل شده'];
    const existingKeys = new Set((db.notifications || []).map((n: any) => n.reminderKey).filter(Boolean));
    let createdCount = 0;

    // 1) Events starting within next 24 hours
    for (const c of db.courses || []) {
      if (c.cancelled || c.deletedAt || !c.startsAt) continue;
      const startMs = Date.parse(c.startsAt);
      if (!Number.isFinite(startMs) || startMs <= now || startMs - now > 24 * 3600 * 1000) continue;
      const attendees = new Set(
        (db.orders || [])
          .filter((o: any) => o.serviceId === c.id && paid.includes(o.status) && o.userId && o.userId !== 'guest')
          .map((o: any) => o.userId)
      );
      for (const uid of attendees) {
        const key = `ev24:${c.id}:${uid}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        db.notifications.unshift({
          id: 'notif-' + crypto.randomUUID(),
          reminderKey: key,
          userId: uid,
          title: `⏰ یادآوری خودکار: نزدیک‌شدن زمان شروع «${c.title}»`,
          message: `رویداد «${c.title}» کمتر از ۲۴ ساعت آینده آغاز می‌شود. لینک ورود و فایل‌های جلسات در پنل کاربری شما آماده است.`,
          link: `/dashboard?tab=courses`,
          type: 'event_reminder',
          read: false,
          createdAt: new Date().toISOString(),
        });
        createdCount++;
      }
    }

    // 2) Question subscriptions expiring within next 7 days
    for (const o of db.orders || []) {
      if (o.serviceType !== 'question_subscription' || !paid.includes(o.status) || !o.subscriptionExpiresAt || !o.userId) continue;
      const expMs = Date.parse(o.subscriptionExpiresAt);
      if (!Number.isFinite(expMs) || expMs <= now || expMs - now > 7 * 24 * 3600 * 1000) continue;
      const key = `sub7:${o.id}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      const daysLeft = Math.max(1, Math.ceil((expMs - now) / (24 * 3600 * 1000)));
      db.notifications.unshift({
        id: 'notif-' + crypto.randomUUID(),
        reminderKey: key,
        userId: o.userId,
        title: `🔔 یادآوری تمدید اشتراک بانک سؤال: ${o.serviceTitle}`,
        message: `کمتر از ${daysLeft.toLocaleString('fa-IR')} روز تا پایان اعتبار اشتراک «${o.serviceTitle}» باقی مانده است. برای حفظ دسترسی بدون وقفه می‌توانید تمدید کنید.`,
        link: `/question-bank?tab=subscription`,
        type: 'subscription_expiry',
        read: false,
        createdAt: new Date().toISOString(),
      });
      createdCount++;
    }

    if (createdCount > 0) writeDb(db);
    return createdCount;
  };

  app.post('/api/admin/notifications/run-reminders', (req: Request, res: Response) => {
    const actor = getAuthUser(req);
    if (!actor || !(canAdmin(actor, 'events') || canAdmin(actor, 'messaging') || actor.role === 'superadmin')) {
      return res.status(actor ? 403 : 401).json({ error: 'مجوز اجرای یادآورهای خودکار را ندارید.' });
    }
    const createdCount = runAutomatedReminders();
    addAuditLog('AUTO_REMINDERS_RUN', actor.name, `ارسال ${createdCount} یادآور خودکار رویداد/اشتراک`, req);
    return res.json({ success: true, createdCount });
  });
  setInterval(() => { try { runAutomatedReminders(); } catch {} }, 30 * 60 * 1000).unref();
  setTimeout(() => { try { runAutomatedReminders(); } catch {} }, 25 * 1000).unref();

  // Upload & Attach Supplementary Files (Pamphlets, Booklets, Slides)
  app.post('/api/admin/events/:id/files', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      if (!course.sessionFiles) course.sessionFiles = [];

      const {
        title,
        sessionNumber,
        sessionTitle,
        fileType,
        fileName,
        fileSize,
        fileUrl,
        releaseTiming
      } = req.body;

      const cleanFileUrl = typeof fileUrl === 'string' ? fileUrl.trim() : '';
      if (!title || !cleanFileUrl || !isLocalOrExternalAsset(__dirname, cleanFileUrl)) {
        return res.status(400).json({ error: 'عنوان فایل و فایل بارگذاری‌شده یا لینک امن HTTPS الزامی است.' });
      }

      const newFile = {
        id: `sf-${Date.now()}`,
        sessionNumber: Number(sessionNumber) || 1,
        sessionTitle: sessionTitle || `جلسه ${sessionNumber || 1}`,
        title: title.trim(),
        fileType: fileType || 'pdf',
        fileName: fileName || `${title}.${fileType || 'pdf'}`,
        fileSize: fileSize || (isSafeExternalHttpsUrl(cleanFileUrl) ? 'لینک خارجی' : '2.5 MB'),
        fileUrl: cleanFileUrl,
        isExternal: isSafeExternalHttpsUrl(cleanFileUrl),
        releaseTiming: releaseTiming || 'before_event',
        uploadedAt: new Date().toISOString()
      };

      course.sessionFiles.push(newFile);

      // Notify registered attendees that new course booklet/slides were added
      const notif = {
        id: 'notif-'+crypto.randomUUID(),
        userId: 'all',
        title: `📚 فایل تکمیلی جدید: ${newFile.title}`,
        message: `کتابچه/اسلاید مربوط به «${course.title}» در پنل کاربری بخش فایل‌های من قرار گرفت.`,
        link: `/dashboard`,
        type: 'event_materials',
        courseId: course.id,
        read: false,
        createdAt: new Date().toISOString()
      };
      db.notifications.unshift(notif);
      writeDb(db);

      addAuditLog(
        'UPLOAD_EVENT_FILE',
        'مدیر محتوا و فایل‌ها',
        `بارگذاری فایل «${newFile.title}» برای رویداد «${course.title}»`,
        req
      );

      return res.json({
        success: true,
        message: 'فایل تکمیلی با موفقیت ثبت و به اطلاع کاربران رسید.',
        file: newFile,
        files: course.sessionFiles
      });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Delete Supplementary File
  app.delete('/api/admin/events/:id/files/:fileId', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course || !course.sessionFiles) {
        return res.status(404).json({ error: 'رویداد یا فایل یافت نشد.' });
      }

      course.sessionFiles = course.sessionFiles.filter((f: any) => f.id !== req.params.fileId);
      writeDb(db);

      addAuditLog(
        'DELETE_EVENT_FILE',
        'مدیر محتوا و فایل‌ها',
        `حذف فایل ${req.params.fileId} از رویداد ${course.title}`,
        req
      );

      return res.json({ success: true, files: course.sessionFiles });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Update Event Physical or Online Location
  app.patch('/api/admin/events/:id/location', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      const { physicalAddress, locationNotes, onlinePlatform } = req.body;
      if (physicalAddress !== undefined) course.physicalAddress = physicalAddress;
      if (locationNotes !== undefined) course.locationNotes = locationNotes;
      if (onlinePlatform !== undefined) course.onlinePlatform = onlinePlatform;

      // Broadcast location update
      const notif = {
        id: 'notif-'+crypto.randomUUID(),
        userId: 'all',
        title: `📍 به‌روزرسانی مکان و مشخصات برگزاری: ${course.title}`,
        message: `اطلاعات مکان برگزاری رویداد به‌روزرسانی شد. مکان: ${physicalAddress || onlinePlatform || 'در پنل رویداد'}.`,
        link: `/courses`,
        type: 'event_location_update',
        read: false,
        createdAt: new Date().toISOString()
      };
      db.notifications.unshift(notif);
      writeDb(db);

      addAuditLog(
        'UPDATE_EVENT_LOCATION',
        'مدیر رویدادها',
        `به‌روزرسانی نشانی رویداد «${course.title}»`,
        req
      );

      return res.json({ success: true, course });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // REVIEWS & FEEDBACK
  // ─────────────────────────────────────────────
  app.get('/api/reviews', (req: Request, res: Response) => {
    const db = readDb();
    const reviews = (db as any).reviews || [];
    const { eventId, status } = req.query;
    const caller = getAuthUser(req);
    const isStaffCaller = caller && ['admin', 'superadmin'].includes(caller.role);

    let filtered = isStaffCaller ? reviews : reviews.filter((r: any) => r.status === 'approved');
    if (eventId) filtered = filtered.filter((r: any) => r.eventId === eventId);
    if (status && isStaffCaller) filtered = filtered.filter((r: any) => r.status === status);

    return res.json(filtered);
  });

  app.post('/api/reviews', (req: Request, res: Response) => {
    try {
      const db = readDb();
      if (!(db as any).reviews) (db as any).reviews = [];
      const actor = (req as any).user;

      const {
        eventId,
        eventTitle,
        rating,
        professorRating,
        venueRating,
        organizationRating,
        additionalFeedback,
        comment
      } = req.body;

      if (!rating && !comment && !additionalFeedback) {
        return res.status(400).json({ error: 'امتیاز و متن بازخورد الزامی است.' });
      }

      const overallRating = Math.min(5, Math.max(1, Number(rating) || 5));
      const pRating = professorRating ? Math.min(5, Math.max(1, Number(professorRating))) : overallRating;
      const vRating = venueRating ? Math.min(5, Math.max(1, Number(venueRating))) : overallRating;
      const oRating = organizationRating ? Math.min(5, Math.max(1, Number(organizationRating))) : overallRating;

      const safeComment = String(comment || additionalFeedback || '').trim().slice(0, 2000);
      const safeAdditional = String(additionalFeedback || '').trim().slice(0, 2000);
      const newReview = {
        id: `rev-${Date.now()}`,
        eventId: String(eventId || 'general').slice(0, 120),
        eventTitle: String(eventTitle || 'رویداد بایونوا').trim().slice(0, 200),
        userId: actor?.id || 'guest',
        userName: actor?.name || 'کاربر گرامی',
        userAvatar: actor?.avatarUrl || '',
        rating: overallRating,
        professorRating: pRating,
        venueRating: vRating,
        organizationRating: oRating,
        comment: safeComment,
        additionalFeedback: safeAdditional,
        createdAt: new Date().toISOString(),
        status: 'approved', // auto-approve default or pending
        adminReply: null
      };

      (db as any).reviews.unshift(newReview);
      writeDb(db);

      addAuditLog(
        'SUBMIT_REVIEW',
        newReview.userName,
        `ثبت بازخورد (استاد: ${pRating}، فضا: ${vRating}، هماهنگی: ${oRating}) برای «${newReview.eventTitle}»`,
        req
      );

      return res.json({ success: true, review: newReview });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.patch('/api/reviews/:id/status', (req: Request, res: Response) => {
    const db = readDb();
    const review = ((db as any).reviews || []).find((r: any) => r.id === req.params.id);
    if (!review) return res.status(404).json({ error: 'نظر یافت نشد.' });

    const { status } = req.body;
    if (status) review.status = status;
    writeDb(db);

    return res.json({ success: true, review });
  });

  app.post('/api/reviews/:id/reply', (req: Request, res: Response) => {
    const db = readDb();
    const review = ((db as any).reviews || []).find((r: any) => r.id === req.params.id);
    if (!review) return res.status(404).json({ error: 'نظر یافت نشد.' });

    const { reply } = req.body;
    review.adminReply = reply;
    writeDb(db);

    return res.json({ success: true, review });
  });

  app.delete('/api/reviews/:id', (req: Request, res: Response) => {
    const db = readDb();
    (db as any).reviews = ((db as any).reviews || []).filter((r: any) => r.id !== req.params.id);
    writeDb(db);
    return res.json({ success: true });
  });

  // ─────────────────────────────────────────────
  // DYNAMIC SOCIAL MEDIA LINKS
  // ─────────────────────────────────────────────
  app.get('/api/social-links', (req: Request, res: Response) => {
    const db = readDb();
    return res.json((db as any).socialLinks || []);
  });

  app.post('/api/social-links', (req: Request, res: Response) => {
    try {
      const db = readDb();
      if (!(db as any).socialLinks) (db as any).socialLinks = [];

      const { platform, title, url, icon, active, showInHeader, showInFooter } = req.body;
      if (!title || !url) return res.status(400).json({ error: 'عنوان و لینک الزامی است.' });
      if (!isSafeExternalUrl(url, false)) {
        return res.status(400).json({ error: 'نشانی شبکه اجتماعی باید لینک معتبر https://، http://، mailto: یا tel: باشد.' });
      }

      const newLink = {
        id: `soc-${Date.now()}`,
        platform: platform || 'other',
        title: title.trim(),
        url: url.trim(),
        icon: icon || 'Globe',
        active: active !== undefined ? active : true,
        showInHeader: showInHeader !== undefined ? showInHeader : true,
        showInFooter: showInFooter !== undefined ? showInFooter : true
      };

      (db as any).socialLinks.push(newLink);
      writeDb(db);

      addAuditLog('ADD_SOCIAL_LINK', 'مدیر ارتباطات', `افزودن پلتفرم ${newLink.title}`, req);
      return res.json({ success: true, link: newLink, links: (db as any).socialLinks });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.put('/api/social-links/:id', (req: Request, res: Response) => {
    const db = readDb();
    const links = (db as any).socialLinks || [];
    const idx = links.findIndex((l: any) => l.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'پلتفرم یافت نشد.' });
    if (req.body.url !== undefined && !isSafeExternalUrl(req.body.url, false)) {
      return res.status(400).json({ error: 'نشانی شبکه اجتماعی معتبر نیست.' });
    }

    links[idx] = { ...links[idx], ...req.body, ...(req.body.url !== undefined ? { url: String(req.body.url).trim() } : {}) };
    writeDb(db);

    return res.json({ success: true, link: links[idx], links });
  });

  app.delete('/api/social-links/:id', (req: Request, res: Response) => {
    const db = readDb();
    (db as any).socialLinks = ((db as any).socialLinks || []).filter((l: any) => l.id !== req.params.id);
    writeDb(db);
    return res.json({ success: true, links: (db as any).socialLinks });
  });

  // ─────────────────────────────────────────────
  // FINANCIAL DEPARTMENT & REVENUE STATISTICS
  // ─────────────────────────────────────────────
  app.get('/api/admin/financial-stats', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const orders = db.orders || [];
      const courses = db.courses || [];

      // Overall aggregates
      let totalGrossRevenue = 0;
      let realizedApprovedRevenue = 0;
      let pendingRevenue = 0;
      let rejectedRevenue = 0;
      let totalOrdersCount = orders.length;
      let approvedOrdersCount = 0;
      let pendingOrdersCount = 0;
      let rejectedOrdersCount = 0;
      let pendingInquiriesCount = 0;
      let pendingInquiriesRevenue = 0;

      const toToman = (o: any) =>
        typeof o.amountToman === 'number' && Number.isFinite(o.amountToman)
          ? Math.round(o.amountToman)
          : Math.round((Number(o.amount) || 0) / 10);

      const classifyStream = (o: any): 'courses' | 'educational_product' | 'question_subscription' | 'service_center' => {
        if (o.serviceType === 'educational_product' || String(o.serviceId || '').startsWith('product:')) return 'educational_product';
        if (o.serviceType === 'question_subscription' || String(o.serviceId || '').startsWith(QUESTION_SERVICE_PREFIX)) return 'question_subscription';
        if (o.serviceType === 'service_center') return 'service_center';
        return 'courses';
      };

      const revenueStreams: Record<'courses' | 'educational_product' | 'question_subscription' | 'service_center', { label: string; realizedToman: number; pendingToman: number; grossToman: number; approvedCount: number; pendingCount: number; totalCount: number }> = {
        courses: { label: 'دوره‌ها و رویدادها', realizedToman: 0, pendingToman: 0, grossToman: 0, approvedCount: 0, pendingCount: 0, totalCount: 0 },
        educational_product: { label: 'فروشگاه جزوه و محصولات', realizedToman: 0, pendingToman: 0, grossToman: 0, approvedCount: 0, pendingCount: 0, totalCount: 0 },
        question_subscription: { label: 'اشتراک بانک سؤال', realizedToman: 0, pendingToman: 0, grossToman: 0, approvedCount: 0, pendingCount: 0, totalCount: 0 },
        service_center: { label: 'خدمات پژوهشی و سازمانی', realizedToman: 0, pendingToman: 0, grossToman: 0, approvedCount: 0, pendingCount: 0, totalCount: 0 },
      };

      orders.forEach(o => {
        const amt = Number(o.amount) || 0;
        const toman = toToman(o);
        const streamKey = classifyStream(o);
        const stream = revenueStreams[streamKey];
        stream.grossToman += toman;
        stream.totalCount++;
        totalGrossRevenue += amt;

        if (o.status === 'تأیید و پرداخت شد' || o.status === 'تکمیل شده') {
          realizedApprovedRevenue += amt;
          approvedOrdersCount++;
          stream.realizedToman += toman;
          stream.approvedCount++;
        } else if (o.status === 'در انتظار تأیید رسید') {
          pendingRevenue += amt;
          pendingOrdersCount++;
          stream.pendingToman += toman;
          stream.pendingCount++;
        } else if (['در حال بررسی','درخواست ثبت شد'].includes(o.status)) {
          pendingInquiriesRevenue += amt;
          pendingInquiriesCount++;
          stream.pendingToman += toman;
          stream.pendingCount++;
        } else if (o.status === 'رد شده' || (o.status === 'لغو شد' || o.status === 'لغو شده') || o.status === 'نیازمند اصلاح یا رد شده') {
          rejectedRevenue += amt;
          rejectedOrdersCount++;
        }
      });

      // Per-Course / Per-Event Breakdown
      const perEventStats = courses.map(course => {
        const matchingOrders = orders.filter(
          o => (o.courseId === course.id) ||
               (o.serviceId === course.id && (!o.serviceTitle || o.serviceTitle.trim() === course.title.trim())) ||
               (o.serviceTitle && o.serviceTitle.trim() === course.title.trim())
        );

        let eventGross = 0;
        let eventRealized = 0;
        let eventPending = 0;
        let eventApprovedCount = 0;
        let eventPendingCount = 0;

        matchingOrders.forEach(o => {
          const amt = Number(o.amount) || 0;
          eventGross += amt;
          if (o.status === 'تأیید و پرداخت شد' || o.status === 'تکمیل شده') {
            eventRealized += amt;
            eventApprovedCount++;
          } else if (o.status === 'در انتظار تأیید رسید') {
            eventPending += amt;
            eventPendingCount++;
          }
        });

        const arpu = eventApprovedCount > 0 ? Math.round(eventRealized / eventApprovedCount) : 0;
        const capDenom =
          Number(course.capacity) ||
          (course.physicalCapacity
            ? Number(course.physicalCapacity) + Number(course.onlineCapacity || 0)
            : Number(course.onlineCapacity || 50));

        return {
          id: course.id,
          title: course.title,
          deliveryFormat: course.deliveryFormat || 'online',
          formatLabel: course.format || 'آنلاین',
          basePrice: course.priceAmount || 0,
          totalBookings: matchingOrders.length,
          approvedBookings: eventApprovedCount,
          pendingBookings: eventPendingCount,
          grossRevenue: eventGross,
          realizedRevenue: eventRealized,
          pendingRevenue: eventPending,
          arpu,
          physicalCapacity: course.physicalCapacity || 0,
          onlineCapacity: course.onlineCapacity || 0,
          occupancyRate: capDenom > 0 ? Math.min(100, Math.round((eventApprovedCount / capDenom) * 100)) : 0
        };
      });

      const realizedApprovedTomans = Object.values(revenueStreams).reduce((s, v) => s + v.realizedToman, 0);
      const pendingTomans = Object.values(revenueStreams).reduce((s, v) => s + v.pendingToman, 0);
      const grossTomans = Object.values(revenueStreams).reduce((s, v) => s + v.grossToman, 0);

      return res.json({
        success: true,
        summary: {
          totalGrossRevenue,
          realizedApprovedRevenue,
          pendingRevenue,
          rejectedRevenue,
          totalOrdersCount,
          approvedOrdersCount,
          pendingOrdersCount,
          rejectedOrdersCount,
          pendingInquiriesCount,
          pendingInquiriesRevenue,
          currency: 'Toman',
          realizedApprovedTomans,
          pendingTomans,
          grossTomans,
          revenueStreams
        },
        revenueStreams,
        perEventStats
      });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // RBAC PERMISSIONS MATRIX
  // ─────────────────────────────────────────────
  app.get('/api/admin/permissions-matrix', (req: Request, res: Response) => {
    const roles = [{role:'superadmin',nameFa:'مدیر کل',description:'همه امکانات ادمین، کاربران، امنیت و پشتیبان',rank:1},{role:'admin',nameFa:'ادمین',description:'دسترسی قابل تنظیم برای هر ادمین؛ حسابداری فقط با مجوز مدیرکل',rank:2},{role:'student',nameFa:'دانشجو',description:'حساب شخصی، محتوای مجاز و اشتراک‌ها',rank:3}];
    const permissionsMatrix = [
      {scope:'مدیریت کاربران و نقش‌ها',description:'ایجاد و تغییر دسترسی حساب‌ها',superadmin:true,admin:false,student:false},
      {scope:'سؤال و پاسخ تشریحی',description:'ثبت، ویرایش و انتشار سؤال',superadmin:true,admin:true,student:false},
      {scope:'پادکست و فایل‌ها',description:'آپلود و مدیریت فایل سرور',superadmin:true,admin:true,student:false},
      {scope:'دوره و رویداد و محتوا',description:'ثبت، ویرایش، حضور و مدارک',superadmin:true,admin:true,student:false},
      {scope:'سفارش و تأیید رسید',description:'امور مالی دوره و اشتراک؛ برای ادمین با مجوز حسابداری فعال می‌شود',superadmin:true,admin:false,student:false},
      {scope:'پشتیبان و امنیت',description:'پشتیبان همه داده‌ها و کنترل دسترسی',superadmin:true,admin:false,student:false},
      {scope:'حساب و اشتراک شخصی',description:'مشاهده اطلاعات و محتوای مجاز خود',superadmin:true,admin:true,student:true}
    ];
    return res.json({ success: true, roles, permissionsMatrix, currentPermissions:adminScopes(getAuthUser(req)) });
  });

  // ─────────────────────────────────────────────
  // ABANDONED CHECKOUT AUDIT & FUNNEL RECOVERY
  // ─────────────────────────────────────────────
  app.get('/api/admin/abandoned-checkouts', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).abandonedCheckouts || [];
    const totalLostRevenue = list.reduce((sum: number, item: any) => sum + (Number(item.amount) || 0), 0);
    const followedUpCount = list.filter((item: any) => item.status === 'followed_up').length;
    const convertedCount = list.filter((item: any) => item.status === 'converted').length;

    return res.json({
      success: true,
      list,
      analytics: {
        totalAbandoned: list.length,
        totalLostRevenueRials: totalLostRevenue,
        totalLostRevenueTomans: Math.round(totalLostRevenue / 10),
        followedUpCount,
        convertedCount,
        recoveryRate: list.length > 0 ? Math.round((convertedCount / list.length) * 100) : 0
      }
    });
  });

  app.post('/api/audit/abandoned-checkout', (req: Request, res: Response) => {
    try {
      const db = readDb();
      if (!(db as any).abandonedCheckouts) (db as any).abandonedCheckouts = [];

      const { userId, userName, userPhone, userEmail, courseId, courseTitle, stepReached, amount, reason } = req.body;

      const record = {
        id: `ab-${Date.now()}`,
        userId: userId || 'guest',
        userName: userName || 'کاربر مهمان',
        userPhone: userPhone || '',
        userEmail: userEmail || '',
        courseId: courseId || '',
        courseTitle: courseTitle || 'دوره بایونوا',
        stepReached: stepReached || 'مرحله پرداخت کارت‌به‌کارت',
        amount: Number(amount) || 0,
        timestamp: new Date().toISOString(),
        status: 'abandoned',
        reason: reason || 'انصراف قبل از بارگذاری فیش بانکی',
        followUpNote: null
      };

      (db as any).abandonedCheckouts.unshift(record);
      writeDb(db);

      addAuditLog(
        'ABANDONED_CHECKOUT',
        record.userName,
        `انصراف در مرحله «${record.stepReached}» برای رویداد «${record.courseTitle}»`,
        req
      );

      return res.json({ success: true, record });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.post('/api/admin/abandoned-checkouts/:id/follow-up', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const list = (db as any).abandonedCheckouts || [];
      const item = list.find((i: any) => i.id === req.params.id);
      if (!item) return res.status(404).json({ error: 'مورد یافت نشد.' });

      const { note, status, sendDiscountPromo, promoCode: rawPromoCode } = req.body;
      if (note) item.followUpNote = note;
      if (status) item.status = status;

      let activatedPromoCode: string | null = null;
      let activatedPromoPercent = 15;
      if (sendDiscountPromo && item.userId && item.userId !== 'guest') {
        const promoCode = String(rawPromoCode || 'RETENTION15').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'RETENTION15';
        db.discountCodes ||= [];
        let discount = db.discountCodes.find((d: any) => String(d.code || '').trim().toUpperCase() === promoCode);
        const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
        if (!discount) {
          discount = {
            id: `disc-${crypto.randomUUID()}`,
            code: promoCode,
            percent: 15,
            isActive: true,
            active: true,
            expiresAt,
            maxUses: 100,
            usedCount: 0,
            note: 'ایجاد خودکار توسط سیستم بازگردانی سبد رهاشده',
            createdAt: new Date().toISOString()
          };
          db.discountCodes.unshift(discount);
        } else {
          discount.isActive = true;
          discount.active = true;
          if (!discount.expiresAt || Number.isNaN(Date.parse(discount.expiresAt)) || Date.parse(discount.expiresAt) < Date.now()) {
            discount.expiresAt = expiresAt;
          }
        }
        activatedPromoCode = discount.code;
        activatedPromoPercent = Number(discount.percent) || 15;
        item.promoSent = activatedPromoCode;

        const notif = {
          id: 'notif-'+crypto.randomUUID(),
          userId: item.userId,
          title: `🎁 هدیه ویژه بازگشت: تکمیل ثبت‌نام در ${item.courseTitle}`,
          message: `کد تخفیف ویژه ${activatedPromoCode} (${activatedPromoPercent.toLocaleString('fa-IR')}٪ تخفیف) برای شما فعال گردید تا ثبت‌نام خود را با تخفیف ویژه نهایی کنید.`,
          link: `/checkout/${item.courseId}`,
          type: 'promo_reward',
          read: false,
          createdAt: new Date().toISOString()
        };
        db.notifications.unshift(notif);
      }

      writeDb(db);

      addAuditLog(
        'RECOVERY_FOLLOW_UP',
        'مدیر فروش و بازاریابی',
        `پیگیری سبد رهاشده کاربر ${item.userName} (${item.userPhone})`,
        req
      );

      return res.json({ success: true, item });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // NovaNotes CRUD
  app.post('/api/cms/notes', (req: Request, res: Response) => {
    const db = readDb();
    const item = { ...req.body, id: `note-${Date.now()}` };
    db.notes.unshift(item);
    writeDb(db);
    addAuditLog('CMS_ADD_NOTE', 'مدیر محتوا', item.title, req);
    return res.json({ success: true, item, notes: db.notes });
  });

  app.delete('/api/cms/notes/:id', (req: Request, res: Response) => {
    const db = readDb();
    db.notes = db.notes.filter(n => n.id !== req.params.id);
    writeDb(db);
    addAuditLog('CMS_DELETE_NOTE', 'مدیر محتوا', req.params.id, req);
    return res.json({ success: true, notes: db.notes });
  });

  app.get('/api/cms/departments', (_req: Request, res: Response) => {
    const db = readDb();
    const unified = syncTaxonomyMemory(db);
    return res.json(unified.departments.map((d: any) => ({ id: d.id, title: d.label, titleEn: d.titleEn || '', slug: d.slug || d.id, description: d.description || '', image: d.image || '', icon: d.icon || '', visible: d.visible !== false, archived: Boolean(d.archived), order: d.order ?? 99 })));
  });

  app.put('/api/cms/departments', (req: Request, res: Response) => {
    const db = readDb();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'فهرست دپارتمان‌ها معتبر نیست.' });
    db.departments = req.body;
    writeDb(db);
    syncTaxonomyMemory(db);
    addAuditLog('CMS_UPDATE_DEPARTMENTS', 'مدیر محتوا', `${db.departments.length} دپارتمان`, req);
    return res.json({ success: true, departments: db.departments });
  });



  // ─────────────────────────────────────────────
  // ORDERS & DISCOUNTS
  // ─────────────────────────────────────────────

  app.get('/api/orders', (req: Request, res: Response) => {
    const db = readDb();
    const user = getAuthUser(req)!;
    const owner = canAdmin(user,'finance');
    return res.json(db.orders.filter(o => owner ? (!req.query.userId || o.userId === req.query.userId) : o.userId === user.id).map((o:any)=>{if(owner)return o;const {fulfillmentCostToman,...safe}=o;return safe}));
  });

  app.post('/api/orders', (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const { serviceTitle, serviceId, amount, note } = req.body;
      if (String(serviceId||'').startsWith(QUESTION_SERVICE_PREFIX)) return res.status(400).json({error:'خرید اشتراک سؤال فقط از فرم اختصاصی اشتراک انجام می‌شود.'});
      const db:any = readDb();
      const matchedCourse = serviceId ? (db.courses || []).find((c: any) => c.id === serviceId) : null;
      const rawRial = matchedCourse ? (Number(matchedCourse.priceAmount) || 0) : Number(amount);
      if (!Number.isFinite(rawRial) || rawRial < 0) return res.status(400).json({ error: 'مبلغ سفارش معتبر نیست.' });
      const baseToman = Math.max(0, Math.round(rawRial / 10));
      const taxRatePercent = normalizeTaxRatePercent(db?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT);
      const taxBreakdown = calculateTaxBreakdown(baseToman, taxRatePercent);
      const newOrder = {
        id: `ord-${crypto.randomUUID()}`,
        userId: actor.id,
        userName: actor.name || 'کاربر بایونوا',
        userEmail: actor.email || '',
        userPhone: actor.phone || '',
        serviceId,
        serviceTitle: matchedCourse?.title || serviceTitle || 'خدمت تخصصی',
        subtotalBeforeTaxToman: taxBreakdown.baseToman,
        taxRatePercent: taxBreakdown.taxRatePercent,
        taxAmountToman: taxBreakdown.taxAmountToman,
        taxAmountRial: taxBreakdown.taxAmountRial,
        amountToman: taxBreakdown.finalTotalToman,
        amount: taxBreakdown.finalTotalRial,
        status: 'درخواست ثبت شد',
        note: String(note || '').slice(0, 1000),
        createdAt: new Date().toISOString()
      };
      db.orders.unshift(newOrder);
      writeDb(db);

      addAuditLog('NEW_ORDER', `${newOrder.userName} (${newOrder.userPhone})`, `${newOrder.serviceTitle} - ${newOrder.amount} ریال`, req);

      return res.json({ success: true, order: newOrder });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Card-to-Card Receipt Submission
  app.post('/api/orders/card-transfer', rateLimiter('orders', 20, 10 * 60 * 1000), honeypotGuard, (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const {
        courseId,
        courseTitle,
        amount,
        discountApplied,
        trackingCode,
        payerCardEnd,
        payerName,
        receiptImageUrl,
        notes
      } = req.body;
      const userId = actor.id;
      const userName = actor.name || '';
      const userEmail = actor.email || '';
      const userPhone = actor.phone || '';
      const cleanReceiptUrl = String(receiptImageUrl || '').trim();
      if (cleanReceiptUrl && !localAsset(__dirname, cleanReceiptUrl)) {
        return res.status(400).json({ error: 'فایل رسید باید از طریق سامانه بارگذاری شده باشد.' });
      }

      const db = readDb();

      const selectedCourse = db.courses.find(c => c.id === courseId);
      if (!selectedCourse) return res.status(404).json({ error: 'دوره یافت نشد.' });
      if (selectedCourse.cancelled || ['archived', 'completed', 'cancelled', 'بسته', 'تکمیل ظرفیت'].includes(String(selectedCourse.status || ''))) {
        return res.status(400).json({ error: 'ثبت‌نام این دوره بسته یا لغو شده است.' });
      }

      // Concurrency-safe capacity check to prevent overbooking
      const cap = Number(selectedCourse.capacity) || (selectedCourse.physicalCapacity ? selectedCourse.physicalCapacity + (selectedCourse.onlineCapacity || 0) : (selectedCourse.onlineCapacity || 50));
      const existingBookings = db.orders.filter(
        o => o.serviceId === courseId && (o.status === 'تأیید و پرداخت شد' || o.status === 'در انتظار تأیید رسید' || o.status === 'در حال بررسی')
      ).length;

      if (existingBookings >= cap) {
        return res.status(400).json({
          error: 'ظرفیت ثبت‌نام این رویداد تکمیل شده است. لطفاً از طریق دکمه «لیست انتظار» در لیست رزرو قرار گیرید.',
          isFull: true,
          capacity: cap,
          booked: existingBookings
        });
      }

      const originalAmount = Number(selectedCourse.priceAmount) || 0;
      let serverAmount = originalAmount;
      let appliedDiscountCode: string | null = null;
      if (discountApplied) {
        const discount = db.discountCodes.find((item: any) =>
          String(item.code || '').trim().toUpperCase() === String(discountApplied).trim().toUpperCase() &&
          item.isActive !== false &&
          item.active !== false &&
          (!item.expiresAt || Number.isNaN(new Date(item.expiresAt).getTime()) || new Date(item.expiresAt).getTime() >= Date.now()) &&
          (!item.maxUses || Number(item.usedCount || 0) < Number(item.maxUses))
        );
        if (!discount) return res.status(400).json({ error: 'کد تخفیف نامعتبر یا منقضی است.' });
        const discountAmount = Math.round((originalAmount * Number(discount.percent)) / 100);
        serverAmount = Math.max(0, originalAmount - discountAmount);
        appliedDiscountCode = discount.code;
        discount.usedCount = Number(discount.usedCount || 0) + 1;
      }

      const baseToman = Math.max(0, Math.round(serverAmount / 10));
      const taxRatePercent = normalizeTaxRatePercent((db as any)?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT);
      const taxBreakdown = calculateTaxBreakdown(baseToman, taxRatePercent);
      const totalWithTaxRial = taxBreakdown.finalTotalRial;
      const totalWithTaxToman = taxBreakdown.finalTotalToman;

      if (amount !== undefined && Number(amount) !== totalWithTaxRial) {
        return res.status(400).json({ error: 'مبلغ سفارش با شهریهٔ معتبر دوره و مالیات مطابقت ندارد.' });
      }

      const isFreeEnrollment = totalWithTaxToman === 0;
      if (!isFreeEnrollment && !trackingCode && !receiptImageUrl) {
        return res.status(400).json({ error: 'شماره پیگیری یا تصویر رسید پرداخت الزامی است.' });
      }
      if (isFreeEnrollment && userId && db.orders.some((o: any) => o.userId === userId && o.serviceId === selectedCourse.id && ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status))) {
        return res.status(409).json({ error: 'ثبت‌نام شما در این رویداد قبلاً تکمیل شده است.' });
      }

      const normalizedTracking = String(trackingCode || '').trim();
      if (
        normalizedTracking &&
        db.orders.some((order: any) => String(order.receipt?.trackingCode || '').trim().toUpperCase() === normalizedTracking.toUpperCase())
      ) {
        return res.status(409).json({ error: 'این شماره پیگیری قبلاً ثبت شده است.' });
      }

      const newOrder = {
        id: `ord-${crypto.randomUUID()}`,
        userId: userId || 'guest',
        userName: userName || payerName || 'مشتری بایونوا',
        userEmail: userEmail || '',
        userPhone: userPhone || '',
        serviceId: selectedCourse.id,
        serviceTitle: selectedCourse.title || courseTitle || 'ثبت‌نام دوره',
        subtotalBeforeTaxToman: taxBreakdown.baseToman,
        taxRatePercent: taxBreakdown.taxRatePercent,
        taxAmountToman: taxBreakdown.taxAmountToman,
        taxAmountRial: taxBreakdown.taxAmountRial,
        amount: totalWithTaxRial,
        amountToman: totalWithTaxToman,
        status: isFreeEnrollment ? 'تأیید و پرداخت شد' : 'در انتظار تأیید رسید',
        discountCode: appliedDiscountCode || undefined,
        note: notes || '',
        receipt: {
          trackingCode: isFreeEnrollment ? (normalizedTracking || 'FREE-ENROLL') : (normalizedTracking || 'بدون کد'),
          payerCardEnd: payerCardEnd || '----',
          payerName: payerName || userName || '',
          receiptImageUrl: cleanReceiptUrl || '',
          submittedAt: new Date().toISOString()
        },
        ...(isFreeEnrollment ? { verifiedAt: new Date().toISOString(), verifiedBy: 'ثبت‌نام رایگان خودکار' } : {}),
        createdAt: new Date().toISOString()
      };

      db.orders.unshift(newOrder);

      // Create in-app notification for the user
      const userNotif = {
        id: 'notif-'+crypto.randomUUID(),
        userId: userId || 'guest',
        title: isFreeEnrollment ? '✅ ثبت‌نام رایگان شما تأیید شد' : '📋 رسید پرداخت شما دریافت شد',
        message: isFreeEnrollment
          ? `ثبت‌نام شما در «${newOrder.serviceTitle}» با موفقیت و به‌صورت آنی فعال شد.`
          : `رسید انتقال بانکی برای «${newOrder.serviceTitle}» با شماره پیگیری ${trackingCode} ثبت شد و در صف بررسی کارشناسان مالی قرار گرفت.`,
        type: 'order_status',
        link: '/dashboard',
        read: false,
        createdAt: new Date().toISOString()
      };
      db.notifications.unshift(userNotif);

      writeDb(db);

      addAuditLog(
        isFreeEnrollment ? 'FREE_ENROLLMENT' : 'RECEIPT_SUBMITTED',
        `${newOrder.userName} (${newOrder.userPhone})`,
        isFreeEnrollment ? `ثبت‌نام رایگان برای ${newOrder.serviceTitle}` : `رسید پیگیری: ${trackingCode} برای ${newOrder.serviceTitle}`,
        req
      );

      return res.json({ success: true, order: newOrder, notification: userNotif });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Verify Receipt (Admin Accept or Deny)
  app.patch('/api/orders/:id/verify-receipt', (req: Request, res: Response) => {
    try {
      const { decision, rejectionReason, adminNotes } = req.body;
      const db = readDb();
      const order = db.orders.find((o) => o.id === req.params.id);
      if (!order) return res.status(404).json({ error: 'سفارش یافت نشد' });

      if (decision === 'approved') {
        if ((order as any).serviceType === 'question_subscription' && !canTransitionSubscriptionStatus(order.status, 'تأیید و پرداخت شد')) {
          return res.status(409).json({ error: `تغییر وضعیت اشتراک از «${order.status}» به «تأیید و پرداخت شد» مجاز نیست.` });
        }
        order.status = 'تأیید و پرداخت شد';
        activateQuestionSubscription(db, order);
        (order as any).verifiedAt = new Date().toISOString();
        (order as any).verifiedBy = (req as any).user?.name || 'تیم مالی بایونوا';

        // Unlock course in user progress if user exists
        const serviceId = (order as any).serviceId;
        const isServiceCenterMilestone = (order as any).serviceType === 'service_center';
        if (order.userId && serviceId && (order as any).serviceType !== 'question_subscription' && !isServiceCenterMilestone) {
          const user = db.users.find((u) => u.id === order.userId);
          if (user) {
            (user as any).progress = (user as any).progress || {};
            (user as any).progress[serviceId] = 0; // Unlocked/started
          }
        }

        // Notify user of success
        const notif = {
          id: 'notif-'+crypto.randomUUID(),
          userId: order.userId || 'guest',
          title: (order as any).serviceType === 'question_subscription' ? 'اشتراک بانک سؤال فعال شد' : isServiceCenterMilestone ? 'پرداخت مرحله خدمات تأیید شد' : '🎉 ثبت‌نام شما تأیید شد!',
          message: (order as any).serviceType === 'question_subscription' ? `اشتراک «${order.serviceTitle}» فعال شد؛ اعتبار تا ${new Date((order as any).subscriptionExpiresAt).toLocaleDateString('fa-IR')}.` : isServiceCenterMilestone ? `رسید پرداخت شما برای «${order.serviceTitle}» تأیید شد و وضعیت پرونده در مرکز خدمات به‌روزرسانی گردید.` : `رسید پرداخت شما برای «${order.serviceTitle}» تأیید گردید و دسترسی شما به محتوا و جلسات فعال شد.`,
          type: 'order_status',
          link: (order as any).serviceType === 'question_subscription' ? '/departments/subscriptions' : isServiceCenterMilestone ? `/services/track/${(order as any).serviceRequestId || ''}` : '/dashboard',
          read: false,
          createdAt: new Date().toISOString()
        };
        db.notifications.unshift(notif);
        if (isServiceCenterMilestone) syncServiceRequestFromOrder(db, order, (req as any).user?.name || 'تیم مالی بایونوا');

        addAuditLog('RECEIPT_APPROVED', 'مدیریت مالی', `تأیید رسید سفارش ${order.id} (${order.serviceTitle})`, req);
      } else {
        if ((order as any).serviceType === 'question_subscription' && !canTransitionSubscriptionStatus(order.status, 'نیازمند اصلاح یا رد شده')) {
          return res.status(409).json({ error: `تغییر وضعیت اشتراک از «${order.status}» به «نیازمند اصلاح یا رد شده» مجاز نیست. برای لغو اشتراک فعال از تغییر وضعیت به «لغو شده» استفاده کنید.` });
        }
        order.status = 'نیازمند اصلاح یا رد شده';
        (order as any).rejectionReason = rejectionReason || 'مغایرت اطلاعات پرداخت';
        (order as any).rejectedAt = new Date().toISOString();
        const isServiceCenterMilestone = (order as any).serviceType === 'service_center';

        // Notify user of rejection with instructions
        const notif = {
          id: 'notif-'+crypto.randomUUID(),
          userId: order.userId || 'guest',
          title: '⚠️ رسید پرداخت نیاز به بررسی مجدد دارد',
          message: `رسید ارسالی برای «${order.serviceTitle}» به دلیل: (${rejectionReason || 'مغایرت اطلاعات'}) تأیید نشد. لطفاً در پنل کاربری اطلاعات صحیح یا فیش جدید ارسال کنید.`,
          type: 'order_status',
          link: isServiceCenterMilestone ? `/services/track/${(order as any).serviceRequestId || ''}` : '/dashboard',
          read: false,
          createdAt: new Date().toISOString()
        };
        db.notifications.unshift(notif);
        if (isServiceCenterMilestone) syncServiceRequestFromOrder(db, order, (req as any).user?.name || 'تیم مالی بایونوا');

        addAuditLog('RECEIPT_REJECTED', 'مدیریت مالی', `رد رسید سفارش ${order.id}: ${rejectionReason}`, req);
      }

      writeDb(db);
      return res.json({ success: true, order });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.patch('/api/orders/:id/status', (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      const db = readDb();
      const order = db.orders.find(o => o.id === req.params.id);
      if (!order) return res.status(404).json({ error: 'سفارش یافت نشد' });

      if ((order as any).serviceType === 'question_subscription') {
        if (!SUBSCRIPTION_ORDER_STATUSES.includes(status)) {
          return res.status(400).json({ error: 'وضعیت اشتراک معتبر نیست.' });
        }
        if (!canTransitionSubscriptionStatus(order.status, status)) {
          return res.status(409).json({ error: `تغییر وضعیت اشتراک از «${order.status}» به «${status}» طبق قوانین سیستم مجاز نیست.` });
        }
      }
      order.status = status;
      activateQuestionSubscription(db, order);
      if ((order as any).serviceType === 'service_center') {
        syncServiceRequestFromOrder(db, order, (req as any).user?.name || 'مدیر مالی');
      }
      writeDb(db);

      addAuditLog('ORDER_STATUS_UPDATE', 'مدیر فروش', `سفارش ${order.id} به ${status}`, req);

      return res.json({ success: true, order });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Company Bank Card Details
  app.get('/api/company/bank-details', (req: Request, res: Response) => {
    const db = readDb();
    res.setHeader('Cache-Control','no-store');
    return res.json(normalizeBankDetails(db.companyBankDetails));
  });

  app.put('/api/company/bank-details', (req: Request, res: Response) => {
    const db = readDb();
    const details=normalizeBankDetails({...normalizeBankDetails(db.companyBankDetails),...Object.fromEntries(['cardNumber','cardHolder','bankName','sheba','accountNumber'].filter(k=>Object.hasOwn(req.body,k)).map(k=>[k,req.body[k]]))});
    if(!/^\d{16}$/.test(details.cardNumber)||!details.cardHolder||details.sheba&&!/^IR\d{24}$/.test(details.sheba))return res.status(400).json({error:'شماره کارت ۱۶ رقمی، نام صاحب حساب و شبای معتبر وارد کنید.'});
    db.companyBankDetails = details;
    writeDb(db);
    addAuditLog('UPDATE_BANK_DETAILS', 'مدیر ارشد', 'به‌روزرسانی شماره کارت و حساب بانکی شرکت', req);
    return res.json({ success: true, bankDetails: db.companyBankDetails });
  });

  // Notifications API
  app.get('/api/notifications', (req: Request, res: Response) => {
    const user=getAuthUser(req),db=readDb();
    return res.json(db.notifications.filter((n:any)=>canSeeNotification(n,user,db)&&!n.hiddenFor?.includes(user?.id)).map((n:any)=>{const {hiddenFor,readBy,...safe}=n;return {...safe,read:user?Boolean(readBy?.includes(user.id)||n.userId!=='all'&&n.read):false}}));
  });
  app.patch('/api/notifications/:id/read', requireAuth, (req: Request, res: Response) => {
    const db = readDb(); const user = getAuthUser(req)!;
    const notif = db.notifications.find((n: any) => n.id === req.params.id && canSeeNotification(n,user,db));
    if (!notif) return res.status(404).json({ error: 'اعلان پیدا نشد.' });
    notif.readBy = [...new Set([...(notif.readBy || []), user.id])]; writeDb(db); return res.json({ success: true });
  });
  app.post('/api/notifications/read-all', requireAuth, (req: Request, res: Response) => {
    const db = readDb(); const user = getAuthUser(req)!;
    db.notifications.forEach((notif: any) => { if (canSeeNotification(notif,user,db)) notif.readBy = [...new Set([...(notif.readBy || []), user.id])]; });
    writeDb(db); return res.json({ success: true });
  });

  app.post('/api/notifications', (req: Request, res: Response) => {
    const { title, message, link, userId, type } = req.body;
    if (link && !isSafeExternalUrl(link, true)) {
      return res.status(400).json({ error: 'نشانی لینک اعلان معتبر نیست.' });
    }
    const db = readDb();
    const newNotif = {
      id: 'notif-'+crypto.randomUUID(),
      userId: userId || 'all',
      title,
      message,
      link: link ? String(link).trim() : '/courses',
      type: type || 'system',
      read: false,
      createdAt: new Date().toISOString()
    };
    db.notifications.unshift(newNotif);
    writeDb(db);
    return res.json({ success: true, notification: newNotif });
  });

  app.post('/api/admin/events/broadcast', (req: Request, res: Response) => {
    const { title, message, link, channels = {} } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'عنوان و متن الزامی است.' });
    const autoSms=automaticSmsEnabled(process.env,readDb());
    if(channels.sms&&autoSms&&channels.inApp===false)return res.status(400).json({error:'برای پیامک خودکار، اعلان درون سایت را هم انتخاب کنید؛ ارسال مستقل از بخش پیامک در دسترس است.'});
    const external = ['telegram','sms','email'].filter(channel => channels[channel]&&!(channel==='sms'&&autoSms));
    if (external.length && !demoMode) return res.status(503).json({ error: 'ارسال بیرونی تنظیم نشده است؛ هیچ پیام بیرونی ارسال نشد.' });
    const db = readDb(), dispatchedChannels: string[] = [];
    if (channels.inApp !== false) { db.notifications.unshift({ id: crypto.randomUUID(), userId: 'all', title, message, link: link || '/courses', read: false, createdAt: new Date().toISOString() }); dispatchedChannels.push('اعلان درون سایت'); }
    if (external.length) { db.dispatchedMessages ||= []; db.dispatchedMessages.unshift({ id: crypto.randomUUID(), content: message, recipientName: 'مخاطبان اعلان رویداد', channel: external.join(', '), status: 'simulated', deliveredCount: 0, createdAt: new Date().toISOString(), isDemo: true }); dispatchedChannels.push(...external.map(channel => `${channel} (آزمایشی؛ بدون ارسال واقعی)`)); }
    if(autoSms&&channels.inApp!==false)dispatchedChannels.push('پیامک خودکار برای شماره‌های معتبر، در صف ارسال');
    writeDb(db); return res.json({ success: true, dispatchedChannels, simulated: external.length > 0, message: 'اعلان ثبت شد.' });
  });

  // Discounts
  app.get('/api/discounts', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user || !(canAdmin(user, 'events') || canAdmin(user, 'finance'))) {
      return res.status(user ? 403 : 401).json({ error: user ? 'مجوز مشاهده کدهای تخفیف را ندارید.' : 'ابتدا وارد حساب کاربری شوید.' });
    }
    const db = readDb();
    return res.json(db.discountCodes);
  });

  app.post('/api/discounts', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user || !(canAdmin(user, 'events') || canAdmin(user, 'finance'))) {
      return res.status(user ? 403 : 401).json({ error: 'مجوز ثبت کد تخفیف را ندارید.' });
    }
    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    const percent = Number(req.body?.percent);
    if (!rawCode || rawCode.length > 64 || !/^[A-Z0-9_-]+$/.test(rawCode)) {
      return res.status(400).json({ error: 'کد تخفیف باید شامل حروف انگلیسی، عدد، خط تیره یا زیرخط باشد (حداکثر ۶۴ کاراکتر).' });
    }
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) {
      return res.status(400).json({ error: 'درصد تخفیف باید عددی بین ۱ تا ۱۰۰ باشد.' });
    }
    const db = readDb();
    db.discountCodes ||= [];
    if (db.discountCodes.some((d: any) => String(d.code || '').trim().toUpperCase() === rawCode)) {
      return res.status(409).json({ error: 'این کد تخفیف قبلاً ثبت شده است.' });
    }
    const newCode = {
      id: `disc-${crypto.randomUUID().slice(0, 8)}`,
      code: rawCode,
      percent: Math.round(percent),
      expiresAt: req.body?.expiresAt ? String(req.body.expiresAt).trim() : '',
      description: String(req.body?.description || '').trim().slice(0, 200),
      isActive: req.body?.isActive !== false,
      active: req.body?.isActive !== false,
      createdBy: user.name,
      createdAt: new Date().toISOString()
    };
    db.discountCodes.unshift(newCode);
    writeDb(db);
    addAuditLog('ADD_DISCOUNT_CODE', user.name, `کد ${newCode.code} با ${newCode.percent}٪`, req);
    return res.status(201).json({ success: true, discount: newCode, discountCodes: db.discountCodes });
  });

  app.patch('/api/discounts/:id', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user || !(canAdmin(user, 'events') || canAdmin(user, 'finance'))) {
      return res.status(user ? 403 : 401).json({ error: 'مجوز ویرایش کد تخفیف را ندارید.' });
    }
    const db = readDb();
    const item = (db.discountCodes || []).find((d: any) => d.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'کد تخفیف یافت نشد.' });
    if (req.body?.isActive !== undefined) {
      item.isActive = Boolean(req.body.isActive);
      item.active = Boolean(req.body.isActive);
    }
    if (req.body?.percent !== undefined) {
      const p = Number(req.body.percent);
      if (!Number.isFinite(p) || p < 1 || p > 100) {
        return res.status(400).json({ error: 'درصد تخفیف باید بین ۱ تا ۱۰۰ باشد.' });
      }
      item.percent = Math.round(p);
    }
    if (req.body?.expiresAt !== undefined) item.expiresAt = String(req.body.expiresAt || '').trim();
    if (req.body?.description !== undefined) item.description = String(req.body.description || '').trim().slice(0, 200);
    item.updatedAt = new Date().toISOString();
    writeDb(db);
    addAuditLog('UPDATE_DISCOUNT_CODE', user.name, `به‌روزرسانی کد ${item.code} (${item.isActive ? 'فعال' : 'غیرفعال'})`, req);
    return res.json({ success: true, discount: item, discountCodes: db.discountCodes });
  });

  app.delete('/api/discounts/:id', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user || !(canAdmin(user, 'events') || canAdmin(user, 'finance'))) {
      return res.status(user ? 403 : 401).json({ error: 'مجوز حذف کد تخفیف را ندارید.' });
    }
    const db = readDb();
    const idx = (db.discountCodes || []).findIndex((d: any) => d.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'کد تخفیف یافت نشد.' });
    const [removed] = db.discountCodes.splice(idx, 1);
    writeDb(db);
    addAuditLog('DELETE_DISCOUNT_CODE', user.name, `حذف کد ${removed.code}`, req);
    return res.json({ success: true, discountCodes: db.discountCodes });
  });

  app.post('/api/discounts/validate', rateLimiter('discount-validate', 30, 10 * 60 * 1000), (req: Request, res: Response) => {
    const { code, amount, courseId } = req.body;
    if (typeof code !== 'string' || !code.trim() || code.length > 64) {
      return res.status(400).json({ valid: false, error: 'کد تخفیف معتبر وارد کنید.' });
    }

    const db = readDb();
    let originalAmount = Number(amount) || 0;
    let remainingSeats: number | undefined;
    let isFull: boolean | undefined;

    // Authoritative server lookup whenever courseId is provided
    if (courseId) {
      const course = db.courses.find((c: any) => c.id === String(courseId));
      if (!course) return res.status(404).json({ valid: false, message: 'دوره یا رویداد مورد نظر یافت نشد.' });
      if (course.cancelled || ['archived', 'completed', 'cancelled', 'بسته', 'تکمیل ظرفیت'].includes(String(course.status || ''))) {
        return res.status(400).json({ valid: false, message: 'ثبت‌نام این رویداد بسته یا لغو شده است.' });
      }
      originalAmount = Number(course.priceAmount) || 0;
      const cap = Number(course.capacity) || Number(course.physicalCapacity || 0) + Number(course.onlineCapacity || 0) || 50;
      const activeBookings = db.orders.filter(
        (o: any) => o.serviceId === course.id && ['تأیید و پرداخت شد', 'در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status)
      ).length;
      remainingSeats = Math.max(0, cap - activeBookings);
      isFull = remainingSeats === 0;
    }

    const normalized = code.trim().toUpperCase();
    const now = Date.now();
    const discount = db.discountCodes.find((d: any) =>
      String(d.code || '').trim().toUpperCase() === normalized &&
      d.isActive !== false &&
      d.active !== false &&
      (!d.expiresAt || Number.isNaN(new Date(d.expiresAt).getTime()) || new Date(d.expiresAt).getTime() >= now)
    );

    if (!discount) {
      return res.json({ valid: false, message: 'کد تخفیف معتبر نیست یا منقضی شده است.' });
    }

    const percent = Math.max(0, Math.min(100, Number(discount.percent) || 0));
    const discountAmount = Math.round((originalAmount * percent) / 100);
    const finalAmount = Math.max(0, originalAmount - discountAmount);
    const baseAfterPromoToman = Math.max(0, Math.round(finalAmount / 10));
    const taxRatePercent = normalizeTaxRatePercent((db as any)?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT);
    const taxBreakdown = calculateTaxBreakdown(baseAfterPromoToman, taxRatePercent);

    return res.json({
      valid: true,
      percent,
      originalAmount,
      discountAmount,
      finalAmount,
      taxRatePercent: taxBreakdown.taxRatePercent,
      taxAmountToman: taxBreakdown.taxAmountToman,
      taxAmountRial: taxBreakdown.taxAmountRial,
      finalTotalWithTaxToman: taxBreakdown.finalTotalToman,
      finalTotalWithTaxRial: taxBreakdown.finalTotalRial,
      code: discount.code,
      ...(remainingSeats !== undefined ? { remainingSeats, isFull } : {})
    });
  });

  // ─────────────────────────────────────────────
  // TELEGRAM BOT & EXTERNAL API INTEGRATION
  // ─────────────────────────────────────────────

  // Get/Add Leads (Bot Inbound)
  app.get('/api/bot/leads', (req: Request, res: Response) => {
    const db = readDb();
    return res.json(db.telegramLeads);
  });

  app.post('/api/bot/leads', rateLimiter('bot-leads', 15, 10 * 60 * 1000), honeypotGuard, (req: Request, res: Response) => {
    try {
      const { name, email, phone, education, semester, field, telegramUserId } = req.body;
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 150) {
        return res.status(400).json({ error: 'نام معتبر الزامی است' });
      }

      const db = readDb();
      const safeStr = (v: unknown, fallback: string, max = 200) =>
        typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback;
      const newLead = {
        id: `lead-${Date.now()}`,
        telegramUserId: safeStr(telegramUserId, `tg_${Math.floor(Math.random() * 899999 + 100000)}`, 120),
        name: name.trim().slice(0, 150),
        email: safeStr(email, '', 254),
        phone: safeStr(phone, '', 40),
        education: safeStr(education, 'دانشجو', 120),
        semester: safeStr(semester, '۱', 40),
        field: safeStr(field, 'علوم زیستی', 150),
        createdAt: new Date().toISOString()
      };

      db.telegramLeads.unshift(newLead);
      writeDb(db);

      addAuditLog('BOT_LEAD_INBOUND', 'Telegram Bot Hook', `${newLead.name} (${newLead.phone})`, req);

      return res.json({ success: true, lead: newLead });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Outbound Courses for Bot Catalog
  app.get('/api/bot/courses', (req: Request, res: Response) => {
    const db = readDb();
    const publicCatalog = db.courses.map(c => ({
      id: c.id,
      title: c.title,
      price: c.price,
      priceAmount: c.priceAmount,
      duration: c.duration,
      seasonsCount: c.seasons.length
    }));
    return res.json({ count: publicCatalog.length, courses: publicCatalog });
  });

  // Webhook Receiver
  app.post('/api/bot/webhook', (req: Request, res: Response) => {
    const update = req.body;
    console.log('Received Telegram Webhook Update:', update?.update_id || 'ping');
    const db = readDb();
    db.botConfig.lastPingAt = new Date().toISOString();
    writeDb(db);

    addAuditLog('BOT_WEBHOOK_PING', 'Telegram Webhook', `Update ID: ${update?.update_id || 'manual-ping'}`, req);

    return res.json({ ok: true, status: 'processed', timestamp: new Date().toISOString() });
  });

  // Bot Ping Health Check (does NOT create simulated leads)
  app.post('/api/bot/ping', (req: Request, res: Response) => {
    try {
      const db = readDb();
      if (!db.botConfig) {
        db.botConfig = { status: 'active', syncEnabled: true, webhookUrl: 'https://bionovaac.ir/api/bot/webhook' };
      }
      db.botConfig.lastPingAt = new Date().toISOString();
      writeDb(db);
      addAuditLog('BOT_PING_CHECK', 'تستر وب‌هوک پنل', 'بررسی برقراری ارتباط با سرور تلگرام و وب‌هوک', req);
      return res.json({
        success: true,
        latencyMs: 0,
        simulated: true,
        status: 'local_only',
        message: 'سرور محلی پاسخ می‌دهد؛ اتصال واقعی تلگرام با این آزمون تأیید نمی‌شود.',
        lastPingAt: db.botConfig.lastPingAt
      });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Delete Lead
  app.delete('/api/bot/leads/:id', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const leadId = req.params.id;
      const initialCount = db.telegramLeads.length;
      db.telegramLeads = db.telegramLeads.filter(l => l.id !== leadId && l.telegramUserId !== leadId);
      writeDb(db);
      addAuditLog('DELETE_BOT_LEAD', 'مدیر سیستم', `حذف سرنخ ربات با شناسه ${leadId}`, req);
      return res.json({ success: true, count: db.telegramLeads.length });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Webhook Live Simulator & Tester
  app.post('/api/bot/test-webhook', (req: Request, res: Response) => {
    const { simulatedMessage, senderName } = req.body;
    const db = readDb();
    db.botConfig.lastPingAt = new Date().toISOString();

    const simulatedLead = {
      id: `lead-test-${Date.now()}`,
      telegramUserId: `sim_${Math.floor(Math.random() * 899999 + 100000)}`,
      name: senderName || 'کاربر تستی ربات تلگرام',
      email: 'test.bot@bionovaac.ir',
      phone: '+989120000000',
      education: 'کارشناسی ارشد',
      semester: '۲',
      field: simulatedMessage || 'درخواست دوره سرچ پیشرفته',
      createdAt: new Date().toISOString()
    };

    db.telegramLeads.unshift(simulatedLead);
    writeDb(db);

    addAuditLog('BOT_WEBHOOK_TEST', 'تستر وب‌هوک پنل', `شبیه‌سازی پیام تلگرام از ${simulatedLead.name}`, req);

    return res.json({
      success: true,
      latencyMs: Math.floor(Math.random() * 30 + 15),
      responsePayload: {
        statusCode: 200,
        body: 'Webhook verified and processed successfully',
        leadCreated: simulatedLead
      }
    });
  });

  // API Keys Management
  app.get('/api/bot/api-keys', (req: Request, res: Response) => {
    const db = readDb();
    return res.json((db.apiKeys || []).map(({ secretHash: _h, ...safe }: any) => safe));
  });

  app.post('/api/bot/api-keys', (req: Request, res: Response) => {
    const { name, role, permissions } = req.body;
    const rawKey = `bio_live_${crypto.randomBytes(16).toString('hex')}`;
    const prefix = rawKey.substring(0, 13);
    const secretHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const db = readDb();
    const newKeyRecord = {
      id: `key-${Date.now()}`,
      name: name || 'کلید API جدید',
      prefix,
      secretHash,
      role: role || 'bot_sync',
      permissions: permissions || ['read:courses', 'write:leads'],
      createdAt: new Date().toISOString(),
      lastUsedAt: 'تاکنون استفاده نشده'
    };

    db.apiKeys.unshift(newKeyRecord);
    writeDb(db);

    addAuditLog('CREATE_API_KEY', 'مدیر ارشد', `تولید کلید ${newKeyRecord.name} (${prefix}...)`, req);

    const { secretHash: _h, ...safeKeyRecord } = newKeyRecord;
    // Return the raw key once only
    return res.json({
      success: true,
      keyRecord: safeKeyRecord,
      rawSecretKey: rawKey
    });
  });

  app.delete('/api/bot/api-keys/:id', (req: Request, res: Response) => {
    const db = readDb();
    db.apiKeys = db.apiKeys.filter(k => k.id !== req.params.id);
    writeDb(db);
    addAuditLog('REVOKE_API_KEY', 'مدیر ارشد', `ابطال کلید ${req.params.id}`, req);
    return res.json({ success: true, apiKeys: db.apiKeys });
  });

  // ─────────────────────────────────────────────
  // 1. ADMIN USER & PERMISSION MANAGEMENT
  // ─────────────────────────────────────────────

  // List users for superadmin with server-side search & role/status filters
  const normalizeSearchDigits = (val: string) =>
    val
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  app.get('/api/admin/users', requireSuperAdmin, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = readDb();
    const allSafe = (db.users || []).map(({ passwordHash, ...safe }: any) => safe);

    const rawQ =
      typeof req.query.q === 'string'
        ? req.query.q
        : typeof req.query.search === 'string'
          ? req.query.search
          : '';
    const q = normalizeSearchDigits(rawQ).trim().slice(0, 120).toLowerCase();
    const qDigits = q.replace(/[\s\-()+]/g, '');

    const rawRole = typeof req.query.role === 'string' ? req.query.role.trim().toLowerCase() : 'all';
    const allowedRoles = new Set(['all', 'superadmin', 'admin', 'standard', 'student', 'staff']);
    const roleFilter = allowedRoles.has(rawRole) ? rawRole : 'all';

    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
    const allowedStatuses = new Set(['all', 'active', 'disabled', 'mustChange']);
    const statusFilter = allowedStatuses.has(rawStatus) ? rawStatus : 'all';

    const includeMeta = req.query.includeMeta === '1' || req.query.includeMeta === 'true';

    const counts = {
      total: allSafe.length,
      superadmin: 0,
      admin: 0,
      standard: 0,
      disabled: 0,
      mustChange: 0,
    };

    for (const u of allSafe) {
      if (u.role === 'superadmin') counts.superadmin++;
      else if (u.role === 'admin') counts.admin++;
      else counts.standard++;
      if (u.disabled || u.accessLimit === 'suspended') counts.disabled++;
      if (u.mustChangePassword) counts.mustChange++;
    }

    const filtered = allSafe.filter((u: any) => {
      if (roleFilter === 'superadmin' && u.role !== 'superadmin') return false;
      if (roleFilter === 'admin' && u.role !== 'admin') return false;
      if ((roleFilter === 'standard' || roleFilter === 'student') && (u.role === 'superadmin' || u.role === 'admin')) return false;
      if (roleFilter === 'staff' && u.role !== 'superadmin' && u.role !== 'admin') return false;

      if (statusFilter === 'active' && (u.disabled || u.accessLimit === 'suspended')) return false;
      if (statusFilter === 'disabled' && !u.disabled && u.accessLimit !== 'suspended') return false;
      if (statusFilter === 'mustChange' && !u.mustChangePassword) return false;

      if (q) {
        const textHaystack = normalizeSearchDigits(
          `${u.name || ''} ${u.email || ''} ${u.phone || ''} ${u.title || ''} ${u.username || ''} ${u.lastLoginIp || ''}`
        ).toLowerCase();
        const phoneNormalized = normalizeSearchDigits(String(u.phone || '')).replace(/[\s\-()+]/g, '');
        const matchedText = textHaystack.includes(q);
        const matchedPhone = Boolean(qDigits && phoneNormalized && phoneNormalized.includes(qDigits));
        if (!matchedText && !matchedPhone) return false;
      }
      return true;
    });

    if (includeMeta) {
      return res.json({
        items: filtered,
        total: allSafe.length,
        filteredCount: filtered.length,
        counts,
      });
    }
    return res.json(filtered);
  });

  // Create new admin / staff user directly from panel (Guarded: Only Super Admin)
  app.post('/api/admin/users', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const { name, email, phone, role, title, adminPermissions } = req.body;
      if (typeof name!=='string'||!name.trim()||!validEmail(email))return res.status(400).json({error:'نام و ایمیل معتبر الزامی است.'});
      const generatedPassword=randomPassword();

      const normalizedEmail = email.trim().toLowerCase();
      const db = readDb();

      if (db.users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        return res.status(400).json({ error: 'کاربری با این ایمیل از قبل وجود دارد.' });
      }

      const assignedRole = role || 'admin';
      if (!USER_ROLES.includes(assignedRole)) return res.status(400).json({error:'فقط مدیر کل، ادمین یا دانشجو مجاز است.'});
      const isStaff = assignedRole !== 'student';
      const passwordHash = hashPassword(generatedPassword);
      const validPerms = assignedRole === 'admin' && Array.isArray(adminPermissions)
        ? [...new Set(adminPermissions.filter((s: any) => typeof s === 'string' && Object.hasOwn(ADMIN_SCOPES, s)))]
        : undefined;

      const newUser: any = {
        id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: name.trim().slice(0, 150),
        email: normalizedEmail,
        phone: String(phone || '').trim().slice(0, 30),
        role: assignedRole,
        isStaff,
        ...(validPerms ? { adminPermissions: validPerms } : {}),
        createdAt: new Date().toISOString(),
        passwordHash,
        mustChangePassword:true,
        title: String(title || '').trim().slice(0, 120),
        avatarUrl: '',
        interests: ['مدیریت', 'آموزش'],
        progress: {}
      };

      db.users.push(newUser);

      // Add to allowlist if staff
      if (isStaff && !db.adminAllowlist.some(a => a.email.toLowerCase() === normalizedEmail)) {
        db.adminAllowlist.push({
          email: normalizedEmail,
          role: assignedRole,
          notes: 'ایجاد شده از طریق پنل مدیریت پرسنل',
          addedAt: new Date().toISOString(),
          addedBy: (req as any).user.name
        });
      }

      writeDb(db);
      addAuditLog('CREATE_ADMIN_ACCOUNT', (req as any).user.name, `ایجاد حساب کاربری ${newUser.name} با نقش ${assignedRole}`, req);

      const { passwordHash: _, ...safeUser } = newUser;
      res.set('Cache-Control','no-store');return res.json({ success: true, user: safeUser, password:generatedPassword });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Update user role (Guarded: Only Super Admin)
  app.patch('/api/admin/users/:id/role', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const { role } = req.body;
      if (!USER_ROLES.includes(role)) return res.status(400).json({error:'نقش معتبر نیست.'});
      const db = readDb();
      const user = db.users.find(u => u.id === req.params.id);
      if (!user) return res.status(404).json({ error: 'کاربر یافت نشد.' });

      if (user.role==='superadmin'&&!user.disabled&&role!=='superadmin'&&db.users.filter(u=>u.role==='superadmin'&&!(u as any).disabled).length<=1) {
        return res.status(403).json({ error: 'تغییر نقش مدیر اصلی سیستم غیرمجاز است.' });
      }

      const prevRole = user.role;
      user.role = role;
      if(prevRole!==role)delete (user as any).adminPermissions;
      db.sessions = (db.sessions || []).filter((item: any) => item.userId !== user.id);
      user.isStaff = role !== 'student';

      // Update in allowlist if present
      const allowlistIdx = db.adminAllowlist.findIndex(a => a.email.toLowerCase() === user.email.toLowerCase());
      if (role !== 'student') {
        if (allowlistIdx >= 0) {
          db.adminAllowlist[allowlistIdx].role = role;
        } else {
          db.adminAllowlist.push({
            email: user.email.toLowerCase(),
            role,
            notes: 'به‌روزرسانی نقش از پنل',
            addedAt: new Date().toISOString(),
            addedBy: (req as any).user.name
          });
        }
      } else if (allowlistIdx >= 0) {
        db.adminAllowlist.splice(allowlistIdx, 1);
      }

      writeDb(db);
      addAuditLog('UPDATE_USER_ROLE', (req as any).user.name, `تغییر نقش ${user.name} از ${prevRole} به ${role}`, req);

      const { passwordHash: _, ...safeUser } = user;
      return res.json({ success: true, user: safeUser });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.patch('/api/admin/users/:id/status',requireSuperAdmin,(req:Request,res:Response)=>{
    const db=readDb(),user=db.users.find(u=>u.id===req.params.id);if(!user)return res.status(404).json({error:'حساب یافت نشد.'});
    if(typeof req.body.disabled!=='boolean')return res.status(400).json({error:'وضعیت معتبر نیست.'});
    if(user.id===(req as any).user.id||(req.body.disabled&&user.role==='superadmin'&&db.users.filter(u=>u.role==='superadmin'&&!(u as any).disabled).length<=1))return res.status(403).json({error:'حساب مدیر اصلی یا حساب جاری غیرفعال نمی‌شود.'});
    Object.assign(user,{disabled:req.body.disabled});db.sessions=(db.sessions||[]).filter((s:any)=>s.userId!==user.id);writeDb(db);res.json({success:true,user:safeUser(user)});
  });
  // Delete user (Guarded: Only Super Admin)
  app.delete('/api/admin/users/:id', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const db = readDb();
      const user = db.users.find(u => u.id === req.params.id);
      if (!user) return res.status(404).json({ error: 'کاربر یافت نشد.' });

      if (user.role==='superadmin'&&!((user as any).disabled)&&db.users.filter(u=>u.role==='superadmin'&&!(u as any).disabled).length<=1) {
        return res.status(403).json({ error: 'حذف مدیر اصلی سیستم غیرمجاز است.' });
      }

      if(user.id===(req as any).user.id)return res.status(403).json({error:'حساب جاری غیرفعال نمی‌شود.'});
      Object.assign(user,{disabled:true});db.sessions=(db.sessions||[]).filter((s:any)=>s.userId!==user.id);
      db.adminAllowlist = db.adminAllowlist.filter(a => a.email.toLowerCase() !== user.email.toLowerCase());

      writeDb(db);
      addAuditLog('DELETE_USER', 'مدیر ارشد', `حذف کاربر ${user.name} (${user.email})`, req);

      return res.json({ success: true });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // 2. SITE SETTINGS & PUBLISHED CONTENT CMS
  // ─────────────────────────────────────────────

  app.get('/api/site/settings', (req: Request, res: Response) => {
    const db = readDb();
    if (!(db as any).siteSettings) {
      (db as any).siteSettings = {
        name: 'بایونوا',
        nameEn: 'bionova',
        companyName: OFFICIAL_COMPANY_NAME,
        tagline: 'خدمات تخصصی آموزش، پژوهش و توسعه زیست‌فناوری و سلامت',
        description: `بایونوا، نام تجاری شرکت ${OFFICIAL_COMPANY_NAME}؛ ارائه‌دهنده خدمات تخصصی آموزشی، پژوهشی و منتورینگ در علوم زیستی و پزشکی است.`,
        contact: {
          email: 'info@bionovaac.ir',
          phone: '۰۹۱۵۴۴۸۰۱۴۲',
          address: 'مشهد، دانشگاه علوم پزشکی، پردیس دانشگاه، ساختمان شتاب‌دهنده سلامت',
          hours: 'شنبه تا پنجشنبه، ۹ تا ۲۱'
        },
        about: {
          storyLead: `بایونوا، نام تجاری شرکت ${OFFICIAL_COMPANY_NAME}، مجموعه‌ای تخصصی در حیطه‌ی خدمات آموزشی و پژوهشی علوم پزشکی است.`,
          storyParagraphs: [],
          mission: 'ارتقای سطح علمی و توانمندی پژوهشی دانشجویان علوم پزشکی.',
          vision: 'تبدیل شدن به مرجع پیشرو در آموزش‌های پژوهشی و شبکه‌سازی علمی.',
          values: []
        }
      };
      writeDb(db);
    }
    return res.json((db as any).siteSettings);
  });

  app.put('/api/site/settings', (req: Request, res: Response) => {
    try {
      const db = readDb();
      (db as any).siteSettings = { ...(db as any).siteSettings, ...req.body };
      writeDb(db);
      addAuditLog('UPDATE_SITE_SETTINGS', 'مدیر محتوا', 'به‌روزرسانی تنظیمات و متون عمومی سایت', req);
      return res.json({ success: true, settings: (db as any).siteSettings });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Contact Messages & Inquiries
  app.get('/api/admin/contact/messages', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).contactMessages || [];
    return res.json(list);
  });

  app.post('/api/contact/messages', rateLimiter('contact', 5, 10 * 60 * 1000), honeypotGuard, (req: Request, res: Response) => {
    try {
      if (!validContactMessage(req.body)) {
        return res.status(400).json({ error: 'نام، ایمیل معتبر و پیام الزامی است.' });
      }

      const { name, email, phone, subject, message } = req.body;
      const db = readDb();
      if (!(db as any).contactMessages) (db as any).contactMessages = [];

      const ip = requestIp(req);
      const newMsg = {
        id: `cnt-${crypto.randomUUID()}`,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone ? phone.trim() : '',
        subject: subject ? subject.trim() : 'پیام عمومی',
        message: message.trim(),
        isRead: false,
        replied: false,
        ip,
        createdAt: new Date().toISOString()
      };

      (db as any).contactMessages.unshift(newMsg);
      const sender=getAuthUser(req);if(sender){(db as any).tickets||=[];(db as any).tickets.unshift({id:'ticket-'+newMsg.id,ticketNumber:newMsg.id,userId:sender.id,userName:sender.name,userEmail:sender.email,subject:newMsg.subject,category:'consultation',priority:'medium',status:'open',createdAt:newMsg.createdAt,updatedAt:newMsg.createdAt,messages:[{id:crypto.randomUUID(),sender:'user',senderName:sender.name,message:newMsg.message,timestamp:newMsg.createdAt}]});}

      // Create notification for admin
      db.notifications.unshift({
        id: 'notif-'+crypto.randomUUID(),
        userId: 'all',
        title: `📩 پیام جدید از فرم تماس با ما: ${newMsg.name}`,
        message: `موضوع: «${newMsg.subject}». برای مشاهده به بخش تماس با ما در پنل مدیریت مراجعه فرمایید.`,
        type: 'contact_inquiry',
        link: '/admin',
        read: false,
        createdAt: new Date().toISOString()
      });

      writeDb(db);
      addAuditLog('CONTACT_FORM_SUBMISSION', `${newMsg.name} (${newMsg.email})`, `موضوع: ${newMsg.subject}`, req);

      return res.json({ success: true, message: 'پیام شما با موفقیت ثبت شد و به کارشناسان بایونوا ارجاع گردید.' });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.patch('/api/admin/contact/messages/:id/read', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).contactMessages || [];
    const item = list.find((m: any) => m.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'پیام یافت نشد.' });

    if (req.body.isRead !== undefined) {
      item.isRead = Boolean(req.body.isRead);
      item.read = Boolean(req.body.isRead);
    }
    if (req.body.replyNote !== undefined) {
      item.replyNote = String(req.body.replyNote || '').trim().slice(0, 2000);
      item.replied = Boolean(item.replyNote);
      item.repliedAt = item.replyNote ? new Date().toISOString() : undefined;
      if (item.replyNote) {
        item.isRead = true;
        item.read = true;
      }
    }
    writeDb(db);
    addAuditLog(
      'CONTACT_MESSAGE_UPDATE',
      (req as any).user?.name || 'مدیر پشتیبانی',
      `پیام تماس «${item.subject || item.name}» (${item.replied ? 'پیگیری شد' : item.isRead ? 'خوانده شد' : 'خوانده‌نشده'})`,
      req
    );
    return res.json({ success: true, item });
  });

  // ─────────────────────────────────────────────
  // TEAM MEMBER MANAGEMENT CMS (Super Admin Only for mutations)
  // ─────────────────────────────────────────────
  // Reorder Team Members (Super Admin Only)

  // ─────────────────────────────────────────────
  // SITE-WIDE CENTRALIZED CONTENT CMS & INLINE EDITING
  // (Single shared source of truth for inline editing & admin CMS)
  // ─────────────────────────────────────────────
  const getDefaultSiteContent = () => ({
    home_hero_title: 'مرجع تخصصی آموزش و پژوهش‌های نوین علوم زیستی و پزشکی',
    home_hero_tagline: 'شتاب‌دهنده مهارت‌های آکادمیک، پژوهش‌های آزمایشگاهی و نگارش مقالات ISI با راهبری نخبگان علمی و اعضای هیئت علمی دانشگاه',
    home_hero_cta_primary: 'مشاهده دوره‌ها و رویدادها',
    home_hero_cta_secondary: 'آشنایی با تیم و اساتید',
    home_stats_students: '۱,۴۰۰+',
    home_stats_students_label: 'دانش‌پژوه و محقق آموزش‌دیده',
    home_stats_courses: '۳۵+',
    home_stats_courses_label: 'کارگاه و بوت‌کمپ تخصصی',
    home_stats_papers: '۸۵+',
    home_stats_papers_label: 'مقاله ISI چاپ‌شده با هدایت منتورها',
    about_page_title: 'درباره بایونوا',
    about_page_subtitle: 'توسعه زیرساخت‌های آموزش، نوآوری و پژوهش‌های آکادمیک در اکوسیستم سلامت',
    about_story_lead: 'بایونوا مجموعه‌ای تخصصی در حیطه‌ی خدمات آموزشی و پژوهشی علوم پزشکی است که با هدف توانمندسازی آکادمیک و مهارت‌آموزی دانشجویان و پژوهشگران حوزه‌ی سلامت فعالیت می‌کند.',
    about_mission: 'ارتقای سطح علمی و توانمندی پژوهشی دانشجویان علوم پزشکی با متدهای روز بین‌المللی و منتورینگ گام‌به‌گام.',
    about_vision: 'تبدیل شدن به معتبرترین آکادمی تخصصی زیست‌پزشکی، بیوانفورماتیک و هوش مصنوعی سلامت در کشور و منطقه.',
    research_header_title: 'ریسرچ الرت (Research Alert)',
    research_header_desc: 'خلاصه‌ی تحلیلی و موثق تازه‌ترین مقالات پژوهشی علوم زیستی با استانداردهای نشر بین‌المللی.',
    footer_tagline: 'خدمات تخصصی آموزش، پژوهش و توسعه زیست‌فناوری و سلامت',
    footer_address: 'مشهد، پردیس دانشگاه علوم پزشکی، ساختمان شتاب‌دهنده سلامت بایونوا',
    footer_phone: '۰۹۱۵۴۴۸۰۱۴۲',
    footer_email: 'info@bionovaac.ir',
    'footer.company': OFFICIAL_COMPANY_NAME
  });

  app.get('/api/site/content', (_req: Request, res: Response) => {
    const existing = (peekDb() as any).siteContent;
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    if (existing && Object.keys(existing).length > 0) {
      return res.json(existing);
    }
    const db = readDb();
    if (!(db as any).siteContent || Object.keys((db as any).siteContent).length === 0) {
      (db as any).siteContent = getDefaultSiteContent();
      writeDb(db);
    }
    return res.json((db as any).siteContent);
  });

  app.put('/api/site/content', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const { updates } = req.body;
      if (!updates || typeof updates !== 'object') {
        return res.status(400).json({ error: 'محتوای ارسالی نامعتبر است.' });
      }

      const db = readDb();
      if (!(db as any).siteContent) (db as any).siteContent = getDefaultSiteContent();

      // Validate About Showcase Video URL & Poster URL if present
      if (Object.prototype.hasOwnProperty.call(updates, 'about_video_url')) {
        const rawVideo = String(updates.about_video_url ?? '').trim();
        if (rawVideo) {
          const isSafeLocal = /^\/(uploads|assets)\/[a-zA-Z0-9._/-]+\.(mp4|webm|ogg)$/i.test(rawVideo) && !rawVideo.includes('..');
          let isSafeRemote = false;
          if (!isSafeLocal) {
            try {
              const u = new URL(rawVideo);
              const h = u.hostname.toLowerCase().replace(/^www\./, '');
              isSafeRemote =
                u.protocol === 'https:' &&
                (['aparat.com', 'youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'youtu.be', 'vimeo.com', 'player.vimeo.com'].includes(h) ||
                  /\.(mp4|webm|ogg)$/i.test(u.pathname));
            } catch {
              isSafeRemote = false;
            }
          }
          if (!isSafeLocal && !isSafeRemote) {
            return res.status(400).json({ error: 'نشانی ویدیو معتبر نیست. فایل ویدیویی بارگذاری‌شده یا لینک آپارات، یوتیوب، ویمیو یا فایل مستقیم HTTPS مجاز است.' });
          }
        }
        updates.about_video_url = rawVideo;
      }

      if (Object.prototype.hasOwnProperty.call(updates, 'about_video_poster')) {
        const rawPoster = String(updates.about_video_poster ?? '').trim();
        if (rawPoster) {
          const isSafeLocalImg = /^\/(uploads|assets)\/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp|gif)$/i.test(rawPoster) && !rawPoster.includes('..');
          let isSafeRemoteImg = false;
          if (!isSafeLocalImg) {
            try {
              isSafeRemoteImg = new URL(rawPoster).protocol === 'https:';
            } catch {
              isSafeRemoteImg = false;
            }
          }
          if (!isSafeLocalImg && !isSafeRemoteImg) {
            return res.status(400).json({ error: 'نشانی تصویر کاور ویدیو معتبر نیست.' });
          }
        }
        updates.about_video_poster = rawPoster;
      }

      // Merge into centralized dictionary
      Object.assign((db as any).siteContent, updates);

      // Keep siteSettings in sync (same underlying source of truth)
      if (!(db as any).siteSettings) (db as any).siteSettings = {};
      const settings = (db as any).siteSettings;
      if (!settings.about) settings.about = {};
      if (!settings.contact) settings.contact = {};

      if (updates.about_story_lead) settings.about.storyLead = updates.about_story_lead;
      if (updates.about_mission) settings.about.mission = updates.about_mission;
      if (updates.about_vision) settings.about.vision = updates.about_vision;
      if (updates.home_hero_title) settings.name = updates.home_hero_title;
      if (updates.home_hero_tagline) settings.tagline = updates.home_hero_tagline;
      if (updates.footer_email) settings.contact.email = updates.footer_email;
      if (updates.footer_phone) settings.contact.phone = updates.footer_phone;
      if (updates.footer_address) settings.contact.address = updates.footer_address;

      writeDb(db);
      addAuditLog(
        'INLINE_CONTENT_UPDATE',
        (req as any).user.name,
        `ویرایش سریع ${Object.keys(updates).length} بخش متنی در سایت`,
        req
      );

      return res.json({ success: true, siteContent: (db as any).siteContent });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // RESEARCH ALERT EDITORIAL PUBLISHING API
  // (Mayo Clinic / Medscape scientific publishing quality)
  // ─────────────────────────────────────────────
  const getDefaultResearchArticles = ():any[] => [];

  registerReleaseV3(app,{readDb,writeDb,getAuthUser,root:__dirname});
  registerPlatformV3(app,{readDb,writeDb,getAuthUser,questionStore,addAuditLog});
  app.get('/api/research/articles', (req: Request, res: Response) => {
    const db = readDb();
    if (!Array.isArray((db as any).researchArticles)) {
      (db as any).researchArticles = getDefaultResearchArticles();
      writeDb(db);
    }

    const { status, category, search, includePending } = req.query;
    const user = getAuthUser(req);
    const isStaffUser = user && (user.isStaff || user.role === 'admin' || user.role === 'superadmin' || user.role === 'admin');

    let articles: any[] = (db as any).researchArticles || [];

    // Filter by status
    if (!isStaffUser) { articles = articles.filter(a => a.status === 'published'); }
    if (status && status !== 'all') articles = articles.filter(a => a.status === status);

    // Filter by category
    if (category && category !== 'همه') {
      articles = articles.filter(a => a.category === category);
    }

    if(typeof req.query.keyword==='string')articles=articles.filter(a=>researchKeywords(a.tags).some(tag=>keywordKey(tag)===keywordKey(String(req.query.keyword))));

    // Search query
    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim().toLowerCase();
      articles = articles.filter(a =>
        (a.title || '').toLowerCase().includes(q) ||
        (a.subtitle || '').toLowerCase().includes(q) ||
        (a.authorName || a.author || '').toLowerCase().includes(q) ||
        (a.category || '').toLowerCase().includes(q) || researchKeywords(a.tags).some(tag=>keywordKey(tag).includes(keywordKey(q)))
      );
    }

    return res.json(articles.map(article => withResearchAuthor(article, db.users)));
  });

  app.get('/api/research/articles/:id', (req: Request, res: Response) => {
    const db = readDb();
    if (!Array.isArray((db as any).researchArticles)) {
      (db as any).researchArticles = getDefaultResearchArticles();
      writeDb(db);
    }

    const paramId = req.params.id;
    let article = (db as any).researchArticles.find(
      (a: any) => a.id === paramId || a.slug === paramId
    );

    // Fallbacks for legacy news IDs or slugs
    if (!article && (paramId === 'news-1' || paramId.includes('casgevy') || paramId.includes('crispr'))) {
      article = (db as any).researchArticles.find((a: any) => a.id === 'art-casgevy-crispr' || a.id.includes('crispr'));
    }
    if (!article && (paramId === 'news-2' || paramId.includes('alphafold'))) {
      article = (db as any).researchArticles.find((a: any) => a.id === 'art-alphafold-3-biomolecules' || a.id.includes('alphafold'));
    }
    if (!article && db.news) {
      const n = db.news.find((item: any) => item.id === paramId);
      if (n) {
        article = (db as any).researchArticles.find((a: any) => a.title.includes(n.title.slice(0, 15)));
      }
    }

    if (!article) return res.status(404).json({ error: 'مقاله مورد نظر یافت نشد.' });

    const user = getAuthUser(req);
    const isStaffUser = user && (user.isStaff || user.role === 'admin' || user.role === 'superadmin' || user.role === 'admin');
    const isAuthor = user && (article.submittedBy === user.id || article.publisherId === user.id);

    // If not published, only author or staff can view
    if (article.status !== 'published' && !isStaffUser && !isAuthor) {
      return res.status(403).json({ error: 'این مقاله در حال حاضر منتشر نشده است.' });
    }

    return res.json(withResearchAuthor(article, db.users));
  });

  // ─────────────────────────────────────────────
  // STATIC COURSE DOCUMENTS & NOTES DOWNLOAD HANDLER
  // Guarantees clean binary / PDF delivery, never HTML
  // ─────────────────────────────────────────────
  app.get(['/assets/docs/:file', '/public/assets/docs/:file'], (req: Request, res: Response) => {
    const docsDir = path.resolve(__dirname, 'public', 'assets', 'docs');
    const fileName = path.basename(String(req.params.file || ''));
    if (!fileName || fileName === '.' || fileName === '..') {
      return res.status(400).json({ error: 'نام فایل نامعتبر است.' });
    }
    const primaryPath = path.resolve(docsDir, fileName);
    if (!primaryPath.startsWith(docsDir + path.sep)) {
      return res.status(400).json({ error: 'مسیر فایل نامعتبر است.' });
    }
    if (fs.existsSync(primaryPath) && fs.statSync(primaryPath).isFile()) {
      return res.sendFile(primaryPath);
    }
    return res.status(404).json({ error: 'فایل مورد نظر بارگذاری نشده است.' });
  });

  app.get('/api/notes/:id/download', (req: Request, res: Response) => {
    const db = readDb();
    const docsDir = path.resolve(__dirname, 'public', 'assets', 'docs');
    const rawId = String(req.params.id || '');
    const note = (db.notes || []).find((n: any) => n.id === rawId);
    const candidate = note?.fileName
      ? String(note.fileName)
      : /^[A-Za-z0-9_.-]+$/.test(rawId)
        ? `BioNOVA_NovaNote_${rawId}.pdf`
        : '';
    const safeFileName = candidate ? path.basename(candidate) : '';
    if (!safeFileName || safeFileName !== candidate || safeFileName === '.' || safeFileName === '..') {
      return res.status(404).json({ error: 'فایل جزوه در دسترس نیست.' });
    }
    const docPath = path.resolve(docsDir, safeFileName);
    if (!docPath.startsWith(docsDir + path.sep)) {
      return res.status(404).json({ error: 'فایل جزوه در دسترس نیست.' });
    }
    if (fs.existsSync(docPath) && fs.statSync(docPath).isFile()) {
      return res.sendFile(docPath);
    }
    return res.status(404).json({ error: 'فایل جزوه در دسترس نیست.' });
  });

  // Create article (If normal user: forced to 'pending_review'; If level 1 admin or superadmin: 'draft' or 'published')
  app.post('/api/research/articles', requireAuth, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const {
        title,
        subtitle,
        body,
        category,
        tags,
        coverUrl,
        coverCaption,
        coverAlt,
        author,
        authorAffiliation,
        authorAvatarUrl,
        sourceJournal,
        sourceUrl,
        readTimeMinutes,
        references,
        statusRequest
      } = req.body;

      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'عنوان اصلی مقاله الزامی است.' });
      }

      const isStaffOrAdmin = user.role === 'superadmin' || user.role === 'admin';
      const assignedStatus = isStaffOrAdmin
        ? (statusRequest === 'published' ? 'published' : 'draft')
        : 'pending_review'; // Ordinary users go to moderation queue!

      if (assignedStatus !== 'draft') {
        const issue=researchPublicationError(req.body);
        if(issue)return res.status(400).json({error:issue});
      }

      const coverIssue=researchCoverError(__dirname,req.body);
      if(coverIssue)return res.status(400).json({error:coverIssue});
      const newArticle = {
        fileUrl:typeof req.body.fileUrl==='string'?req.body.fileUrl:'',
        authorId:user.id,
        id: `art-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: title.trim(),
        subtitle: (subtitle || '').trim(),
        body: (body || '').trim(),
        content:(body||'').trim(),summary:String(req.body.summary||subtitle||body||'').slice(0,5000),authorName:user.name,coverImage:coverUrl||'',
        category: category || 'زیست‌شناسی عمومی',
        tags: researchKeywords(tags),
        coverUrl: coverUrl || '',
        coverCaption: coverCaption || '',
        coverAlt: coverAlt || title.trim(),
        author: user.name,
        authorAffiliation: user.title || '',
        authorAvatarUrl: user.avatarUrl || '',
        // Distinct publisher attribution:
        publisherId: assignedStatus === 'published' ? user.id : null,
        publisherName: assignedStatus === 'published' ? user.name : null,
        publisherRole: assignedStatus === 'published' ? user.role : null,
        submittedBy: user.id,
        submittedByName: user.name,
        submittedByEmail: user.email,
        status: assignedStatus,
        readTimeMinutes: calculateResearchArticleReadTime({
          title,
          subtitle,
          summary: req.body.summary || subtitle || '',
          body,
        }),
        sourceJournal: (sourceJournal || '').trim(),
        sourceUrl: (sourceUrl || '').trim(),
        references: Array.isArray(references) ? references : [],
        editorialNotice: isStaffOrAdmin
          ? 'این مقاله با تأیید هیئت تحریریه و انطباق با منابع بین‌المللی در بایونوا منتشر شده است.'
          : 'مقاله ارسالی از طرف پژوهشگر؛ در انتظار بررسی داوران علمی.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: assignedStatus === 'published' ? new Date().toISOString() : null
      };

      const db = readDb();
      if (!(db as any).researchArticles) (db as any).researchArticles = [];
      (db as any).researchArticles.unshift(newArticle);

      // If pending review, notify admins
      if (assignedStatus === 'pending_review') {
        db.notifications.unshift({
          id: 'notif-'+crypto.randomUUID(),
          userId: 'all',
          title: '📑 پیشنهاد مقاله پژوهشی جدید جهت داوری',
          message: `${user.name} مقاله «${newArticle.title}» را برای انتشار در ریسرچ الرت ارسال نموده است.`,
          type: 'article_submission',
          link: '/admin',
          read: false,
          createdAt: new Date().toISOString()
        });
      }

      writeDb(db);
      addAuditLog(
        'CREATE_RESEARCH_ARTICLE',
        user.name,
        `ایجاد مقاله «${newArticle.title}» با وضعیت ${newArticle.status}`,
        req
      );

      return res.json({ success: true, article: newArticle });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Edit / Update Article
  app.put('/api/research/articles/:id', requireAuth, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const db = readDb();
      const list = (db as any).researchArticles || [];
      const article = list.find((a: any) => a.id === req.params.id);
      if (!article) return res.status(404).json({ error: 'مقاله یافت نشد.' });

      const isStaffOrAdmin = user.role === 'superadmin' || user.role === 'admin';
      const isOwner = article.submittedBy === user.id || article.publisherId === user.id;

      if (!isStaffOrAdmin && !isOwner) {
        return res.status(403).json({ error: 'شما دسترسی ویرایش این مقاله را ندارید.' });
      }

      const allowedFields=['title','subtitle','summary','body','category','tags','coverUrl','coverCaption','coverAlt','sourceJournal','sourceUrl','readTimeMinutes','references','fileUrl'];
      const updates=Object.fromEntries(allowedFields.filter(k=>Object.prototype.hasOwnProperty.call(req.body,k)).map(k=>[k,req.body[k]]));
      if(Object.entries(updates).some(([k,v])=>!['tags','references','readTimeMinutes'].includes(k)&&typeof v!=='string'))return res.status(400).json({error:'فیلدهای متن و فایل باید رشته باشند.'});
      const nextStatus=!isStaffOrAdmin?'pending_review':req.body.statusRequest==='draft'?'draft':article.status;
      if(nextStatus!=='draft'){
        const issue=researchPublicationError({...article,...updates});
        if(issue)return res.status(400).json({error:issue});
      }
      if(updates.tags!==undefined)updates.tags=researchKeywords(updates.tags);
      const coverIssue=updates.coverUrl!==undefined&&updates.coverUrl!==article.coverUrl?researchCoverError(__dirname,{...article,...updates}):null;
      if(coverIssue)return res.status(400).json({error:coverIssue});
      Object.assign(article, updates);
      if(isStaffOrAdmin&&req.body.statusRequest==='draft')article.status='draft';
      if(updates.body!==undefined)article.content=updates.body;
      if(updates.summary!==undefined)article.abstract=updates.summary;
      if(updates.coverUrl!==undefined)article.coverImage=updates.coverUrl;
      if(updates.author!==undefined)article.authorName=updates.author;
      if(updates.authorAffiliation!==undefined)article.authorTitle=updates.authorAffiliation;
      if(updates.coverCaption!==undefined)article.imageCaption=updates.coverCaption;
      if(!isStaffOrAdmin){article.status='pending_review';article.publisherId=null;article.publisherName=null;}
      article.readTimeMinutes = calculateResearchArticleReadTime(article);
      article.updatedAt = new Date().toISOString();

      writeDb(db);
      addAuditLog('UPDATE_RESEARCH_ARTICLE', user.name, `ویرایش مقاله «${article.title}»`, req);

      return res.json({ success: true, article });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Publish / Unpublish Article (Level 1 Admin or Super Admin)
  app.patch('/api/research/articles/:id/publish', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const { publish } = req.body; // boolean
      const db = readDb();
      const list = (db as any).researchArticles || [];
      const article = list.find((a: any) => a.id === req.params.id);
      if (!article) return res.status(404).json({ error: 'مقاله یافت نشد.' });

      if (publish) {
        const issue=researchPublicationError(article);
        if(issue)return res.status(400).json({error:issue});
        article.status = 'published';
        article.publisherId = user.id;
        article.publisherName = user.name;
        article.publisherRole = user.role;
        article.publishedAt = new Date().toISOString();
        article.updatedAt = new Date().toISOString();
      } else {
        article.status = 'draft';
        article.updatedAt = new Date().toISOString();
      }

      writeDb(db);
      addAuditLog(
        publish ? 'PUBLISH_RESEARCH_ARTICLE' : 'UNPUBLISH_RESEARCH_ARTICLE',
        user.name,
        `${publish ? 'انتشار' : 'لغو انتشار'} مقاله «${article.title}»`,
        req
      );

      return res.json({ success: true, article });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Moderation Queue: Approve or Reject user-submitted articles
  app.patch('/api/research/articles/:id/moderate', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const { decision, reviewNotes } = req.body; // decision: 'approve' | 'reject'
      const db = readDb();
      const list = (db as any).researchArticles || [];
      const article = list.find((a: any) => a.id === req.params.id);
      if (!article) return res.status(404).json({ error: 'مقاله یافت نشد.' });

      if(!['approve','reject'].includes(decision))return res.status(400).json({error:'تصمیم داوری معتبر نیست.'});
      if(decision==='reject'&&(typeof reviewNotes!=='string'||!reviewNotes.trim()))return res.status(400).json({error:'دلیل نیاز به اصلاح را بنویسید.'});
      if (decision === 'approve') {
        const issue=researchPublicationError(article);
        if(issue)return res.status(400).json({error:issue});
        article.status = 'published';
        article.publisherId = user.id;
        article.publisherName = user.name;
        article.publisherRole = user.role;
        article.publishedAt = new Date().toISOString();
        article.updatedAt = new Date().toISOString();
        if (reviewNotes) article.editorialNotice = reviewNotes;

        // Notify submitting user
        if (article.submittedBy) {
          db.notifications.unshift({
            id: 'notif-'+crypto.randomUUID(),
            userId: article.submittedBy,
            title: '🎉 مقاله ارسالی شما تأیید و منتشر شد!',
            message: `مقاله شما با عنوان «${article.title}» توسط هیئت تحریریه داوری و در ریسرچ الرت منتشر گردید.`,
            type: 'article_approved',
            link: `/research/${article.id}`,
            read: false,
            createdAt: new Date().toISOString()
          });
        }
      } else {
        article.status = 'rejected';
        article.updatedAt = new Date().toISOString();
        article.editorialNotice = reviewNotes || 'متأسفانه مقاله شما استانداردهای داوری مرحله اول را احراز ننمود.';

        // Notify submitting user
        if (article.submittedBy) {
          db.notifications.unshift({
            id: 'notif-'+crypto.randomUUID(),
            userId: article.submittedBy,
            title: '⚠️ نتیجه بررسی مقاله ارسالی شما',
            message: `مقاله «${article.title}» نیازمند اصلاح و بازنگری تشخیص داده شد: ${reviewNotes || 'عدم انطباق با گایدلاین‌های رفرنس‌دهی'}.`,
            type: 'article_rejected',
            link: '/dashboard',
            read: false,
            createdAt: new Date().toISOString()
          });
        }
      }

      article.reviewedBy=user.id;article.reviewedAt=new Date().toISOString();article.reviewNotes=String(reviewNotes||'').trim();
      writeDb(db);
      addAuditLog(
        'MODERATE_RESEARCH_ARTICLE',
        user.name,
        `داوری مقاله «${article.title}»: ${decision === 'approve' ? 'تأیید و انتشار' : 'رد/اصلاح'}`,
        req
      );

      return res.json({ success: true, article });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Delete article (Super Admin only, or author if draft)
  app.delete('/api/research/articles/:id', requireAuth, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const db = readDb();
      const list = (db as any).researchArticles || [];
      const article = list.find((a: any) => a.id === req.params.id);
      if (!article) return res.status(404).json({ error: 'مقاله یافت نشد.' });

      const isStaffAdmin = user.role === 'superadmin' || user.role === 'admin';
      const isOwnerDraft = article.submittedBy === user.id && (article.status === 'draft' || article.status === 'pending_review');

      if (!isStaffAdmin && !isOwnerDraft) {
        return res.status(403).json({ error: 'فقط ادمین، مدیر کل یا نویسنده پیش‌نویس مجاز به حذف این خبر است.' });
      }

      (db as any).researchArticles = list.filter((a: any) => a.id !== req.params.id);
      writeDb(db);
      addAuditLog('DELETE_RESEARCH_ARTICLE', user.name, `حذف مقاله «${article.title}»`, req);

      return res.json({ success: true });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // DEPARTMENT EDUCATIONAL RESOURCES & PATIENT EDUCATION API
  // ─────────────────────────────────────────────
  app.get('/api/resources', (req: Request, res: Response) => {
    const db = readDb();
    let list = (db as any).departmentResources || [];

    const { department, bodySystem, audience, type, status, search } = req.query;

    if (department) {
      list = list.filter((r: any) => (r.department === department || r.departments?.includes(String(department))));
    }
    if (bodySystem) {
      list = list.filter((r: any) => r.bodySystem === bodySystem);
    }
    if (audience) {
      list = list.filter((r: any) => r.intendedAudience === audience);
    }
    if (type) {
      list = list.filter((r: any) => r.resourceType === type);
    }
    const caller = getAuthUser(req);
    const isStaffCaller = Boolean(caller && ['admin', 'superadmin'].includes(caller.role));
    if (!isStaffCaller) {
      list = list.filter((r: any) => r.publicationStatus === 'published');
    } else if (status && status !== 'all') {
      list = list.filter((r: any) => r.publicationStatus === status);
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      list = list.filter((r: any) =>
        (r.title && r.title.toLowerCase().includes(q)) ||
        (r.summary && r.summary.toLowerCase().includes(q)) ||
        (r.subtitle && r.subtitle.toLowerCase().includes(q)) ||
        (Array.isArray(r.tags) && r.tags.some((t: string) => t.toLowerCase().includes(q)))
      );
    }

    return res.json(list.map((r: any) => ({ ...r, readTimeMinutes: calculateDepartmentResourceReadTime(r) })));
  });

  app.get('/api/resources/:slugOrId', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).departmentResources || [];
    const { slugOrId } = req.params;
    const { audience, department } = req.query;

    let matches = list.filter((r: any) => r.id === slugOrId || r.slug === slugOrId);
    if (audience) {
      matches = matches.filter((r: any) => r.intendedAudience === audience);
    }
    if (department) {
      matches = matches.filter((r: any) => (r.department === department || r.departments?.includes(String(department))));
    }

    const item = matches[0];
    if (!item) {
      return res.status(404).json({ error: 'منبع آموزشی یافت نشد.' });
    }
    if(item.publicationStatus!=='published'&&!['admin','superadmin'].includes(getAuthUser(req)?.role))return res.sendStatus(404);
    return res.json({ ...item, readTimeMinutes: calculateDepartmentResourceReadTime(item) });
  });

  app.post('/api/resources', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const db = readDb();
      if (!(db as any).departmentResources) (db as any).departmentResources = [];

      const payload = req.body;
      if (!payload.title || !payload.department || !payload.bodySystem) {
        return res.status(400).json({ error: 'عنوان، دپارتمان و دستگاه فیزیولوژیک الزامی هستند.' });
      }

      const id = payload.id || `res-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const slug = payload.slug || payload.title.trim().toLowerCase().replace(/[\s\W-]+/g, '-');
      const now = new Date().toISOString();

      const newResource = {
        ...payload,
        id,
        slug,
        sections: Array.isArray(payload.sections) ? payload.sections : [],
        references: Array.isArray(payload.references) ? payload.references : [],
        publicationStatus: payload.publicationStatus || 'published',
        reviewStatus: payload.reviewStatus || 'reviewed',
        createdAt: payload.createdAt || now,
        updatedAt: now
      };
      newResource.readTimeMinutes = calculateDepartmentResourceReadTime(newResource);

      (db as any).departmentResources.unshift(newResource);
      writeDb(db);

      addAuditLog('CREATE_RESOURCE', (req as any).user?.name || 'مدیر محتوا', `ایجاد منبع آموزشی: «${newResource.title}»`, req);

      return res.status(201).json({ success: true, resource: newResource });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.put('/api/resources/:id', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const db = readDb();
      const list = (db as any).departmentResources || [];
      const index = list.findIndex((r: any) => r.id === req.params.id);
      if (index === -1) {
        return res.status(404).json({ error: 'منبع آموزشی یافت نشد.' });
      }

      const updated = {
        ...list[index],
        ...req.body,
        id: list[index].id,
        updatedAt: new Date().toISOString()
      };
      updated.readTimeMinutes = calculateDepartmentResourceReadTime(updated);

      list[index] = updated;
      writeDb(db);

      addAuditLog('UPDATE_RESOURCE', (req as any).user?.name || 'مدیر محتوا', `به‌روزرسانی منبع آموزشی: «${updated.title}»`, req);

      return res.json({ success: true, resource: updated });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.put('/api/resources', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const db = readDb();
      if (!Array.isArray(req.body)) {
        return res.status(400).json({ error: 'آرایه‌ای از منابع مورد نیاز است.' });
      }

      (db as any).departmentResources = req.body;
      writeDb(db);

      addAuditLog('BATCH_UPDATE_RESOURCES', (req as any).user?.name || 'مدیر محتوا', `به‌روزرسانی دسته‌ای ${(db as any).departmentResources.length} منبع آموزشی`, req);

      return res.json({ success: true, count: (db as any).departmentResources.length });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.delete('/api/resources/:id', requireLevel1Admin, (req: Request, res: Response) => {
    try {
      const db = readDb();
      const list = (db as any).departmentResources || [];
      const item = list.find((r: any) => r.id === req.params.id);
      if (!item) {
        return res.status(404).json({ error: 'منبع آموزشی یافت نشد.' });
      }

      (db as any).departmentResources = list.filter((r: any) => r.id !== req.params.id);
      writeDb(db);

      addAuditLog('DELETE_RESOURCE', (req as any).user?.name || 'مدیر محتوا', `حذف منبع آموزشی: «${item.title}»`, req);

      return res.json({ success: true });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // FEATURE 1: REFUND & CANCELLATION POLICY (INFORMATIONAL ONLY)
  // Completely isolated from tax settings & payment flows
  // ─────────────────────────────────────────────
  const resolveRefundPolicySettings = (db: any) => {
    const raw = Number(db?.refundPolicySettings?.deductionPercent);
    const deductionPercent = Number.isInteger(raw) && raw >= 0 && raw <= 100 ? raw : 10;
    return {
      deductionPercent,
      refundPercent: 100 - deductionPercent,
      updatedAt: db?.refundPolicySettings?.updatedAt || null,
      updatedBy: db?.refundPolicySettings?.updatedBy || null,
    };
  };

  app.get('/api/policies/refund-policy', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = peekDb();
    return res.json(resolveRefundPolicySettings(db));
  });

  app.get('/api/admin/policies/refund-policy', requireSuperAdmin, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(resolveRefundPolicySettings(readDb()));
  });

  app.put('/api/admin/policies/refund-policy', requireSuperAdmin, (req: Request, res: Response) => {
    const raw = Number(req.body?.deductionPercent);
    if (!Number.isInteger(raw) || raw < 0 || raw > 100) {
      return res.status(400).json({
        error: 'درصد کسر انصراف باید یک عدد صحیح بین ۰ تا ۱۰۰ باشد.',
      });
    }
    const db: any = readDb();
    db.refundPolicySettings = {
      deductionPercent: raw,
      updatedAt: new Date().toISOString(),
      updatedBy: (req as any).user?.name || (req as any).user?.email || 'مدیرکل',
    };
    writeDb(db);
    addAuditLog(
      'UPDATE_REFUND_POLICY',
      (req as any).user?.name || 'مدیرکل',
      `به‌روزرسانی درصد کسر انصراف اطلاع‌رسانی به ${raw}٪`,
      req
    );
    return res.json({ success: true, ...resolveRefundPolicySettings(db) });
  });

  // ─────────────────────────────────────────────
  // FEATURE 2: GLOBAL TAX SETTINGS (FULLY FUNCTIONAL)
  // Completely isolated from informational refund policy settings
  // ─────────────────────────────────────────────
  const resolveTaxSettings = (db: any) => {
    const ratePercent = normalizeTaxRatePercent(db?.taxSettings?.ratePercent, DEFAULT_TAX_RATE_PERCENT);
    return {
      ratePercent,
      updatedAt: db?.taxSettings?.updatedAt || null,
      updatedBy: db?.taxSettings?.updatedBy || null,
    };
  };

  app.get('/api/tax/settings', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = peekDb();
    return res.json(resolveTaxSettings(db));
  });

  app.get('/api/admin/tax/settings', requireSuperAdmin, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(resolveTaxSettings(readDb()));
  });

  app.put('/api/admin/tax/settings', requireSuperAdmin, (req: Request, res: Response) => {
    const raw = Number(req.body?.ratePercent);
    if (!Number.isFinite(raw) || raw < 0 || raw > 100) {
      return res.status(400).json({
        error: 'نرخ مالیات سراسری باید عددی بین ۰ تا ۱۰۰ درصد باشد.',
      });
    }
    const normalizedRate = normalizeTaxRatePercent(raw, DEFAULT_TAX_RATE_PERCENT);
    const db: any = readDb();
    db.taxSettings = {
      ratePercent: normalizedRate,
      updatedAt: new Date().toISOString(),
      updatedBy: (req as any).user?.name || (req as any).user?.email || 'مدیرکل',
    };
    writeDb(db);
    addAuditLog(
      'UPDATE_TAX_SETTINGS',
      (req as any).user?.name || 'مدیرکل',
      `تنظیم نرخ مالیات سراسری بر ${normalizedRate}٪`,
      req
    );
    return res.json({ success: true, ...resolveTaxSettings(db) });
  });

  // ─────────────────────────────────────────────
  // 3. ATTENDANCE TRACKING (Critical Requirement)
  // ─────────────────────────────────────────────

  app.get('/api/admin/attendance', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).attendance || [];
    const { eventId, sessionNumber, userId } = req.query;

    let filtered = list;
    if (eventId) filtered = filtered.filter((a: any) => a.eventId === eventId);
    if (sessionNumber) filtered = filtered.filter((a: any) => Number(a.sessionNumber) === Number(sessionNumber));
    if (userId) filtered = filtered.filter((a: any) => a.userId === userId);

    return res.json(filtered);
  });

  app.post('/api/admin/attendance/batch', (req: Request, res: Response) => {
    try {
      const { eventId, sessionNumber, records } = req.body;
      if (!eventId || sessionNumber === undefined || !Array.isArray(records)) {
        return res.status(400).json({ error: 'شناسه رویداد، شماره جلسه و لیست شرکت‌کنندگان الزامی است.' });
      }

      const db = readDb();
      if (!(db as any).attendance) (db as any).attendance = [];
      const course = db.courses.find(c => c.id === eventId);
      const courseTitle = course ? course.title : 'رویداد آموزشی';

      records.forEach((rec: any) => {
        const existingIdx = (db as any).attendance.findIndex(
          (a: any) => a.eventId === eventId && Number(a.sessionNumber) === Number(sessionNumber) && a.userId === rec.userId
        );

        const newRecord = {
          id: existingIdx >= 0 ? (db as any).attendance[existingIdx].id : `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          eventId,
          eventTitle: courseTitle,
          sessionNumber: Number(sessionNumber),
          userId: rec.userId,
          userName: rec.userName || 'شرکت‌کننده',
          userEmail: rec.userEmail || '',
          userPhone: rec.userPhone || '',
          status: rec.status || 'present', // 'present' | 'absent' | 'excused'
          notes: rec.notes || '',
          markedBy: rec.markedBy || 'مدیریت آموزش بایونوا',
          markedAt: new Date().toISOString()
        };

        if (existingIdx >= 0) {
          (db as any).attendance[existingIdx] = newRecord;
        } else {
          (db as any).attendance.push(newRecord);
        }
      });

      writeDb(db);
      addAuditLog(
        'ATTENDANCE_BATCH_RECORD',
        'مدیریت آموزش',
        `ثبت حضور و غیاب جلسه ${sessionNumber} رویداد «${courseTitle}» برای ${records.length} نفر`,
        req
      );

      return res.json({ success: true, count: records.length, attendance: (db as any).attendance });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.patch('/api/admin/attendance/:id', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const list = (db as any).attendance || [];
      const item = list.find((a: any) => a.id === req.params.id);
      if (!item) return res.status(404).json({ error: 'رکورد حضور و غیاب یافت نشد.' });

      const prevStatus = item.status;
      if (req.body.status) item.status = req.body.status;
      if (req.body.notes !== undefined) item.notes = req.body.notes;
      item.markedAt = new Date().toISOString();
      item.markedBy = req.body.markedBy || 'اصلاحیه مدیر آموزش';

      writeDb(db);
      addAuditLog('ATTENDANCE_CORRECTION', 'مدیریت آموزش', `اصلاح وضعیت ${item.userName} از ${prevStatus} به ${item.status}`, req);

      return res.json({ success: true, record: item });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.get('/api/admin/attendance/summary', (req: Request, res: Response) => {
    const db = readDb();
    const { eventId } = req.query;
    const list = (db as any).attendance || [];
    const eventRecords = eventId ? list.filter((a: any) => a.eventId === eventId) : list;

    const totalSessions = new Set(eventRecords.map((a: any) => a.sessionNumber)).size;
    const uniqueUsers = new Set(eventRecords.map((a: any) => a.userId));
    const presentCount = eventRecords.filter((a: any) => a.status === 'present').length;
    const absentCount = eventRecords.filter((a: any) => a.status === 'absent').length;
    const excusedCount = eventRecords.filter((a: any) => a.status === 'excused').length;
    const overallRate = eventRecords.length > 0 ? Math.round((presentCount / eventRecords.length) * 100) : 0;

    return res.json({
      totalSessions,
      totalParticipants: uniqueUsers.size,
      totalRecordCount: eventRecords.length,
      presentCount,
      absentCount,
      excusedCount,
      overallAttendanceRate: overallRate
    });
  });

  app.get('/api/user/attendance', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
    const userId = user.id;

    const db = readDb();
    const v5Records = attendanceStore.userRecords(userId);
    const seenKeys = new Set(v5Records.map((r: any) => `${r.eventId}::${r.sessionNumber}`));
    const legacyRecords = ((db as any).attendance || [])
      .filter((a: any) => a.userId === userId && !seenKeys.has(`${a.eventId || a.courseId}::${a.sessionNumber}`));
    const userRecords = [...v5Records, ...legacyRecords].sort(
      (a: any, b: any) => Date.parse(b.markedAt || '') - Date.parse(a.markedAt || '')
    );

    const presentCount = userRecords.filter((a: any) => a.status === 'present').length;
    const attendanceRate = userRecords.length > 0 ? Math.round((presentCount / userRecords.length) * 100) : 0;

    return res.json({
      records: userRecords,
      totalRecords: userRecords.length,
      presentCount,
      attendanceRate
    });
  });

  // ─────────────────────────────────────────────
  // 4. CERTIFICATES & PARTICIPANT DOCUMENTS
  // ─────────────────────────────────────────────

  const resolveCertPublicOrigin = (req: Request): string => {
    const envOrigin = (process.env.CERTIFICATE_PUBLIC_BASE_URL || '').trim();
    if (envOrigin) return envOrigin.replace(/\/+$/, '');
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'bionovaac.ir').split(',')[0].trim();
    return `${proto}://${host}`.replace(/\/+$/, '');
  };

  const collectExistingCertificateCodes = (db: any): Set<string> =>
    new Set<string>(
      ((db as any).certificates || []).flatMap((c: any) =>
        [c.id, c.verificationCode, c.certificateNo, c.downloadToken]
          .filter(Boolean)
          .map((v: any) => String(v).toLowerCase())
      )
    );

  app.get('/api/admin/certificates', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).certificates || [];
    const { courseId, userId, batchId, role, emailSent, search } = req.query;

    let filtered = list;
    if (courseId && courseId !== 'all') {
      filtered = courseId === 'manual'
        ? filtered.filter((c: any) => !c.courseId || c.courseId === 'manual')
        : filtered.filter((c: any) => c.courseId === courseId);
    }
    if (userId) filtered = filtered.filter((c: any) => c.userId === userId);
    if (batchId) filtered = filtered.filter((c: any) => c.batchId === batchId);
    if (role && ['student', 'instructor'].includes(String(role))) {
      filtered = filtered.filter((c: any) => (c.role || 'student') === role);
    }
    if (emailSent === 'true') filtered = filtered.filter((c: any) => Boolean(c.emailSent));
    if (emailSent === 'false') filtered = filtered.filter((c: any) => !c.emailSent);
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      filtered = filtered.filter((c: any) =>
        [c.userName, c.recipientName, c.englishName, c.userEmail, c.recipientEmail, c.verificationCode, c.certificateNo, c.courseTitle, c.title]
          .some((f) => String(f || '').toLowerCase().includes(q))
      );
    }

    return res.json(filtered);
  });

  app.get('/api/admin/certificates/engine', (req: Request, res: Response) => {
    const db = readDb();
    const effectiveEmail = resolveEffectiveEmailEnv(db, process.env);
    const emailCfg = emailTransportConfig(effectiveEmail);
    return res.json({
      ...getCertificateEngineStatus(__dirname, db),
      themes: CERTIFICATE_THEMES,
      emailPresets: CERTIFICATE_EMAIL_PRESETS,
      emailConfigured: emailCfg.configured,
      emailTransport: emailCfg.transport,
      emailFrom: String(effectiveEmail.EMAIL_FROM || ''),
      emailHost: String(effectiveEmail.SMTP_HOST || ''),
    });
  });

  app.get('/api/admin/certificates/settings', (req: Request, res: Response) => {
    const db = readDb();
    return res.json(normalizeCertificateSettings((db as any).certificateSettings));
  });

  app.put('/api/admin/certificates/settings', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const db = readDb();
      const prev = normalizeCertificateSettings((db as any).certificateSettings);
      const next = normalizeCertificateSettings({
        ...prev,
        ...(req.body && typeof req.body === 'object' ? req.body : {}),
        lastSweepAt: prev.lastSweepAt,
        lastSweepSummary: prev.lastSweepSummary,
      });

      if (req.body?.applyRetentionToExisting) {
        const certs: any[] = Array.isArray((db as any).certificates) ? (db as any).certificates : [];
        for (const cert of certs) {
          const cid = String(cert?.courseId || '').trim();
          const override = cid ? next.eventOverrides[cid] : undefined;
          const activeRule = override || next.retention;
          if (activeRule.enabled) {
            cert.expiresAt = computeCertificateExpiresAt(cert.issuedAt, activeRule);
          } else {
            delete cert.expiresAt;
          }
        }
      }

      (db as any).certificateSettings = next;
      writeDb(db);
      addAuditLog(
        'UPDATE_CERT_SETTINGS',
        (req as any).user?.name || 'مدیر کل',
        `به‌روزرسانی تنظیمات سفارشی‌سازی، قالب ایمیل و نگهداری خودکار گواهی‌نامه‌ها (حذف خودکار: ${next.retention.enabled ? `هر ${next.retention.afterValue} ${next.retention.afterUnit}` : 'غیرفعال'})`,
        req
      );
      if (next.retention.enabled || Object.values(next.eventOverrides).some((r) => r.enabled)) {
        certificateRetentionWorker?.kick();
      }
      return res.json({ success: true, settings: next });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'ذخیره تنظیمات گواهی‌نامه ناموفق بود.' });
    }
  });

  app.post('/api/admin/certificates/preview-html', async (req: Request, res: Response) => {
    try {
      const {
        recipientNameEn = 'Mobina Alizade',
        courseNameEn = 'Absolute Zero of Research',
        certificateNo,
        issueDateText,
        role = 'student',
        extraMetaLine,
        isPrintableEdition = false,
        customization,
      } = req.body || {};
      const verifyBaseUrl = (process.env.CERTIFICATE_VERIFY_BASE_URL || 'https://bionovaac.ir/verify-certificate').replace(/\/+$/, '');
      const previewCode = String(certificateNo || (role === 'instructor' ? 'BN-26-AZR-INS-01' : 'BN-26-AZR-1001')).trim();
      const verifyUrl = `${verifyBaseUrl}/${encodeURIComponent(previewCode)}`;
      let qrDataUrl: string | undefined;
      if (customization?.showQrCode) {
        qrDataUrl = await QRCode.toDataURL(verifyUrl, {
          margin: 1,
          width: 148,
          color: { dark: '#0a1628', light: '#fffcf5' },
        });
      }
      const html = renderCertificateHtml(__dirname, {
        recipientNameEn: titleCaseEnglishName(String(recipientNameEn || 'Participant')) || String(recipientNameEn || 'Participant'),
        courseNameEn: String(courseNameEn || 'Absolute Zero of Research'),
        certificateNo: previewCode,
        issueDateText: issueDateText ? String(issueDateText) : formatEnglishIssueDate(),
        verifyUrl,
        qrDataUrl,
        role: role === 'instructor' ? 'instructor' : 'student',
        extraMetaLine: extraMetaLine ? String(extraMetaLine) : undefined,
        isPrintableEdition: Boolean(isPrintableEdition),
        customization: customization && typeof customization === 'object' ? customization : {},
      });
      return res.json({ html, previewCode, verifyUrl });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'تولید پیش‌نمایش گواهی‌نامه ناموفق بود.' });
    }
  });

  app.get('/api/admin/certificates/storage-breakdown', (req: Request, res: Response) => {
    const db = readDb();
    const settings = normalizeCertificateSettings((db as any).certificateSettings);
    return res.json({
      ...getCertificateStorageBreakdown(__dirname, db),
      lastSweepAt: settings.lastSweepAt || null,
      lastSweepSummary: settings.lastSweepSummary || null,
    });
  });

  app.get('/api/admin/certificates/batches', (req: Request, res: Response) => {
    const db = readDb();
    const batches: any[] = Array.isArray((db as any).certificateBatches) ? (db as any).certificateBatches : [];
    const { courseId } = req.query;
    const filtered = courseId && courseId !== 'all'
      ? batches.filter((b: any) => String(b.courseId || '') === String(courseId))
      : batches;
    return res.json(filtered);
  });

  app.delete('/api/admin/certificates/batches/:batchId', requireSuperAdmin, (req: Request, res: Response) => {
    const db = readDb();
    const purgeCertificates = req.query.purgeCertificates === 'true' || req.body?.purgeCertificates === true;
    const batchId = String(req.params.batchId || '').trim();
    const batches: any[] = Array.isArray((db as any).certificateBatches) ? (db as any).certificateBatches : [];
    const targetBatch = batches.find((b: any) => b.id === batchId);
    if (!targetBatch) {
      return res.status(404).json({ error: 'فهرست شرکت‌کنندگان (دسته) موردنظر یافت نشد.' });
    }

    if (purgeCertificates) {
      const result = executeCertificatePurge(__dirname, db, {
        batchId,
        mode: 'full',
        purgeParticipantLists: true,
        purgeNotifications: true,
      });
      writeDb(db);
      addAuditLog(
        'DELETE_CERT_BATCH_FULL',
        (req as any).user?.name || 'مدیر کل',
        `حذف کامل دسته ${batchId} همراه با ${result.removedCount} گواهی و فهرست شرکت‌کنندگان (${result.freedMB} MB آزاد شد)`,
        req
      );
      return res.json({ success: true, ...result, storage: getCertificateEngineStatus(__dirname, db).storage });
    }

    (db as any).certificateBatches = batches.filter((b: any) => b.id !== batchId);
    writeDb(db);
    addAuditLog(
      'DELETE_CERT_PARTICIPANT_LIST',
      (req as any).user?.name || 'مدیر کل',
      `حذف فهرست شرکت‌کنندگان ذخیره شده دسته ${batchId} («${targetBatch.courseTitle || ''}»)`,
      req
    );
    return res.json({
      success: true,
      batchesRemovedCount: 1,
      storage: getCertificateEngineStatus(__dirname, db).storage,
    });
  });

  app.post('/api/admin/certificates/retention/run-now', requireSuperAdmin, (req: Request, res: Response) => {
    const db = readDb();
    const resSweep = executeCertificateRetentionSweep(__dirname, db);
    if (resSweep.changed) {
      writeDb(db);
      addAuditLog(
        'MANUAL_CERT_RETENTION_SWEEP',
        (req as any).user?.name || 'مدیر کل',
        `اجرای دستی پاکسازی زمان‌بندی‌شده: حذف ${resSweep.removedCount} رکورد و ${resSweep.filesDeletedCount} فایل (${(resSweep.bytesFreed / (1024 * 1024)).toFixed(2)} MB آزاد شد)`,
        req
      );
    }
    return res.json({
      success: true,
      ...resSweep,
      freedMB: Number((resSweep.bytesFreed / (1024 * 1024)).toFixed(2)),
      storage: getCertificateEngineStatus(__dirname, db).storage,
      breakdown: getCertificateStorageBreakdown(__dirname, db),
    });
  });

  app.post('/api/admin/certificates/batch-preview', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const { courseId, courseTitle: customCourseTitle, courseNameEn, fileName, fileBase64, source, telegramText, defaultRole } = req.body || {};
      const db = readDb();
      const course = courseId && courseId !== 'manual' ? db.courses.find((c: any) => c.id === courseId) : null;
      if (courseId && courseId !== 'manual' && !course) {
        return res.status(404).json({ error: 'دوره یا رویداد موردنظر یافت نشد.' });
      }
      const effectiveCourseId = course ? course.id : 'manual';
      const effectiveCourseTitle = course?.title || String(customCourseTitle || 'رویداد / کارگاه اختصاصی').trim();

      const existingCourseCerts = ((db as any).certificates || []).filter((c: any) => c.courseId === effectiveCourseId);
      let attendanceRows: any[] = [];
      if (course) {
        try {
          if (attendanceStore.sessions(course.id).length) {
            attendanceRows = attendanceStore.report(course.id, { page: 1 }).rows || [];
          }
        } catch {}
      }

      let headers: string[] = [];
      let parsedRows: any[] = [];

      if (source === 'roster') {
        if (!course) {
          return res.status(400).json({ error: 'برای خواندن لیست ثبت‌نام‌کنندگان سایت، انتخاب رویداد الزامی است.' });
        }
        headers = ['نام و نام خانوادگی', 'English Name', 'ایمیل', 'شماره موبایل'];
        const confirmedOrderUserIds = new Set(
          (db.orders || [])
            .filter((o: any) => o.serviceId === course.id && ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status) && o.userId)
            .map((o: any) => String(o.userId))
        );
        const rosterUsers = (db.users || []).filter((u: any) => confirmedOrderUserIds.has(String(u.id)));
        parsedRows = rosterUsers.map((u: any, idx: number) => {
          const englishName = titleCaseEnglishName([u.englishFirstName, u.englishLastName].filter(Boolean).join(' '));
          return {
            rowIndex: idx + 2,
            name: u.name || u.email || 'شرکت‌کننده',
            englishName,
            email: String(u.email || '').toLowerCase(),
            phone: String(u.phone || ''),
            nationalCode: String(u.nationalCode || ''),
            role: 'student' as const,
            customTitle: '',
            certificateId: '',
            extra: {
              'نام و نام خانوادگی': u.name || '',
              'English Name': englishName,
              'ایمیل': u.email || '',
              'شماره موبایل': u.phone || '',
            },
          };
        });
      } else if (source === 'telegram') {
        headers = ['نام فارسی', 'English Name', 'تلفن', 'ایمیل', 'نقش'];
        parsedRows = parseTelegramParticipantText(String(telegramText || ''), defaultRole === 'instructor' ? 'instructor' : 'student');
      } else {
        if (!fileName || !fileBase64 || typeof fileBase64 !== 'string') {
          return res.status(400).json({ error: 'فایل اکسل (.xlsx) یا CSV شرکت‌کنندگان را انتخاب کنید.' });
        }
        const cleanedB64 = fileBase64.includes(',') ? fileBase64.split(',').pop() || '' : fileBase64;
        const bytes = Buffer.from(cleanedB64, 'base64');
        if (bytes.length === 0 || bytes.length > MAX_SHEET_BYTES) {
          return res.status(400).json({ error: 'حجم فایل اکسل باید کمتر از ۱۰ مگابایت باشد.' });
        }
        const parsed = parseParticipantSpreadsheet(String(fileName), bytes);
        headers = parsed.headers;
        parsedRows = parsed.rows;
      }

      const matched = matchParticipantsToUsers(parsedRows, db.users || [], existingCourseCerts, attendanceRows);
      const summary = {
        totalRows: matched.length,
        matchedUsers: matched.filter((m) => Boolean(m.matchedUserId)).length,
        unmatchedRows: matched.filter((m) => !m.matchedUserId).length,
        alreadyIssued: matched.filter((m) => m.alreadyIssued).length,
        readyToIssue: matched.filter((m) => Boolean(m.matchedUserId) && !m.alreadyIssued).length,
        readyIncludingExternal: matched.filter((m) => !m.alreadyIssued && Boolean(m.englishName || m.name)).length,
      };

      const suggestedEn = String(courseNameEn || course?.englishTitle || '').trim() || 'Absolute Zero of Research';
      return res.json({
        course: { id: effectiveCourseId, title: effectiveCourseTitle, englishTitle: suggestedEn },
        suggestedCourseCode: deriveCourseCode(suggestedEn, effectiveCourseId),
        headers,
        summary,
        rows: matched,
        engine: getCertificateEngineStatus(__dirname, db),
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'خواندن لیست شرکت‌کنندگان ناموفق بود.' });
    }
  });

  app.post('/api/admin/certificates/batch-publish', requireSuperAdmin, async (req: Request, res: Response) => {
    try {
      const {
        courseId,
        courseTitle: customCourseTitle,
        courseNameEn,
        courseCode,
        title,
        docType = 'certificate',
        issuedBy,
        issueDateText,
        recipients,
        fileName,
        fileBase64,
        sourceType = 'sheet',
        skipAlreadyIssued = true,
        allowUnmatched = true,
        sendNotifications = true,
        sendEmail = false,
        attachPdf = true,
        emailSubjectTemplate,
        emailBodyTemplate,
        offlineResourceUrl,
        idFormat = 'bionova_seq',
        idPattern,
        outputMode = 'both',
        customization,
        retentionOverride,
        saveEventRetentionOverride = false,
      } = req.body || {};

      const cleanOutputMode: CertificateVariantMode =
        ['online_only', 'print_only', 'both'].includes(String(outputMode)) ? (outputMode as CertificateVariantMode) : 'both';

      if (!title || !String(title).trim()) {
        return res.status(400).json({ error: 'عنوان گواهی‌نامه الزامی است.' });
      }
      if (!Array.isArray(recipients) || recipients.length === 0 || recipients.length > MAX_BATCH_ROWS) {
        return res.status(400).json({ error: 'حداقل یک شرکت‌کننده معتبر برای صدور گواهی انتخاب کنید.' });
      }

      const db = readDb();
      if (!(db as any).certificates) (db as any).certificates = [];
      if (!(db as any).certificateBatches) (db as any).certificateBatches = [];
      const settings = normalizeCertificateSettings((db as any).certificateSettings);

      const course = courseId && courseId !== 'manual' ? db.courses.find((c: any) => c.id === courseId) : null;
      if (courseId && courseId !== 'manual' && !course) {
        return res.status(404).json({ error: 'دوره یا رویداد موردنظر یافت نشد.' });
      }
      const effectiveCourseId = course ? course.id : 'manual';
      const effectiveCourseTitle = course?.title || String(customCourseTitle || title).trim().slice(0, 200);
      const effectiveCourseEn = String(courseNameEn || customization?.courseNameEn || course?.englishTitle || effectiveCourseTitle).trim().slice(0, 180);
      const effectiveCourseCode = deriveCourseCode(effectiveCourseCodeInput(courseCode, effectiveCourseEn), effectiveCourseId);

      function effectiveCourseCodeInput(rawCode: unknown, fallbackEn: string): string {
        return typeof rawCode === 'string' && rawCode.trim() ? rawCode.trim() : fallbackEn;
      }

      const cleanDocType: 'certificate' | 'transcript' = docType === 'transcript' ? 'transcript' : 'certificate';
      const cleanTitle = String(title).trim().slice(0, 200);
      const cleanIssuedBy = String(issuedBy || 'Arash Amadeh Taheri — Founder & CEO of BioNOVA').trim().slice(0, 140);
      const issuedAt = new Date().toISOString();
      const effectiveIssueDateText = String(issueDateText || customization?.issueDateText || formatEnglishIssueDate(issuedAt)).trim();
      const batchId = `batch-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const verifyBaseUrl = (process.env.CERTIFICATE_VERIFY_BASE_URL || 'https://bionovaac.ir/verify-certificate').replace(/\/+$/, '');
      const publicOrigin = resolveCertPublicOrigin(req);

      const activeRetentionRule =
        retentionOverride && typeof retentionOverride === 'object'
          ? normalizeRetentionRule(retentionOverride, settings.retention)
          : (settings.eventOverrides[effectiveCourseId] || settings.retention);
      if (saveEventRetentionOverride && effectiveCourseId && retentionOverride && typeof retentionOverride === 'object') {
        settings.eventOverrides[effectiveCourseId] = activeRetentionRule;
        (db as any).certificateSettings = settings;
      }
      const expiresAt = activeRetentionRule.enabled ? computeCertificateExpiresAt(issuedAt, activeRetentionRule) : undefined;

      const existingCodes = collectExistingCertificateCodes(db);
      const existingIssuedUserIds = new Set<string>(
        ((db as any).certificates || [])
          .filter((c: any) => c.courseId === effectiveCourseId && c.docType === cleanDocType && c.userId)
          .map((c: any) => String(c.userId))
      );
      const existingIssuedEmails = new Set<string>(
        ((db as any).certificates || [])
          .filter((c: any) => c.courseId === effectiveCourseId && c.docType === cleanDocType && c.recipientEmail)
          .map((c: any) => String(c.recipientEmail).toLowerCase())
      );

      const mergedCustomization = {
        ...settings.defaultCustomization,
        ...(customization && typeof customization === 'object' ? customization : {}),
        courseNameEn: effectiveCourseEn,
        issueDateText: effectiveIssueDateText,
      };

      const seenRecipients = new Set<string>();
      const preparedRecipients: Array<{
        rowIndex: number;
        user: any | null;
        name: string;
        englishName: string;
        email: string;
        phone: string;
        nationalCode: string;
        role: 'student' | 'instructor';
        customTitle: string;
        verificationCode: string;
        certificateNo: string;
        verifyUrl: string;
        outputFileName: string;
        extra: Record<string, string>;
      }> = [];

      let skippedCount = 0;

      for (let i = 0; i < recipients.length; i++) {
        const item = recipients[i];
        const uid = String(item?.matchedUserId || item?.userId || '').trim();
        const user = uid ? (db.users || []).find((u: any) => String(u.id) === uid) : null;
        if (!user && !allowUnmatched) {
          skippedCount++;
          continue;
        }
        const email = String(item?.email || user?.email || '').trim().toLowerCase().slice(0, 180);
        const name = String(item?.name || user?.name || item?.englishName || email || `شرکت‌کننده ${i + 1}`).trim().slice(0, 140);
        const rawEn = String(
          item?.englishName ||
            [user?.englishFirstName, user?.englishLastName].filter(Boolean).join(' ') ||
            (/^[A-Za-z0-9\s.'-]+$/.test(name) ? name : '')
        ).trim();
        const englishName = titleCaseEnglishName(rawEn || name).slice(0, 140);
        const phone = String(item?.phone || user?.phone || '').trim().slice(0, 20);
        const nationalCode = String(item?.nationalCode || user?.nationalCode || '').trim().slice(0, 20);
        const role: 'student' | 'instructor' = item?.role === 'instructor' ? 'instructor' : 'student';

        if (!name && !englishName) {
          skippedCount++;
          continue;
        }

        const dedupeKey = user ? `u:${user.id}` : email ? `e:${email}:${role}` : `r:${i}:${englishName.toLowerCase()}`;
        if (seenRecipients.has(dedupeKey)) {
          skippedCount++;
          continue;
        }
        if (skipAlreadyIssued && ((user && existingIssuedUserIds.has(String(user.id))) || (email && existingIssuedEmails.has(email)))) {
          skippedCount++;
          continue;
        }
        seenRecipients.add(dedupeKey);

        const preferredId = typeof item?.certificateId === 'string' ? item.certificateId.trim() : '';
        const formattedId = generateFormattedCertificateId(existingCodes, {
          format: (idFormat as CertificateIdFormat) || settings.defaultIdFormat,
          pattern: String(idPattern || settings.defaultIdPattern || ''),
          courseCode: effectiveCourseCode,
          courseNameEn: effectiveCourseEn,
          courseId: effectiveCourseId,
          role,
          preferredId,
        });
        const safeStem = (englishName || formattedId).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'certificate';
        preparedRecipients.push({
          rowIndex: Number(item?.rowIndex) || i + 2,
          user,
          name,
          englishName,
          email,
          phone,
          nationalCode,
          role,
          customTitle: typeof item?.customTitle === 'string' && item.customTitle.trim() ? item.customTitle.trim().slice(0, 200) : cleanTitle,
          verificationCode: formattedId,
          certificateNo: formattedId,
          verifyUrl: `${verifyBaseUrl}/${encodeURIComponent(formattedId)}`,
          outputFileName: `${safeStem}_${formattedId}.pdf`,
          extra: item?.extra && typeof item.extra === 'object' ? item.extra : {},
        });
      }

      if (!preparedRecipients.length) {
        return res.status(409).json({
          error: 'هیچ شرکت‌کننده جدیدی برای صدور باقی نمانده است (ممکن است قبلاً برای این افراد گواهی صادر شده باشد).',
        });
      }

      let sourceSheet: { fileName: string; bytes: Buffer } | undefined;
      if (fileName && fileBase64 && typeof fileBase64 === 'string') {
        const cleanedB64 = fileBase64.includes(',') ? fileBase64.split(',').pop() || '' : fileBase64;
        const bytes = Buffer.from(cleanedB64, 'base64');
        if (bytes.length > 0 && bytes.length <= MAX_SHEET_BYTES) {
          sourceSheet = { fileName: String(fileName), bytes };
        }
      }

      const engineRun = await invokePythonCertificateModule(
        __dirname,
        {
          jobId: batchId,
          courseId: effectiveCourseId,
          courseTitle: effectiveCourseTitle,
          courseNameEn: effectiveCourseEn,
          issueDateText: effectiveIssueDateText,
          title: cleanTitle,
          docType: cleanDocType,
          issuedBy: cleanIssuedBy,
          issuedAt,
          verifyBaseUrl,
          outputDir: path.resolve(__dirname, 'public/uploads'),
          outputMode: cleanOutputMode,
          customization: mergedCustomization,
          recipients: preparedRecipients.map((p) => ({
            rowIndex: p.rowIndex,
            userId: p.user ? String(p.user.id) : '',
            name: p.name,
            englishName: p.englishName,
            email: p.email,
            phone: p.phone,
            nationalCode: p.nationalCode,
            role: p.role,
            certificateNo: p.certificateNo,
            verificationCode: p.verificationCode,
            verifyUrl: p.verifyUrl,
            outputFileName: p.outputFileName,
            printOutputFileName: `${path.basename(p.outputFileName, '.pdf')}_PRINT.pdf`,
            issueDateText: effectiveIssueDateText,
            courseNameEn: effectiveCourseEn,
            customization: p.role === 'instructor' && mergedCustomization.templateStyle === 'completion'
              ? { ...mergedCustomization, templateStyle: 'instructor' }
              : mergedCustomization,
            extra: p.extra,
          })),
        },
        sourceSheet
      );

      // Re-read fresh DB after async Playwright & email work so concurrent requests' mutations are never overwritten!
      const freshDb = readDb();
      if (!(freshDb as any).certificates) (freshDb as any).certificates = [];
      if (!(freshDb as any).certificateBatches) (freshDb as any).certificateBatches = [];
      if (saveEventRetentionOverride && effectiveCourseId && retentionOverride && typeof retentionOverride === 'object') {
        const latestSettings = normalizeCertificateSettings((freshDb as any).certificateSettings);
        latestSettings.eventOverrides[effectiveCourseId] = activeRetentionRule;
        (freshDb as any).certificateSettings = latestSettings;
      }

      const createdCertificates: any[] = [];
      for (const p of preparedRecipients) {
        const generated = engineRun.outputs[p.verificationCode];
        const generatedPrint = engineRun.printOutputs?.[p.verificationCode];
        const downloadToken = `tok_cert_${crypto.randomBytes(12).toString('hex')}`;
        const printDownloadToken = `tok_cert_p_${crypto.randomBytes(12).toString('hex')}`;
        const newCert = {
          id: `cert-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          verificationCode: p.verificationCode,
          certificateNo: p.certificateNo,
          batchId,
          courseId: effectiveCourseId,
          courseTitle: effectiveCourseTitle,
          courseNameEn: effectiveCourseEn,
          courseCode: effectiveCourseCode,
          role: p.role,
          variantMode: cleanOutputMode,
          userId: p.user ? p.user.id : null,
          userName: p.name,
          recipientName: p.name,
          englishName: p.englishName,
          userEmail: p.email,
          recipientEmail: p.email,
          recipientPhone: p.phone,
          title: p.customTitle,
          docType: cleanDocType,
          fileUrl: generated ? generated.fileUrl : '',
          fileName: generated ? generated.fileName : p.outputFileName,
          fileSize: generated ? generated.fileSize : '',
          printFileUrl: generatedPrint ? generatedPrint.fileUrl : '',
          printFileName: generatedPrint ? generatedPrint.fileName : '',
          printFileSize: generatedPrint ? generatedPrint.fileSize : '',
          pdfStatus: generated ? 'ready' : generatedPrint ? 'print_only' : 'pending_python_module',
          issuedBy: cleanIssuedBy,
          issuedAt,
          issueDateText: effectiveIssueDateText,
          downloadToken,
          printDownloadToken,
          ...(expiresAt ? { expiresAt } : {}),
          ...(activeRetentionRule.enabled ? { retentionRule: activeRetentionRule } : {}),
          emailSent: false,
          notificationSent: false,
        };
        (freshDb as any).certificates.unshift(newCert);
        createdCertificates.push(newCert);
      }

      const batchRecord = {
        id: batchId,
        courseId: effectiveCourseId,
        courseTitle: effectiveCourseTitle,
        courseNameEn: effectiveCourseEn,
        courseCode: effectiveCourseCode,
        title: cleanTitle,
        sourceType: String(sourceType || 'sheet'),
        sourceFileName: fileName ? String(fileName) : undefined,
        createdBy: (req as any).user?.name || 'مدیر کل',
        createdAt: issuedAt,
        totalCount: createdCertificates.length,
        participants: preparedRecipients.map((p) => ({
          name: p.name,
          englishName: p.englishName,
          email: p.email,
          phone: p.phone,
          role: p.role,
          certificateNo: p.certificateNo,
          matchedUserId: p.user ? String(p.user.id) : null,
        })),
      };
      (freshDb as any).certificateBatches.unshift(batchRecord);
      if ((freshDb as any).certificateBatches.length > 200) {
        (freshDb as any).certificateBatches = (freshDb as any).certificateBatches.slice(0, 200);
      }

      const preNotifLen = (freshDb.notifications || []).length;
      const preEmailLen = ((freshDb as any).sentEmails || []).length;
      const preMsgLen = ((freshDb as any).dispatchedMessages || []).length;

      const notifySummary = (sendNotifications || sendEmail)
        ? await dispatchCertificateNotifications({
            rootDir: __dirname,
            db: freshDb,
            certificates: createdCertificates,
            options: {
              sendInApp: Boolean(sendNotifications),
              sendEmail: Boolean(sendEmail),
              attachPdf: Boolean(attachPdf),
              subjectTemplate: emailSubjectTemplate ? String(emailSubjectTemplate) : undefined,
              bodyTemplate: emailBodyTemplate ? String(emailBodyTemplate) : undefined,
              offlineResourceUrl: offlineResourceUrl !== undefined ? String(offlineResourceUrl) : undefined,
            },
            actorName: (req as any).user?.name || 'مدیر کل',
            publicOrigin,
          })
        : { inAppSentCount: 0, emailSentCount: 0, emailFailedCount: 0, emailSkippedNoAddress: 0, emailConfigured: false, results: [] };

      const commitDb = readDb();
      if (!(commitDb as any).certificates) (commitDb as any).certificates = [];
      if (!(commitDb as any).certificateBatches) (commitDb as any).certificateBatches = [];
      (commitDb as any).certificates.unshift(...createdCertificates);
      (commitDb as any).certificateBatches.unshift(batchRecord);
      if ((commitDb as any).certificateBatches.length > 200) (commitDb as any).certificateBatches = (commitDb as any).certificateBatches.slice(0, 200);
      if (saveEventRetentionOverride && effectiveCourseId && retentionOverride && typeof retentionOverride === 'object') {
        const s = normalizeCertificateSettings((commitDb as any).certificateSettings);
        s.eventOverrides[effectiveCourseId] = activeRetentionRule;
        (commitDb as any).certificateSettings = s;
      }
      if ((freshDb.notifications || []).length > preNotifLen) {
        const addedNotifs = (freshDb.notifications || []).slice(0, (freshDb.notifications || []).length - preNotifLen);
        commitDb.notifications = [...addedNotifs, ...(commitDb.notifications || [])];
      }
      if (((freshDb as any).sentEmails || []).length > preEmailLen) {
        const addedEmails = ((freshDb as any).sentEmails || []).slice(preEmailLen);
        (commitDb as any).sentEmails = [...((commitDb as any).sentEmails || []), ...addedEmails].slice(-250);
      }
      if (((freshDb as any).dispatchedMessages || []).length > preMsgLen) {
        const addedMsgs = ((freshDb as any).dispatchedMessages || []).slice(0, ((freshDb as any).dispatchedMessages || []).length - preMsgLen);
        (commitDb as any).dispatchedMessages = [...addedMsgs, ...((commitDb as any).dispatchedMessages || [])];
      }
      writeDb(commitDb);
      addAuditLog(
        'BATCH_PUBLISH_CERTIFICATES',
        (req as any).user?.name || 'مدیر کل',
        `صدور گروهی ${createdCertificates.length} گواهی برای «${effectiveCourseTitle}» (دسته ${batchId} · اعلان داخل‌سایت: ${notifySummary.inAppSentCount} · ایمیل/Gmail: ${notifySummary.emailSentCount}/${createdCertificates.length})`,
        req
      );

      return res.status(201).json({
        success: true,
        batchId,
        batch: batchRecord,
        issuedCount: createdCertificates.length,
        skippedCount,
        notifiedCount: notifySummary.inAppSentCount,
        emailSentCount: notifySummary.emailSentCount,
        emailFailedCount: notifySummary.emailFailedCount,
        emailConfigured: notifySummary.emailConfigured,
        pythonExecuted: engineRun.executed,
        note: engineRun.note || null,
        certificates: createdCertificates,
        engine: getCertificateEngineStatus(__dirname, commitDb),
      });
    } catch (err: any) {
      console.error('Batch certificate publish failed:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'صدور گروهی گواهی‌نامه‌ها ناموفق بود.' });
    }
  });

  app.post('/api/admin/certificates/notify', async (req: Request, res: Response) => {
    try {
      const {
        ids,
        courseId,
        batchId,
        onlyUnsentEmail = false,
        sendInApp = true,
        sendEmail = true,
        attachPdf = true,
        subjectTemplate,
        bodyTemplate,
        offlineResourceUrl,
        replyTo,
        forceResendInApp = false,
      } = req.body || {};

      const db = readDb();
      const certs: any[] = Array.isArray((db as any).certificates) ? (db as any).certificates : [];
      const idSet = Array.isArray(ids) && ids.length ? new Set(ids.map(String)) : null;

      const targets = certs.filter((c: any) => {
        if (idSet && !idSet.has(String(c.id))) return false;
        if (courseId && courseId !== 'all') {
          if (courseId === 'manual' && c.courseId && c.courseId !== 'manual') return false;
          if (courseId !== 'manual' && String(c.courseId || '') !== String(courseId)) return false;
        }
        if (batchId && String(c.batchId || '') !== String(batchId)) return false;
        if (onlyUnsentEmail && c.emailSent) return false;
        return true;
      });

      if (!targets.length) {
        return res.status(404).json({ error: 'هیچ گواهی‌نامه‌ای با فیلتر انتخابی برای اطلاع‌رسانی یافت نشد.' });
      }

      const preNotifLen = (db.notifications || []).length;
      const preEmailLen = ((db as any).sentEmails || []).length;
      const preMsgLen = ((db as any).dispatchedMessages || []).length;

      const summary = await dispatchCertificateNotifications({
        rootDir: __dirname,
        db,
        certificates: targets,
        options: {
          sendInApp: Boolean(sendInApp),
          sendEmail: Boolean(sendEmail),
          attachPdf: Boolean(attachPdf),
          subjectTemplate: subjectTemplate ? String(subjectTemplate) : undefined,
          bodyTemplate: bodyTemplate ? String(bodyTemplate) : undefined,
          offlineResourceUrl: offlineResourceUrl !== undefined ? String(offlineResourceUrl) : undefined,
          replyTo: replyTo ? String(replyTo) : undefined,
          forceResendInApp: Boolean(forceResendInApp),
        },
        actorName: (req as any).user?.name || 'مدیر سیستم',
        publicOrigin: resolveCertPublicOrigin(req),
      });

      const commitDb = readDb();
      const targetMap = new Map(targets.map((t: any) => [String(t.id), t]));
      for (const existingCert of (commitDb as any).certificates || []) {
        const updated = targetMap.get(String(existingCert.id));
        if (updated) {
          existingCert.notificationSent = updated.notificationSent;
          existingCert.notifiedAt = updated.notifiedAt;
          existingCert.emailSent = updated.emailSent;
          existingCert.emailSentAt = updated.emailSentAt;
          existingCert.emailError = updated.emailError;
          existingCert.emailTransport = updated.emailTransport;
        }
      }
      if ((db.notifications || []).length > preNotifLen) {
        const addedNotifs = (db.notifications || []).slice(0, (db.notifications || []).length - preNotifLen);
        commitDb.notifications = [...addedNotifs, ...(commitDb.notifications || [])];
      }
      if (((db as any).sentEmails || []).length > preEmailLen) {
        const addedEmails = ((db as any).sentEmails || []).slice(preEmailLen);
        (commitDb as any).sentEmails = [...((commitDb as any).sentEmails || []), ...addedEmails].slice(-250);
      }
      if (((db as any).dispatchedMessages || []).length > preMsgLen) {
        const addedMsgs = ((db as any).dispatchedMessages || []).slice(0, ((db as any).dispatchedMessages || []).length - preMsgLen);
        (commitDb as any).dispatchedMessages = [...addedMsgs, ...((commitDb as any).dispatchedMessages || [])];
      }
      writeDb(commitDb);
      addAuditLog(
        'NOTIFY_CERTIFICATES',
        (req as any).user?.name || 'مدیر سیستم',
        `اطلاع‌رسانی ${targets.length} گواهی‌نامه (اعلان سایت: ${summary.inAppSentCount} · ایمیل/Gmail ارسال‌شده: ${summary.emailSentCount} · خطا: ${summary.emailFailedCount})`,
        req
      );

      return res.json({
        success: true,
        targetCount: targets.length,
        ...summary,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'ارسال اطلاع‌رسانی گواهی‌نامه ناموفق بود.' });
    }
  });

  app.post('/api/admin/certificates/purge', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const {
        mode = 'full',
        ids,
        courseId,
        batchId,
        olderThanHours,
        olderThanDays,
        purgeParticipantLists = true,
        purgeNotifications = true,
        purgeEventWaitlist = false,
        purgeEventAttendance = false,
        dryRun = false,
      } = req.body || {};
      if (!['full', 'files_only'].includes(mode)) {
        return res.status(400).json({ error: 'نوع عملیات پاک‌سازی معتبر نیست.' });
      }

      const db = readDb();
      const hasIds = Array.isArray(ids) && ids.length > 0;
      const hasCourse = typeof courseId === 'string' && courseId.trim().length > 0 && courseId !== 'all';
      const hasBatch = typeof batchId === 'string' && batchId.trim().length > 0;
      const hoursNum = olderThanHours !== undefined && olderThanHours !== null && olderThanHours !== '' ? Number(olderThanHours) : null;
      const daysNum = olderThanDays !== undefined && olderThanDays !== null && olderThanDays !== '' ? Number(olderThanDays) : null;
      const hasAge =
        (hoursNum !== null && Number.isFinite(hoursNum) && hoursNum > 0) ||
        (daysNum !== null && Number.isFinite(daysNum) && daysNum > 0 && daysNum <= 3650);

      if (!hasIds && !hasCourse && !hasBatch && !hasAge) {
        return res.status(400).json({ error: 'حداقل یک معیار پاک‌سازی (رویداد، دسته، انتخاب گواهی‌ها یا بازه زمانی) مشخص کنید.' });
      }

      const result = executeCertificatePurge(__dirname, db, {
        ids: hasIds ? ids : undefined,
        courseId: hasCourse ? courseId : undefined,
        batchId: hasBatch ? batchId : undefined,
        olderThanHours: hoursNum && hoursNum > 0 ? hoursNum : undefined,
        olderThanDays: daysNum !== null && Number.isFinite(daysNum) && daysNum > 0 ? daysNum : undefined,
        mode,
        purgeParticipantLists: Boolean(purgeParticipantLists),
        purgeNotifications: Boolean(purgeNotifications),
        purgeEventWaitlist: Boolean(purgeEventWaitlist),
        purgeEventAttendance: Boolean(purgeEventAttendance),
        dryRun: Boolean(dryRun),
      });

      if (!dryRun && (result.removedCount > 0 || result.cleanedFileCount > 0 || result.batchesRemovedCount > 0 || result.waitlistRemovedCount > 0 || result.attendanceRemovedCount > 0)) {
        writeDb(db);
        addAuditLog(
          'PURGE_CERTIFICATES',
          (req as any).user?.name || 'مدیر کل',
          `پاک‌سازی گواهی‌نامه‌ها (${mode === 'full' ? 'حذف کامل' : 'حذف PDF'}): ${result.removedCount || result.cleanedFileCount} گواهی · ${result.batchesRemovedCount} لیست شرکت‌کننده · ${result.notificationsRemovedCount} اعلان · فضای آزادشده ${result.freedMB} MB`,
          req
        );
      }

      return res.json({
        success: true,
        mode,
        ...result,
        affectedCount: result.removedCount || result.cleanedFileCount,
        filesDeleted: result.filesDeletedCount,
        storage: getCertificateEngineStatus(__dirname, db).storage,
        breakdown: getCertificateStorageBreakdown(__dirname, db),
      });
    } catch (err: any) {
      console.error('Certificate purge failed:', err?.message || err);
      return res.status(500).json({ error: 'پاک‌سازی گواهی‌نامه‌ها ناموفق بود.' });
    }
  });

  app.post('/api/admin/certificates', async (req: Request, res: Response) => {
    try {
      const {
        courseId,
        courseTitle: customCourseTitle,
        courseNameEn,
        courseCode,
        userId,
        recipientName,
        englishName,
        recipientEmail,
        recipientPhone,
        role = 'student',
        title,
        docType,
        fileUrl,
        fileName,
        fileSize,
        issuedBy,
        issueDateText,
        autoGenerate = false,
        outputMode = 'both',
        customization,
        idFormat,
        idPattern,
        certificateId,
        sendInApp = true,
        sendEmail = false,
        attachPdf = true,
        emailSubjectTemplate,
        emailBodyTemplate,
        offlineResourceUrl,
        retentionRule,
      } = req.body || {};

      const cleanOutputMode: CertificateVariantMode =
        ['online_only', 'print_only', 'both'].includes(String(outputMode)) ? (outputMode as CertificateVariantMode) : 'both';

      if (!title || !String(title).trim()) {
        return res.status(400).json({ error: 'عنوان گواهی‌نامه / مدرک الزامی است.' });
      }
      if (!userId && !recipientName && !englishName) {
        return res.status(400).json({ error: 'کاربر دریافت‌کننده یا نام گیرنده گواهی‌نامه الزامی است.' });
      }
      if (!autoGenerate && !fileUrl) {
        return res.status(400).json({ error: 'دوره، کاربر دریافت‌کننده، عنوان مدرک و آدرس فایل (یا گزینه تولید خودکار PDF) الزامی است.' });
      }

      const db = readDb();
      if (!(db as any).certificates) (db as any).certificates = [];
      const settings = normalizeCertificateSettings((db as any).certificateSettings);

      const course = courseId && courseId !== 'manual' ? db.courses.find((c: any) => c.id === courseId) : null;
      const recipient = userId ? db.users.find((u: any) => u.id === userId) : null;

      if (course && recipient && attendanceStore.sessions(course.id).length) {
        const report = attendanceStore.report(course.id, { search: recipient.email || 'NO_SUCH_USER' });
        const row = report.rows.find((r: any) => r.id === userId);
        if (!report.summary.final || row?.certificate !== 'ELIGIBLE') {
          return res.status(409).json({ error: 'جلسات حضور باید نهایی شده و شرکت‌کننده طبق سیاست غیبت واجد شرایط باشد.' });
        }
      }

      const existingCodes = collectExistingCertificateCodes(db);
      const effectiveCourseId = course ? course.id : (courseId || 'manual');
      const effectiveCourseTitle = course?.title || String(customCourseTitle || 'رویداد آموزشی بایونوا').trim();
      const effectiveCourseEn = String(courseNameEn || customization?.courseNameEn || course?.englishTitle || 'Absolute Zero of Research').trim();
      const effectiveCourseCode = deriveCourseCode(
        typeof courseCode === 'string' && courseCode.trim() ? courseCode.trim() : effectiveCourseEn,
        effectiveCourseId
      );
      const cleanRole: 'student' | 'instructor' = role === 'instructor' ? 'instructor' : 'student';
      const cleanName = String(recipientName || recipient?.name || englishName || 'دانش‌پژوه بایونوا').trim();
      const cleanEn = titleCaseEnglishName(
        String(
          englishName ||
            [recipient?.englishFirstName, recipient?.englishLastName].filter(Boolean).join(' ') ||
            cleanName
        )
      );
      const cleanEmail = String(recipientEmail || recipient?.email || '').trim().toLowerCase();
      const cleanPhone = String(recipientPhone || recipient?.phone || '').trim();
      const cleanIssuedBy = String(issuedBy || 'Arash Amadeh Taheri — Founder & CEO of BioNOVA').trim();
      const issuedAt = new Date().toISOString();
      const effectiveIssueDateText = String(issueDateText || customization?.issueDateText || formatEnglishIssueDate(issuedAt)).trim();

      const useFormattedSeq = Boolean(autoGenerate || idFormat || certificateId || cleanRole === 'instructor');
      const verificationCode = useFormattedSeq
        ? generateFormattedCertificateId(existingCodes, {
            format: (idFormat as CertificateIdFormat) || settings.defaultIdFormat,
            pattern: String(idPattern || settings.defaultIdPattern || ''),
            courseCode: effectiveCourseCode,
            courseNameEn: effectiveCourseEn,
            courseId: effectiveCourseId,
            role: cleanRole,
            preferredId: typeof certificateId === 'string' ? certificateId : undefined,
          })
        : generateVerificationCode(existingCodes);

      let finalFileUrl = String(fileUrl || '');
      let finalFileName = String(fileName || `${cleanEn.replace(/[^A-Za-z0-9._-]+/g, '_')}_${verificationCode}.pdf`);
      let finalFileSize = String(fileSize || '1.2 MB');
      let finalPrintFileUrl = '';
      let finalPrintFileName = '';
      let finalPrintFileSize = '';
      let pdfStatus = finalFileUrl ? 'ready' : 'pending_python_module';
      let pythonExecuted = false;

      if (autoGenerate || !finalFileUrl) {
        const verifyBaseUrl = (process.env.CERTIFICATE_VERIFY_BASE_URL || 'https://bionovaac.ir/verify-certificate').replace(/\/+$/, '');
        const singleCustom = {
          ...settings.defaultCustomization,
          ...(customization && typeof customization === 'object' ? customization : {}),
          templateStyle:
            customization?.templateStyle ||
            (cleanRole === 'instructor' ? 'instructor' : settings.defaultCustomization.templateStyle || 'completion'),
          courseNameEn: effectiveCourseEn,
          issueDateText: effectiveIssueDateText,
        };
        const engineRun = await invokePythonCertificateModule(__dirname, {
          jobId: `single-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          courseId: effectiveCourseId,
          courseTitle: effectiveCourseTitle,
          courseNameEn: effectiveCourseEn,
          issueDateText: effectiveIssueDateText,
          title: String(title).trim(),
          docType: docType === 'transcript' ? 'transcript' : 'certificate',
          issuedBy: cleanIssuedBy,
          issuedAt,
          verifyBaseUrl,
          outputDir: path.resolve(__dirname, 'public/uploads'),
          outputMode: cleanOutputMode,
          customization: singleCustom,
          recipients: [
            {
              rowIndex: 1,
              userId: recipient ? String(recipient.id) : '',
              name: cleanName,
              englishName: cleanEn,
              email: cleanEmail,
              phone: cleanPhone,
              nationalCode: String(recipient?.nationalCode || ''),
              role: cleanRole,
              certificateNo: verificationCode,
              verificationCode,
              verifyUrl: `${verifyBaseUrl}/${encodeURIComponent(verificationCode)}`,
              outputFileName: finalFileName.endsWith('.pdf') ? finalFileName : `${finalFileName}.pdf`,
              printOutputFileName: `${path.basename(finalFileName.endsWith('.pdf') ? finalFileName : `${finalFileName}.pdf`, '.pdf')}_PRINT.pdf`,
              issueDateText: effectiveIssueDateText,
              courseNameEn: effectiveCourseEn,
              customization: singleCustom,
              extra: {},
            },
          ],
        });
        pythonExecuted = engineRun.executed;
        const generated = engineRun.outputs[verificationCode];
        const generatedPrint = engineRun.printOutputs?.[verificationCode];
        if (generated) {
          finalFileUrl = generated.fileUrl;
          finalFileName = generated.fileName;
          finalFileSize = generated.fileSize;
          pdfStatus = 'ready';
        } else if (generatedPrint) {
          pdfStatus = 'print_only';
        }
        if (generatedPrint) {
          finalPrintFileUrl = generatedPrint.fileUrl;
          finalPrintFileName = generatedPrint.fileName;
          finalPrintFileSize = generatedPrint.fileSize;
        }
      }

      const activeRule =
        retentionRule && typeof retentionRule === 'object'
          ? normalizeRetentionRule(retentionRule, settings.retention)
          : (settings.eventOverrides[effectiveCourseId] || settings.retention);
      const expiresAt = activeRule.enabled ? computeCertificateExpiresAt(issuedAt, activeRule) : undefined;
      const downloadToken = `tok_cert_${crypto.randomBytes(12).toString('hex')}`;
      const printDownloadToken = `tok_cert_p_${crypto.randomBytes(12).toString('hex')}`;

      const newCert = {
        id: `cert-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        verificationCode,
        certificateNo: verificationCode,
        courseId: effectiveCourseId,
        courseTitle: effectiveCourseTitle,
        courseNameEn: effectiveCourseEn,
        courseCode: effectiveCourseCode,
        role: cleanRole,
        variantMode: cleanOutputMode,
        userId: recipient ? recipient.id : null,
        userName: cleanName,
        recipientName: cleanName,
        englishName: cleanEn,
        userEmail: cleanEmail,
        recipientEmail: cleanEmail,
        recipientPhone: cleanPhone,
        title: String(title).trim(),
        docType: docType === 'transcript' ? 'transcript' : 'certificate',
        fileUrl: finalFileUrl,
        fileName: finalFileName,
        fileSize: finalFileSize,
        printFileUrl: finalPrintFileUrl,
        printFileName: finalPrintFileName,
        printFileSize: finalPrintFileSize,
        pdfStatus,
        issuedBy: cleanIssuedBy,
        issuedAt,
        issueDateText: effectiveIssueDateText,
        downloadToken,
        printDownloadToken,
        ...(expiresAt ? { expiresAt } : {}),
        ...(activeRule.enabled ? { retentionRule: activeRule } : {}),
        emailSent: false,
        notificationSent: false,
      };

      const workDb = readDb();
      if (!(workDb as any).certificates) (workDb as any).certificates = [];
      (workDb as any).certificates.unshift(newCert);
      const preNotifLen = (workDb.notifications || []).length;
      const preEmailLen = ((workDb as any).sentEmails || []).length;
      const preMsgLen = ((workDb as any).dispatchedMessages || []).length;

      const notifySummary = await dispatchCertificateNotifications({
        rootDir: __dirname,
        db: workDb,
        certificates: [newCert],
        options: {
          sendInApp: sendInApp !== false,
          sendEmail: Boolean(sendEmail),
          attachPdf: attachPdf !== false,
          subjectTemplate: emailSubjectTemplate ? String(emailSubjectTemplate) : undefined,
          bodyTemplate: emailBodyTemplate ? String(emailBodyTemplate) : undefined,
          offlineResourceUrl: offlineResourceUrl !== undefined ? String(offlineResourceUrl) : undefined,
        },
        actorName: (req as any).user?.name || 'مدیریت آموزش',
        publicOrigin: resolveCertPublicOrigin(req),
      });

      const commitDb = readDb();
      if (!(commitDb as any).certificates) (commitDb as any).certificates = [];
      (commitDb as any).certificates.unshift(newCert);
      if ((workDb.notifications || []).length > preNotifLen) {
        const addedNotifs = (workDb.notifications || []).slice(0, (workDb.notifications || []).length - preNotifLen);
        commitDb.notifications = [...addedNotifs, ...(commitDb.notifications || [])];
      }
      if (((workDb as any).sentEmails || []).length > preEmailLen) {
        const addedEmails = ((workDb as any).sentEmails || []).slice(preEmailLen);
        (commitDb as any).sentEmails = [...((commitDb as any).sentEmails || []), ...addedEmails].slice(-250);
      }
      if (((workDb as any).dispatchedMessages || []).length > preMsgLen) {
        const addedMsgs = ((workDb as any).dispatchedMessages || []).slice(0, ((workDb as any).dispatchedMessages || []).length - preMsgLen);
        (commitDb as any).dispatchedMessages = [...addedMsgs, ...((commitDb as any).dispatchedMessages || [])];
      }
      writeDb(commitDb);
      addAuditLog(
        'ISSUE_CERTIFICATE',
        (req as any).user?.name || 'مدیریت آموزش',
        `صدور مدرک «${newCert.title}» (${verificationCode}) برای ${newCert.userName}${notifySummary.emailSentCount ? ' + ارسال ایمیل/Gmail' : ''}`,
        req
      );

      return res.json({
        success: true,
        certificate: newCert,
        pythonExecuted,
        notifySummary,
      });
    } catch (err: any) {
      console.error('Request failed:', err?.message || err?.code || 'internal');
      return res.status(500).json({ error: err?.message || 'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.' });
    }
  });

  app.post('/api/admin/certificates/print-pack', (req: Request, res: Response) => {
    try {
      const { ids, courseId, batchId, preferPrintable = true } = req.body || {};
      const db = readDb();
      const certs: any[] = Array.isArray((db as any).certificates) ? (db as any).certificates : [];
      const idSet = Array.isArray(ids) && ids.length ? new Set(ids.map(String)) : null;
      const targets = certs.filter((c: any) => {
        if (idSet && !idSet.has(String(c.id))) return false;
        if (courseId && courseId !== 'all') {
          if (courseId === 'manual' && c.courseId && c.courseId !== 'manual') return false;
          if (courseId !== 'manual' && String(c.courseId || '') !== String(courseId)) return false;
        }
        if (batchId && String(c.batchId || '') !== String(batchId)) return false;
        return Boolean(preferPrintable ? (c.printFileUrl || c.fileUrl) : (c.fileUrl || c.printFileUrl));
      });
      if (!targets.length) {
        return res.status(404).json({ error: 'هیچ فایل PDF چاپی یا گواهی‌نامه‌ای با فیلتر انتخابی یافت نشد.' });
      }
      const urls = targets.map((c: any) =>
        preferPrintable ? (c.printFileUrl || c.fileUrl) : (c.fileUrl || c.printFileUrl)
      );
      const pdfBuf = mergeCertificatePdfs(__dirname, urls);
      const label = courseId && courseId !== 'all' ? String(courseId).replace(/[^A-Za-z0-9_-]/g, '') : 'pack';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="BioNOVA-PrintPack-${label}-${targets.length}.pdf"`);
      return res.send(pdfBuf);
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'آماده‌سازی فایل یکپارچه پرینتی ناموفق بود.' });
    }
  });

  app.delete('/api/admin/certificates/:id', requireSuperAdmin, (req: Request, res: Response) => {
    const db = readDb();
    const list: any[] = (db as any).certificates || [];
    const target = list.find((c: any) => c.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'گواهی‌نامه موردنظر یافت نشد.' });

    const purgeNotifications = req.query.purgeNotifications === 'true';
    const referencedElsewhere = collectReferencedUploadUrls(db, new Set([String(target.id)]));
    const unlinkOnline = safeUnlinkCertificateFile(__dirname, target.fileUrl, referencedElsewhere);
    const unlinkPrint = safeUnlinkCertificateFile(__dirname, target.printFileUrl, referencedElsewhere);
    const anyDeleted = unlinkOnline.deleted || unlinkPrint.deleted;
    const totalBytesFreed = unlinkOnline.bytesFreed + unlinkPrint.bytesFreed;

    (db as any).certificates = list.filter((c: any) => c.id !== req.params.id);
    if (purgeNotifications && Array.isArray(db.notifications)) {
      db.notifications = db.notifications.filter((n: any) => String(n?.certificateId || '') !== String(target.id));
    }
    writeDb(db);
    addAuditLog(
      'DELETE_CERTIFICATE',
      (req as any).user?.name || 'مدیر کل',
      `حذف کامل گواهی ${target.verificationCode || target.id} (${target.userName})${anyDeleted ? ' و پاک‌سازی فایل‌های PDF از سرور' : ''}`,
      req
    );
    return res.json({
      success: true,
      fileDeleted: anyDeleted,
      bytesFreed: totalBytesFreed,
      storage: getCertificateEngineStatus(__dirname, db).storage,
    });
  });

  app.get('/api/user/certificates', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
    const userId = user.id;

    const db = readDb();
    const list = (db as any).certificates || [];
    const userCerts = list
      .filter((c: any) => c.userId === userId)
      .map(({ printFileUrl, printFileName, printFileSize, printDownloadToken, ...safeOnline }: any) => safeOnline);
    return res.json(userCerts);
  });

  // Token-authorized or owner/staff PDF download endpoint for generated certificates
  app.get('/api/certificates/download/:code', rateLimiter('cert-download', 60, 60 * 1000), (req: Request, res: Response) => {
    const rawCode = String(req.params.code || '').trim().toLowerCase();
    const token = String(req.query.token || '').trim();
    const variant = String(req.query.variant || 'online').toLowerCase() === 'print' ? 'print' : 'online';
    const db = readDb();
    const cert = ((db as any).certificates || []).find((c: any) =>
      String(c.id || '').toLowerCase() === rawCode ||
      String(c.verificationCode || '').toLowerCase() === rawCode ||
      String(c.certificateNo || '').toLowerCase() === rawCode
    );
    if (!cert) return res.status(404).json({ error: 'گواهی‌نامه موردنظر یافت نشد.' });

    const user = getAuthUser(req);
    const staff = Boolean(user && ['superadmin', 'admin'].includes(user.role));
    const owner = Boolean(user && cert.userId && user.id === cert.userId);
    const tokenValid = Boolean(
      token &&
      (variant === 'print'
        ? cert.printDownloadToken && token === cert.printDownloadToken
        : cert.downloadToken && token === cert.downloadToken)
    );

    if (variant === 'print') {
      if (!staff && !tokenValid) {
        return res.status(403).json({ error: 'نسخه چاپی بدون مهر و امضا فقط برای مدیریت مجاز است.' });
      }
    } else if (!staff && !owner && !tokenValid) {
      return res.status(403).json({ error: 'دسترسی مجاز برای دانلود این گواهی‌نامه وجود ندارد.' });
    }

    const targetUrl = variant === 'print' ? cert.printFileUrl : cert.fileUrl;
    const targetName = variant === 'print'
      ? (cert.printFileName || `${cert.verificationCode || cert.id}_PRINT.pdf`)
      : (cert.fileName || `${cert.verificationCode || cert.id}.pdf`);
    if (!targetUrl || !String(targetUrl).startsWith('/uploads/')) {
      return res.status(404).json({ error: 'فایل PDF این گواهی‌نامه دیگر در دسترس نیست یا پاک‌سازی شده است.' });
    }
    const uploadsDir = path.resolve(__dirname, 'public/uploads');
    const resolved = path.resolve(__dirname, 'public', '.' + targetUrl);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      return res.status(404).json({ error: 'فایل PDF گواهی‌نامه روی سرور یافت نشد.' });
    }
    const safeDownloadName = path.basename(String(targetName));
    return res.download(resolved, safeDownloadName);
  });

  // Public Certificate Authenticity Verification (non-PII fields only)
  app.get('/api/certificates/verify/:code', rateLimiter('cert-verify', 30, 60 * 1000), (req: Request, res: Response) => {
    const rawCode = String(req.params.code || '').trim();
    if (!rawCode || rawCode.length > 120) {
      return res.status(400).json({ valid: false, error: 'کد استعلام گواهی‌نامه معتبر نیست.' });
    }
    const needle = rawCode.toLowerCase();
    const db = readDb();
    const list = (db as any).certificates || [];
    const cert = list.find((c: any) =>
      String(c.id || '').toLowerCase() === needle ||
      String(c.verificationCode || '').toLowerCase() === needle ||
      String(c.certificateNo || '').toLowerCase() === needle ||
      String(c.downloadToken || '').toLowerCase() === needle
    );
    if (!cert) {
      return res.status(404).json({ valid: false, error: 'گواهی‌نامه‌ای با این شناسه در سامانه بایونوا یافت نشد.' });
    }
    return res.json({
      valid: true,
      certificate: {
        code: cert.verificationCode || cert.id,
        certificateNo: cert.certificateNo || cert.verificationCode || cert.id,
        title: cert.title,
        courseTitle: cert.courseTitle,
        courseNameEn: cert.courseNameEn || undefined,
        holderName: cert.userName,
        holderNameEn: cert.englishName || undefined,
        role: cert.role || 'student',
        docType: cert.docType || 'certificate',
        issuedAt: cert.issuedAt,
        issuedBy: cert.issuedBy || `شرکت ${OFFICIAL_COMPANY_NAME} (بایونوا)`,
        expiresAt: cert.expiresAt || null,
        pdfAvailable: Boolean(cert.fileUrl),
      }
    });
  });

  // ─────────────────────────────────────────────
  // 5. SUPPORT TICKETS
  // ─────────────────────────────────────────────

  app.get('/api/tickets', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
    const userId = user.id;

    const db = readDb();
    const list = (db as any).tickets || [];
    return res.json(list.filter((t: any) => t.userId === userId));
  });

  app.get('/api/tickets/:id', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
    const db = readDb();
    const list = (db as any).tickets || [];
    const ticket = list.find((t: any) => t.id === req.params.id);

    if (!ticket) return res.status(404).json({ error: 'تیکت یافت نشد.' });

    // Authorization check: only owner or support staff
    if (!canAdmin(user, 'support') && ticket.userId !== user.id) {
      return res.status(403).json({ error: 'شما دسترسی به این تیکت ندارید.' });
    }

    return res.json(ticket);
  });

  app.post('/api/tickets', rateLimiter('tickets', 15, 10 * 60 * 1000), honeypotGuard, (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const { subject, category, priority, message, attachmentUrl } = req.body;
      if (!subject || !message) {
        return res.status(400).json({ error: 'موضوع و متن پیام تیکت الزامی است.' });
      }

      const db = readDb();
      if (!(db as any).tickets) (db as any).tickets = [];

      const ticketNum = `TKT-${Math.floor(10000 + Math.random() * 90000)}`;
      const newTicket = {
        id: `tkt-${crypto.randomUUID()}`,
        ticketNumber: ticketNum,
        userId: actor.id,
        userName: actor.name || 'کاربر بایونوا',
        userEmail: actor.email || '',
        userPhone: actor.phone || '',
        subject: subject.trim(),
        category: category || 'general',
        priority: priority || 'medium',
        status: 'open',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [
          {
            id: `msg-${Date.now()}`,
            sender: 'user',
            senderName: actor.name || 'کاربر بایونوا',
            message: message.trim(),
            attachmentUrl: attachmentUrl || null,
            timestamp: new Date().toISOString()
          }
        ]
      };

      (db as any).tickets.unshift(newTicket);

      // Notification for admin
      db.notifications.unshift({
        id: 'notif-'+crypto.randomUUID(),
        userId: 'all',
        title: `🎫 تیکت پشتیبانی جدید: ${newTicket.ticketNumber}`,
        message: `${newTicket.userName}: «${newTicket.subject}» - اولویت: ${newTicket.priority}`,
        type: 'support_ticket',
        link: '/admin',
        read: false,
        createdAt: new Date().toISOString()
      });

      writeDb(db);
      addAuditLog('CREATE_TICKET', newTicket.userName, `ثبت تیکت ${newTicket.ticketNumber} (${newTicket.subject})`, req);

      return res.json({ success: true, ticket: newTicket });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.post('/api/tickets/:id/reply', (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const { message, attachmentUrl } = req.body;
      if (!message) return res.status(400).json({ error: 'متن پاسخ الزامی است.' });

      const db = readDb();
      const list = (db as any).tickets || [];
      const ticket = list.find((t: any) => t.id === req.params.id);
      if (!ticket) return res.status(404).json({ error: 'تیکت یافت نشد.' });

      const isSupportStaff = canAdmin(actor, 'support');
      if (!isSupportStaff && ticket.userId !== actor.id) {
        return res.status(403).json({ error: 'شما دسترسی به این تیکت ندارید.' });
      }
      const resolvedSenderType = isSupportStaff && ticket.userId !== actor.id ? 'admin' : (isSupportStaff && req.body?.senderType === 'admin' ? 'admin' : 'user');
      const resolvedSenderName = actor.name || (resolvedSenderType === 'admin' ? 'پشتیبانی بایونوا' : ticket.userName);

      const reply = {
        id: `msg-${Date.now()}`,
        sender: resolvedSenderType,
        senderName: resolvedSenderName,
        message: message.trim(),
        attachmentUrl: attachmentUrl || null,
        timestamp: new Date().toISOString()
      };

      ticket.messages.push(reply);
      ticket.updatedAt = new Date().toISOString();

      if (resolvedSenderType === 'admin') {
        ticket.status = 'in_progress';
        // Notify the ticket owner
        db.notifications.unshift({
          id: 'notif-'+crypto.randomUUID(),
          userId: ticket.userId,
          title: `💬 پاسخ جدید به تیکت ${ticket.ticketNumber}`,
          message: `پاسخ از طرف ${reply.senderName}: «${reply.message.substring(0, 80)}...»`,
          type: 'ticket_reply',
          link: '/dashboard',
          read: false,
          createdAt: new Date().toISOString()
        });
      }

      writeDb(db);
      return res.json({ success: true, ticket, reply });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.get('/api/admin/tickets', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).tickets || [];
    const { status, category, priority } = req.query;

    let filtered = list;
    if (status) filtered = filtered.filter((t: any) => t.status === status);
    if (category) filtered = filtered.filter((t: any) => t.category === category);
    if (priority) filtered = filtered.filter((t: any) => t.priority === priority);

    return res.json(filtered);
  });

  app.patch('/api/admin/tickets/:id/status', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).tickets || [];
    const ticket = list.find((t: any) => t.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'تیکت یافت نشد.' });

    const nextStatus = req.body?.status;
    if (nextStatus !== undefined) {
      if (!['open', 'in_progress', 'answered', 'resolved', 'closed'].includes(String(nextStatus))) {
        return res.status(400).json({ error: 'وضعیت انتخاب‌شده برای تیکت معتبر نیست.' });
      }
      ticket.status = nextStatus;
    }
    ticket.updatedAt = new Date().toISOString();
    writeDb(db);
    return res.json({ success: true, ticket });
  });

  // ─────────────────────────────────────────────
  // 6. QUESTIONS ABOUT ONGOING EVENTS
  // ─────────────────────────────────────────────

  app.get('/api/events/:id/questions', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    const db = readDb();
    const list = (db as any).eventQuestions || [];
    const eventId = req.params.id;
    const isEventsOrSupportStaff = Boolean(user && (canAdmin(user, 'events') || canAdmin(user, 'support')));

    const eventQuestions = list
      .filter((q: any) => {
        if (q.eventId !== eventId) return false;
        // Show if marked as public FAQ or owned by requesting user
        if (q.isPublicFaq) return true;
        if (user && q.userId === user.id) return true;
        return false;
      })
      .map((q: any) => {
        if (isEventsOrSupportStaff || (user && q.userId === user.id)) return q;
        const { userEmail: _email, userPhone: _phone, userId: _uid, ...publicQuestion } = q;
        return publicQuestion;
      });

    return res.json(eventQuestions);
  });

  app.post('/api/events/:id/questions', rateLimiter('event_q', 10, 10 * 60 * 1000), honeypotGuard, (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const { question } = req.body;
      if (!question || !question.trim()) {
        return res.status(400).json({ error: 'متن سوال الزامی است.' });
      }

      const db = readDb();
      if (!(db as any).eventQuestions) (db as any).eventQuestions = [];

      const course = db.courses.find(c => c.id === req.params.id);
      const newQ = {
        id: `eq-${Date.now()}`,
        eventId: req.params.id,
        eventTitle: course ? course.title : 'رویداد آموزشی',
        userId: actor.id,
        userName: actor.name || 'دانش‌پژوه',
        userEmail: actor.email || '',
        question: question.trim(),
        answer: null,
        answeredBy: null,
        answeredAt: null,
        isPublicFaq: false,
        status: 'pending',
        createdAt: new Date().toISOString()
      };

      (db as any).eventQuestions.unshift(newQ);
      writeDb(db);

      addAuditLog('SUBMIT_EVENT_QUESTION', newQ.userName, `سوال درباره «${newQ.eventTitle}»`, req);
      return res.json({ success: true, question: newQ });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.get('/api/admin/events/questions', (req: Request, res: Response) => {
    const db = readDb();
    return res.json((db as any).eventQuestions || []);
  });

  app.post('/api/admin/events/questions/:id/reply', (req: Request, res: Response) => {
    try {
      const { answer, isPublicFaq, answeredBy } = req.body;
      if (!answer) return res.status(400).json({ error: 'پاسخ الزامی است.' });

      const db = readDb();
      const list = (db as any).eventQuestions || [];
      const q = list.find((item: any) => item.id === req.params.id);
      if (!q) return res.status(404).json({ error: 'سوال یافت نشد.' });

      q.answer = answer.trim();
      q.answeredBy = answeredBy || 'تیم علمی بایونوا';
      q.answeredAt = new Date().toISOString();
      q.status = 'answered';
      if (isPublicFaq !== undefined) q.isPublicFaq = isPublicFaq;

      // Notify question asker if identified
      if (q.userId && q.userId !== 'guest') {
        db.notifications.unshift({
          id: 'notif-'+crypto.randomUUID(),
          userId: q.userId,
          title: `💡 پاسخ به سوال شما درباره «${q.eventTitle}»`,
          message: `پاسخ اساتید: «${q.answer.substring(0, 90)}...»`,
          type: 'question_answered',
          link: `/courses`,
          read: false,
          createdAt: new Date().toISOString()
        });
      }

      writeDb(db);
      addAuditLog('REPLY_EVENT_QUESTION', (req as any).user?.name || q.answeredBy, `پاسخ به پرسش رویداد «${q.eventTitle}»`, req);
      return res.json({ success: true, question: q });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.patch('/api/admin/events/questions/:id', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).eventQuestions || [];
    const q = list.find((item: any) => item.id === req.params.id);
    if (!q) return res.status(404).json({ error: 'سوال یافت نشد.' });
    if (req.body?.isPublicFaq !== undefined) q.isPublicFaq = Boolean(req.body.isPublicFaq);
    if (req.body?.status && ['pending', 'answered', 'hidden'].includes(req.body.status)) {
      q.status = req.body.status;
    }
    writeDb(db);
    addAuditLog('MODERATE_EVENT_QUESTION', (req as any).user?.name || 'مدیر رویداد', `تغییر وضعیت پرسش ${q.id}`, req);
    return res.json({ success: true, question: q });
  });

  app.delete('/api/admin/events/questions/:id', (req: Request, res: Response) => {
    const db = readDb();
    const list = (db as any).eventQuestions || [];
    const idx = list.findIndex((item: any) => item.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'سوال یافت نشد.' });
    const [removed] = list.splice(idx, 1);
    (db as any).eventQuestions = list;
    (db as any).recycleBin ||= [];
    (db as any).recycleBin.unshift({
      id: crypto.randomUUID(),
      kind: 'event_questions',
      recordId: removed.id,
      label: 'پرسش رویداد',
      title: `${removed.eventTitle || 'رویداد'}: ${String(removed.question || '').slice(0, 60)}`,
      payload: removed,
      deletedAt: new Date().toISOString(),
      actorId: (req as any).user?.id || ''
    });
    writeDb(db);
    addAuditLog('DELETE_EVENT_QUESTION', (req as any).user?.name || 'مدیر رویداد', `حذف پرسش «${String(removed.question || '').slice(0, 60)}»`, req);
    return res.json({ success: true });
  });

  // ─────────────────────────────────────────────
  // 7. INTERNAL ADMIN CHAT (Protected Space)
  // ─────────────────────────────────────────────

  app.post('/api/admin/chat/:id/pin',requireStaff,(req:Request,res:Response)=>{if(typeof req.body.pinned!=='boolean')return res.sendStatus(400);const db=readDb() as any,m=(db.adminChat||[]).find((m:any)=>m.id===req.params.id);if(!m)return res.sendStatus(404);if(req.body.pinned&&(db.adminChat||[]).filter((m:any)=>m.pinnedAt).length>=10&&!m.pinnedAt)return res.status(400).json({error:'حداکثر ده پیام را سنجاق کنید.'});m.pinnedAt=req.body.pinned?new Date().toISOString():null;m.pinnedBy=req.body.pinned?(req as any).user.id:null;writeDb(db);adminPresenceHub?.broadcastChatSync('pin');res.json({success:true})});
  app.get('/api/admin/chat', (req: Request, res: Response) => {
    const db = readDb();
    const chat = (db as any).adminChat || [];
    return res.json(chat); // Last 100 messages chronologically
  });

  app.post('/api/admin/chat', (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const { message, attachmentUrl, attachmentName, attachmentType } = req.body;
      if ((message&& (typeof message!=='string'||message.length>10000))||!message?.trim() && !attachmentUrl) {
        return res.status(400).json({ error: 'متن پیام یا پیوست الزامی است.' });
      }

      if(attachmentUrl){
        if(!localAsset(__dirname,attachmentUrl)||!attachmentUrl.startsWith('/uploads/'))return res.status(400).json({error:'پیوست را ابتدا روی سرور آپلود کنید.'});
        if(fs.statSync(path.join(__dirname,'public',attachmentUrl)).size>50*1024*1024)return res.status(400).json({error:'حداکثر حجم پیوست ۵۰ مگابایت است.'});
        if(attachmentType==='image'&&!/\.(png|jpe?g|webp|gif)$/i.test(attachmentUrl))return res.status(400).json({error:'فرمت تصویر معتبر نیست.'});
      }
      const db = readDb();
      if (!(db as any).adminChat) (db as any).adminChat = [];

      const newMsg = {
        id: `chat-${crypto.randomUUID()}`,
        senderId: actor.id,
        senderName: actor.name || 'همکار بایونوا',
        senderRole: actor.role || 'admin',
        senderAvatar: actor.avatarUrl || '',
        message: (message || '').trim(),
        attachmentUrl: attachmentUrl || null,
        attachmentName: attachmentName || null,
        attachmentType: attachmentType || (attachmentUrl?.startsWith('data:image/') ? 'image' : 'file'),
        timestamp: new Date().toISOString(),
        replyTo:((db as any).adminChat||[]).some((m:any)=>m.id===req.body.replyTo)?req.body.replyTo:null,
        reactions: {}
      };

      (db as any).adminChat.push(newMsg);rememberChatFiles(db);
      writeDb(db);
      adminPresenceHub?.broadcastChatSync('message');
      return res.json({ success: true, message: newMsg });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Clear chat endpoint (retention policy e.g. 15 days or clear all)
  app.delete('/api/admin/chat', requireSuperAdmin, (req: Request, res: Response) => {
    try {
      const { retentionDays, clearAll } = req.query;
      const db = readDb();
      const chat = (db as any).adminChat || [];rememberChatFiles(db);
      const initialCount = chat.length;

      if (clearAll === 'true') {
        (db as any).adminChat = [];
        writeDb(db);
        adminPresenceHub?.broadcastChatSync('clear');
        addAuditLog('CLEAR_ADMIN_CHAT', 'مدیر سیستم', `پاکسازی کامل تاریخچه گفتگوها (${initialCount} پیام)`, req);
        return res.json({ success: true, message: 'تمام پیام‌های چت اداری با موفقیت پاکسازی شد.', clearedCount: initialCount });
      }

      // Default or custom retention threshold (e.g., 15 days)
      const days = Number(retentionDays) || 15;
      const cutoffTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      (db as any).adminChat = chat.filter((m: any) => m.timestamp >= cutoffTime);

      const removedCount = initialCount - (db as any).adminChat.length;
      writeDb(db);
      adminPresenceHub?.broadcastChatSync('clear');
      addAuditLog('PRUNE_ADMIN_CHAT', 'مدیر سیستم', `حذف پیام‌های قدیمی‌تر از ${days} روز (${removedCount} پیام حذف شد)`, req);

      return res.json({
        success: true,
        message: `پیام‌های قدیمی‌تر از ${days} روز با موفقیت پاکسازی شدند (${removedCount} پیام حذف گردید).`,
        clearedCount: removedCount,
        remainingCount: (db as any).adminChat.length
      });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.delete('/api/admin/chat/:id', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const chat = (db as any).adminChat || [];
      rememberChatFiles(db);const target=chat.find((m:any)=>m.id===req.params.id);if(!target)return res.sendStatus(404);if(target.senderId!==(req as any).user.id&&(req as any).user.role!=='superadmin')return res.sendStatus(403);
      (db as any).adminChat = chat.filter((m: any) => m.id !== req.params.id);
      writeDb(db);
      adminPresenceHub?.broadcastChatSync('delete');
      return res.json({ success: true, message: 'پیام حذف شد.' });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.put('/api/admin/chat/:id',(req:Request,res:Response)=>{const db=readDb(),msg=((db as any).adminChat||[]).find((m:any)=>m.id===req.params.id);if(!msg)return res.sendStatus(404);if(msg.senderId!==(req as any).user.id)return res.sendStatus(403);const text=String(req.body.message||'').trim();if(!text||text.length>10000)return res.sendStatus(400);msg.message=text;msg.editedAt=new Date().toISOString();writeDb(db);adminPresenceHub?.broadcastChatSync('edit');res.json({success:true})});
  app.post('/api/admin/chat/:id/react', (req: Request, res: Response) => {
    const {emoji}=req.body;const userId=(req as any).user.id;if(!['👍','❤️','🔬','👏','🚀','✅'].includes(emoji))return res.sendStatus(400);
    if (!emoji || !userId) return res.status(400).json({ error: 'ایموجی و شناسه کاربر الزامی است.' });

    const db = readDb();
    const chat = (db as any).adminChat || [];
    const msg = chat.find((m: any) => m.id === req.params.id);
    if (!msg) return res.status(404).json({ error: 'پیام یافت نشد.' });

    if (!msg.reactions) msg.reactions = {};
    if (!msg.reactions[emoji]) msg.reactions[emoji] = [];

    const existingIdx = msg.reactions[emoji].indexOf(userId);
    if (existingIdx >= 0) {
      msg.reactions[emoji].splice(existingIdx, 1);
      if (msg.reactions[emoji].length === 0) delete msg.reactions[emoji];
    } else {
      msg.reactions[emoji].push(userId);
    }

    writeDb(db);
    adminPresenceHub?.broadcastChatSync('react');
    return res.json({ success: true, reactions: msg.reactions });
  });

  // ─────────────────────────────────────────────
  // 8. ADMIN-TO-USER MESSAGING & SMS INTEGRATION
  // ─────────────────────────────────────────────

  // Persian SMS encoding calculation:
  // UCS-2: single = 70 chars, multi = 67 chars/part
  // GSM-7: single = 160 chars, multi = 153 chars/part
  const calculateSmsDetails = (text: string) => {
    const GSM7_BASIC = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1bÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà|^€{}[]~\\';
    let isUnicode = false;
    for (let i = 0; i < text.length; i++) {
      if (!GSM7_BASIC.includes(text[i])) {
        isUnicode = true;
        break;
      }
    }

    const charCount = text.length;
    let segmentCount = 1;

    if (isUnicode) {
      if (charCount <= 70) segmentCount = 1;
      else segmentCount = Math.ceil(charCount / 67);
    } else {
      if (charCount <= 160) segmentCount = 1;
      else segmentCount = Math.ceil(charCount / 153);
    }

    return {
      isUnicode,
      encoding: isUnicode ? 'UCS-2 (فارسی)' : 'GSM-7 (انگلیسی)',
      charCount,
      segmentCount,
      isWarning: isUnicode && segmentCount > 4,
      costMultiplier: segmentCount
    };
  };

  app.get('/api/admin/messages/history', (req: Request, res: Response) => {
    const db = readDb();
    return res.json((db as any).dispatchedMessages || []);
  });

  app.get('/api/admin/messages/email-status', (req: Request, res: Response) => {
    const db = readDb();
    const effective = resolveEffectiveEmailEnv(db, process.env);
    const cfg = emailTransportConfig(effective);
    return res.json({
      configured: cfg.configured,
      transport: cfg.transport,
      senderEmail: String(effective.EMAIL_FROM || ''),
      smtpHost: String(effective.SMTP_HOST || ''),
      smtpPort: Number(effective.SMTP_PORT || 587),
      recentEmails: (Array.isArray((db as any).sentEmails) ? (db as any).sentEmails : []).slice(-40).reverse(),
    });
  });

  app.post('/api/admin/messages/send-email', async (req: Request, res: Response) => {
    try {
      const {
        recipients,
        subject,
        message,
        sendInApp = true,
        attachCertificatePdf = true,
        courseId,
        offlineResourceUrl,
      } = req.body || {};

      if (!Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({ error: 'حداقل یک مخاطب برای ارسال ایمیل/اعلان انتخاب کنید.' });
      }
      if (!subject || !String(subject).trim() || !message || !String(message).trim()) {
        return res.status(400).json({ error: 'موضوع و متن ایمیل الزامی است.' });
      }

      const db = readDb();
      const effectiveEnv = resolveEffectiveEmailEnv(db, process.env);
      const emailCfg = emailTransportConfig(effectiveEnv);
      if (!emailCfg.configured) {
        return res.status(400).json({
          error: 'درگاه ارسال ایمیل (Gmail SMTP یا API) در بخش تنظیمات سیستم → یکپارچه‌سازی هنوز پیکربندی نشده است.',
        });
      }

      const cleanSubject = String(subject).trim().slice(0, 220);
      const cleanMessage = String(message).trim().slice(0, 8000);
      const senderEmail = String(effectiveEnv.EMAIL_FROM || 'noreply@bionovaac.ir');
      const actorName = (req as any).user?.name || 'مدیر پیام‌رسانی';
      const now = new Date().toISOString();

      (db as any).sentEmails = Array.isArray((db as any).sentEmails) ? (db as any).sentEmails : [];
      (db as any).dispatchedMessages = Array.isArray((db as any).dispatchedMessages) ? (db as any).dispatchedMessages : [];
      db.notifications = Array.isArray(db.notifications) ? db.notifications : [];

      const uploadsDir = path.resolve(__dirname, 'public/uploads');
      const escapeSafe = (s: string) =>
        s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

      let sentCount = 0;
      let failedCount = 0;
      let inAppCount = 0;
      const results: any[] = [];
      const pendingNotifs: any[] = [];
      const pendingEmailLogs: any[] = [];
      const updatedCertIds = new Set<string>();

      for (const rawTarget of recipients.slice(0, 500)) {
        const email = String(rawTarget?.email || '').trim().toLowerCase();
        const name = String(rawTarget?.name || email || 'کاربر گرامی').trim();
        const userId = rawTarget?.userId ? String(rawTarget.userId) : '';
        const certId = rawTarget?.certificateId ? String(rawTarget.certificateId) : '';
        const cert = certId
          ? ((db as any).certificates || []).find((c: any) => c.id === certId)
          : courseId && userId
            ? ((db as any).certificates || []).find((c: any) => c.courseId === courseId && c.userId === userId)
            : null;

        const personalisedText = cleanMessage
          .replaceAll('{name}', name)
          .replaceAll('{email}', email)
          .replaceAll('{certId}', cert ? String(cert.certificateNo || cert.verificationCode) : '')
          .replaceAll('{offlineUrl}', String(offlineResourceUrl || ''));

        const attachments: Array<{ filename: string; path: string; contentType: string }> = [];
        if (attachCertificatePdf && cert?.fileUrl && String(cert.fileUrl).startsWith('/uploads/')) {
          const resolved = path.resolve(__dirname, 'public', '.' + cert.fileUrl);
          if (resolved.startsWith(uploadsDir + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
            attachments.push({ filename: path.basename(resolved), path: resolved, contentType: 'application/pdf' });
          }
        }

        if (sendInApp && userId) {
          pendingNotifs.unshift({
            id: 'notif-' + crypto.randomUUID(),
            userId,
            certificateId: cert?.id,
            courseId: courseId || cert?.courseId,
            title: cleanSubject,
            message: personalisedText.slice(0, 500),
            type: cert ? 'certificate_issued' : 'admin_broadcast',
            link: cert ? '/dashboard?tab=certificates' : '/dashboard',
            read: false,
            createdAt: now,
          });
          inAppCount++;
        }

        if (!email || !validEmail(email)) {
          failedCount++;
          results.push({ email, name, status: 'skipped_invalid_email' });
          continue;
        }

        const htmlBody = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:620px;margin:16px auto;background:#091124;color:#f8fafc;border:1px solid #d4af37;border-radius:14px;overflow:hidden;"><div style="padding:18px 22px;background:#12284a;border-bottom:1px solid rgba(212,175,55,0.4);"><div style="font-size:11px;color:#d4af37;letter-spacing:1.5px;">BIONOVA NOTIFICATION CENTER</div><h2 style="margin:4px 0 0;font-size:18px;">${escapeSafe(cleanSubject)}</h2></div><div style="padding:22px;background:#ffffff;color:#0f172a;line-height:1.85;font-size:14px;">${personalisedText.split('\n').map((l: string) => (l.trim() ? `<p style="margin:0 0 8px;">${escapeSafe(l)}</p>` : '<div style="height:6px;"></div>')).join('')}</div><div style="padding:12px 22px;background:#091124;color:#94a3b8;font-size:12px;text-align:center;">${escapeSafe(senderEmail)}</div></div>`;

        try {
          await sendCustomEmail(
            {
              to: email,
              subject: cleanSubject,
              text: personalisedText,
              html: htmlBody,
              attachments: attachments.length ? attachments : undefined,
            },
            effectiveEnv
          );
          sentCount++;
          if (cert?.id) updatedCertIds.add(cert.id);
          pendingEmailLogs.push({
            id: crypto.randomUUID(),
            from: senderEmail,
            to: email,
            subject: cleanSubject,
            preview: personalisedText.slice(0, 140),
            sentBy: actorName,
            status: 'sent',
            kind: cert ? 'certificate_ready' : 'messaging_center',
            hasAttachment: attachments.length > 0,
            sentAt: now,
          });
          results.push({ email, name, status: 'sent', attachedPdf: attachments.length > 0 });
        } catch (sendErr: any) {
          failedCount++;
          pendingEmailLogs.push({
            id: crypto.randomUUID(),
            from: senderEmail,
            to: email,
            subject: cleanSubject,
            preview: personalisedText.slice(0, 140),
            sentBy: actorName,
            status: 'failed',
            error: String(sendErr?.message || 'email failed'),
            sentAt: now,
          });
          results.push({ email, name, status: 'failed', error: String(sendErr?.message || 'ارسال ناموفق') });
        }
      }

      // Re-read fresh DB after async network dispatch so concurrent mutations are preserved
      const latestDb = readDb();
      latestDb.notifications = Array.isArray(latestDb.notifications) ? latestDb.notifications : [];
      (latestDb as any).sentEmails = Array.isArray((latestDb as any).sentEmails) ? (latestDb as any).sentEmails : [];
      (latestDb as any).dispatchedMessages = Array.isArray((latestDb as any).dispatchedMessages) ? (latestDb as any).dispatchedMessages : [];
      for (const n of pendingNotifs) latestDb.notifications.unshift(n);
      for (const eLog of pendingEmailLogs) (latestDb as any).sentEmails.push(eLog);
      for (const c of ((latestDb as any).certificates || [])) {
        if (updatedCertIds.has(c.id)) {
          c.emailSent = true;
          c.emailSentAt = now;
          c.emailError = undefined;
        }
      }

      if ((latestDb as any).sentEmails.length > 250) {
        (latestDb as any).sentEmails = (latestDb as any).sentEmails.slice(-250);
      }

      (latestDb as any).dispatchedMessages.unshift({
        id: crypto.randomUUID(),
        content: `${cleanSubject}: ${cleanMessage.slice(0, 140)}`,
        recipientName: `${recipients.length} مخاطب (${sentCount} ایمیل موفق)`,
        channel: emailCfg.transport === 'smtp' ? 'email_smtp_gmail' : 'email_api',
        status: sentCount > 0 ? 'sent' : 'failed',
        deliveredCount: sentCount,
        createdAt: now,
      });

      writeDb(latestDb);
      addAuditLog('MESSAGING_CENTER_EMAIL', actorName, `ارسال ${sentCount} ایمیل موفق (خطا: ${failedCount} · اعلان: ${inAppCount}) — ${cleanSubject}`, req);

      return res.json({
        success: true,
        sentCount,
        failedCount,
        inAppCount,
        transport: emailCfg.transport,
        results,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'ارسال ایمیل از مرکز پیام‌رسانی ناموفق بود.' });
    }
  });


  // ─────────────────────────────────────────────
  // 9. EVENT CAPACITY, WAITLIST & ARCHIVING
  // ─────────────────────────────────────────────

  app.get('/api/events/:id/availability', (req: Request, res: Response) => {
    const db = readDb();
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

    const totalCapacity = Number(course.capacity) || Number(course.physicalCapacity || 0) + Number(course.onlineCapacity || 0) || 50;
    const activeBookings = db.orders.filter(
      o => o.serviceId === course.id && (o.status === 'تأیید و پرداخت شد' || o.status === 'در انتظار تأیید رسید' || o.status === 'در حال بررسی')
    ).length;

    const remainingSeats = Math.max(0, totalCapacity - activeBookings);
    const isFull = remainingSeats === 0;
    const waitlistCount = Array.isArray(course.waitlist) ? course.waitlist.length : 0;

    const isClosedStatus = Boolean(course.cancelled) || ['archived', 'completed', 'cancelled', 'بسته', 'تکمیل ظرفیت'].includes(String(course.status || ''));
    return res.json({
      capacity: totalCapacity,
      activeBookings,
      remainingSeats,
      isFull,
      cancelled: Boolean(course.cancelled),
      registrationOpen: !isFull && !isClosedStatus,
      waitlistCount,
      status: course.status || 'upcoming'
    });
  });

  app.post('/api/events/:id/waitlist', (req: Request, res: Response) => {
    try {
      const actor = (req as any).user;
      if (!actor) return res.status(401).json({ error: 'احراز هویت الزامی است.' });
      const resolvedName = String(actor.name || req.body?.userName || '').trim();
      const resolvedPhone = String(actor.phone || req.body?.userPhone || '').trim();
      const resolvedEmail = String(actor.email || req.body?.userEmail || '').trim();
      if (!resolvedName || (!resolvedPhone && !resolvedEmail)) {
        return res.status(400).json({ error: 'نام و شماره تماس یا ایمیل الزامی است.' });
      }

      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      if (!course.waitlist) course.waitlist = [];

      const entry = {
        id: `wl-${Date.now()}`,
        userId: actor.id,
        userName: resolvedName,
        userPhone: resolvedPhone,
        userEmail: resolvedEmail,
        requestedAt: new Date().toISOString()
      };

      course.waitlist.push(entry);
      writeDb(db);
      addAuditLog('JOIN_WAITLIST', entry.userName, `ثبت‌نام در لیست انتظار «${course.title}»`, req);

      return res.json({ success: true, message: 'شما با موفقیت در لیست انتظار قرار گرفتید. به محض باز شدن ظرفیت اطلاع داده خواهد شد.', entry });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.get('/api/admin/events/:id/waitlist', (req: Request, res: Response) => {
    const db = readDb();
    const course = db.courses.find((c: any) => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });
    return res.json({
      eventId: course.id,
      eventTitle: course.title,
      items: Array.isArray(course.waitlist) ? course.waitlist : []
    });
  });

  app.delete('/api/admin/events/:id/waitlist/:entryId', (req: Request, res: Response) => {
    const db = readDb();
    const course = db.courses.find((c: any) => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });
    const before = Array.isArray(course.waitlist) ? course.waitlist.length : 0;
    course.waitlist = (course.waitlist || []).filter((w: any) => w.id !== req.params.entryId);
    if (course.waitlist.length === before) return res.status(404).json({ error: 'ردیف لیست انتظار یافت نشد.' });
    writeDb(db);
    addAuditLog('REMOVE_WAITLIST_ENTRY', (req as any).user?.name || 'مدیر رویداد', `حذف از لیست انتظار «${course.title}»`, req);
    return res.json({ success: true, items: course.waitlist });
  });

  app.post('/api/admin/events/:id/waitlist/notify', (req: Request, res: Response) => {
    const db = readDb();
    const course = db.courses.find((c: any) => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });
    const list = Array.isArray(course.waitlist) ? course.waitlist : [];
    const customMsg = String(req.body?.message || '').trim().slice(0, 600) || `ظرفیت جدید برای «${course.title}» باز شد. همین حالا می‌توانید ثبت‌نام خود را تکمیل کنید.`;
    const now = new Date().toISOString();
    let notifiedUsers = 0;
    for (const entry of list) {
      entry.notifiedAt = now;
      if (entry.userId && entry.userId !== 'guest') {
        db.notifications.unshift({
          id: 'notif-' + crypto.randomUUID(),
          userId: entry.userId,
          title: `باز شدن ظرفیت رویداد: ${course.title}`,
          message: customMsg,
          type: 'event_waitlist',
          link: `/checkout/${course.id}`,
          read: false,
          createdAt: now
        });
        notifiedUsers += 1;
      }
    }
    writeDb(db);
    addAuditLog('NOTIFY_WAITLIST', (req as any).user?.name || 'مدیر رویداد', `اطلاع‌رسانی به ${list.length} نفر در لیست انتظار «${course.title}»`, req);
    return res.json({ success: true, totalEntries: list.length, notifiedUsers, items: list });
  });

  app.patch('/api/admin/events/:id/lifecycle', (req: Request, res: Response) => {
    try {
      const { status, isArchived, capacity } = req.body;
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      if (status) course.status = status;
      if (isArchived !== undefined) course.isArchived = isArchived;
      if (capacity !== undefined) course.capacity = Number(capacity);

      writeDb(db);
      addAuditLog('UPDATE_EVENT_LIFECYCLE', 'مدیریت رویدادها', `تغییر وضعیت «${course.title}» به ${status || course.status}`, req);

      return res.json({ success: true, course });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // Event Recordings (Telegram, Google Drive, etc.)
  app.post('/api/admin/events/:id/recordings', (req: Request, res: Response) => {
    try {
      const { title, platform, url, accessRequired, notes } = req.body;
      const cleanUrl = typeof url === 'string' ? url.trim() : '';
      if (!title || !cleanUrl) return res.status(400).json({ error: 'عنوان و لینک ضبط الزامی است.' });
      if(!isLocalOrExternalAsset(__dirname,cleanUrl))return res.status(400).json({error:'لینک ضبط باید فایل سرور یا نشانی امن HTTPS معتبر (آپارات، گوگل درایو، یوتیوب و...) باشد.'});

      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      if (!course.recordings) course.recordings = [];
      let detectedPlatform = typeof platform === 'string' && platform.trim() ? platform.trim() : 'server';
      if (isSafeExternalHttpsUrl(cleanUrl)) {
        const lower = cleanUrl.toLowerCase();
        detectedPlatform = lower.includes('aparat.com') ? 'aparat' : (lower.includes('youtube.com') || lower.includes('youtu.be')) ? 'youtube' : lower.includes('vimeo.com') ? 'vimeo' : lower.includes('drive.google.com') ? 'drive' : (detectedPlatform === 'server' ? 'external' : detectedPlatform);
      }

      const newRec = {
        id: `rec-${Date.now()}`,
        title: title.trim(),
        platform: detectedPlatform,
        url: cleanUrl,
        accessRequired: accessRequired || 'attended',
        notes: notes || ''
      };

      course.recordings.push(newRec);
      writeDb(db);
      addAuditLog('ADD_RECORDING_LINK', 'مدیریت رویدادها', `افزودن لینک ضبط «${newRec.title}» به ${course.title}`, req);

      return res.json({ success: true, recording: newRec, recordings: course.recordings });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.delete('/api/admin/events/:id/recordings/:recId', (req: Request, res: Response) => {
    const db = readDb();
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course || !course.recordings) return res.status(404).json({ error: 'رویداد یا ضبط یافت نشد.' });

    course.recordings = course.recordings.filter((r: any) => r.id !== req.params.recId);
    writeDb(db);
    return res.json({ success: true, recordings: course.recordings });
  });

  // Archive Gallery (Photos & Video Highlights)
  app.post('/api/admin/events/:id/gallery', (req: Request, res: Response) => {
    try {
      const { type, url, caption } = req.body;
      const cleanUrl = String(url || '').trim();
      if (!cleanUrl || !isLocalOrExternalAsset(__dirname, cleanUrl)) {
        return res.status(400).json({ error: 'آدرس رسانه باید فایل بارگذاری‌شده یا نشانی معتبر HTTPS باشد.' });
      }

      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      if (!course.archiveGallery) course.archiveGallery = [];

      const item = {
        id: `gal-${Date.now()}`,
        type: type || 'photo',
        url: cleanUrl,
        caption: caption ? String(caption).trim() : ''
      };

      course.archiveGallery.push(item);
      writeDb(db);
      return res.json({ success: true, item, gallery: course.archiveGallery });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  app.delete('/api/admin/events/:id/gallery/:mediaId', (req: Request, res: Response) => {
    const db = readDb();
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course || !course.archiveGallery) return res.status(404).json({ error: 'یافت نشد.' });

    course.archiveGallery = course.archiveGallery.filter((g: any) => g.id !== req.params.mediaId);
    writeDb(db);
    return res.json({ success: true, gallery: course.archiveGallery });
  });

  // Verify participant archive access
  app.get('/api/events/:id/archive-access', (req: Request, res: Response) => {
    const user = getAuthUser(req);
    if (!user) {
      return res.status(401).json({ allowed: false, error: 'برای دسترسی به آرشیو رویداد، ابتدا وارد حساب کاربری خود شوید.' });
    }

    if (user.isStaff || user.role === 'admin' || user.role === 'superadmin') {
      return res.json({ allowed: true, role: user.role });
    }

    const db = readDb();
    const eventId = req.params.id;

    // Check attendance record or approved order
    const hasAttended = ((db as any).attendance || []).some(
      (a: any) => a.eventId === eventId && a.userId === user.id && a.status === 'present'
    );

    const hasApprovedOrder = db.orders.some(
      o => o.serviceId === eventId && o.userId === user.id && o.status === 'تأیید و پرداخت شد'
    );

    if (hasAttended || hasApprovedOrder) {
      return res.json({ allowed: true, attended: hasAttended, approved: hasApprovedOrder });
    }

    return res.status(403).json({
      allowed: false,
      error: 'دسترسی به محتوای اختصاصی، ضبط جلسات و مستندات این رویداد تنها برای شرکت‌کنندگان مجاز مقدور می‌باشد.'
    });
  });

  // Delete Event or Archived Course from database completely
  app.delete('/api/admin/courses/:id', (req: Request, res: Response) => {
    try {
      const db = readDb();
      const course = db.courses.find(c => c.id === req.params.id);
      if (!course) return res.status(404).json({ error: 'رویداد یافت نشد.' });

      db.courses = db.courses.filter(c => c.id !== req.params.id);
      writeDb(db);
      addAuditLog('DELETE_COURSE_OR_ARCHIVE', 'مدیر رویدادها', `حذف کامل رویداد یا آرشیو «${course.title}» از پایگاه داده`, req);
      return res.json({ success: true, message: 'رویداد با موفقیت از پایگاه داده حذف گردید.', courses: db.courses });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // 10. USER PROFILE PHOTO UPLOAD
  // ─────────────────────────────────────────────

  app.post('/api/user/profile-photo', (req: Request, res: Response) => {
    try {
      const user = getAuthUser(req);
      if (!user) return res.status(401).json({ error: 'احراز هویت الزامی است.' });

      const { photoDataUrl } = req.body;
      if (!photoDataUrl || typeof photoDataUrl !== 'string') {
        return res.status(400).json({ error: 'تصویر ارسالی نامعتبر است.' });
      }

      // Check format and size
      if (!photoDataUrl.startsWith('data:image/')) {
        return res.status(400).json({ error: 'فقط بارگذاری فرمت‌های تصویری مجاز است.' });
      }

      // Strict byte size check (maximum 1MB)
      if (photoDataUrl.length > 1 * 1024 * 1024 * 1.37) {
        return res.status(400).json({ error: 'حجم تصویر پروفایل باید حداکثر ۱ مگابایت باشد.' });
      }

      const db = readDb();
      const targetUser = db.users.find(u => u.id === user.id);
      if (targetUser) {
        const mime=photoDataUrl.match(/^data:image\/(png|jpeg|webp);/)?.[1]; if(!mime)return res.status(400).json({error:'تصویر PNG، JPEG یا WebP لازم است.'});
        targetUser.avatarUrl = dataUrlUpload(__dirname, 'profile.'+(mime==='jpeg'?'jpg':mime),photoDataUrl).url;
        writeDb(db);
        addAuditLog('UPDATE_PROFILE_PHOTO', targetUser.name, 'به‌روزرسانی تصویر پروفایل کاربری', req);
        const { passwordHash: _, ...safeUser } = targetUser;
        return res.json({ success: true, user: safeUser });
      }

      return res.status(404).json({ error: 'کاربر یافت نشد.' });
    } catch (err: any) {
      console.error('Request failed:',err?.code||'internal');return res.status(500).json({error:'انجام درخواست ناموفق بود؛ دوباره تلاش کنید.'});
    }
  });

  // ─────────────────────────────────────────────
  // CLOUDFLARE & SECURITY DEPLOYMENT TOOLS
  // ─────────────────────────────────────────────

  // Export full SQL migration script matching current database
  app.get('/api/admin/security/export-sql', (req: Request, res: Response) => {
    const db = readDb();
    let sql = `-- Bionova Production Database SQL Migration & Data Export\n`;
    sql += `-- Generated: ${new Date().toISOString()}\n`;
    sql += `-- SQLite migration\n\n`;

    sql += fs.readFileSync(path.resolve(__dirname, 'backend', 'schema.sql'), 'utf-8');
    sql += `\n\n-- SEED DATA FROM LIVE SYSTEM --\n`;

    const sqlStr = (value: unknown) => `'${String(value ?? '').replace(/'/g, "''")}'`;
    // Add insert statements for courses, news, podcasts, discounts
    db.courses.forEach(c => {
      sql += `INSERT OR REPLACE INTO courses (id, title, description, level, format, duration, price_amount, status) VALUES (${sqlStr(c.id)}, ${sqlStr(c.title)}, ${sqlStr(c.description)}, ${sqlStr(c.level)}, ${sqlStr(c.format)}, ${sqlStr(c.duration)}, ${Number(c.priceAmount) || 0}, 'published');\n`;
    });

    db.discountCodes.forEach(d => {
      sql += `INSERT OR REPLACE INTO discount_codes (id, code, percent, expires_at, is_active) VALUES (${sqlStr(d.id)}, ${sqlStr(d.code)}, ${Number(d.percent) || 0}, ${sqlStr(d.expiresAt)}, ${d.isActive ? 1 : 0});\n`;
    });

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bionova_dump.sql"');
    return res.send(sql);
  });

  const isPrivateResolvedIp = (ip: string): boolean => {
    const clean = ip.toLowerCase();
    if (clean.startsWith('::ffff:')) return isPrivateResolvedIp(clean.slice(7));
    if (isIP(clean) === 4) {
      const [a, b] = clean.split('.').map(n => Number.parseInt(n, 10));
      return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
    }
    if (isIP(clean) === 6) {
      return clean === '::1' || clean === '::' || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:');
    }
    return true;
  };

  const collectReferencedUploads = (db: any) => {
    const referenced = new Set<string>();
    const scanValue = (val: any) => {
      if (!val) return;
      if (typeof val === 'string') {
        if (val.startsWith('/uploads/')) referenced.add(path.basename(val.split('?')[0]));
        return;
      }
      if (Array.isArray(val)) {
        val.forEach(scanValue);
        return;
      }
      if (typeof val === 'object') {
        for (const v of Object.values(val)) scanValue(v);
      }
    };
    scanValue(db);
    try {
      for (const row of questionStore.db.prepare('SELECT payload FROM questions').all() as any[]) {
        scanValue(JSON.parse(row.payload));
      }
    } catch {}
    return referenced;
  };

  app.get('/api/admin/security/storage',(_req:Request,res:Response)=>{
    const db = readDb();
    const folder = path.join(__dirname, 'public/uploads');
    const referenced = collectReferencedUploads(db);
    const entries = fs.existsSync(folder)
      ? fs.readdirSync(folder).filter(f => !f.endsWith('.tmp')).map(name => {
          const full = path.join(folder, name);
          const stat = fs.statSync(full);
          return stat.isFile() ? { name, url: `/uploads/${name}`, bytes: stat.size, mtimeMs: stat.mtimeMs, modifiedAt: stat.mtime.toISOString(), orphan: !referenced.has(name) } : null;
        }).filter(Boolean) as any[]
      : [];

    const orphanFiles = entries.filter(f => f.orphan && Date.now() - f.mtimeMs > 3600_000);
    const backups = fullBackups.list();
    const backupsBytes = backups.reduce((n: number, b: any) => n + (Number(b.bytes) || 0), 0);
    const dbJsonBytes = fs.existsSync(DB_FILE) ? fs.statSync(DB_FILE).size : 0;
    const sqlitePath = path.join(__dirname, 'data', 'questions.sqlite');
    const sqliteBytes = fs.existsSync(sqlitePath) ? fs.statSync(sqlitePath).size : 0;

    let externalLinksCount = 0;
    let localMediaCount = 0;
    const countLink = (u?: string) => {
      if (!u) return;
      if (isSafeExternalHttpsUrl(u)) externalLinksCount++;
      else if (u.startsWith('/uploads/') || u.startsWith('/assets/')) localMediaCount++;
    };
    for (const c of db.courses || []) {
      for (const sf of c.sessionFiles || []) countLink(sf.fileUrl);
      for (const rec of c.recordings || []) countLink(rec.url);
    }
    for (const p of db.educationalProducts || []) { countLink(p.fileUrl); countLink(p.sampleUrl); }
    for (const pod of db.podcasts || []) countLink(pod.audioUrl);
    for (const n of db.notes || []) countLink(n.fileUrl);

    const totalResources = externalLinksCount + localMediaCount;
    const externalRatio = totalResources > 0 ? Math.round((externalLinksCount / totalResources) * 100) : 100;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      activeUsers: db.users.filter((u:any)=>!u.disabled&&(!u.isDemo||demoMode)).length,
      uploadCount: entries.length,
      uploadBytes: entries.reduce((n, f) => n + f.bytes, 0),
      orphanCount: orphanFiles.length,
      orphanBytes: orphanFiles.reduce((n, f) => n + f.bytes, 0),
      orphanFiles: orphanFiles.slice(0, 50),
      backups,
      backupsBytes,
      dbJsonBytes,
      sqliteBytes,
      externalLinksCount,
      localMediaCount,
      externalRatio,
      lastError: fullBackups.lastError,
      busy: fullBackups.busy
    });
  });

  app.post('/api/admin/security/storage/link-health', rateLimiter('storage-link-health', 10, 5 * 60 * 1000), async (req: Request, res: Response) => {
    const db = readDb();
    const candidates: Array<{ source: string; title: string; url: string }> = [];
    const pushIfExternal = (source: string, title: string, url?: string) => {
      if (typeof url === 'string' && isSafeExternalHttpsUrl(url)) {
        candidates.push({ source, title: String(title || 'بدون عنوان').slice(0, 120), url: url.trim() });
      }
    };
    for (const c of db.courses || []) {
      if (c.onlineAccessUrl) pushIfExternal('کلاس آنلاین دوره', c.title, c.onlineAccessUrl);
      for (const sf of c.sessionFiles || []) pushIfExternal(`جزوه دوره: ${c.title}`, sf.title || sf.fileName || 'فایل جلسه', sf.fileUrl);
      for (const rec of c.recordings || []) pushIfExternal(`ضبط جلسه: ${c.title}`, rec.title || 'ویدیو', rec.url);
    }
    for (const p of db.educationalProducts || []) {
      pushIfExternal('فروشگاه آموزشی', p.title, p.fileUrl);
      if (p.sampleUrl) pushIfExternal('نمونه رایگان فروشگاه', p.title, p.sampleUrl);
    }
    for (const pod of db.podcasts || []) pushIfExternal('پادکست', pod.title, pod.audioUrl);
    for (const n of db.notes || []) pushIfExternal('نوا‌نوت', n.title, n.fileUrl);

    const unique = Array.from(new Map(candidates.map(item => [item.url, item])).values()).slice(0, 35);
    const results: any[] = [];
    for (const item of unique) {
      const started = Date.now();
      try {
        const parsed = new URL(item.url);
        if (!isPublicHost(parsed.hostname)) {
          results.push({ ...item, host: parsed.hostname, ok: false, status: 400, latencyMs: 0, message: 'دامنه غیرمجاز یا محلی' });
          continue;
        }
        const resolved = await dns.lookup(parsed.hostname, { all: true }).catch(() => []);
        if (!resolved.length || resolved.some(r => isPrivateResolvedIp(r.address))) {
          results.push({ ...item, host: parsed.hostname, ok: false, status: 403, latencyMs: Date.now() - started, message: 'نشانی DNS به محدوده خصوصی اشاره دارد' });
          continue;
        }
        let resp = await fetch(item.url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5500) });
        if (resp.status === 405 || resp.status === 501) {
          resp = await fetch(item.url, { method: 'GET', headers: { Range: 'bytes=0-0' }, redirect: 'manual', signal: AbortSignal.timeout(5500) });
        }
        const ok = (resp.status >= 200 && resp.status < 400);
        results.push({
          ...item,
          host: parsed.hostname,
          ok,
          status: resp.status,
          latencyMs: Date.now() - started,
          message: ok ? (resp.status >= 300 ? 'در دسترس (ریدایرکت)' : 'در دسترس و سالم') : `خطای HTTP ${resp.status}`,
        });
      } catch {
        results.push({ ...item, host: '-', ok: false, status: 0, latencyMs: Date.now() - started, message: 'عدم پاسخ یا خطای شبکه' });
      }
    }
    addAuditLog('STORAGE_LINK_HEALTH_CHECK', (req as any).user?.name || 'مدیر کل', `بررسی سلامت ${results.length} لینک خارجی`, req);
    return res.json({ checkedCount: results.length, healthyCount: results.filter(r => r.ok).length, results });
  });

  app.post('/api/admin/security/storage/cleanup', (req: Request, res: Response) => {
    const action = String(req.body?.action || 'orphans');
    const db = readDb();
    if (action === 'old_backups') {
      const backupsDir = path.resolve(fullBackups.directory);
      const backups = fullBackups.list();
      let removedCount = 0, freedBytes = 0;
      for (const b of backups.slice(5)) {
        const target = path.resolve(backupsDir, path.basename(String(b.name || '')));
        if (target.startsWith(backupsDir + path.sep) && fs.existsSync(target) && fs.statSync(target).isFile()) {
          freedBytes += fs.statSync(target).size;
          fs.unlinkSync(target);
          removedCount++;
        }
      }
      addAuditLog('STORAGE_BACKUP_CLEANUP', (req as any).user?.name || 'مدیر کل', `پاکسازی ${removedCount} نسخه پشتیبان قدیمی`, req);
      return res.json({ success: true, removedCount, freedBytes });
    }

    const uploadsDir = path.resolve(__dirname, 'public/uploads');
    const referenced = collectReferencedUploads(db);
    let removedCount = 0, freedBytes = 0;
    if (fs.existsSync(uploadsDir)) {
      for (const name of fs.readdirSync(uploadsDir)) {
        if (name.endsWith('.tmp') || referenced.has(name)) continue;
        const target = path.resolve(uploadsDir, name);
        if (!target.startsWith(uploadsDir + path.sep)) continue;
        const stat = fs.statSync(target);
        if (stat.isFile() && Date.now() - stat.mtimeMs > 3600_000) {
          freedBytes += stat.size;
          fs.unlinkSync(target);
          removedCount++;
        }
      }
    }
    addAuditLog('STORAGE_ORPHAN_CLEANUP', (req as any).user?.name || 'مدیر کل', `حذف ${removedCount} فایل یتیم بدون ارجاع`, req);
    return res.json({ success: true, removedCount, freedBytes });
  });
  app.post('/api/admin/security/backup/full',async(_req:Request,res:Response)=>{
    try{const backup=await fullBackups.create();res.setHeader('Cache-Control', 'no-store');res.download(backup.path,backup.name)}catch(e:any){res.status(500).json({error:e.message})}
  });
  // JSON Database Snapshot Backup (sessions stripped to prevent replay)
  app.get('/api/admin/security/backup', (req: Request, res: Response) => {
    const db = readDb();
    db.sessions = [];
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="bionova_backup_${Date.now()}.json"`);
    return res.send(JSON.stringify({ ...db, questions: questionStore.all(true), questionBank: questionStore.export() }, null, 2));
  });

  // Cloudflare Security Headers Generator
  app.get('/api/admin/security/headers-config', (req: Request, res: Response) => {
    const domain = req.query.domain as string || 'bionovaac.ir';
    const config = {
      domain,
      cloudflarePageRules: [
        {
          target: `*${domain}/*`,
          settings: {
            AlwaysUseHTTPS: 'On',
            AutomaticHTTPSRewrites: 'On',
            SecurityLevel: 'Medium',
            BrowserIntegrityCheck: 'On'
          }
        },
        {
          target: `${domain}/api/*`,
          settings: {
            SecurityLevel: 'High',
            WAF: 'On',
            DisablePerformance: false
          }
        },
        {
          target: `${domain}/admin/*`,
          settings: {
            SecurityLevel: 'Under Attack (when needed) / I am Under Attack Mode toggle',
            WAF: 'Strict',
            CustomRule: 'Cloudflare Zero Trust Access or IP Allowlist'
          }
        }
      ],
      recommendedHeaders: {
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://fonts.googleapis.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https:;"
      },
      nginxSnippet: `server {
    server_name ${domain} www.${domain};

    # Cloudflare Real IP Passthrough
    set_real_ip_from 173.245.48.0/20;
    set_real_ip_from 103.21.244.0/22;
    set_real_ip_from 103.22.200.0/22;
    set_real_ip_from 103.31.4.0/22;
    set_real_ip_from 141.101.64.0/18;
    set_real_ip_from 108.162.192.0/18;
    set_real_ip_from 190.93.240.0/20;
    set_real_ip_from 188.114.96.0/20;
    set_real_ip_from 197.234.240.0/22;
    set_real_ip_from 198.41.128.0/17;
    set_real_ip_from 162.158.0.0/15;
    set_real_ip_from 104.16.0.0/13;
    set_real_ip_from 104.24.0.0/14;
    set_real_ip_from 172.64.0.0/13;
    set_real_ip_from 131.0.72.0/22;
    real_ip_header CF-Connecting-IP;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}`
    };

    return res.json(config);
  });

  // ─────────────────────────────────────────────
  // DIRECT PROJECT ZIP ARCHIVE DOWNLOAD
  // ─────────────────────────────────────────────
  app.get(['/api/download-zip', '/bionova-website.zip', '/download/bionova-website.zip'], (req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'public', 'bionova-website.zip');
    if (fs.existsSync(zipPath)) {
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="bionova-website.zip"');
      return res.sendFile(zipPath);
    }
    return res.status(404).json({ error: 'Zip file not found' });
  });

  const httpServer = http.createServer(app);
  // Concurrency & anti-Slowloris socket hardening
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  httpServer.requestTimeout = 30_000;
  httpServer.maxRequestsPerSocket = 1000;
  // Register HTTP + WS presence endpoints BEFORE the /api 404 catch-all
  adminPresenceHub = registerAdminPresence({
    app,
    httpServer,
    getAuthUser,
    resolveUserFromToken,
    requireStaff,
    tokenFrom,
  });

  app.use('/api', (req: Request, res: Response) => res.status(404).json({ error: 'مسیر API پیدا نشد.', requestId: (req as any).requestId }));
  app.use((error: any, req: Request, res: Response, _next: NextFunction) => {
    const reqId = (req as any).requestId || generateRequestId('REQ');
    systemLogger.log({
      requestId: reqId,
      level: 'error',
      category: 'api_error',
      event: 'UNHANDLED_EXPRESS_ERROR',
      message: error?.message || 'Unhandled server error',
      userId: (req as any).user?.id || null,
      userEmail: (req as any).user?.email || null,
      userName: (req as any).user?.name || null,
      userRole: (req as any).user?.role || null,
      ip: requestIp(req),
      method: req.method,
      route: req.path,
      status: error?.status || 500,
    });
    console.error(`[${reqId}]`, error.message);
    return res.status(error.status || 500).json({
      error: error.status === 413 ? 'حجم فایل بیش از حد مجاز است.' : 'عملیات انجام نشد؛ دوباره تلاش کنید.',
      requestId: reqId,
    });
  });

  // ─────────────────────────────────────────────
  // VITE / SPA MIDDLEWARE
  // ─────────────────────────────────────────────

  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.resolve(distPath, 'index.html'));

  if (process.env.NODE_ENV === 'production' && hasDist) {
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        const normalized = filePath.replace(/\\/g, '/');
        if (normalized.includes('/dist/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (normalized.endsWith('/index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
    }));
    app.get('*', (req: Request, res: Response) => {
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/uploads/') ||
        /\.[a-z0-9]{2,6}$/i.test(req.path)
      ) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const bindHost = process.env.APP_BIND_HOST || '127.0.0.1';
  httpServer.listen(PORT, bindHost, () => {
    console.log(`Bionova Enterprise Server running at http://${bindHost}:${PORT}`);
  });
  notificationSmsWorker=createNotificationSmsWorker({readDb,writeDb});
  notificationSmsWorker.start();
  certificateRetentionWorker = createCertificateRetentionWorker({
    rootDir: __dirname,
    readDb,
    writeDb,
    addAuditLog: (action, actor, details) => addAuditLog(action, actor, details),
  });
  certificateRetentionWorker.start();
  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; closing Bionova server gracefully...`);
    notificationSmsWorker?.stop();
    certificateRetentionWorker?.stop();
    adminPresenceHub?.close();
    httpServer.close(() => {
      try { questionStore.close(); } catch {}
      process.exit(0);
    });
    setTimeout(() => {
      try { questionStore.close(); } catch {}
      process.exit(1);
    }, 25000).unref();
  };
  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
  httpServer.once('close', () => {
    notificationSmsWorker?.stop();
    certificateRetentionWorker?.stop();
  });
}

startServer().catch(err => {
  console.error('Failed to start Bionova server:', err);
  process.exit(1);
});
