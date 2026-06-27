import { useEffect } from 'react'
import { useAuthStore } from '@/stores'
import { authService } from '@/services'

export function useAuth() {
  const { user, session, profile, isLoading, setUser, setSession, setProfile, setLoading, reset } = useAuthStore()

  useEffect(() => {
    // Get initial session
    authService.getSession().then((session) => {
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        authService.getProfile(session.user.id).then(setProfile).catch(console.error)
      }
      setLoading(false)
    }).catch(() => {
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = authService.onAuthStateChange(async (_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        authService.getProfile(session.user.id).then(setProfile).catch(console.error)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [setUser, setSession, setProfile, setLoading])

  return { user, session, profile, isLoading, reset }
}
