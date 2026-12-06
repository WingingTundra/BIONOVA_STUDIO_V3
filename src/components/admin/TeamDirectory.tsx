import { useEffect, useState } from 'react'
import { apiJson } from '@/lib/api'
import type { TeamMember } from '@/lib/team'
import { AboutVideoManager } from './AboutVideoManager'
import { TeamManager } from './TeamManager'

export function TeamDirectory() {
  const [rows, setRows] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    apiJson('/api/cms/team')
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <AboutVideoManager />
      {loading ? (
        <p role="status" className="text-xs text-slate-500">
          در حال دریافت اعضا…
        </p>
      ) : error ? (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      ) : (
        <TeamManager members={rows} onChanged={setRows} />
      )}
    </div>
  )
}
