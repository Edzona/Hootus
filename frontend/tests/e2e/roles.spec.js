import { ErrorCode, expect, fail, ok, signIn, test } from './helpers/app.js'
import { adminUsers, partnerCampus, profile } from './helpers/fixtures.js'

const privileged = /^\/(admin|moderation)\//
const privilegedCalls = (api) => api.calls.filter(call => privileged.test(call.path))

const adminDenied = (page) => page.getByText('This page is for HUS admins only.')
const moderationDenied = (page) => page.getByText('This page is available to moderators and admins.')
const adminTabs = (page) => page.getByRole('tablist', { name: 'Admin sections' })
const moderationTabs = (page) => page.getByRole('tablist', { name: 'Moderation sections' })

test('a student sees the not-allowed state and makes no admin or moderation requests', async ({ page, api }) => {
  await signIn(page, api, 'student')
  await page.goto('/#/admin')
  await expect(adminDenied(page)).toBeVisible()
  await expect(adminTabs(page)).toHaveCount(0)

  await page.goto('/#/moderation')
  await expect(moderationDenied(page)).toBeVisible()
  await expect(moderationTabs(page)).toHaveCount(0)

  await api.settle()
  expect(privilegedCalls(api)).toEqual([])
})

test('a moderator can load #/moderation but not #/admin', async ({ page, api }) => {
  await signIn(page, api, 'moderator')
  await page.goto('/#/moderation')
  await expect(moderationTabs(page)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Reported desk' })).toBeVisible()

  await page.goto('/#/admin')
  await expect(adminDenied(page)).toBeVisible()
  await api.settle()
  expect(api.calls.filter(call => call.path.startsWith('/admin/'))).toEqual([])
})

test('an admin can load both #/admin and #/moderation', async ({ page, api }) => {
  await signIn(page, api, 'admin')
  await page.goto('/#/admin')
  await expect(adminTabs(page)).toBeVisible()
  await expect(page.getByText('Sam Student', { exact: true })).toBeVisible()

  await page.goto('/#/moderation')
  await expect(moderationTabs(page)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Reported desk' })).toBeVisible()
})

test('a 403 on an admin action shows the error and leaves the row unchanged', async ({ page, api }) => {
  const message = 'Your role cannot perform this action.'
  const target = adminUsers()[1]
  await signIn(page, api, 'admin')
  api.on('PATCH', `/admin/users/${target.id}`, fail(403, ErrorCode.Forbidden, message))
  page.on('dialog', dialog => dialog.accept())
  await page.goto('/#/admin')

  const role = page.getByLabel(`Role for ${target.full_name}`)
  await expect(role).toHaveValue('student')
  await role.selectOption('moderator')

  await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible()
  await expect(role).toHaveValue('student')
  expect(api.matching('PATCH', `/admin/users/${target.id}`).map(call => call.body)).toEqual([{ role: 'moderator' }])
})

test('the campus stays on a loading window until the role is known', async ({ page, api }) => {
  let release
  let releaseCampus
  const held = new Promise(resolve => { release = resolve })
  const campusHeld = new Promise(resolve => { releaseCampus = resolve })
  const studentOnly = [
    page.getByRole('tab', { name: 'Following' }),
    page.getByRole('complementary', { name: 'Discover clubs and events' }),
    page.getByRole('link', { name: 'Saved' }),
  ]
  await signIn(page, api, 'partner')
  api.get('/campus', async () => { await campusHeld; return ok(partnerCampus()) })
  api.get('/profile/me', async () => { await held; return ok(profile('partner')) })
  await page.goto('/#/dashboard')

  // Campus itself is still loading: no student-only layout may appear.
  await expect.poll(() => api.count('GET', '/campus')).toBe(1)
  await expect(page.getByText('Loading your campus…')).toBeVisible()
  for (const item of studentOnly) await expect(item).toHaveCount(0)

  // Campus data has arrived but the role has not.
  releaseCampus()
  await expect.poll(() => api.count('GET', '/profile/me')).toBe(1)
  await expect(page.getByText('Loading your campus…')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Following' })).toHaveCount(0)
  await expect(page.getByRole('complementary', { name: 'Discover clubs and events' })).toHaveCount(0)

  release()
  await expect(page.getByRole('tab', { name: 'Your feed' })).toBeVisible()
  await expect(page.getByText('Loading your campus…')).toHaveCount(0)
  for (const item of studentOnly) await expect(item).toHaveCount(0)
})
