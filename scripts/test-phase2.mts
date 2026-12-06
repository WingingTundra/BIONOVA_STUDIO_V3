import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  ADMIN_NAV_GROUPS,
  findAdminTabMeta,
  getAllRegisteredAdminTabs,
  getVisibleNavGroups,
  getVisibleQuickActions,
  type AdminTab
} from '../src/lib/adminNavigation.ts'
import {
  ADMIN_ROLE_PRESETS,
  DEFAULT_ADMIN_SCOPES,
  canOpenAdminTab,
  normalizeAdminTab
} from '../src/lib/adminPermissions.ts'

const root = process.cwd()

const EXPECTED_ACTIVE_TABS: AdminTab[] = [
  // Group 1: پیشخوان و تحلیل (5)
  'overview',
  'analytics',
  'audit_logs',
  'exports',
  'recycle_bin',
  // Group 2: رویدادها و خدمات (5)
  'events_mgmt',
  'attendance',
  'certificates',
  'reviews',
  'services_center',
  // Group 3: محتوا، دپارتمان‌ها و بانک سؤال (9)
  'dept_questions',
  'specialized_majors',
  'departments',
  'resources_mgmt',
  'notes',
  'products',
  'podcasts',
  'media',
  'social',
  // Group 4: مالی و فروش (4)
  'payments',
  'orders',
  'financial',
  'abandoned',
  // Group 5: کاربران، پشتیبانی و ارتباطات (5)
  'users_mgmt',
  'tickets',
  'sms_messaging',
  'admin_chat',
  'permissions_matrix',
  // Group 6: کنترل‌پنل مدیر کل (5)
  'site_cms',
  'integrations',
  'security',
  'storage',
  'bot'
]

const visibleTabSet = (user: any, query = '') =>
  new Set(getVisibleNavGroups(user, query).flatMap((g) => g.items.map((i) => i.id)))

test('admin navigation maps all 33 active tabs across 6 workflow categories without duplicates', () => {
  assert.equal(ADMIN_NAV_GROUPS.length, 6)
  const registeredTabs = getAllRegisteredAdminTabs()
  const uniqueTabs = new Set(registeredTabs)
  assert.equal(registeredTabs.length, uniqueTabs.size)
  assert.equal(uniqueTabs.size, 33)
  assert.equal(uniqueTabs.size, EXPECTED_ACTIVE_TABS.length)

  for (const expectedTab of EXPECTED_ACTIVE_TABS) {
    assert.ok(uniqueTabs.has(expectedTab), `Missing active admin tab: ${expectedTab}`)
    const meta = findAdminTabMeta(expectedTab)
    assert.ok(meta && meta.group.title && meta.item.label)
  }

  const systemGroup = ADMIN_NAV_GROUPS.find((g) => g.id === 'system')
  assert.ok(systemGroup?.isSuperadminGroup, 'system group must be marked isSuperadminGroup')
})

test('legacy admin tabs normalize cleanly to unified canonical tabs and subtabs', () => {
  assert.deepEqual(normalizeAdminTab('courses'), { tab: 'events_mgmt', subtab: 'create' })
  assert.deepEqual(normalizeAdminTab('session_files'), { tab: 'events_mgmt', subtab: 'files' })
  assert.deepEqual(normalizeAdminTab('recordings'), { tab: 'events_mgmt', subtab: 'recordings' })
  assert.deepEqual(normalizeAdminTab('archives'), { tab: 'events_mgmt', subtab: 'archives' })
  assert.deepEqual(normalizeAdminTab('event_questions'), { tab: 'events_mgmt', subtab: 'questions' })
  assert.deepEqual(normalizeAdminTab('site'), { tab: 'site_cms', subtab: 'brand' })
  assert.deepEqual(normalizeAdminTab('about'), { tab: 'site_cms', subtab: 'team' })
  assert.deepEqual(normalizeAdminTab('staff'), { tab: 'users_mgmt' })
  assert.deepEqual(normalizeAdminTab('analytics'), { tab: 'analytics' })

  assert.ok(DEFAULT_ADMIN_SCOPES.includes('events'))
  assert.ok(DEFAULT_ADMIN_SCOPES.includes('support'))
  assert.ok(!DEFAULT_ADMIN_SCOPES.includes('finance'))
  assert.ok(ADMIN_ROLE_PRESETS.length >= 5)
})

