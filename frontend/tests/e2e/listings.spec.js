import { ErrorCode, expect, fail, ok, signIn, test } from './helpers/app.js'
import { SUPABASE_URL } from './helpers/env.js'
import { listing } from './helpers/fixtures.js'

const PAGE_SIZE = 50
const range = (from, count) => Array.from({ length: count }, (_, index) => listing(from + index))
const listingCalls = (api) => api.matching('GET', '/listings').map(call => call.query)

// 1x1 PNG, enough for the browser to decode and re-encode as JPEG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64')

// Stands in for Supabase Storage; takes priority over the block-everything guard.
async function mockStorage(page) {
  const storage = { uploaded: [], removed: [] }
  const prefix = '/storage/v1/object/listing-photos'
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
  await page.route(`${SUPABASE_URL}${prefix}**`, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.slice(prefix.length + 1)
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (request.method() === 'POST') {
      storage.uploaded.push(path)
      return route.fulfill({ status: 200, headers: cors, json: { Key: `listing-photos/${path}`, Id: path } })
    }
    if (request.method() === 'DELETE') {
      const { prefixes } = request.postDataJSON()
      storage.removed.push(...prefixes)
      return route.fulfill({ status: 200, headers: cors, json: prefixes.map(name => ({ name })) })
    }
    return route.fulfill({ status: 405, headers: cors, json: { message: 'Not mocked.' } })
  })
  return storage
}

test('"Load more" requests offset=50 and drops duplicate ids', async ({ page, api }) => {
  await signIn(page, api)
  api.get('/listings', (call) => (new URLSearchParams(call.query).get('offset') === '0'
    ? ok(range(1, PAGE_SIZE))
    // Listing 50 was already on page one; listing 51 is new.
    : ok([listing(PAGE_SIZE), listing(PAGE_SIZE + 1)])))
  await page.goto('/#/marketplace')

  const cards = page.getByRole('heading', { level: 2, name: /^Listing \d+$/ })
  await expect(cards).toHaveCount(PAGE_SIZE)
  await page.getByRole('button', { name: 'Load more' }).click()

  await expect(cards).toHaveCount(PAGE_SIZE + 1)
  await expect(page.getByRole('heading', { name: 'Listing 50', exact: true })).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Listing 51', exact: true })).toHaveCount(1)
  await api.settle()
  expect(listingCalls(api)).toEqual([
    '?limit=50&offset=0&category=sales,gigs',
    '?limit=50&offset=50&category=sales,gigs',
  ])
})

test('changing the marketplace filter sends exactly one /listings request for that category', async ({ page, api }) => {
  await signIn(page, api)
  api.get('/listings', ok([listing(1), listing(2, { category: 'gigs' })]))
  await page.goto('/#/marketplace')
  await expect(page.getByRole('heading', { name: 'Listing 1', exact: true })).toBeVisible()
  await api.settle()
  expect(listingCalls(api)).toEqual(['?limit=50&offset=0&category=sales,gigs'])

  for (const [label, category] of [['Gigs', 'gigs'], ['For sale', 'sales'], ['All', 'sales,gigs']]) {
    api.reset()
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true')
    await api.settle()
    expect(api.list()).toEqual([`GET /listings?limit=50&offset=0&category=${category}`])
  }
})

test('a failed POST /listings removes the photos that were just uploaded', async ({ page, api }) => {
  const message = 'Listing title is required.'
  await signIn(page, api)
  const storage = await mockStorage(page)
  api.on('POST', '/listings', fail(400, ErrorCode.InvalidData, message))
  await page.goto('/#/marketplace')

  await page.getByRole('button', { name: '+ Post listing' }).click()
  await page.getByLabel('Title').fill('Desk lamp')
  await page.getByLabel(/^Photos/).setInputFiles([
    { name: 'one.png', mimeType: 'image/png', buffer: PNG },
    { name: 'two.png', mimeType: 'image/png', buffer: PNG },
  ])
  await page.getByRole('button', { name: 'Publish listing' }).click()

  await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible()
  await expect.poll(() => storage.removed).toHaveLength(2)
  expect(storage.uploaded).toHaveLength(2)
  expect(storage.removed).toEqual(storage.uploaded)

  // The listing was sent with the public URLs of exactly those uploads.
  const [post] = api.matching('POST', '/listings')
  expect(post.body.image_urls).toEqual(storage.uploaded.map(path => `${SUPABASE_URL}/storage/v1/object/public/listing-photos/${path}`))
  expect(api.count('POST', '/listings')).toBe(1)
})
