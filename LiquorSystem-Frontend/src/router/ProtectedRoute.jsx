import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/authStore'

// Sin sesión → login. Con sesión pero sin el permiso requerido → inicio.
export function ProtectedRoute({ permission }) {
  const { user, loading, hasPermission } = useAuth()

  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (permission && !hasPermission(permission)) return <Navigate to="/" replace />

  return <Outlet />
}
