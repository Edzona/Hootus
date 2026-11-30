import { ErrorCode, expect, fail, goToHash, ok, signIn, signOut, test } from './helpers/app.js'
import { adminUsers } from './helpers/fixtures.js'

const POLL_MS = 15000

async function openDashboard(page, api) {
  await signIn(page, api)
  await page.clock.install()
  await page.goto('/#/dashboard')
  await expect(page.getByRole('tab', { name: 'For you' })).toBeVisible()
  await api.settle()
}

test('a 401 from /campus clears campus data and offers sign-in', async ({ page, api }) => {
  const message = 'Your session is invalid or expired.'
  await openDashboard(page, api)
  await expect(page.getByText('Welcome to the film society')).toBeVisible()

  api.get('/campus', fail(401, ErrorCode.Unauthorized, message))
  await api.advance(POLL_MS)

  await expect(page.getByText('Welcome to the film society')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Campus couldn’t be loaded.' })).toBeVisible()
  await expect(page.getByText(message)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to sign in' })).toBeVisible()
})

test('signing out stops all polling', async ({ page, api }) => {
  await openDashboard(page, api)
  await signOut(page)
  await expect(page.getByRole('heading', { name: 'Your campus is one sign-in away.' })).toBeVisible()
  await api.settle()
  api.reset()

  await api.advance(4 * POLL_MS)
  expect(api.list()).toEqual([])
})

test('a network failure shows the cannot-reach message', async ({ page, api }) => {
  await signIn(page, api)
  api.get('/campus', 'abort')
  await page.goto('/#/dashboard')
  await expect(page.getByText('Cannot reach Hootus. Please check your connection and try again.')).toBeVisible()
})

test('leaving a page while a request is in flight leaves no errors in the console', async ({ page, api, pageErrors }) => {
  let release
  const held = new Promise(resolve => { release = resolve })
  await signIn(page, api, 'admin')
  api.get('/admin/users', async () => { await held; return ok(adminUsers()) })
  api.get('/campus', async () => { await held; return ok({ clubs: [], events: [], posts: [], savedPosts: [], listings: [] }) })

  await page.goto('/#/admin')
  await expect.poll(() => api.count('GET', '/admin/users')).toBeGreaterThan(0)
  await goToHash(page, '#/dashboard')
  await expect.poll(() => api.count('GET', '/campus')).toBe(1)
  await goToHash(page, '')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  release()
  await api.settle()
  expect(pageErrors).toEqual([])
})
