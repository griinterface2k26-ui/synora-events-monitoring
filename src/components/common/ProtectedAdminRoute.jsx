import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { CampusBackdrop } from './CampusBackdrop'
import { LoadingSpinner } from './LoadingSpinner'

export function ProtectedAdminRoute({ children }) {
  const { isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center">
        <CampusBackdrop variant="light" />
        <div className="relative z-10 saas-card rounded-2xl px-8 py-6">
          <LoadingSpinner label="Verifying administrator session..." />
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }

  return children
}