test('admin navigation and quick actions strictly enforce role, analytics, and export boundaries', () => {
  const superAdmin = { id: 'u-sa', role: 'superadmin', adminPermissions: [] }
  const financeAdmin = { id: 'u-fin', role: 'admin', adminPermissions: ['finance'] }
  const analystAdmin = { id: 'u-an', role: 'admin', adminPermissions: ['analytics'] }
  const eventsAdmin = { id: 'u-ev', role: 'admin', adminPermissions: ['events'] }
  const contentAdmin = { id: 'u-cnt', role: 'admin', adminPermissions: ['content'] }
  const supportAdmin = { id: 'u-sup', role: 'admin', adminPermissions: ['support'] }
  const messagingAdmin = { id: 'u-msg', role: 'admin', adminPermissions: ['messaging'] }
  const emptyScopeAdmin = { id: 'u-emp', role: 'admin', adminPermissions: [] }
  const student = { id: 'u-stu', role: 'student', adminPermissions: [] }
  const disabledAdmin = { id: 'u-dis', role: 'admin', disabled: true, adminPermissions: ['finance', 'events'] }

  // Superadmin sees all 6 groups, all 33 tabs, operations center, and quick actions
  const saGroups = getVisibleNavGroups(superAdmin)
  assert.equal(saGroups.length, 6)
  assert.equal(visibleTabSet(superAdmin).size, 33)
  assert.ok(saGroups.some((g) => (g.routeLinks || []).some((l) => l.id === 'operations_center')))
  assert.ok(getVisibleQuickActions(superAdmin).length >= 6)

  // Analytics tab visibility: analytics scope and superadmin ONLY
  assert.ok(canOpenAdminTab(superAdmin, 'analytics'))
  assert.ok(canOpenAdminTab(analystAdmin, 'analytics'))
  assert.ok(!canOpenAdminTab(financeAdmin, 'analytics'))
  assert.ok(canOpenAdminTab({ ...financeAdmin, adminPermissions: ['finance', 'analytics'] }, 'analytics'))
  assert.ok(!canOpenAdminTab(eventsAdmin, 'analytics'))
  assert.ok(!canOpenAdminTab(supportAdmin, 'analytics'))
  assert.ok(!canOpenAdminTab(contentAdmin, 'analytics'))

  // Exports gating: requires >= 1 scope (or superadmin)
  assert.ok(!canOpenAdminTab(emptyScopeAdmin, 'exports'))
  assert.ok(!visibleTabSet(emptyScopeAdmin).has('exports'))
  assert.ok(canOpenAdminTab(supportAdmin, 'exports'))

  // Finance-only admin
  const finTabs = visibleTabSet(financeAdmin)
  for (const allowed of ['overview', 'exports', 'recycle_bin', 'permissions_matrix', 'payments', 'orders', 'financial', 'abandoned'] as AdminTab[]) {
    assert.ok(finTabs.has(allowed), `Finance admin should see ${allowed}`)
  }
  for (const denied of ['users_mgmt', 'security', 'integrations', 'storage', 'bot', 'tickets', 'events_mgmt', 'site_cms', 'sms_messaging'] as AdminTab[]) {
    assert.ok(!finTabs.has(denied), `Finance admin must NOT see ${denied}`)
  }
  assert.ok(!getVisibleNavGroups(financeAdmin).some((g) => g.id === 'system'))
  assert.equal(getVisibleNavGroups(financeAdmin, 'امنیت').length, 0)
  assert.ok(visibleTabSet(financeAdmin, 'فیش').has('payments'))

  // Events-only admin (including legacy alias access check)
  const evTabs = visibleTabSet(eventsAdmin)
  for (const allowed of ['events_mgmt', 'attendance', 'certificates', 'exports'] as AdminTab[]) {
    assert.ok(evTabs.has(allowed), `Events admin should see ${allowed}`)
  }
  assert.ok(canOpenAdminTab(eventsAdmin, 'courses'))
  assert.ok(canOpenAdminTab(eventsAdmin, 'recordings'))
  for (const denied of ['payments', 'financial', 'users_mgmt', 'tickets', 'security', 'storage', 'reviews', 'analytics'] as AdminTab[]) {
    assert.ok(!evTabs.has(denied), `Events admin must NOT see ${denied}`)
  }

  // Content-only admin
  const cntTabs = visibleTabSet(contentAdmin)
  for (const allowed of ['dept_questions', 'specialized_majors', 'departments', 'resources_mgmt', 'notes', 'products', 'podcasts', 'media', 'social', 'reviews'] as AdminTab[]) {
    assert.ok(cntTabs.has(allowed), `Content admin should see ${allowed}`)
  }
  for (const denied of ['payments', 'financial', 'users_mgmt', 'security', 'storage', 'site_cms'] as AdminTab[]) {
    assert.ok(!cntTabs.has(denied), `Content admin must NOT see ${denied}`)
  }

  // Support-only & Messaging-only admins
  const supTabs = visibleTabSet(supportAdmin)
  assert.ok(supTabs.has('tickets') && !supTabs.has('payments') && !supTabs.has('users_mgmt'))

  const msgTabs = visibleTabSet(messagingAdmin)
  assert.ok(msgTabs.has('sms_messaging') && msgTabs.has('admin_chat') && !msgTabs.has('payments'))

  // Student & disabled admin get zero admin access
  assert.equal(getVisibleNavGroups(student).length, 0)
  assert.equal(getVisibleQuickActions(student).length, 0)
  assert.equal(getVisibleNavGroups(disabledAdmin).length, 0)
  assert.equal(getVisibleQuickActions(disabledAdmin).length, 0)

  // Every visible tab & quick action matches canOpenAdminTab
  for (const profile of [superAdmin, financeAdmin, analystAdmin, eventsAdmin, contentAdmin, supportAdmin, messagingAdmin]) {
    for (const tabId of visibleTabSet(profile)) {
      assert.ok(canOpenAdminTab(profile, tabId))
    }
    for (const action of getVisibleQuickActions(profile)) {
      assert.ok(canOpenAdminTab(profile, action.tab))
    }
  }
})

