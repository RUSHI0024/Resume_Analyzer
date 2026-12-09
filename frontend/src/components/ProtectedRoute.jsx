import { Navigate } from 'react-router-dom'
import { useSession } from '../lib/useSession.js'

// Renders children only with a session; otherwise sends the visitor to /login.
export default function ProtectedRoute({ children }) {
  const session = useSession()

  // undefined = still checking, so a reload does not flash the login page.
  if (session === undefined) return null
  if (!session) return <Navigate to="/login" replace />
  return children
}
