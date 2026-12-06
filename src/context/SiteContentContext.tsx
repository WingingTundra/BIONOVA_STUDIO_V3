import { siteCopy } from '@/lib/sitePresentation'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiJson } from '@/lib/api'

const SITE_CONTENT_CACHE_KEY = 'bionova_site_content_v1'

interface SiteContentContextValue {
  getContent: (key: string, fallback: string) => string
  getRawContent: (key: string, fallback?: string) => string
  reloadContent: () => Promise<void>
}

const Context = createContext<SiteContentContextValue>({
  getContent: (_key, fallback) => fallback,
  getRawContent: (_key, fallback = '') => fallback,
  reloadContent: async () => {}
})

function readCachedSiteContent(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SITE_CONTENT_CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Record<string, string>>(readCachedSiteContent)

  const reloadContent = useCallback(async () => {
    try {
      const next = await apiJson<Record<string, string>>('/api/site/content')
      if (next && typeof next === 'object') {
        setData(next)
        try {
          localStorage.setItem(SITE_CONTENT_CACHE_KEY, JSON.stringify(next))
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch {
      // non-blocking
    }
  }, [])

  useEffect(() => {
    void reloadContent()
  }, [reloadContent])

  const getContent = useCallback((key: string, fallback: string) => siteCopy(data[key] || fallback), [data])
  const getRawContent = useCallback((key: string, fallback = '') => (data[key] !== undefined ? String(data[key]) : fallback), [data])

  const value = useMemo<SiteContentContextValue>(
    () => ({ getContent, getRawContent, reloadContent }),
    [getContent, getRawContent, reloadContent]
  )

  return (
    <Context.Provider value={value}>
      {children}
    </Context.Provider>
  )
}

export const useSiteContent = () => useContext(Context)
