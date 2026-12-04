import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setAccessToken, setUnauthorizedHandler } from '../services/api.js'
import { hasSupabaseConfig, supabase } from '../services/supabase.js'

const AuthContext = createContext(null)
const destinations = { STUDENT: '/student', ORGANIZER: '/organizer', ADMIN: '/admin' }

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  const loadProfile = useCallback(async (nextSession) => {
    setSession(nextSession || null)
    setAccessToken(nextSession?.access_token || null)
    if (!nextSession) { setUser(null); return }
    try {
      const profile = await api.get('/auth/me')
      setUser(profile)
    } catch (error) {
      setUser(null)
      setAuthError(error.message)
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => { supabase?.auth.signOut(); setSession(null); setUser(null) })
    if (!supabase) { setLoading(false); return undefined }
    let alive = true
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) setAuthError(error.message)
      if (alive) await loadProfile(data.session)
      if (alive) setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!alive) return
      setSession(nextSession)
      setAccessToken(nextSession?.access_token || null)
      if (!nextSession) setUser(null)
      else queueMicrotask(() => loadProfile(nextSession))
    })
    return () => { alive = false; listener.subscription.unsubscribe(); setUnauthorizedHandler(null) }
  }, [loadProfile])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase sign-in is not configured. Copy frontend/.env.example to frontend/.env and add your project values.')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    setAuthError('')
    setSession(data.session)
    setAccessToken(data.session.access_token)
    const profile = await api.get('/auth/me')
    setUser(profile)
    return profile
  }, [])

  const signUp = useCallback(async (email, password, fullName) => {
    if (!supabase) throw new Error('Supabase sign-up is not configured. Copy frontend/.env.example to frontend/.env and add your project values.')
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
    if (error) throw error
    if (data.session) {
      setSession(data.session)
      setAccessToken(data.session.access_token)
      const profile = await api.get('/auth/me')
      setUser(profile)
      return { profile, needsEmailConfirmation: false }
    }
    return { profile: null, needsEmailConfirmation: true }
  }, [])

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut()
    setSession(null); setUser(null); setAccessToken(null)
  }, [])

  const value = useMemo(() => ({ session, user, loading, authError, hasSupabaseConfig, signIn, signUp, signOut, homeForRole: destinations[user?.role] || '/' }), [session, user, loading, authError, signIn, signUp, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
