import { Navigate, useParams } from 'react-router-dom'

const LEGACY_SERVICE_MAP: Record<string, string> = {
  s1: '/services/request/srv-spss-stata',
  s2: '/services/request/srv-systematic-review-advisory',
  s3: '/services/request/srv-spss-stata',
  s4: '/services/request/srv-literary-editing'
}

export default function ServiceOrder() {
  const { serviceId } = useParams<{ serviceId?: string }>()
  if (serviceId && LEGACY_SERVICE_MAP[serviceId]) {
    return <Navigate to={LEGACY_SERVICE_MAP[serviceId]} replace />
  }
  if (serviceId) {
    return <Navigate to={`/services/request/${encodeURIComponent(serviceId)}`} replace />
  }
  return <Navigate to="/services" replace />
}
