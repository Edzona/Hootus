import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuthUserId, useMyProfile } from '../lib/useAuth'

export default function AccountStatus() {
  const { userId } = useAuthUserId()
  const { data: profile, error: profileError } = useMyProfile(userId)
  const [signOutError, setSignOutError] = useState('')

  if (!userId) return null
  const error = signOutError || profileError?.message || ''

  return (
    <aside className="border-b-2 border-ink bg-sun px-5 py-3 font-mono text-sm" aria-live="polite">
      {error || (profile ? `Signed in as ${profile.full_name || profile.email}` : 'Loading your profile…')}
      <a href="#/profile" className="ml-4 underline">My profile</a>
      <button className="ml-4 underline" onClick={async () => {
        const { error: nextError } = await supabase.auth.signOut()
        if (nextError) setSignOutError(nextError.message)
      }}>Sign out</button>
    </aside>
  )
}
