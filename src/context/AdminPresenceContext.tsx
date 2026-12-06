import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { findAdminTabMeta, type AdminTab } from '@/lib/adminNavigation'

export interface OnlineAdminInfo {
  id: string
  name: string
  role: 'superadmin' | 'admin'
  avatarUrl: string
  currentPath: string
  pageLabel: string
  activeTab: string
  tabsCount: number
  connectedAt: string
  lastSeenAt: string
  transport: 'ws' | 'http'
}

interface AdminPresenceContextValue {
  onlineCount: number
  admins: OnlineAdminInfo[]
  wsConnected: boolean
  updatedAt: string | null
  refreshPresence: () => Promise<void>
  subscribeChatSync: (listener: (event: string) => void) => () => void
}

const TOKEN_KEY = 'bionova_auth_token_v1'

const AdminPresenceContext = createContext<AdminPresenceContextValue>({
  onlineCount: 0,
  admins: [],
  wsConnected: false,
  updatedAt: null,
  refreshPresence: async () => {},
  subscribeChatSync: () => () => {},
})

function resolveWebsitePageLabel(pathname: string, search: string): { label: string; activeTab: string } {
  const params = new URLSearchParams(search || '')
  const tabParam = params.get('tab') || ''

  if (pathname === '/admin' || pathname === '/superadmin') {
    const tabId = (tabParam || 'overview') as AdminTab
    const meta = findAdminTabMeta(tabId)
    return {
      label: meta ? `پنل مدیریت · ${meta.item.label}` : 'پنل مدیریت',
      activeTab: tabId,
    }
  }
  if (pathname.startsWith('/admin/chat')) {
    return { label: 'تالار گفت‌وگوی پرسنل', activeTab: 'admin_chat' }
  }
  if (pathname.startsWith('/admin/questions')) {
    return { label: 'بانک سؤال (نمای مدیریت)', activeTab: 'dept_questions' }
  }
  if (pathname.startsWith('/admin/operations')) {
    return { label: 'مرکز فرمان و وضعیت سرور', activeTab: 'operations' }
  }
  if (pathname === '/') return { label: 'صفحه اصلی سایت', activeTab: '' }
  if (pathname.startsWith('/departments/questions')) return { label: 'بانک سؤال و آزمون', activeTab: '' }
  if (pathname.startsWith('/departments/atlas')) return { label: 'اطلس آزمون‌های دپارتمان', activeTab: '' }
  if (pathname.startsWith('/departments')) return { label: 'دپارتمان‌های علمی', activeTab: '' }
  if (pathname.startsWith('/courses') || pathname.startsWith('/events')) return { label: 'دوره‌ها و رویدادها', activeTab: '' }
  if (pathname.startsWith('/research')) return { label: 'پژوهش و مقالات', activeTab: '' }
  if (pathname.startsWith('/services')) return { label: 'مرکز خدمات علمی', activeTab: '' }
  if (pathname.startsWith('/dashboard')) return { label: 'پنل کاربری', activeTab: '' }
  if (pathname.startsWith('/about')) return { label: 'درباره ما', activeTab: '' }
  if (pathname.startsWith('/contact')) return { label: 'تماس با ما', activeTab: '' }
  return { label: 'در حال مرور سایت', activeTab: '' }
}

function getOrCreateTabId(): string {
  try {
    const key = 'bionova_presence_tab_id'
    let id = sessionStorage.getItem(key)
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      sessionStorage.setItem(key, id)
    }
    return id
  } catch {
    return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
}

