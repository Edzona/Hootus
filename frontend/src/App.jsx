import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import HubNav from './components/HubNav'
import { supabase } from './lib/supabase'
import { createDashboardRedirect } from './lib/authRedirect'
import { queryClient } from './lib/queryClient'
import useNotifications from './lib/useNotifications'

const LandingPage = lazy(() => import('./components/LandingPage'))
const SignUp = lazy(() => import('./components/SignUp'))
const AccountStatus = lazy(() => import('./components/AccountStatus'))
const Admin = lazy(() => import('./components/Admin'))
const Moderation = lazy(() => import('./components/Moderation'))
const Campus = lazy(() => import('./components/campus/Campus'))
const Marketplace = lazy(() => import('./components/Marketplace'))
const RealEstate = lazy(() => import('./components/RealEstate'))

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash)
  const notif = useNotifications(hash)
  const lastUserIdRef = useRef(null)

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (!supabase) return
    const redirect = createDashboardRedirect({
      getHash: () => window.location.hash,
      navigate: (nextHash) => { window.location.hash = nextHash },
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user?.id ?? null
      if (event === 'SIGNED_OUT' || (lastUserIdRef.current && nextUserId !== lastUserIdRef.current)) {
        queryClient.clear()
      }
      lastUserIdRef.current = nextUserId
      redirect(event, session)
    })
    return () => subscription.unsubscribe()
  }, [])

  const toast = notif.toast && (
    <div
      className="fixed bottom-6 right-6 z-50 flex w-[min(420px,calc(100vw-32px))] items-start justify-between gap-4 border-2 border-ink bg-sun px-5 py-4 text-ink shadow-hard"
      role="status"
      aria-live="polite"
    >
      <div className="min-w-0">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/70">New activity</p>
        <p className="mt-1 text-sm font-bold leading-snug text-ink">{notif.toast.text}</p>
        {notif.toast.href && (
          <a
            href={notif.toast.href}
            className="mt-2.5 inline-block border-2 border-ink bg-white px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-ink hover:bg-paper"
            onClick={notif.dismissToast}
          >
            View activity →
          </a>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={notif.dismissToast}
        className="shrink-0 font-mono text-xl font-bold leading-none text-ink/70 hover:text-ink"
      >
        ×
      </button>
    </div>
  )

  const routeFallback = <div className="min-h-screen bg-paper" aria-busy="true" />
  const hubFallback = <div className="min-h-screen bg-white" aria-busy="true" />

  if (hash.startsWith('#/admin')) return <Suspense fallback={routeFallback}><Admin />{toast}</Suspense>
  if (hash.startsWith('#/moderation')) return <Suspense fallback={routeFallback}><Moderation />{toast}</Suspense>

  if (hash.startsWith('#/marketplace')) return <><HubNav hash={hash} unreadCount={notif.unreadCount} /><Suspense fallback={hubFallback}><Marketplace /></Suspense>{toast}</>
  if (hash.startsWith('#/real-estate')) return <><HubNav hash={hash} unreadCount={notif.unreadCount} /><Suspense fallback={hubFallback}><RealEstate /></Suspense>{toast}</>

  if (/^#\/(dashboard|clubs|events|activity|saved|profile|club-studio)(\/|$)/.test(hash)) {
    return <><HubNav hash={hash} unreadCount={notif.unreadCount} /><Suspense fallback={hubFallback}><Campus hash={hash} notif={notif} /></Suspense>{toast}</>
  }

  if (hash.startsWith('#/signup')) {
    return <Suspense fallback={routeFallback}><AccountStatus /><SignUp /></Suspense>
  }

  return <Suspense fallback={routeFallback}><LandingPage /></Suspense>
}
