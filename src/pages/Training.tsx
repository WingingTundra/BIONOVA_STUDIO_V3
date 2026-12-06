import { Navigate, useLocation } from 'react-router-dom'

export default function Training() {
  const location = useLocation()
  const search = location.search || ''

  // Immediately forward legacy /training to /departments/questions preserving query parameters
  return <Navigate to={`/departments/questions${search}`} replace />
}
