import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../lib/api'
import { formatShortDate, formatYen } from '../lib/format'
import { queryKeys } from '../lib/queryClient'
import { useAuthUserId } from '../lib/useAuth'

const doneLabel = { sales: 'Sold', housing: 'Rented', gigs: 'Filled' }

export default function SoldHistory() {
  const { userId } = useAuthUserId()
  const { data: items = null, error: queryError } = useQuery({
    queryKey: queryKeys.soldListings(userId),
    queryFn: ({ signal }) => apiRequest('/listings/mine/sold?limit=50', { signal }),
    enabled: Boolean(userId),
    staleTime: 60_000,
  })
  const error = queryError?.message || ''

  return (
    <section className="border-2 border-ink bg-white p-6 shadow-hard md:col-span-2 md:p-8" aria-labelledby="sold-history-title">
      <p className="eyebrow">03 / Completed listings</p>
      <h2 id="sold-history-title" className="mt-3 font-display text-2xl font-extrabold">Passed it on</h2>
      {error ? <p role="alert" className="mt-4 text-cherry">{error}</p>
        : items === null ? <p role="status" className="mt-4 font-mono text-sm">Loading…</p>
        : items.length === 0 ? <p className="mt-4 text-ink/60">Nothing sold yet. Listings you mark as sold, rented or filled will show up here.</p>
        : (
          <ul className="mt-6 divide-y divide-ink/20">
            {items.map(item => (
              <li key={item.id} className="flex items-center gap-4 py-4">
                {item.image_urls?.[0]
                  ? <img src={item.image_urls[0]} alt="" loading="lazy" className="h-14 w-14 shrink-0 border-2 border-ink object-cover" />
                  : <div aria-hidden="true" className="h-14 w-14 shrink-0 border-2 border-ink bg-sun" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-lg font-bold">{item.title}</p>
                  <p className="font-mono text-xs text-ink/60">
                    {doneLabel[item.category] ?? 'Completed'}
                    {item.ended_at && ` · ${formatShortDate(item.ended_at)}`}
                  </p>
                </div>
                <p className="shrink-0 font-mono text-sm">{item.price_jpy == null ? '—' : formatYen(item.price_jpy)}</p>
              </li>
            ))}
          </ul>
        )}
    </section>
  )
}