export function AdminPresenceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  const isStaff = Boolean(
    user && !user.disabled && (user.role === 'admin' || user.role === 'superadmin')
  )

  const [admins, setAdmins] = useState<OnlineAdminInfo[]>([])
  const [onlineCount, setOnlineCount] = useState(0)
  const [wsConnected, setWsConnected] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)

  const tabIdRef = useRef<string>(getOrCreateTabId())
  const wsRef = useRef<WebSocket | null>(null)
  const chatListenersRef = useRef(new Set<(event: string) => void>())
  const routeRef = useRef({
    path: location.pathname + location.search,
    ...resolveWebsitePageLabel(location.pathname, location.search),
  })

  routeRef.current = {
    path: location.pathname + location.search,
    ...resolveWebsitePageLabel(location.pathname, location.search),
  }

  const applySnapshot = useCallback((snapshot: any) => {
    if (!snapshot || !Array.isArray(snapshot.admins)) return
    setAdmins(snapshot.admins)
    setOnlineCount(Number(snapshot.onlineCount ?? snapshot.admins.length) || snapshot.admins.length)
    setUpdatedAt(snapshot.updatedAt || new Date().toISOString())
  }, [])

  const refreshPresence = useCallback(async () => {
    if (!isStaff) return
    try {
      const res = await apiFetch('/api/admin/presence')
      if (res.ok) applySnapshot(await res.json())
    } catch {
      // ignore transient failures
    }
  }, [isStaff, applySnapshot])

  const sendHttpHeartbeat = useCallback(async () => {
    if (!isStaff) return
    try {
      const res = await apiFetch('/api/admin/presence/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tabId: tabIdRef.current,
          path: routeRef.current.path,
          pageLabel: routeRef.current.label,
          activeTab: routeRef.current.activeTab,
        }),
      })
      if (res.ok) applySnapshot(await res.json())
    } catch {
      // ignore
    }
  }, [isStaff, applySnapshot])

  useEffect(() => {
    if (!isStaff) {
      setAdmins([])
      setOnlineCount(0)
      setWsConnected(false)
      setUpdatedAt(null)
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'Logged out')
        } catch {}
        wsRef.current = null
      }
      return
    }

    let cancelled = false
    let reconnectTimer: number | null = null
    let pingTimer: number | null = null
    let fallbackTimer: number | null = null
    let attempt = 0

    const connectWs = () => {
      if (cancelled || typeof WebSocket === 'undefined') return
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${proto}//${window.location.host}/ws/admin-presence`

      let ws: WebSocket
      try {
        ws = new WebSocket(wsUrl)
      } catch {
        void sendHttpHeartbeat()
        return
      }
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled) {
          ws.close(1000)
          return
        }
        attempt = 0
        setWsConnected(true)
        let token = ''
        try {
          token = localStorage.getItem(TOKEN_KEY) || ''
        } catch {}
        ws.send(
          JSON.stringify({
            type: 'auth',
            token,
            tabId: tabIdRef.current,
            path: routeRef.current.path,
            pageLabel: routeRef.current.label,
            activeTab: routeRef.current.activeTab,
          })
        )
        if (pingTimer) window.clearInterval(pingTimer)
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }))
          }
        }, 20_000)
      }

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data || '{}'))
          if (msg.type === 'presence:state') {
            applySnapshot(msg)
          } else if (msg.type === 'chat:sync') {
            for (const cb of chatListenersRef.current) {
              try {
                cb(String(msg.event || 'message'))
              } catch {}
            }
          }
        } catch {
          // ignore malformed messages
        }
      }

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null
        setWsConnected(false)
        if (pingTimer) {
          window.clearInterval(pingTimer)
          pingTimer = null
        }
        if (cancelled) return
        const delay = Math.min(15_000, 1500 * Math.pow(1.6, attempt++))
        reconnectTimer = window.setTimeout(connectWs, delay)
      }

      ws.onerror = () => {
        // Error handler followed by close
      }
    }

    // Immediate HTTP seed + WebSocket upgrade
    void sendHttpHeartbeat()
    connectWs()

    // Lightweight safety fallback only when WebSocket isn't active
    fallbackTimer = window.setInterval(() => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        void sendHttpHeartbeat()
      }
    }, 25_000)

    const onBeforeUnload = () => {
      try {
        void apiFetch('/api/admin/presence/offline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tabId: tabIdRef.current }),
          keepalive: true,
        })
      } catch {}
    }
    window.addEventListener('beforeunload', onBeforeUnload)

    return () => {
      cancelled = true
      window.removeEventListener('beforeunload', onBeforeUnload)
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (pingTimer) window.clearInterval(pingTimer)
      if (fallbackTimer) window.clearInterval(fallbackTimer)
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'Unmount')
        } catch {}
        wsRef.current = null
      }
    }
  }, [isStaff, user?.id, applySnapshot, sendHttpHeartbeat])

  // Broadcast navigation changes across the entire website immediately
  useEffect(() => {
    if (!isStaff) return
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'presence:update',
          tabId: tabIdRef.current,
          path: routeRef.current.path,
          pageLabel: routeRef.current.label,
          activeTab: routeRef.current.activeTab,
        })
      )
    } else {
      void sendHttpHeartbeat()
    }
  }, [isStaff, location.pathname, location.search, sendHttpHeartbeat])

  const subscribeChatSync = useCallback((listener: (event: string) => void) => {
    chatListenersRef.current.add(listener)
    return () => {
      chatListenersRef.current.delete(listener)
    }
  }, [])

  const value = useMemo<AdminPresenceContextValue>(
    () => ({
      onlineCount,
      admins,
      wsConnected,
      updatedAt,
      refreshPresence,
      subscribeChatSync,
    }),
    [onlineCount, admins, wsConnected, updatedAt, refreshPresence, subscribeChatSync]
  )

  return <AdminPresenceContext.Provider value={value}>{children}</AdminPresenceContext.Provider>
}

export function useAdminPresence() {
  return useContext(AdminPresenceContext)
}
