import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

interface BreadcrumbContextValue {
  customTitle: string | null
  setCustomTitle: (title: string | null) => void
}

const BreadcrumbContext = createContext<BreadcrumbContextValue>({
  customTitle: null,
  setCustomTitle: () => {},
})

export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [customTitle, setCustomTitle] = useState<string | null>(null)
  return (
    <BreadcrumbContext.Provider value={{ customTitle, setCustomTitle }}>
      {children}
    </BreadcrumbContext.Provider>
  )
}

export function useBreadcrumbTitle(title?: string | null) {
  const { setCustomTitle } = useContext(BreadcrumbContext)
  useEffect(() => {
    const clean = title ? String(title).trim() : null
    setCustomTitle(clean || null)
    return () => setCustomTitle(null)
  }, [title, setCustomTitle])
}

export function useBreadcrumbTitleValue() {
  return useContext(BreadcrumbContext).customTitle
}
