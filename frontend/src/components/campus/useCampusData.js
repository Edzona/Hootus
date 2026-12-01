import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/api'
import { queryKeys } from '../../lib/queryClient'
import { useAuthUserId } from '../../lib/useAuth'
import { CampusAction } from '../../../../backend/src/types/campusAction'
import { emptyCampus, normalizeCampus } from './campusData'

export default function useCampusData() {
  const { userId, authError } = useAuthUserId()
  const queryClient = useQueryClient()
  const [revealed, setRevealed] = useState([])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const mutationRef = useRef(false)
  const initializedUserRef = useRef(null)
  const revealNextRef = useRef(false)

  const campusQuery = useQuery({
    queryKey: queryKeys.campus(userId),
    queryFn: async ({ signal }) => ({
      ...normalizeCampus(await apiRequest('/campus?limit=100', { signal })),
      ownerId: userId,
    }),
    enabled: Boolean(userId),
    staleTime: 15_000,
    refetchInterval: () => (mutationRef.current ? false : 15_000),
    refetchIntervalInBackground: false,
  })

  useEffect(() => {
    setRevealed([])
    setNotice('')
    setBusy(false)
    mutationRef.current = false
    initializedUserRef.current = null
    revealNextRef.current = false
  }, [userId])

  useEffect(() => {
    const payload = campusQuery.data
    if (!userId || !payload || payload.ownerId !== userId) return
    if (initializedUserRef.current !== userId || revealNextRef.current) {
      setRevealed(payload.posts.map((post) => post.id))
      initializedUserRef.current = userId
      revealNextRef.current = false
    }
  }, [userId, campusQuery.data])

  const mutate = useCallback(async (path, body, message, reveal = false) => {
    if (mutationRef.current || !userId) return false
    mutationRef.current = true
    setBusy(true)
    try {
      await apiRequest(path, { method: path.startsWith('/campus/actions/') ? 'PUT' : 'POST', body })
      if (reveal) revealNextRef.current = true
      await queryClient.invalidateQueries({ queryKey: queryKeys.campus(userId) })
      const fresh = queryClient.getQueryData(queryKeys.campus(userId))
      setNotice(fresh ? message : `${message} Refresh the page to see the latest state.`)
      return true
    } catch (err) {
      setNotice(`Change not saved. ${err.message}`)
      return false
    } finally {
      mutationRef.current = false
      setBusy(false)
    }
  }, [queryClient, userId])

  const hasData = !!campusQuery.data && campusQuery.data.ownerId === userId
  const snapshot = hasData ? campusQuery.data : emptyCampus
  const allPosts = [...snapshot.posts, ...snapshot.savedPosts.filter(post => !snapshot.posts.some(item => item.id === post.id))]
  const act = (action, id, active, message) => mutate(`/campus/actions/${action}/${id}`, { active }, message)
  const error = authError || campusQuery.error?.message || ''

  return {
    ...snapshot,
    posts: snapshot.posts.filter(post => revealed.includes(post.id)),
    allPosts,
    following: snapshot.clubs.filter(club => club.following).map(club => club.id),
    attending: snapshot.events.filter(event => event.attending).map(event => event.id),
    saved: snapshot.savedPosts.map(post => post.id),
    liked: allPosts.filter(post => post.liked).map(post => post.id),
    incomingCount: snapshot.posts.filter(post => !revealed.includes(post.id)).length,
    incomingClubIds: snapshot.posts.filter(post => !revealed.includes(post.id)).map(post => post.club),
    revealPosts: () => setRevealed(snapshot.posts.map(post => post.id)),
    follow: id => { const club = snapshot.clubs.find(club => club.id === id); return club && act(CampusAction.Follow, id, !club.following, club.following ? `Unfollowed ${club.name}.` : `Following ${club.name}.`) },
    save: id => act(CampusAction.Save, id, !snapshot.savedPosts.some(post => post.id === id), 'Saved posts updated.'),
    like: id => act(CampusAction.Like, id, !allPosts.find(post => post.id === id)?.liked, 'Like updated.'),
    rsvp: id => act(CampusAction.Rsvp, id, !snapshot.events.find(event => event.id === id)?.attending, 'Your RSVP has been updated.'),
    publish: (clubId, body) => mutate(`/campus/clubs/${clubId}/posts`, body, 'Club update published.', true),
    refresh: () => campusQuery.refetch().then((res) => res.data),
    loading: userId === undefined || (Boolean(userId) && !hasData && !error),
    signInRequired: userId === null,
    hasData, busy, error, notice, setNotice,
  }
}
