/**
 * authService.ts — ResQNet Authentication Service
 *
 * This is the SINGLE place where Firebase Auth is called.
 * All components interact with auth through AuthContext / useAuth.
 *
 * Fallback Mode:
 * If Firebase is not configured, this service acts as a mock provider,
 * emulating the Google Sign-in flow and persisting mock user state in
 * SessionStorage, preventing app crashes.
 */

import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
  type Unsubscribe,
} from 'firebase/auth'
import { auth, isFirebaseConfigured } from '../firebase/firebaseConfig'

/** Normalised user shape exposed to the rest of the app. */
export interface AppUser {
  uid:          string
  displayName:  string
  email:        string
  photoURL:     string | null
  idToken:      string
  provider:     'google' | 'password' | 'demo'
}

/** Possible auth error categories (for user-friendly messages). */
export type AuthErrorCode =
  | 'popup-closed'
  | 'popup-blocked'
  | 'network-error'
  | 'account-exists'
  | 'unknown'

export interface AuthServiceError {
  code:    AuthErrorCode
  message: string
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function categoriseError(err: unknown): AuthServiceError {
  const code = (err as { code?: string })?.code ?? ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return { code: 'popup-closed', message: 'Sign-in was cancelled. Please try again.' }
  }
  if (code === 'auth/popup-blocked') {
    return { code: 'popup-blocked', message: 'Pop-up was blocked. Allow pop-ups for this site and try again.' }
  }
  if (code === 'auth/network-request-failed') {
    return { code: 'network-error', message: 'Network error. Check your connection and try again.' }
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return { code: 'account-exists', message: 'An account with this email already exists using a different sign-in method.' }
  }
  if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
    return { code: 'unknown', message: 'No account found with this email. Please check your email or create an account.' }
  }
  if (code === 'auth/wrong-password') {
    return { code: 'unknown', message: 'Incorrect password. Please try again.' }
  }
  if (code === 'auth/email-already-in-use') {
    return { code: 'account-exists', message: 'An account with this email already exists. Please sign in instead.' }
  }
  if (code === 'auth/weak-password') {
    return { code: 'unknown', message: 'Password is too weak. Use at least 6 characters.' }
  }
  if (code === 'auth/invalid-email') {
    return { code: 'unknown', message: 'Invalid email address.' }
  }
  if (code === 'auth/operation-not-allowed') {
    return { code: 'unknown', message: 'This sign-in method is not enabled. Please contact support.' }
  }
  return { code: 'unknown', message: 'Authentication failed. Please try again.' }
}

async function firebaseUserToAppUser(user: User, provider: AppUser['provider']): Promise<AppUser> {
  const idToken = await user.getIdToken()
  return {
    uid:         user.uid,
    displayName: user.displayName ?? user.email?.split('@')[0] ?? 'ResQNet User',
    email:       user.email ?? '',
    photoURL:    user.photoURL,
    idToken,
    provider,
  }
}

/* ─── Public API ─────────────────────────────────────────────────────────── */

const googleProvider = new GoogleAuthProvider()
if (googleProvider) {
  googleProvider.addScope('profile')
  googleProvider.addScope('email')
  googleProvider.setCustomParameters({ prompt: 'select_account' })
}

/**
 * Open Google sign-in popup and return the authenticated AppUser.
 */
export async function signInWithGoogle(): Promise<AppUser> {
  if (!isFirebaseConfigured || !auth) {
    // Auth Fallback Mode: return mock user after a brief delay
    await new Promise(r => setTimeout(r, 1200))
    const mockUser: AppUser = {
      uid:         'google-mock-12345',
      displayName: 'Google Demo User',
      email:       'google-demo@resqnet.in',
      photoURL:    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80',
      idToken:     'mock-google-id-token-xyz',
      provider:    'google',
    }
    sessionStorage.setItem('resqnet_google_mock_user', JSON.stringify(mockUser))
    return mockUser
  }

  try {
    const result = await signInWithPopup(auth, googleProvider)
    return firebaseUserToAppUser(result.user, 'google')
  } catch (err) {
    throw categoriseError(err)
  }
}

/**
 * Sign in with email and password.
 */
export async function signInWithEmail(email: string, password: string): Promise<AppUser> {
  if (!isFirebaseConfigured || !auth) {
    // Auth Fallback Mode: return mock user after a brief delay
    await new Promise(r => setTimeout(r, 800))
    const mockUser: AppUser = {
      uid:         'email-mock-12345',
      displayName: email.split('@')[0],
      email:       email,
      photoURL:    null,
      idToken:     'mock-email-id-token-xyz',
      provider:    'password',
    }
    sessionStorage.setItem('resqnet_google_mock_user', JSON.stringify(mockUser))
    return mockUser
  }

  try {
    const result = await signInWithEmailAndPassword(auth, email, password)
    return firebaseUserToAppUser(result.user, 'password')
  } catch (err) {
    throw categoriseError(err)
  }
}

/**
 * Sign out the current user.
 */
export async function signOut(): Promise<void> {
  sessionStorage.removeItem('resqnet_google_mock_user')
  if (isFirebaseConfigured && auth) {
    await firebaseSignOut(auth)
  }
}

/**
 * Subscribe to auth state changes.
 */
export function onAuthStateChange(
  callback: (user: AppUser | null) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !auth) {
    // Auth Fallback Mode: Check sessionStorage for persisted mock Google user
    const mockUserStr = sessionStorage.getItem('resqnet_google_mock_user')
    if (mockUserStr) {
      try {
        callback(JSON.parse(mockUserStr) as AppUser)
      } catch (e) {
        callback(null)
      }
    } else {
      callback(null)
    }
    // Return dummy unsubscribe function
    return () => {}
  }

  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      callback(null)
      return
    }
    try {
      const appUser = await firebaseUserToAppUser(firebaseUser, 'google')
      callback(appUser)
    } catch {
      callback(null)
    }
  })
}

/**
 * Get a fresh ID token for the current user.
 */
export async function getFreshIdToken(): Promise<string | null> {
  if (!isFirebaseConfigured || !auth) {
    return 'mock-google-id-token-xyz'
  }
  const user = auth.currentUser
  if (!user) return null
  return user.getIdToken(/* forceRefresh */ true)
}
