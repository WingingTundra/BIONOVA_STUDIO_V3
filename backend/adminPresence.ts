import crypto from 'crypto'
import type http from 'http'
import type { Express, Request, Response, NextFunction } from 'express'
import { WebSocketServer, WebSocket } from 'ws'

export interface OnlineAdminRecord {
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

export interface AdminPresenceSnapshot {
  onlineCount: number
  admins: OnlineAdminRecord[]
  updatedAt: string
}

interface PresenceUserInfo {
  id: string
  name: string
  role: 'superadmin' | 'admin'
  avatarUrl: string
}

interface WsClientEntry {
  connId: string
  tabId: string
  user: PresenceUserInfo | null
  currentPath: string
  pageLabel: string
  activeTab: string
  connectedAt: number
  lastSeenAt: number
  isAlive: boolean
  ws: WebSocket
}

interface HttpClientEntry {
  key: string
  user: PresenceUserInfo
  currentPath: string
  pageLabel: string
  activeTab: string
  connectedAt: number
  lastSeenAt: number
  expiresAt: number
}

export interface AdminPresenceHub {
  getSnapshot: () => AdminPresenceSnapshot
  broadcastPresence: () => void
  broadcastChatSync: (event: 'message' | 'edit' | 'delete' | 'react' | 'pin' | 'clear') => void
  close: () => void
}

const HTTP_PRESENCE_TTL_MS = 45_000
const WS_AUTH_TIMEOUT_MS = 6_000
const WS_PING_INTERVAL_MS = 25_000

const stripControl = (val: unknown, maxLen: number) =>
  String(val || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen)

const sanitizePath = (raw: unknown) => {
  const clean = stripControl(raw, 160)
  return clean.startsWith('/') ? clean : '/'
}

const sanitizeTab = (raw: unknown) => {
  const clean = stripControl(raw, 60)
  return /^[a-z0-9_-]*$/i.test(clean) ? clean : ''
}

const isEligibleStaff = (user: any): user is { id: string; name: string; role: 'superadmin' | 'admin'; avatarUrl?: string } =>
  Boolean(user && !user.disabled && (user.role === 'superadmin' || user.role === 'admin') && user.id)

const toPresenceUser = (user: any): PresenceUserInfo => ({
  id: String(user.id),
  name: stripControl(user.name || user.email || 'مدیر سامانه', 80) || 'مدیر سامانه',
  role: user.role === 'superadmin' ? 'superadmin' : 'admin',
  avatarUrl: stripControl(user.avatarUrl || '', 400),
})

export function registerAdminPresence(params: {
  app: Express
  httpServer: http.Server
  getAuthUser: (req: Request) => any | null
  resolveUserFromToken: (token: string) => any | null
  requireStaff: (req: Request, res: Response, next: NextFunction) => void
  tokenFrom?: (req: Request) => string
}): AdminPresenceHub {
  const { app, httpServer, resolveUserFromToken, requireStaff, tokenFrom } = params

  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 })
  const wsClients = new Map<string, WsClientEntry>()
  const httpClients = new Map<string, HttpClientEntry>()

  const pruneStaleHttp = () => {
    const now = Date.now()
    let removed = false
    for (const [key, entry] of httpClients.entries()) {
      if (entry.expiresAt <= now) {
        httpClients.delete(key)
        removed = true
      }
    }
    return removed
  }

  const getSnapshot = (): AdminPresenceSnapshot => {
    pruneStaleHttp()
    const grouped = new Map<
      string,
      {
        user: PresenceUserInfo
        currentPath: string
        pageLabel: string
        activeTab: string
        tabs: Set<string>
        connectedAt: number
        lastSeenAt: number
        hasWs: boolean
      }
    >()

    const upsert = (
      user: PresenceUserInfo,
      tabKey: string,
      path: string,
      pageLabel: string,
      activeTab: string,
      connectedAt: number,
      lastSeenAt: number,
      isWs: boolean
    ) => {
      const existing = grouped.get(user.id)
      if (!existing) {
        grouped.set(user.id, {
          user,
          currentPath: path,
          pageLabel,
          activeTab,
          tabs: new Set([tabKey]),
          connectedAt,
          lastSeenAt,
          hasWs: isWs,
        })
        return
      }
      existing.tabs.add(tabKey)
      existing.user = user
      existing.hasWs = existing.hasWs || isWs
      existing.connectedAt = Math.min(existing.connectedAt, connectedAt)
      if (lastSeenAt >= existing.lastSeenAt) {
        existing.lastSeenAt = lastSeenAt
        existing.currentPath = path
        existing.pageLabel = pageLabel
        existing.activeTab = activeTab
      }
    }

    for (const entry of httpClients.values()) {
      upsert(
        entry.user,
        entry.key,
        entry.currentPath,
        entry.pageLabel,
        entry.activeTab,
        entry.connectedAt,
        entry.lastSeenAt,
        false
      )
    }

    for (const entry of wsClients.values()) {
      if (!entry.user) continue
      upsert(
        entry.user,
        `${entry.user.id}:${entry.tabId}`,
        entry.currentPath,
        entry.pageLabel,
        entry.activeTab,
        entry.connectedAt,
        entry.lastSeenAt,
        true
      )
    }

    const admins: OnlineAdminRecord[] = [...grouped.values()]
      .map((item) => ({
        id: item.user.id,
        name: item.user.name,
        role: item.user.role,
        avatarUrl: item.user.avatarUrl,
        currentPath: item.currentPath,
        pageLabel: item.pageLabel,
        activeTab: item.activeTab,
        tabsCount: item.tabs.size,
        connectedAt: new Date(item.connectedAt).toISOString(),
        lastSeenAt: new Date(item.lastSeenAt).toISOString(),
        transport: (item.hasWs ? 'ws' : 'http') as 'ws' | 'http',
      }))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'superadmin' ? -1 : 1
        return b.lastSeenAt.localeCompare(a.lastSeenAt) || a.name.localeCompare(b.name, 'fa')
      })

    return {
      onlineCount: admins.length,
      admins,
      updatedAt: new Date().toISOString(),
    }
  }

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState !== WebSocket.OPEN) return
    try {
      ws.send(JSON.stringify(payload))
    } catch {
      // Ignore send failures on closing sockets
    }
  }

  const broadcastPresence = () => {
    const snapshot = getSnapshot()
    const frame = JSON.stringify({ type: 'presence:state', ...snapshot })
    for (const entry of wsClients.values()) {
      if (entry.user && entry.ws.readyState === WebSocket.OPEN) {
        try {
          entry.ws.send(frame)
        } catch {
          // Ignore send errors
        }
      }
    }
  }

  const broadcastChatSync = (event: 'message' | 'edit' | 'delete' | 'react' | 'pin' | 'clear') => {
    const frame = JSON.stringify({
      type: 'chat:sync',
      event,
      timestamp: new Date().toISOString(),
    })
    for (const entry of wsClients.values()) {
      if (entry.user && entry.ws.readyState === WebSocket.OPEN) {
        try {
          entry.ws.send(frame)
        } catch {
          // Ignore send errors
        }
      }
    }
  }

  // Upgrade handler ONLY for /ws/admin-presence (never disrupts Vite or other upgrade listeners)
  const onUpgrade = (req: http.IncomingMessage, socket: any, head: Buffer) => {
    let pathname = ''
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname
    } catch {
      socket.destroy()
      return
    }
    if (pathname !== '/ws/admin-presence') return

    // Origin check to prevent Cross-Site WebSocket Hijacking
    const rawOrigin = String(req.headers.origin || '').trim()
    if (rawOrigin) {
      try {
        const parsedOrigin = new URL(rawOrigin)
        const rawHost = String(req.headers.host || '').trim()
        const isLoopback = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost)
        const forwardedHost = isLoopback
          ? String(req.headers['x-forwarded-host'] || '').split(',')[0].trim()
          : ''
        const allowedHosts = new Set([rawHost, forwardedHost].filter(Boolean))
        if (!allowedHosts.has(parsedOrigin.host)) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
          socket.destroy()
          return
        }
      } catch {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
        socket.destroy()
        return
      }
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req)
    })
  }
  httpServer.on('upgrade', onUpgrade)

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const connId = crypto.randomUUID()
    const now = Date.now()

    // Check cookie token on upgrade if available (works immediately for cookie sessions)
    let initialUser: PresenceUserInfo | null = null
    const cookieToken = tokenFrom
      ? tokenFrom(req as unknown as Request)
      : req.headers.cookie
          ?.split(';')
          .map((x) => x.trim())
          .find((x) => x.startsWith('bionova_session_v3='))
          ?.slice('bionova_session_v3='.length) || ''

    if (cookieToken) {
      const resolved = resolveUserFromToken(cookieToken)
      if (isEligibleStaff(resolved)) {
        initialUser = toPresenceUser(resolved)
      }
    }

    const entry: WsClientEntry = {
      connId,
      tabId: connId,
      user: initialUser,
      currentPath: '/admin',
      pageLabel: 'پنل مدیریت',
      activeTab: '',
      connectedAt: now,
      lastSeenAt: now,
      isAlive: true,
      ws,
    }
    wsClients.set(connId, entry)

    if (initialUser) {
      sendJson(ws, { type: 'presence:state', ...getSnapshot() })
      broadcastPresence()
    }

    const authTimer = setTimeout(() => {
      const current = wsClients.get(connId)
      if (current && !current.user) {
        try {
          ws.close(4001, 'Authentication required')
        } catch {}
      }
    }, WS_AUTH_TIMEOUT_MS)
    authTimer.unref?.()

    ws.on('pong', () => {
      entry.isAlive = true
      entry.lastSeenAt = Date.now()
    })

    ws.on('message', (raw) => {
      let msg: any
      try {
        msg = JSON.parse(String(raw || '{}'))
      } catch {
        return
      }
      if (!msg || typeof msg !== 'object') return

      if (msg.type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token.trim() : ''
        const resolved = token ? resolveUserFromToken(token) : entry.user
        if (!isEligibleStaff(resolved)) {
          try {
            ws.close(4003, 'Staff access required')
          } catch {}
          return
        }
        entry.user = toPresenceUser(resolved)
        if (msg.tabId) entry.tabId = stripControl(msg.tabId, 64) || connId
        if (msg.path) entry.currentPath = sanitizePath(msg.path)
        if (msg.pageLabel) entry.pageLabel = stripControl(msg.pageLabel, 120) || 'در سایت'
        if (msg.activeTab !== undefined) entry.activeTab = sanitizeTab(msg.activeTab)
        entry.lastSeenAt = Date.now()
        clearTimeout(authTimer)
        broadcastPresence()
        return
      }

      if (!entry.user) return

      if (msg.type === 'presence:update') {
        if (msg.tabId) entry.tabId = stripControl(msg.tabId, 64) || entry.tabId
        if (msg.path) entry.currentPath = sanitizePath(msg.path)
        if (msg.pageLabel) entry.pageLabel = stripControl(msg.pageLabel, 120) || 'در سایت'
        if (msg.activeTab !== undefined) entry.activeTab = sanitizeTab(msg.activeTab)
        entry.lastSeenAt = Date.now()
        broadcastPresence()
        return
      }

      if (msg.type === 'ping') {
        entry.isAlive = true
        entry.lastSeenAt = Date.now()
        sendJson(ws, { type: 'pong', ts: Date.now() })
      }
    })

    ws.on('close', () => {
      clearTimeout(authTimer)
      const hadUser = Boolean(entry.user)
      if (entry.user) {
        httpClients.delete(`${entry.user.id}:${entry.tabId}`)
      }
      wsClients.delete(connId)
      if (hadUser) broadcastPresence()
    })

    ws.on('error', () => {
      clearTimeout(authTimer)
      const hadUser = Boolean(entry.user)
      wsClients.delete(connId)
      if (hadUser) broadcastPresence()
    })
  })

  const heartbeatInterval = setInterval(() => {
    let changed = pruneStaleHttp()
    for (const [connId, entry] of wsClients.entries()) {
      if (!entry.isAlive) {
        try {
          entry.ws.terminate()
        } catch {}
        wsClients.delete(connId)
        if (entry.user) changed = true
        continue
      }
      entry.isAlive = false
      try {
        entry.ws.ping()
      } catch {
        wsClients.delete(connId)
        if (entry.user) changed = true
      }
    }
    if (changed) broadcastPresence()
  }, WS_PING_INTERVAL_MS)
  heartbeatInterval.unref?.()

  // HTTP API endpoints for querying presence and reliable fallback heartbeat
  app.get('/api/admin/presence', requireStaff, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store')
    return res.json(getSnapshot())
  })

  app.post('/api/admin/presence/heartbeat', requireStaff, (req: Request, res: Response) => {
    const actor = (req as any).user
    if (!isEligibleStaff(actor)) return res.status(403).json({ error: 'دسترسی پرسنل الزامی است.' })
    const user = toPresenceUser(actor)
    const tabId = stripControl(req.body?.tabId || 'default', 64) || 'default'
    const key = `${user.id}:${tabId}`
    const now = Date.now()
    const prev = httpClients.get(key)
    const nextPath = sanitizePath(req.body?.path)
    const nextLabel = stripControl(req.body?.pageLabel || 'در سایت', 120) || 'در سایت'
    const nextTab = sanitizeTab(req.body?.activeTab)
    const changed = !prev || prev.currentPath !== nextPath || prev.pageLabel !== nextLabel || prev.activeTab !== nextTab

    httpClients.set(key, {
      key,
      user,
      currentPath: nextPath,
      pageLabel: nextLabel,
      activeTab: nextTab,
      connectedAt: prev?.connectedAt || now,
      lastSeenAt: now,
      expiresAt: now + HTTP_PRESENCE_TTL_MS,
    })

    if (changed) broadcastPresence()
    res.setHeader('Cache-Control', 'no-store')
    return res.json(getSnapshot())
  })

  app.post('/api/admin/presence/offline', requireStaff, (req: Request, res: Response) => {
    const actor = (req as any).user
    if (!isEligibleStaff(actor)) return res.status(403).json({ error: 'دسترسی پرسنل الزامی است.' })
    const tabId = stripControl(req.body?.tabId, 64)
    let removed = false
    if (tabId) {
      removed = httpClients.delete(`${actor.id}:${tabId}`) || removed
      for (const [connId, entry] of wsClients.entries()) {
        if (entry.user?.id === actor.id && entry.tabId === tabId) {
          try {
            entry.ws.close(1000, 'Client went offline')
          } catch {}
          wsClients.delete(connId)
          removed = true
        }
      }
    } else {
      for (const key of [...httpClients.keys()]) {
        if (key.startsWith(`${actor.id}:`)) {
          httpClients.delete(key)
          removed = true
        }
      }
    }
    if (removed) broadcastPresence()
    return res.json({ success: true })
  })

  const close = () => {
    clearInterval(heartbeatInterval)
    httpServer.off('upgrade', onUpgrade)
    for (const entry of wsClients.values()) {
      try {
        entry.ws.close(1001, 'Server shutting down')
      } catch {}
    }
    wsClients.clear()
    httpClients.clear()
    try {
      wss.close()
    } catch {}
  }

  return { getSnapshot, broadcastPresence, broadcastChatSync, close }
}
