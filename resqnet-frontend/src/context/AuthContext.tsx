/**
 * AuthContext — ResQNet
 *
 * Provides the auth state (current user, loading, error) to the entire app.
 * Wraps authService so no component ever imports Firebase directly.
 *
 * Usage:
 *   import { useAuth } from '../hooks/useAuth'
 *   const { user, signInWithGoogle, signOut, loading } = useAuth()
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import {
  type AppUser,
  type AuthServiceError,
  signInWithGoogle   as serviceSignInWithGoogle,
  signInWithEmail    as serviceSignInWithEmail,
  signOut            as serviceSignOut,
  onAuthStateChange,
} from '../services/authService'

/* ─── Shape ──────────────────────────────────────────────────────────────── */

export interface AuthContextValue {
  /** The authenticated user, or null if not signed in. */
  user:            AppUser | null
  /** True while Firebase or SessionStorage is resolving the initial auth state. */
  initialising:    boolean
  /** True during a sign-in or sign-out operation. */
  loading:         boolean
  /** Last auth error — cleared on next auth attempt. */
  authError:       AuthServiceError | null

  signInWithGoogle: () => Promise<AppUser | null>
  signInWithEmail:  (email: string, password: string) => Promise<AppUser | null>
  signOut:          () => Promise<void>
  clearAuthError:   () => void
}

/* ─── Context ────────────────────────────────────────────────────────────── */

const AuthContext = createContext<AuthContextValue | null>(null)

/* ─── Provider ───────────────────────────────────────────────────────────── */

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,         setUser]         = useState<AppUser | null>(null)
  const [initialising, setInitialising] = useState(true)
  const [loading,      setLoading]      = useState(false)
  const [authError,    setAuthError]    = useState<AuthServiceError | null>(null)

  /* Subscribe to Firebase auth state or restore from sessionStorage once on mount */
  useEffect(() => {
    // 1. Check if there is a persisted mock google user
    const googleUserStr = sessionStorage.getItem('resqnet_google_mock_user')
    if (googleUserStr) {
      try {
        const googleUser = JSON.parse(googleUserStr) as AppUser
        setUser(googleUser)
        setInitialising(false)
        return
      } catch (e) {
        sessionStorage.removeItem('resqnet_google_mock_user')
      }
    }

    // 2. Otherwise fall back to Firebase's persisted session
    const unsubscribe = onAuthStateChange((appUser) => {
      setUser(appUser)
      setInitialising(false)
    })
    return unsubscribe
  }, [])

  /* ── Actions ── */

  const signInWithGoogle = useCallback(async (): Promise<AppUser | null> => {
    setLoading(true)
    setAuthError(null)
    try {
      const appUser = await serviceSignInWithGoogle()
      setUser(appUser)
      return appUser
    } catch (err) {
      const authErr = err as AuthServiceError
      setAuthError(authErr)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AppUser | null> => {
    setLoading(true)
    setAuthError(null)
    try {
      const appUser = await serviceSignInWithEmail(email, password)
      setUser(appUser)
      return appUser
    } catch (err) {
      const authErr = err as AuthServiceError
      setAuthError(authErr)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  const signOut = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      await serviceSignOut()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const clearAuthError = useCallback(() => setAuthError(null), [])

  const value: AuthContextValue = {
    user,
    initialising,
    loading,
    authError,
    signInWithGoogle,
    signInWithEmail,
    signOut,
    clearAuthError,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/* ─── Raw context export (used only by useAuth hook) ─────────────────────── */
export { AuthContext }
