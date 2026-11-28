import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ToastProvider } from './components/ui/Toast'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/auth/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import AppLayout from './components/layout/AppLayout'

import ErrorBoundary from './components/ui/ErrorBoundary'
import Loader from './components/ui/Loader'
import NotFoundPage from './pages/NotFoundPage'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const LiveMapPage = lazy(() => import('./pages/LiveMapPage'))
const EvacuationPage = lazy(() => import('./pages/EvacuationPage'))
const CommunityPage = lazy(() => import('./pages/CommunityPage'))
const RegionsPage = lazy(() => import('./pages/RegionsPage'))
const AlertsPage = lazy(() => import('./pages/AlertsPage'))
const ResQReliefPage = lazy(() => import('./pages/ResQReliefPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))

function AnimatedRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* ── Public ─────────────────────────────────────────── */}
        <Route path="/" element={<LoginPage />} />

        {/* ── Protected (requires Firebase auth) ─────────────── */}
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard"  element={<DashboardPage />}  />
            <Route path="live-map"   element={<LiveMapPage />}    />
            <Route path="evacuation" element={<EvacuationPage />} />
            <Route path="community"  element={<CommunityPage />}  />
            <Route path="regions"    element={<RegionsPage />}    />
            <Route path="alerts"     element={<AlertsPage />}     />
            <Route path="resqrelief" element={<ResQReliefPage />} />
            <Route path="settings"   element={<SettingsPage />}   />
            <Route path="profile"    element={<ProfilePage />}    />
          </Route>
        </Route>

        {/* ── Fallback ────────────────────────────────────────── */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AnimatePresence>
  )
}

/**
 * Provider order (outermost → innermost):
 *   BrowserRouter  →  ToastProvider  →  AuthProvider
 *
 * AuthProvider needs Router (for Navigate in ProtectedRoute) but must
 * wrap AppLayout so every page can call useAuth().
 * ToastProvider wraps everything so auth flows can fire toasts.
 */
export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Suspense fallback={<div className="h-screen w-full flex items-center justify-center bg-bg"><Loader size="xl" /></div>}>
              <AnimatedRoutes />
            </Suspense>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
