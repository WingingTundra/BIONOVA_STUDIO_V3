import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveBreadcrumbs } from './breadcrumbs.ts'

test('returns empty list on home route', () => {
  assert.deepEqual(resolveBreadcrumbs('/'), [])
})

test('resolves multi-level course detail hierarchy with matched course title', () => {
  const crumbs = resolveBreadcrumbs('/courses/c-101', '', {
    courses: [{ id: 'c-101', title: 'کارگاه تفسیر نوار قلب' }],
  })
  assert.deepEqual(crumbs, [
    { label: 'خانه', to: '/' },
    { label: 'مرکز آموزش و پژوهش', to: '/research-education' },
    { label: 'دوره‌ها و کارگاه‌ها', to: '/courses' },
    { label: 'کارگاه تفسیر نوار قلب' },
  ])
})

test('resolves deep department resource path using ContentContext lookup', () => {
  const crumbs = resolveBreadcrumbs('/departments/nursing/resources/res-5', '', {
    departments: [{ slug: 'nursing', title: 'دپارتمان پرستاری' }],
    resources: [{ id: 'res-5', slug: 'res-5', title: 'مراقبت پرستاری از دیابت' }],
  })
  assert.deepEqual(crumbs, [
    { label: 'خانه', to: '/' },
    { label: 'دپارتمان‌های بالینی', to: '/departments' },
    { label: 'دپارتمان پرستاری', to: '/departments/nursing' },
    { label: 'مراقبت پرستاری از دیابت' },
  ])
})

test('resolves admin and superadmin routes with active tab query parameter', () => {
  const adminCrumbs = resolveBreadcrumbs('/admin', '?tab=orders')
  assert.deepEqual(adminCrumbs, [
    { label: 'خانه', to: '/' },
    { label: 'پنل مدیریت', to: '/admin' },
    { label: 'سفارش‌ها و کدهای تخفیف' },
  ])

  const superCrumbs = resolveBreadcrumbs('/superadmin', '?tab=audit_logs')
  assert.deepEqual(superCrumbs, [
    { label: 'خانه', to: '/' },
    { label: 'پنل مدیر کل', to: '/superadmin' },
    { label: 'گزارش ممیزی و فعالیت مدیران' },
  ])
})

test('resolves service tracker and verify-certificate dynamic params', () => {
  const trackCrumbs = resolveBreadcrumbs('/services/track/REQ-8841')
  assert.equal(trackCrumbs[trackCrumbs.length - 1]?.label, 'پیگیری درخواست (REQ-8841)')

  const certCrumbs = resolveBreadcrumbs('/verify-certificate/BN-992')
  assert.equal(certCrumbs[certCrumbs.length - 1]?.label, 'استعلام شناسه BN-992')
})

test('gracefully resolves unknown paths to not-found leaf', () => {
  const crumbs = resolveBreadcrumbs('/non-existent-section')
  assert.deepEqual(crumbs, [
    { label: 'خانه', to: '/' },
    { label: 'صفحه یافت نشد' },
  ])
})
