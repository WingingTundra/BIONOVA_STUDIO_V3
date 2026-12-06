import { useAuth } from '@/context/AuthContext'
import { apiJson } from '@/lib/api'
import { toast } from 'sonner'
import { cacheCms } from '@/lib/content'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  getCms,
  syncFromServer,
  type CmsState,
  type Department,
  type DiscountCode,
  type ManagedCourse,
  type ManagedMedia,
  type ManagedNote,
  type ManagedQuestion,
  type TeamMember
} from '@/lib/content'
import type { DepartmentResource } from '@/lib/departmentResources'
import type { site } from '@/data/site'

type ContentValue = {
  content: CmsState
  saveSite: (patch: Partial<typeof site>) => Promise<boolean>
  saveTeam: (team: TeamMember[]) => Promise<boolean>
  saveDepartments: (departments: Department[]) => Promise<boolean>
  saveDepartmentResources: (resources: DepartmentResource[]) => Promise<boolean>
  saveMedia: (media: ManagedMedia[]) => Promise<boolean>
  addMedia: (media: Omit<ManagedMedia, 'id' | 'createdAt'>) => Promise<boolean>
  saveCourses: (courses: ManagedCourse[]) => Promise<boolean>
  saveNotes: (notes: ManagedNote[]) => Promise<boolean>
  saveQuestions: (questions: ManagedQuestion[]) => Promise<boolean>
  saveDiscounts: (discounts: DiscountCode[]) => Promise<boolean>
  reloadCms: () => Promise<void>
}

const ContentContext = createContext<ContentValue | null>(null)

export function ContentProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [content, setContent] = useState<CmsState>(getCms)
  const contentRef = useRef(content)
  contentRef.current = content

  // Sync with persistent backend
  useEffect(() => {
    let active = true
    syncFromServer().then(data => {
      if (active && data) setContent(data)
    }).catch(() => {})
    return () => { active = false }
  }, [user?.id, user?.role])

  const reloadCms = useCallback(async () => {
    const fresh = await syncFromServer()
    setContent(fresh)
  }, [])

  const persist = useCallback(async (key: keyof CmsState, endpoint: string, payload: unknown): Promise<boolean> => {
    try {
      await apiJson(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      setContent(previous => { const next = { ...previous, [key]: payload }; cacheCms(next); return next })
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'تغییرات ذخیره نشد.')
      return false
    }
  }, [])

  const saveSite = useCallback(async (patch: Partial<typeof site>) => {
    const nextSite = { ...contentRef.current.site, ...patch }
    return persist('site', '/api/site/settings', nextSite)
  }, [persist])

  const saveTeam = useCallback((team: TeamMember[]) => persist('team', '/api/cms/team', team), [persist])
  const saveDepartments = useCallback((departments: Department[]) => persist('departments', '/api/cms/departments', departments), [persist])
  const saveDepartmentResources = useCallback((resources: DepartmentResource[]) => persist('departmentResources', '/api/resources', resources), [persist])
  const saveMedia = useCallback((media: ManagedMedia[]) => persist('media', '/api/cms/media', media), [persist])
  const addMedia = useCallback((media: Omit<ManagedMedia, 'id' | 'createdAt'>) => {
    return persist('media', '/api/cms/media', [{ ...media, id: crypto.randomUUID(), createdAt: new Date().toISOString() }, ...contentRef.current.media])
  }, [persist])
  const saveCourses = useCallback((courses: ManagedCourse[]) => persist('courses', '/api/cms/courses', courses), [persist])
  const saveNotes = useCallback((notes: ManagedNote[]) => persist('notes', '/api/cms/notes', notes), [persist])
  const saveQuestions = useCallback((questions: ManagedQuestion[]) => persist('questions', '/api/cms/questions', questions), [persist])
  const saveDiscounts = useCallback((discounts: DiscountCode[]) => persist('discountCodes', '/api/cms/discounts', discounts), [persist])

  const value = useMemo<ContentValue>(() => ({
    content,
    saveSite,
    saveTeam,
    saveDepartments,
    saveDepartmentResources,
    saveMedia,
    addMedia,
    saveCourses,
    saveNotes,
    saveQuestions,
    saveDiscounts,
    reloadCms
  }), [content, saveSite, saveTeam, saveDepartments, saveDepartmentResources, saveMedia, addMedia, saveCourses, saveNotes, saveQuestions, saveDiscounts, reloadCms])

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  )
}

export const useContent = () => {
  const value = useContext(ContentContext)
  if (!value) throw new Error('useContent باید داخل ContentProvider استفاده شود.')
  return value
}
