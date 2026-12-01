import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from './api'
import { queryKeys } from './queryClient'
import { supabase } from './supabase'

export function useAuthUserId() {
  const [userId, setUserId] = useState(() => (supabase ? undefined : null))
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setUserId(null)
      return
    }
    let active = true
    let authEventSeen = false
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true
      if (active) {
        setAuthError('')
        setUserId(session?.user?.id ?? null)
      }
    })
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active || authEventSeen) return
        if (error) setAuthError(error.message)
        setUserId(data.session?.user?.id ?? null)
      })
      .catch(() => {
        if (active && !authEventSeen) {
          setUserId(null)
          setAuthError('Sign-in could not be checked. Please sign in again.')
        }
      })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  return { userId, authError }
}

export function useMyProfile(userId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.profile(userId),
    queryFn: ({ signal }) => apiRequest('/profile/me', { signal }),
    enabled: Boolean(userId) && enabled,
    staleTime: 5 * 60_000,
  })
}
