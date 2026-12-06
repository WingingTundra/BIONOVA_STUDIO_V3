import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

export interface Customer360Hint {
  id?: string
  name?: string
  email?: string
  phone?: string
}

interface AdminWorkspaceContextValue {
  customerTarget: Customer360Hint | null
  openCustomer360: (target: Customer360Hint | string) => void
  closeCustomer360: () => void
  dirtyKeys: Record<string, boolean>
  registerDirty: (key: string, isDirty: boolean) => void
  clearDirty: (key: string) => void
  clearAllDirty: () => void
  hasDirty: () => boolean
}

const AdminWorkspaceContext = createContext<AdminWorkspaceContextValue>({
  customerTarget: null,
  openCustomer360: () => {},
  closeCustomer360: () => {},
  dirtyKeys: {},
  registerDirty: () => {},
  clearDirty: () => {},
  clearAllDirty: () => {},
  hasDirty: () => false
})

export function AdminWorkspaceProvider({ children }: { children: ReactNode }) {
  const [customerTarget, setCustomerTarget] = useState<Customer360Hint | null>(null)
  const [dirtyKeys, setDirtyKeys] = useState<Record<string, boolean>>({})

  const openCustomer360 = useCallback((target: Customer360Hint | string) => {
    if (typeof target === 'string') {
      const cleaned = target.trim()
      if (!cleaned) return
      setCustomerTarget({ id: cleaned })
      return
    }
    if (!target.id && !target.email && !target.phone && !target.name) return
    setCustomerTarget(target)
  }, [])

  const closeCustomer360 = useCallback(() => {
    setCustomerTarget(null)
  }, [])

  const registerDirty = useCallback((key: string, isDirty: boolean) => {
    setDirtyKeys((prev) => {
      if (Boolean(prev[key]) === isDirty) return prev
      if (!isDirty) {
        const next = { ...prev }
        delete next[key]
        return next
      }
      return { ...prev, [key]: true }
    })
  }, [])

  const clearDirty = useCallback((key: string) => {
    setDirtyKeys((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }, [])

  const clearAllDirty = useCallback(() => {
    setDirtyKeys({})
  }, [])

  const hasDirty = useCallback(() => Object.values(dirtyKeys).some(Boolean), [dirtyKeys])

  const value = useMemo<AdminWorkspaceContextValue>(
    () => ({
      customerTarget,
      openCustomer360,
      closeCustomer360,
      dirtyKeys,
      registerDirty,
      clearDirty,
      clearAllDirty,
      hasDirty
    }),
    [
      customerTarget,
      openCustomer360,
      closeCustomer360,
      dirtyKeys,
      registerDirty,
      clearDirty,
      clearAllDirty,
      hasDirty
    ]
  )

  return <AdminWorkspaceContext.Provider value={value}>{children}</AdminWorkspaceContext.Provider>
}

export function useAdminWorkspace() {
  return useContext(AdminWorkspaceContext)
}
