import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

/* Wraps the pages that need a logged-in user. */
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success" role="status"></div>
        <p className="mt-3 mm-muted">Checking your session...</p>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  return children
}
