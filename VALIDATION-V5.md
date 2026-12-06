# Academy follow-up — 2026-11-14

Latest validation: TypeScript PASS, Vite build PASS, 84 automated tests PASS. Real-server smoke PASS, including actual question creation, collection receipt/approval, scoped access, study goal/notebook, timed attempt, saved answer and graded result in study metrics. Desktop/mobile browser QA for the new home, study hub and exam builder PASS. Private account UI was not signed into; authenticated behavior was verified by isolated API tests. Previous runtime and private configuration preserved in the pre-academy backup. See ACADEMY-GUIDE-FA.md for exact behavior and limitations. Local image built from the cached prior Node/dependency image due a temporary Docker Hub timeout; lint/build also passed inside the Linux image.

# V5 validation — 2026-11-14

Base: production-ready v4. Synced ChatGPT project references were not modified.

- `npm run lint` — PASS (TypeScript, no errors).
- `npm run build` — PASS (Vite production build).
- `npm test` — PASS, 78 tests, 0 failures, 0 skipped. Repeated after the hero follow-up.
- `node --import tsx scripts/smoke-v5.mts` — PASS with disposable encrypted core, disposable SQLite and real HTTP server. Covers server startup, disk monitoring, command center, 10-session configuration, token/session identity binding, CSV/reporting, research summary/body edits, purchase scope snapshot, public PDF sample/private product separation, correct server price, financial approval and download, and readonly enforcement.
- Browser inspection — live home and login; local login with numeric captcha and recovery page visibly rendered. No live-site mutations.
- New tests cover exact topic/exam/year intersection, no-grant fail-closed behavior, activation and expiry, QR entropy/hash-at-rest/rotation/static replacement/closure, duplicate and concurrent requests, forged participant identity, cancellation and inactive accounts, final 8/10 vs 7/10 certificate policy, excused and cancelled sessions, isolated corrections, negative marking, captcha replay, five-attempt lockout, reset replay/session revocation, email password/code binding and verification replay.
- One prior test asserted that product prices and sales were intentionally retired. It was updated for the user's requested digital sales behavior and now checks that private file paths remain hidden, missing receipts are rejected, and client amounts cannot override the product price.

Docker follow-up: Linux image build and launch in Docker Desktop PASS; local container healthy. V4 local runtime imported with source unchanged, V5 key retained, WAL-consistent SQLite backup, uploads copied, sessions invalidated and previous V5 runtime/env preserved. Desktop/mobile browser verification of the bounded SVG hero completed; complete star, ten nodes and no particle overlay. Public content confirmed after import. See V4-DATA-IMPORT.json and PREVIEW-HERO-V5.jpg.

Not verified: production email/SMS delivery (real provider credentials and email contract pending); physical-camera QR scan; large-scale load tests. SMTP/API delivery is implemented but requires provider configuration. No production data migration, production purge, payment, email or SMS was executed.

Architecture: core remains the existing encrypted JSON store; new attendance/exam tables use existing questions.sqlite. Single Node process required. Attendance check-in is synchronous and transactionally unique; it rechecks the current booking before insertion. All migrations are additive. Legacy attendance is retained separately rather than guessing event-session assignments.

Logo follow-up (2026-11-14): fixed missing horizontal/vertical SVG edges by using a user-space gradient spanning the full mark. TypeScript and production build PASS; local Docker image rebuilt and browser screenshot confirms all connections. No recycle purge was executed.

Current hero (2026-11-14, v4 scroll restoration): restored HomeExperience and home-experience.css from production-ready v4. Particle allocation now reserves both endpoints of all 19 network edges and 8 star segments; final organic jitter fades out so shared endpoints coincide. Geometry checks PASS for 128/176 particles; TypeScript and production build PASS. Local Docker rebuilt; browser verified initial DNA and complete connected logo after scrolling. Data untouched. Supersedes the preceding static-hero notes.
