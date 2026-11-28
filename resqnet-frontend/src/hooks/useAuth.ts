/**
 * useAuth — ResQNet
 *
 * The single hook every component uses to interact with authentication.
 * Components never import AuthContext, authService, or Firebase directly.
 *
 * @example
 *   const { user, signInWithGoogle, signOut, loading } = useAuth()
 */

import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from '../context/AuthContext'

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>. Wrap your app in <AuthProvider>.')
  }
  return ctx
}
