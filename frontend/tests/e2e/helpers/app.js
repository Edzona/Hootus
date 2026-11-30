import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { test as base, expect } from '@playwright/test'
import { ErrorCode } from '../../../../backend/src/types/errorCode.ts'
import { STORAGE_KEY, SUPABASE_URL } from './env.js'
import * as fixtures from './fixtures.js'

export { expect, ErrorCode }

const SUPABASE_ORIGIN = new URL(SUPABASE_URL).origin
const COUNTS_FILE = 'test-results/request-counts.jsonl'

export const ok = (data, status = 200) => ({ status, body: { data } })
export const fail = (status, code, message) => ({ status, body: { error: { code, message } } })

// Unsigned placeholder: the mocked API never verifies it and Supabase is never contacted.
const segment = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
function fakeSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600
  const user = {
    id: fixtures.USER_ID, aud: 'authenticated', role: 'authenticated', email: 'e2e@temple.edu',
    app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00.000Z',
  }
  return {
    access_token: `${segment({ alg: 'none' })}.${segment({ sub: user.id, exp: expiresAt })}.e2e`,
    refresh_token: 'e2e-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt, user,
  }
}

// Records every /api request and answers it from handlers shaped like the real contract.
class ApiMock {
  calls = []
  unmocked = []
  handlers = []
  pending = 0

  constructor(page) { this.page = page }

  // `path` is the part after /api: an exact string or a RegExp. Later handlers win.
  // `reply` is ok(...)/fail(...), 'abort', or a function of the call returning one (may be async).
  on(method, path, reply) { this.handlers.unshift({ method, path, reply }) }

  get(path, reply) { this.on('GET', path, reply) }

  matching(method, path) {
    return this.calls.filter(call => call.method === method && (path instanceof RegExp ? path.test(call.path) : call.path === path))
  }

  count(method, path) { return this.matching(method, path).length }

  // "METHOD /path?query" for every recorded call, in request order.
  list() { return this.calls.map(call => `${call.method} ${call.path}${call.query}`) }

  reset() { this.calls = [] }

  // Lets requests the page has already started reach the recorder before counts are asserted.
  async settle() {
    for (let round = 0; round < 3; round += 1) {
      await this.page.evaluate(() => fetch('/__e2e_settle').catch(() => {}))
      await expect.poll(() => this.pending).toBe(0)
    }
  }

  // Advances fake time, then settles.
  async advance(ms) {
    await this.page.clock.runFor(ms)
    await this.settle()
  }

  async handle(route) {
    const request = route.request()
    const url = new URL(request.url())
    const call = { method: request.method(), path: url.pathname.replace(/^\/api/, ''), query: url.search, body: request.postDataJSON?.() ?? null }
    this.calls.push(call)
    const handler = this.handlers.find(item => item.method === call.method
      && (item.path instanceof RegExp ? item.path.test(call.path) : item.path === call.path))
    this.pending += 1
    try {
      if (!handler) {
        this.unmocked.push(`${call.method} ${call.path}${call.query}`)
        return await route.fulfill({ status: 404, json: fail(404, ErrorCode.NotFound, 'Not mocked.').body })
      }
      const reply = typeof handler.reply === 'function' ? await handler.reply(call) : handler.reply
      if (reply === 'abort') return await route.abort('failed')
      if (reply.status === 204) return await route.fulfill({ status: 204 })
      await route.fulfill({ status: reply.status, json: reply.body })
    } catch (error) {
      // The page may navigate away or abort while a reply is held back.
      if (!/closed|aborted|already handled/i.test(String(error))) throw error
    } finally {
      this.pending -= 1
    }
  }
}

function defaultHandlers(api) {
  api.get('/profile/me', ok(fixtures.profile('student')))
  api.get('/notifications', ok([]))
  api.get('/campus', ok(fixtures.campus()))
  api.get('/feed', ok([fixtures.perk()]))
  api.get('/listings', ok([]))
  api.get('/admin/users', ok(fixtures.adminUsers()))
  api.get('/admin/club-requests', ok([]))
  api.get('/admin/listings', ok([]))
  api.get('/moderation/reports', ok([fixtures.report()]))
  api.get('/moderation/content', ok([]))
}

export const test = base.extend({
  // Any request to the Supabase host fails the test unless that test mocked it explicitly.
  supabaseRequests: [async ({ page }, use) => {
    const attempted = []
    await page.route(url => url.origin === SUPABASE_ORIGIN, route => {
      attempted.push(`${route.request().method()} ${route.request().url()}`)
      return route.abort('blockedbyclient')
    })
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    await page.route('**/__e2e_settle', route => route.fulfill({ status: 204 }))
    await use(attempted)
    expect(attempted, 'requests to Supabase must be mocked or absent').toEqual([])
  }, { auto: true }],

  api: [async ({ page }, use) => {
    const api = new ApiMock(page)
    defaultHandlers(api)
    await page.route(url => url.pathname.startsWith('/api/'), route => api.handle(route))
    await use(api)
    expect(api.unmocked, 'every /api call needs a mock').toEqual([])
  }, { auto: true }],

  // Console errors and uncaught page errors seen during the test.
  pageErrors: [async ({ page }, use) => {
    const errors = []
    page.on('console', message => { if (message.type() === 'error') errors.push(`${message.text()} ${message.location().url}`) })
    page.on('pageerror', error => errors.push(String(error)))
    await use(errors)
  }, { auto: true }],
})

// Seeds a signed-in browser: a future-expiry session where supabase-js looks for it.
export async function signIn(page, api, role = 'student') {
  api.get('/profile/me', ok(fixtures.profile(role)))
  await page.addInitScript(([key, session]) => {
    if (!sessionStorage.getItem('e2e-signed-out')) localStorage.setItem(key, session)
  }, [STORAGE_KEY, JSON.stringify(fakeSession())])
}

// Clears the stored session and delivers SIGNED_OUT the way another tab would.
export async function signOut(page) {
  await page.evaluate((key) => {
    sessionStorage.setItem('e2e-signed-out', '1')
    localStorage.removeItem(key)
    const channel = new BroadcastChannel(key)
    channel.postMessage({ event: 'SIGNED_OUT', session: null })
    channel.close()
  }, STORAGE_KEY)
}

export async function setHidden(page, hidden) {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

export async function goToHash(page, hash) {
  await page.evaluate((next) => { window.location.hash = next }, hash)
}

// Saved for the baseline table in the PR and attached to the HTML report.
export async function recordCounts(testInfo, scenario, counts) {
  mkdirSync(dirname(COUNTS_FILE), { recursive: true })
  appendFileSync(COUNTS_FILE, `${JSON.stringify({ scenario, ...counts })}\n`)
  await testInfo.attach('request-counts', { body: JSON.stringify({ scenario, ...counts }, null, 2), contentType: 'application/json' })
}
