/**
 * Firebase configuration — ResQNet
 *
 * All values are read from Vite environment variables (VITE_ prefix).
 * Set them in .env.local (never commit .env.local to version control).
 *
 * See .env.example for the full list of required variables.
 *
 * Fallback Mode:
 * If VITE_FIREBASE_API_KEY is not defined, the app automatically runs in
 * "Auth Fallback Mode", mock-authenticating Google Sign-In locally so the
 * frontend remains fully functional without crashing.
 */

import { initializeApp, getApps, getApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID

export const isFirebaseConfigured = !!(apiKey && projectId)

let app = null
let authInstance: Auth | null = null

if (isFirebaseConfigured) {
  const firebaseConfig = {
    apiKey,
    authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId,
    storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId:             import.meta.env.VITE_FIREBASE_APP_ID,
  }

  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  authInstance = getAuth(app)
} else {
  console.warn(
    'ResQNet: Firebase API Key is not configured. Running in local Google Auth Mock Mode.'
  )
}

export const auth = authInstance
export default app
