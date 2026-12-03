import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LinearProgress from '@mui/material/LinearProgress'
import AuthProvider from './auth/AuthProvider.jsx'
import RequireAuth from './auth/RequireAuth.jsx'
import AdminLayout from './components/AdminLayout.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

// The ticket pages pull in the DataGrid, so they load on first visit
const TicketsPage = lazy(() => import('./pages/TicketsPage.jsx'))
const TicketDetailPage = lazy(() => import('./pages/TicketDetailPage.jsx'))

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
