import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { migrateCompanyIdentity, OFFICIAL_COMPANY_NAME } from '../backend/productionV2.ts'

const root = path.resolve(import.meta.dirname, '..')

const OFFICIAL_ENAMAD_SNIPPET =
  "<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=8899957&Code=9oM0IMgr3c86Viij1NuFIpxPamoRl2wm'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=8899957&Code=9oM0IMgr3c86Viij1NuFIpxPamoRl2wm' alt='' style='cursor:pointer' code='9oM0IMgr3c86Viij1NuFIpxPamoRl2wm'></a>"

test('migrateCompanyIdentity updates branding fields idempotently without mutating historical records', () => {
  const db: any = {
    productionV2: 1,
    siteSettings: {
      name: 'بایونوا',
      nameEn: 'bionova',
      companyName: 'زیست اندیشان پرتو فردا',
      description: 'بایونوا، نام تجاری شرکت زیست اندیشان پرتو فردا؛ آموزش سلامت و توانمندسازی پژوهشی.'
    },
    siteContent: {
      'footer.company': 'زیست اندیشان پرتو فردا',
      about_story_lead: 'شرکت بایونوا (سهامی خاص) در حوزه آموزش سلامت فعالیت می‌کند.'
    },
    socialLinks: [
      { id: 'soc-3', platform: 'linkedin', title: 'لینکدین شرکت زیست اندیشان پرتو فردا', url: 'https://linkedin.com/company/bionova-biotech' }
    ],
    orders: [
      { id: 'ord-1', serviceTitle: 'دوره شرکت زیست اندیشان پرتو فردا', amount: 500000 }
    ],
    accountingEntries: [
      { id: 'acc-1', description: 'سند تاریخی شرکت زیست اندیشان پرتو فردا', total: 500000 }
    ],
    auditLogs: [
      { id: 'log-1', details: 'تغییر قدیمی زیست اندیشان پرتو فردا' }
    ],
    users: [
      { id: 'usr-1', name: 'کاربر آزمایشی', bio: 'همکار زیست اندیشان پرتو فردا' }
    ]
  }

  const changedFirst = migrateCompanyIdentity(db)
  assert.equal(changedFirst, true)
  assert.equal(db.companyIdentityVersion, 1)
  assert.equal(db.siteSettings.name, 'بایونوا')
  assert.equal(db.siteSettings.companyName, OFFICIAL_COMPANY_NAME)
  assert.ok(db.siteSettings.description.includes(OFFICIAL_COMPANY_NAME))
  assert.ok(db.siteSettings.description.includes('بایونوا'))
  assert.equal(db.siteContent['footer.company'], OFFICIAL_COMPANY_NAME)
  assert.ok(db.siteContent.about_story_lead.includes(OFFICIAL_COMPANY_NAME))
  assert.equal(db.socialLinks[0].title, `لینکدین شرکت ${OFFICIAL_COMPANY_NAME}`)

  // Historical records, audit logs, and user data must remain untouched
  assert.equal(db.orders[0].serviceTitle, 'دوره شرکت زیست اندیشان پرتو فردا')
  assert.equal(db.accountingEntries[0].description, 'سند تاریخی شرکت زیست اندیشان پرتو فردا')
  assert.equal(db.auditLogs[0].details, 'تغییر قدیمی زیست اندیشان پرتو فردا')
  assert.equal(db.users[0].bio, 'همکار زیست اندیشان پرتو فردا')

  // Idempotent on second call
  const changedSecond = migrateCompanyIdentity(db)
  assert.equal(changedSecond, false)
})

test('shared Footer includes the exact verbatim official Enamad snippet and official company identity', () => {
  const footerSource = fs.readFileSync(path.join(root, 'src/components/layout/Footer.tsx'), 'utf8')
  assert.ok(footerSource.includes(OFFICIAL_ENAMAD_SNIPPET), 'Footer.tsx must include the exact official Enamad snippet')
  assert.ok(footerSource.includes('dangerouslySetInnerHTML={{ __html: ENAMAD_SEAL_HTML }}'))
  assert.ok(footerSource.includes(OFFICIAL_COMPANY_NAME))
  assert.ok(footerSource.includes('بایونوا'))
})

test('user-facing metadata, pages, invoice template, and seed use official company name with no legacy company name', () => {
  const expectedFiles = [
    'index.html',
    'src/data/site.ts',
    'src/pages/About.tsx',
    'src/pages/Contact.tsx',
    'src/components/admin/AccountingPanel.tsx',
    'src/components/admin/SiteContentManager.tsx',
    'seed/data/db.json',
    'backend/authV5.ts'
  ]

  for (const rel of expectedFiles) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8')
    assert.ok(content.includes(OFFICIAL_COMPANY_NAME), `${rel} should include ${OFFICIAL_COMPANY_NAME}`)
    assert.ok(!content.includes('زیست اندیشان پرتو فردا'), `${rel} should not contain legacy company name`)
    assert.ok(!content.includes('زیست‌اندیشان پرتو فردا'), `${rel} should not contain legacy company name`)
    assert.ok(!content.includes('آیندهسازان زیستپژوه'), `${rel} should use exact ZWNJ spelling ${OFFICIAL_COMPANY_NAME}`)
  }
})
