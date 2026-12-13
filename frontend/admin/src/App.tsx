import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LinearProgress from '@mui/material/LinearProgress'
import AuthProvider from './auth/AuthProvider.tsx'
import RequireAuth, { RequireAdmin } from './auth/RequireAuth.tsx'
import AdminLayout from './components/AdminLayout.tsx'
import AccountPage from './pages/AccountPage.tsx'
import DashboardPage from './pages/DashboardPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'

// The ticket pages pull in the DataGrid, so they load on first visit
const TicketsPage = lazy(() => import('./pages/TicketsPage.tsx'))
const TicketDetailPage = lazy(() => import('./pages/TicketDetailPage.tsx'))
const TeamPage = lazy(() => import('./pages/TeamPage.tsx'))

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route
            path="team"
            element={
              <RequireAdmin>
                <Suspense fallback={<LinearProgress aria-label="Loading page" />}>
                  <TeamPage />
                </Suspense>
              </RequireAdmin>
            }
          />
          <Route
            path="tickets"
            element={
              <Suspense fallback={<LinearProgress aria-label="Loading page" />}>
                <TicketsPage />
              </Suspense>
            }
          />
          <Route
            path="tickets/:id"
            element={
              <Suspense fallback={<LinearProgress aria-label="Loading page" />}>
                <TicketDetailPage />
              </Suspense>
            }
          />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  )
}
