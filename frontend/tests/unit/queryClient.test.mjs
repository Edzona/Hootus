import assert from 'node:assert/strict'
import { test } from 'node:test'
import { queryKeys, shouldRetryQuery } from '../../src/lib/queryClient.js'

test('shouldRetryQuery skips client HTTP errors and limits transient retries', () => {
  for (const status of [400, 401, 403, 404, 409, 422, 429]) {
    const error = Object.assign(new Error('Client error'), { status })
    assert.equal(shouldRetryQuery(0, error), false)
  }
  assert.equal(shouldRetryQuery(0, Object.assign(new Error('Server error'), { status: 502 })), true)
  assert.equal(shouldRetryQuery(1, Object.assign(new Error('Server error'), { status: 502 })), false)
  assert.equal(shouldRetryQuery(0, new Error('Network failure')), true)
  assert.equal(shouldRetryQuery(1, new Error('Network failure')), false)
})

test('queryKeys scope caches by userId and resource', () => {
  assert.deepEqual(queryKeys.profile('u1'), ['profile', 'u1', 'me'])
  assert.deepEqual(queryKeys.profile(undefined), ['profile', null, 'me'])
  assert.deepEqual(queryKeys.listings('u1', ['sales', 'gigs']), ['listings', 'u1', ['sales', 'gigs']])
  assert.deepEqual(queryKeys.campus('u1'), ['campus', 'u1'])
  assert.deepEqual(queryKeys.notifications('u1'), ['notifications', 'u1'])
})
