import { expect, goToHash, recordCounts, setHidden, signIn, test } from './helpers/app.js'

const POLL_MS = 15000

async function openDashboard(page, api) {
  await signIn(page, api)
  await page.clock.install()
  await page.goto('/#/dashboard')
  await expect(page.getByRole('tab', { name: 'For you' })).toBeVisible()
  await api.settle()
}

const polls = (api) => ({
  notifications: api.count('GET', '/notifications'),
  campus: api.count('GET', '/campus'),
})

test('landing page signed out makes no /api calls', async ({ page, api }, testInfo) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await api.settle()
  await recordCounts(testInfo, 'Landing, signed out', { total: api.calls.length })
  expect(api.list()).toEqual([])
})

test('#/dashboard cold load makes exactly the baseline calls', async ({ page, api }, testInfo) => {
  await openDashboard(page, api)
  await recordCounts(testInfo, '#/dashboard cold load', { total: api.calls.length, calls: api.list().sort() })
  expect(api.list().sort()).toEqual([
    'GET /campus?limit=100',
    'GET /feed?limit=30',
    'GET /notifications?limit=30',
    'GET /profile/me',
  ])
})

test('navigating between campus pages does not refetch; each poller runs once per 15s', async ({ page, api }, testInfo) => {
  await openDashboard(page, api)
  api.reset()
  for (const hash of ['#/clubs', '#/events', '#/activity']) {
    await goToHash(page, hash)
    await expect(page).toHaveURL(new RegExp(`${hash}$`))
    await api.settle()
  }
  await expect(page.getByRole('heading', { name: 'Your activity' })).toBeVisible()
  await recordCounts(testInfo, 'Navigate dashboard → clubs → events → activity', polls(api))
  expect(polls(api)).toEqual({ notifications: 0, campus: 0 })

  // Navigation must not restart the interval either: one poll each per 15s.
  await api.advance(POLL_MS)
  expect(polls(api)).toEqual({ notifications: 1, campus: 1 })
})

test('60s idle on #/dashboard polls at most 4 times per poller', async ({ page, api }, testInfo) => {
  await openDashboard(page, api)
  api.reset()
  await api.advance(4 * POLL_MS)
  await recordCounts(testInfo, '60s idle on #/dashboard', { ...polls(api), total: api.calls.length })
  expect(polls(api)).toEqual({ notifications: 4, campus: 4 })
  expect(api.calls).toHaveLength(8)
})

test('a hidden tab does not poll; becoming visible refreshes each poller once', async ({ page, api }, testInfo) => {
  await openDashboard(page, api)
  await setHidden(page, true)
  api.reset()
  await api.advance(4 * POLL_MS)
  await recordCounts(testInfo, '60s hidden on #/dashboard', { total: api.calls.length })
  expect(api.list()).toEqual([])

  await setHidden(page, false)
  await api.settle()
  await recordCounts(testInfo, 'Tab becomes visible again', polls(api))
  expect(api.list().sort()).toEqual(['GET /campus?limit=100', 'GET /notifications?limit=30'])
})

test('/profile/me calls on cold load of #/dashboard and #/profile', async ({ page, api }, testInfo) => {
  await openDashboard(page, api)
  const dashboard = api.count('GET', '/profile/me')
  await recordCounts(testInfo, '/profile/me on #/dashboard cold load', { profileMe: dashboard })
  expect(dashboard).toBe(1)

  await goToHash(page, '#/profile')
  await expect(page.getByRole('tablist', { name: 'Profile sections' })).toBeVisible()
  await api.settle()
  api.reset()
  await page.reload()
  await expect(page.getByRole('tablist', { name: 'Profile sections' })).toBeVisible()
  await api.settle()
  const profilePage = api.count('GET', '/profile/me')
  await recordCounts(testInfo, '/profile/me on #/profile cold load', { profileMe: profilePage })
  // Campus and the embedded Profile each fetch it. Baseline, not a target.
  expect(profilePage).toBe(2)
})

test('each switch to the Events & Offers tab refetches /feed', async ({ page, api }, testInfo) => {
  await openDashboard(page, api)
  expect(api.count('GET', '/feed')).toBe(1)
  api.reset()
  const switches = 3
  for (let round = 0; round < switches; round += 1) {
    await page.getByRole('tab', { name: 'Events & Offers' }).click()
    await expect(page.getByText('Ten percent off ramen')).toBeVisible()
    await api.settle()
    await page.getByRole('tab', { name: 'For you' }).click()
  }
  await api.settle()
  const feed = api.count('GET', '/feed')
  await recordCounts(testInfo, `Events & Offers tab opened ${switches} times`, { feed })
  // Baseline, not a target: one /feed per switch, on top of the cold-load call.
  expect(feed).toBe(switches)
  expect(api.calls).toHaveLength(switches)
})
