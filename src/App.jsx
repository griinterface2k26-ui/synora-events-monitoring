import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { SettingsProvider } from './contexts/SettingsContext'
import { ToastProvider } from './contexts/ToastContext'
import { PublicLayout } from './layouts/PublicLayout'
import { AdminLayout } from './layouts/AdminLayout'
import { ProtectedAdminRoute } from './components/common/ProtectedAdminRoute'
import { HomePage } from './pages/HomePage'
import { CoordinatorEntryPage } from './pages/CoordinatorEntryPage'
import { AdminLoginPage } from './pages/AdminLoginPage'
import { AdminDashboardPage } from './pages/AdminDashboardPage'
import { AdminEventsPage } from './pages/AdminEventsPage'
import { AdminParticipantsPage } from './pages/AdminParticipantsPage'
import { AdminRegistrationDbPage } from './pages/AdminRegistrationDbPage'
import { AdminWinnersPage } from './pages/AdminWinnersPage'
import { LiveResultsPage } from './pages/LiveResultsPage'
import { CertificatesPage } from './pages/CertificatesPage'
import { AdminReportsPage } from './pages/AdminReportsPage'
import { AdminSettingsPage } from './pages/AdminSettingsPage'

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <SettingsProvider>
          <AuthProvider>
            <Routes>
              {/* Public Portal Routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/entry" element={<CoordinatorEntryPage />} />
                <Route path="/certificates" element={<CertificatesPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
              </Route>

              {/* Dedicated Fullscreen-Friendly Auditorium Live Display */}
              <Route path="/live" element={<LiveResultsPage />} />

              {/* Protected Super Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedAdminRoute>
                    <AdminLayout />
                  </ProtectedAdminRoute>
                }
              >
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="events" element={<AdminEventsPage />} />
                <Route path="registration-db" element={<AdminRegistrationDbPage />} />
                <Route path="participants" element={<AdminParticipantsPage />} />
                <Route path="winners" element={<AdminWinnersPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </SettingsProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
