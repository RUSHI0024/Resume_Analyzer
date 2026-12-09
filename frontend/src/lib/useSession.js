import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient.js'

// Current Supabase session. undefined = first check still in flight.
export function useSession() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null))

    // Keeps the UI correct after sign-in and sign-out.
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return session
}
