export function createDashboardRedirect({ getHash, navigate }) {
  let previousUserId

  return (event, session) => {
    const userId = session?.user.id ?? null
    const newSignIn = event === 'SIGNED_IN' && previousUserId !== undefined && previousUserId !== userId
    previousUserId = userId
    if (!session || (event !== 'INITIAL_SESSION' && event !== 'SIGNED_IN')) return

    const hash = getHash()
    const onEntryPage = hash === '' || hash === '#' || hash === '#/' || /^#\/signup(?:[/?]|$)/.test(hash)
    if (onEntryPage || newSignIn) {
      navigate('#/dashboard')
    }
  }
}