test('admin UX polish removes native prompt() dialogs, dead IntegrationsConfigPanel, and enforces clean workspace', () => {
  for (const rel of [
    'src/components/admin/AccountingPanel.tsx',
    'src/components/admin/UserLimitsV5.tsx',
    'src/components/admin/ContentLibraries.tsx',
    'src/components/admin/UsersManager.tsx',
    'src/components/admin/PaymentManagement.tsx'
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8')
    assert.ok(!/\bprompt\s*\(/.test(src), `${rel} must not use native browser prompt() dialogs`)
  }

  assert.ok(!fs.existsSync(path.join(root, 'src/components/admin/IntegrationsConfigPanel.tsx')))

  const adminPage = fs.readFileSync(path.join(root, 'src/pages/Admin.tsx'), 'utf8')
  assert.ok(adminPage.includes('canOpenAdminTab'))
  assert.ok(adminPage.includes('canAdmin'))
  assert.ok(adminPage.includes('AdminSidebar'))
  assert.ok(adminPage.includes('AdminMobileNav'))
  assert.ok(adminPage.includes('AdminDashboardOverview'))
  assert.ok(adminPage.includes('AdminWorkspaceProvider'))
  assert.ok(adminPage.includes('Customer360Drawer'))
  assert.ok(!adminPage.includes('BIONOVA ENTERPRISE'))
  assert.ok(!adminPage.includes('Quick Horizontal Scroll Pill Strip'))

  const sheetSrc = fs.readFileSync(path.join(root, 'src/components/ui/sheet.tsx'), 'utf8')
  assert.ok(sheetSrc.includes('end-4'))
})
