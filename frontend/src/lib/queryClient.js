import { QueryClient } from '@tanstack/react-query'

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422, 429])

export function shouldRetryQuery(failureCount, error) {
  if (error?.status && NON_RETRYABLE_STATUSES.has(error.status)) return false
  return failureCount < 1
}

export const queryKeys = {
  profile: (userId) => ['profile', userId ?? null, 'me'],
  campus: (userId) => ['campus', userId ?? null],
  listingsRoot: (userId) => ['listings', userId ?? null],
  listings: (userId, categories) => ['listings', userId ?? null, categories],
  listingContact: (userId, listingId) => ['listing-contact', userId ?? null, listingId],
  soldListings: (userId) => ['sold-listings', userId ?? null],
  feedRoot: (userId) => ['feed', userId ?? null],
  feed: (userId, limit = 30) => ['feed', userId ?? null, limit],
  notifications: (userId) => ['notifications', userId ?? null],
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: true,
      gcTime: 10 * 60_000,
    },
  },
})
