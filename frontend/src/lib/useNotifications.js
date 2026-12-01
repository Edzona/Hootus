import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from './api'
import { queryKeys } from './queryClient'
import { useAuthUserId } from './useAuth'

// Shared notification text & destination link for both the toast and Activity list.
export function formatNotification(n) {
  if (n.kind === 'listing' || n.listingTitle) {
    const isHousing = n.listingCategory === 'housing'
    return {
      title: `${isHousing ? 'New real estate' : 'New listing'}: ${n.listingTitle || (isHousing ? 'Real estate' : 'Marketplace')}`,
      href: n.listing ? (isHousing ? '#/real-estate' : '#/marketplace') : null,
      linkLabel: isHousing ? 'View Real estate' : 'View Marketplace',
    }
  }
  if (n.kind === 'club_event') {
    const club = n.clubName || 'A followed club'
    return {
      title: `${club} posted an event: ${n.clubEventTitle}`,
      href: n.clubEvent ? `#/events/${n.clubEvent}` : null,
      linkLabel: 'View event',
    }
  }
  if (n.kind === 'club_post') {
    const club = n.clubName || 'A followed club'
    const snippet = n.clubPostBody ? `: ${n.clubPostBody}` : ''
    return {
      title: `New update from ${club}${snippet}`,
      href: n.club ? `#/clubs/${n.club}` : null,
      linkLabel: 'View club',
    }
  }
  if (n.kind === 'club_join_request') {
    const club = n.clubName || 'your club'
    return {
      title: `${n.actorName} requested to join ${club}`,
      href: '#/club-studio',
      linkLabel: 'Review in Club Studio',
    }
  }
  if (n.kind === 'club_join_accepted') {
    const club = n.clubName || 'a club'
    return {
      title: `Your request to join ${club} was accepted`,
      href: n.club ? `#/clubs/${n.club}` : null,
      linkLabel: 'View club',
    }
  }
  return { title: `${n.actorName} posted an update`, href: null, linkLabel: '' }
}

// Top-level 15s notification poller shared across Community, Marketplace, and Real estate.
export default function useNotifications(hash) {
  const { userId } = useAuthUserId()
  const client = useQueryClient()
  const [toast, setToast] = useState(null)
  const lastKeyRef = useRef(null)
  const onActivityRef = useRef(false)
  onActivityRef.current = hash.startsWith('#/activity')

  const { data: notifications = [] } = useQuery({
    queryKey: queryKeys.notifications(userId),
    queryFn: ({ signal }) => apiRequest('/notifications?limit=30', { signal }),
    enabled: Boolean(userId),
    staleTime: 10_000,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  })

  useEffect(() => {
    if (!userId) {
      setToast(null)
      lastKeyRef.current = null
      return
    }
    const latest = notifications.find((n) => !n.read)
    const nextKey = latest ? latest.id : ''
    if (lastKeyRef.current !== null && nextKey && nextKey !== lastKeyRef.current) {
      setToast({
        text: formatNotification(latest).title,
        href: onActivityRef.current ? null : '#/activity',
      })
      if (latest.kind === 'listing') {
        client.invalidateQueries({ queryKey: queryKeys.listingsRoot(userId) })
      }
    }
    lastKeyRef.current = nextKey
  }, [userId, notifications, client])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  const markRead = useCallback(async (id) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'POST' })
    client.setQueryData(queryKeys.notifications(userId), (current) => (
      current ? current.map((n) => (n.id === id ? { ...n, read: true } : n)) : current
    ))
  }, [client, userId])

  const markAllRead = useCallback(async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' })
    client.setQueryData(queryKeys.notifications(userId), (current) => (
      current ? current.map((n) => ({ ...n, read: true })) : current
    ))
  }, [client, userId])

  return {
    notifications: userId ? notifications : [],
    unreadCount: userId ? notifications.filter((n) => !n.read).length : 0,
    toast,
    dismissToast: () => setToast(null),
    markRead,
    markAllRead,
  }
}
