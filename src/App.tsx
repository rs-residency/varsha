import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { GameProvider, useGame } from './context/GameContext'
import { FeedbackProvider } from './context/FeedbackContext'
import { configured } from './lib/supabase'
import { Spinner, Glass, PageSkeleton, Backdrop } from './components/ui'
import { Shell } from './components/Shell'
import AuthPage, { ResetPassword } from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
const DayPage = lazy(() => import('./pages/DayPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const QuestsPage = lazy(() => import('./pages/QuestsPage'))
const AchievementsPage = lazy(() => import('./pages/AchievementsPage'))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function Gate() {
  const { loading, error } = useGame(); const reload = () => location.reload()
  if (loading) return <div className="min-h-[100dvh] relative"><Backdrop /><div className="relative z-10 max-w-xl mx-auto px-4 pt-8"><PageSkeleton /></div></div>
  if (error) return <div className="min-h-screen flex items-center justify-center p-6"><Glass className="p-6 max-w-md text-center"><h2 className="text-lg font-semibold mb-2">Couldn&apos;t load your data</h2>
    <p className="muted text-sm mb-4">{error}. Check that the SQL migrations have been applied to your Supabase project.</p><button className="btn btn-primary" onClick={reload}>Try again</button></Glass></div>
  return <Shell><Suspense fallback={<PageSkeleton />}><Routes>
    <Route path="/" element={<Dashboard />} /><Route path="/day/:date" element={<DayPage />} /><Route path="/calendar" element={<CalendarPage />} />
    <Route path="/quests" element={<QuestsPage />} /><Route path="/achievements" element={<AchievementsPage />} /><Route path="/analytics" element={<AnalyticsPage />} />
    <Route path="/profile" element={<ProfilePage />} /><Route path="/settings" element={<SettingsPage />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes></Suspense></Shell>
}
function Root() {
  const { session, loading, recovery } = useAuth()
  if (!configured) return <div className="min-h-[100dvh] flex items-center justify-center p-6"><Backdrop /><Glass className="p-6 max-w-md relative z-10"><h1 className="text-xl font-bold mb-2">Connect Supabase</h1>
    <p className="muted text-sm">Copy <code>.env.example</code> to <code>.env</code> and set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev server. On Cloudflare Pages, add them as environment variables.</p></Glass></div>
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner /></div>
  if (recovery) return <ResetPassword />
  if (!session) return <AuthPage />
  return <FeedbackProvider><GameProvider key={session.user.id}><Gate /></GameProvider></FeedbackProvider>
}
export default function App() { return <AuthProvider><Root /></AuthProvider> }
