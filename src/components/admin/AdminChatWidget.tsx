import { compressChatImage, uploadFile } from '@/lib/imageUpload'
import { apiFetch } from '@/lib/api'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  ArrowDown,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  RefreshCw,
  Reply,
  Search,
  Send,
  SmilePlus,
  Trash2,
  Users,
  MapPin,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { useAdminPresence } from '@/context/AdminPresenceContext'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { cn } from '@/lib/utils'

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '👏', '🔬', '🚀', '✅', '🎉']

const SENDER_COLORS = [
  {
    name: 'text-sky-700 dark:text-sky-400',
    avatar: 'bg-sky-600 text-white'
  },
  {
    name: 'text-emerald-700 dark:text-emerald-400',
    avatar: 'bg-emerald-600 text-white'
  },
  {
    name: 'text-violet-700 dark:text-violet-400',
    avatar: 'bg-violet-600 text-white'
  },
  {
    name: 'text-rose-700 dark:text-rose-400',
    avatar: 'bg-rose-600 text-white'
  },
  {
    name: 'text-amber-700 dark:text-amber-400',
    avatar: 'bg-amber-600 text-white'
  },
  {
    name: 'text-cyan-700 dark:text-cyan-400',
    avatar: 'bg-cyan-600 text-white'
  },
  {
    name: 'text-indigo-700 dark:text-indigo-400',
    avatar: 'bg-indigo-600 text-white'
  }
]

function getSenderPalette(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return SENDER_COLORS[hash % SENDER_COLORS.length]
}

function getInitials(name?: string) {
  const clean = String(name || 'کاربر').trim()
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`
  return clean.slice(0, 2)
}

function getRoleLabel(role?: string) {
  if (role === 'superadmin') return 'مدیر کل'
  if (role === 'admin') return 'مدیر / پشتیبان'
  if (role === 'student') return 'دانشجو'
  if (role === 'financial_manager') return 'مدیر مالی'
  if (role === 'event_coordinator') return 'مسئول رویداد'
  return 'پرسنل'
}

function getDayKey(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function formatDateSeparator(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)

  if (getDayKey(d.toISOString()) === getDayKey(today.toISOString())) return 'امروز'
  if (getDayKey(d.toISOString()) === getDayKey(yesterday.toISOString())) return 'دیروز'
  return d.toLocaleDateString('fa-IR', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric'
  })
}

function formatMessageTime(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
}

function formatFileSize(bytes?: number) {
  if (!bytes || !Number.isFinite(bytes)) return ''
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`
  return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`
}

export function AdminChatWidget() {
  const { user } = useAuth()
  const { onlineCount, admins: onlineAdmins, wsConnected, refreshPresence, subscribeChatSync } = useAdminPresence()
  const [messages, setMessages] = useState<any[]>([])
  const [onlinePanelOpen, setOnlinePanelOpen] = useState(false)
  const [inputText, setInputText] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [editingMsg, setEditingMsg] = useState<{ id: string; original: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [attachment, setAttachment] = useState<{
    url: string
    name: string
    type: string
    size: number
  } | null>(null)
  const [showClearModal, setShowClearModal] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [viewingImage, setViewingImage] = useState<string | null>(null)
  const [activeDays, setActiveDays] = useState<number>(15)
  const [uploading, setUploading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // Telegram UX states
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null)
  const [emojiPickerMsgId, setEmojiPickerMsgId] = useState<string | null>(null)
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null)
  const [activePinIndex, setActivePinIndex] = useState(0)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const imageInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const streamRef = useRef<HTMLDivElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const messageNodesRef = useRef<Record<string, HTMLDivElement | null>>({})
  const didInitialScrollRef = useRef(false)

  const loadChat = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    try {
      const res = await apiFetch('/api/admin/chat')
      const data = await res.json()
      if (Array.isArray(data)) {
        setMessages(data)
      }
    } catch (err: any) {
      console.error('Failed to load admin chat:', err)
    } finally {
      if (manual) setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void loadChat(false)
    const unsubscribe = subscribeChatSync(() => {
      void loadChat(false)
    })
    const timer = setInterval(() => void loadChat(false), 12000)
    return () => {
      unsubscribe()
      clearInterval(timer)
    }
  }, [loadChat, subscribeChatSync])

  // Initial scroll to latest message once on mount; never hijack user scroll on poll
  useEffect(() => {
    if (didInitialScrollRef.current || messages.length === 0) return
    didInitialScrollRef.current = true
    requestAnimationFrame(() => {
      const el = streamRef.current
      if (el) el.scrollTop = el.scrollHeight
    })
  }, [messages.length])

  // Auto-resize Telegram composer textarea
  useEffect(() => {
    const el = composerRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 124)}px`
  }, [inputText])

  // Escape closes active reply / edit / emoji picker / search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (viewingImage) {
        setViewingImage(null)
        return
      }
      if (emojiPickerMsgId) {
        setEmojiPickerMsgId(null)
        return
      }
      if (editingMsg) {
        setEditingMsg(null)
        setInputText('')
        return
      }
      if (replyTo) {
        setReplyTo(null)
        return
      }
      if (searchOpen) {
        setSearchOpen(false)
        setSearchQuery('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [viewingImage, emojiPickerMsgId, editingMsg, replyTo, searchOpen])

  const messageMap = useMemo(() => {
    const map = new Map<string, any>()
    for (const m of messages) map.set(m.id, m)
    return map
  }, [messages])

  const pinnedMessages = useMemo(
    () => messages.filter((m) => Boolean(m.pinnedAt)),
    [messages]
  )

  const activePinned =
    pinnedMessages.length > 0
      ? pinnedMessages[activePinIndex % pinnedMessages.length]
      : null

  const participantCount = useMemo(() => {
    const ids = new Set(messages.map((m) => m.senderId || m.senderName).filter(Boolean))
    return ids.size
  }, [messages])

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return messages
    return messages.filter((m) =>
      [m.message, m.senderName, m.attachmentName].join(' ').toLowerCase().includes(q)
    )
  }, [messages, searchQuery])

  const scrollToBottom = (smooth = true) => {
    const el = streamRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  }

  const jumpToMessage = (msgId: string) => {
    const node = messageNodesRef.current[msgId]
    if (!node) {
      toast.info('پیام مرجع در فهرست فعلی یافت نشد.')
      return
    }
    node.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedMsgId(msgId)
    setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === msgId ? null : cur))
    }, 1700)
  }

  const handleStreamScroll = () => {
    const el = streamRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    setShowScrollBottom(distanceFromBottom > 180)
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, asImage = false) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    if (file.size > 50 * 1024 * 1024) {
      toast.error(
        asImage
          ? 'برای پردازش، تصویر باید کمتر از ۵۰ مگابایت باشد.'
          : 'حداکثر حجم فایل اصلی ۵۰ مگابایت است.'
      )
      input.value = ''
      return
    }
    setUploading(true)
    try {
      const selected = asImage ? await compressChatImage(file) : file
      if (selected.size > 50 * 1024 * 1024) {
        throw Error('حداکثر حجم فایل ارسالی ۵۰ مگابایت است.')
      }
      const saved = await uploadFile(selected)
      setAttachment({
        url: saved.url,
        name: saved.fileName,
        type: asImage ? 'image' : 'file',
        size: saved.fileSize
      })
      composerRef.current?.focus()
    } catch (err: any) {
      toast.error(err.message || 'فایل پردازش نشد؛ فرمت تصویر را بررسی کنید.')
    } finally {
      setUploading(false)
      input.value = ''
    }
  }

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if ((!inputText.trim() && !attachment) || sending) return

    setSending(true)
    try {
      if (editingMsg) {
        const res = await apiFetch(`/api/admin/chat/${editingMsg.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: inputText.trim() })
        })
        if (!res.ok) throw new Error('ویرایش پیام انجام نشد.')
        setInputText('')
        setEditingMsg(null)
        await loadChat(false)
        toast.success('پیام ویرایش شد.')
        return
      }
      const res = await apiFetch('/api/admin/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputText.trim(),
          senderId: user?.id || 'admin',
          senderName: user?.name || 'مدیر بایونوا',
          senderRole: user?.role || 'admin',
          senderAvatar: user?.avatarUrl || '',
          attachmentUrl: attachment?.url || null,
          attachmentName: attachment?.name || null,
          attachmentType: attachment?.type || null,
          replyTo
        })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در ارسال پیام')

      setInputText('')
      setReplyTo(null)
      setAttachment(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setMessages((prev) => [...prev, data.message])
      requestAnimationFrame(() => scrollToBottom(true))
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  const handleReaction = async (messageId: string, emoji: string) => {
    setEmojiPickerMsgId(null)
    try {
      const res = await apiFetch(`/api/admin/chat/${messageId}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emoji,
          userId: user?.id || 'admin'
        })
      })
      const data = await res.json()
      if (data.success) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, reactions: data.reactions } : m))
        )
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleTogglePin = async (msg: any) => {
    try {
      const nextPinned = !msg.pinnedAt
      const res = await apiFetch(`/api/admin/chat/${msg.id}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned: nextPinned })
      })
      if (res.ok) {
        toast.success(nextPinned ? 'پیام در بالای گفت‌وگو سنجاق شد.' : 'سنجاق پیام برداشته شد.')
        await loadChat(false)
      } else {
        toast.error('سنجاق کردن پیام انجام نشد.')
      }
    } catch {
      toast.error('خطا در تغییر وضعیت سنجاق پیام')
    }
  }

  const handleCopyMessage = (text?: string) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    toast.success('متن پیام کپی شد.')
  }

  const handleDeleteMessage = async (messageId: string) => {
    if (
      !(await confirmAction('این پیام برای همه اعضای گفت‌وگو حذف شود؟', {
        title: 'حذف پیام چت',
        confirmLabel: 'بله، حذف شود'
      }))
    ) {
      return
    }
    try {
      const res = await apiFetch(`/api/admin/chat/${messageId}`, { method: 'DELETE' })
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== messageId))
        toast.success('پیام حذف شد.')
      } else {
        const data = await res.json()
        toast.error(data.error || 'اجازه حذف این پیام را ندارید.')
      }
    } catch {
      toast.error('خطا در حذف پیام')
    }
  }

  const handleClearHistory = async (mode: 'days' | 'all') => {
    setClearing(true)
    try {
      const url =
        mode === 'all'
          ? '/api/admin/chat?clearAll=true'
          : `/api/admin/chat?retentionDays=${activeDays}`

      const res = await apiFetch(url, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در پاکسازی')

      toast.success(data.message)
      setShowClearModal(false)
      await loadChat(false)
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setClearing(false)
    }
  }

  const startReply = (msg: any) => {
    setReplyTo(msg.id)
    setEditingMsg(null)
    setSelectedMsgId(null)
    setEmojiPickerMsgId(null)
    requestAnimationFrame(() => composerRef.current?.focus())
  }

  const startEdit = (msg: any) => {
    setEditingMsg({ id: msg.id, original: msg.message || '' })
    setInputText(msg.message || '')
    setReplyTo(null)
    setSelectedMsgId(null)
    setEmojiPickerMsgId(null)
    requestAnimationFrame(() => composerRef.current?.focus())
  }

  const replyTargetMsg = replyTo ? messageMap.get(replyTo) : null

  return (
    <div
      className="relative flex h-[700px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-right shadow-sm transition-colors dark:border-slate-800 dark:bg-[#17212b]"
      dir="rtl"
    >
      {/* 1. Telegram-Style Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/90 bg-white px-4 py-3 dark:border-[#0e1621] dark:bg-[#17212b]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-slate-50">
              گفت‌وگوی پرسنل بایونوا
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <button
                type="button"
                onClick={() => {
                  setOnlinePanelOpen((prev) => !prev)
                  void refreshPresence()
                }}
                aria-expanded={onlinePanelOpen}
                className="inline-flex items-center gap-1.5 font-bold text-sky-600 dark:text-sky-400 hover:underline focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'h-2 w-2 rounded-full shrink-0',
                    wsConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  )}
                  aria-hidden="true"
                />
                <span>
                  {Math.max(onlineCount, user ? 1 : 0).toLocaleString('fa-IR')} ادمین آنلاین در سایت
                </span>
              </button>
              <span aria-hidden="true">·</span>
              <span>{messages.length.toLocaleString('fa-IR')} پیام</span>
              {participantCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{participantCount.toLocaleString('fa-IR')} مشارکت‌کننده</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setOnlinePanelOpen((prev) => !prev)
              void refreshPresence()
            }}
            className={cn(
              'h-9 w-9 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#232e3c] dark:hover:text-white',
              onlinePanelOpen && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
            )}
            title="مشاهده ادمین‌های آنلاین در سایت"
            aria-label="مشاهده ادمین‌های آنلاین در سایت"
          >
            <Users className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchQuery('')
                return !prev
              })
            }}
            className={cn(
              'h-9 w-9 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#232e3c] dark:hover:text-white',
              searchOpen && 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
            )}
            title="جست‌وجو در پیام‌ها"
            aria-label="جست‌وجو در پیام‌ها"
          >
            <Search className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => void loadChat(true)}
            className="h-9 w-9 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#232e3c] dark:hover:text-white"
            title="تازه‌سازی پیام‌ها"
            aria-label="تازه‌سازی پیام‌ها"
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </Button>

          {user?.role === 'superadmin' && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowClearModal(true)}
              className="h-9 w-9 rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              title="مدیریت حافظه و پاکسازی تاریخچه چت"
              aria-label="پاکسازی تاریخچه چت"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Telegram-Style Expandable Online Admins Drawer */}
      {onlinePanelOpen && (
        <div className="border-b border-slate-200/80 bg-slate-50/95 px-4 py-3 dark:border-[#0e1621] dark:bg-[#1e2c3a]">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                اعضای مدیریت آنلاین در وب‌سایت ({Math.max(onlineCount, user ? 1 : 0).toLocaleString('fa-IR')})
              </span>
            </span>
            <button
              type="button"
              onClick={() => setOnlinePanelOpen(false)}
              aria-label="بستن فهرست آنلاین‌ها"
              className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-44 overflow-y-auto">
            {onlineAdmins.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 col-span-full">
                فقط نشست فعلی شما در حال حاضر ثبت شده است.
              </p>
            ) : (
              onlineAdmins.map((admin) => {
                const isSelf = admin.id === user?.id
                return (
                  <div
                    key={admin.id}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#17212b]"
                  >
                    <div className="relative shrink-0">
                      {admin.avatarUrl ? (
                        <img
                          src={admin.avatarUrl}
                          alt={admin.name}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 rounded-full object-cover"
                        />
                      ) : (
                        <div
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-extrabold',
                            getSenderPalette(admin.id).avatar
                          )}
                        >
                          {getInitials(admin.name)}
                        </div>
                      )}
                      <span
                        className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#17212b] bg-emerald-500"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-slate-900 dark:text-white">
                        {admin.name}
                        {isSelf ? ' (شما)' : ''}
                      </p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <MapPin className="h-2.5 w-2.5 text-sky-500 shrink-0" />
                        <span className="truncate">{admin.pageLabel}</span>
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* Inline Search Strip (Telegram style) */}
      {searchOpen && (
        <div className="flex items-center gap-2 border-b border-slate-200/80 bg-slate-50 px-4 py-2 dark:border-[#0e1621] dark:bg-[#1e2c3a]">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جست‌وجو در متن پیام‌ها، نام فرستنده یا فایل‌ها..."
            className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          {searchQuery && (
            <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              {visibleMessages.length.toLocaleString('fa-IR')} نتیجه
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchQuery('')
              setSearchOpen(false)
            }}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            aria-label="بستن جست‌وجو"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2. Telegram Slim Pinned Message Bar */}
      {activePinned && (
        <div className="flex items-center gap-2.5 border-b border-slate-200/80 bg-white/95 px-4 py-2 dark:border-[#0e1621] dark:bg-[#17212b]">
          <button
            type="button"
            onClick={() => {
              jumpToMessage(activePinned.id)
              if (pinnedMessages.length > 1) {
                setActivePinIndex((idx) => (idx + 1) % pinnedMessages.length)
              }
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 border-r-2 border-sky-500 pr-2.5 text-right transition-opacity hover:opacity-85"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-600 dark:text-sky-400">
                <Pin className="h-3 w-3 shrink-0" />
                <span>پیام سنجاق‌شده</span>
                {pinnedMessages.length > 1 && (
                  <span className="font-normal tabular-nums text-slate-400">
                    ({((activePinIndex % pinnedMessages.length) + 1).toLocaleString('fa-IR')} از{' '}
                    {pinnedMessages.length.toLocaleString('fa-IR')})
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {activePinned.senderName}:
                </span>{' '}
                {activePinned.message || activePinned.attachmentName || 'پیوست رسانه‌ای'}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => void handleTogglePin(activePinned)}
            title="برداشتن سنجاق این پیام"
            className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#232e3c] dark:hover:text-slate-200"
            aria-label="برداشتن سنجاق"
          >
            <PinOff className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3. Telegram Message Canvas */}
      <div
        ref={streamRef}
        onScroll={handleStreamScroll}
        onClick={() => {
          setSelectedMsgId(null)
          setEmojiPickerMsgId(null)
        }}
        className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-5 bg-[#e6edf3] bg-[radial-gradient(#cbd5e1_0.8px,transparent_0.8px)] [background-size:18px_18px] dark:bg-[#0e1621] dark:bg-[radial-gradient(#1f2c3a_0.8px,transparent_0.8px)]"
      >
        {visibleMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-6">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/80 text-sky-600 shadow-xs dark:bg-[#182533] dark:text-sky-400">
              <MessageCircle className="h-7 w-7" />
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {searchQuery ? 'هیچ پیامی با این عبارت پیدا نشد' : 'هنوز پیامی ثبت نشده است'}
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              {searchQuery
                ? 'عبارت جست‌وجو را تغییر دهید یا فیلتر را پاک کنید.'
                : 'اولین پیام، فایل یا تصویر هماهنگی تیم را در این کانال ارسال کنید.'}
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            {visibleMessages.map((msg, idx) => {
              const isMe = msg.senderId === user?.id
              const prevMsg = idx > 0 ? visibleMessages[idx - 1] : null
              const nextMsg = idx < visibleMessages.length - 1 ? visibleMessages[idx + 1] : null

              const curDay = getDayKey(msg.timestamp)
              const prevDay = prevMsg ? getDayKey(prevMsg.timestamp) : ''
              const showDateDivider = curDay !== prevDay

              const prevTimeDiff =
                prevMsg && msg.timestamp && prevMsg.timestamp
                  ? Math.abs(new Date(msg.timestamp).getTime() - new Date(prevMsg.timestamp).getTime())
                  : Number.POSITIVE_INFINITY
              const nextTimeDiff =
                nextMsg && msg.timestamp && nextMsg.timestamp
                  ? Math.abs(new Date(nextMsg.timestamp).getTime() - new Date(msg.timestamp).getTime())
                  : Number.POSITIVE_INFINITY

              const isSameSenderAsPrev =
                Boolean(prevMsg) &&
                !showDateDivider &&
                prevMsg.senderId === msg.senderId &&
                prevTimeDiff < 5 * 60 * 1000
              const isSameSenderAsNext =
                Boolean(nextMsg) &&
                curDay === getDayKey(nextMsg.timestamp) &&
                nextMsg.senderId === msg.senderId &&
                nextTimeDiff < 5 * 60 * 1000

              const isFirstInGroup = !isSameSenderAsPrev
              const isLastInGroup = !isSameSenderAsNext

              const palette = getSenderPalette(String(msg.senderId || msg.senderName || 'staff'))
              const repliedMsg = msg.replyTo ? messageMap.get(msg.replyTo) : null
              const isSelected = selectedMsgId === msg.id
              const isEmojiOpen = emojiPickerMsgId === msg.id
              const isHighlighted = highlightedMsgId === msg.id
              const reactionEntries = msg.reactions
                ? Object.entries(msg.reactions).filter(([, uids]) => Array.isArray(uids) && uids.length > 0)
                : []

              return (
                <div
                  key={msg.id}
                  ref={(node) => {
                    messageNodesRef.current[msg.id] = node
                  }}
                >
                  {/* Telegram Centered Date Pill */}
                  {showDateDivider && (
                    <div className="my-4 flex justify-center">
                      <span className="rounded-full bg-slate-900/15 px-3 py-0.5 text-[11px] font-bold text-slate-700 backdrop-blur-xs dark:bg-white/10 dark:text-slate-200">
                        {formatDateSeparator(msg.timestamp)}
                      </span>
                    </div>
                  )}

                  <div
                    className={cn(
                      'group relative flex items-end gap-2 transition-colors rounded-xl px-1 py-0.5',
                      isFirstInGroup ? 'mt-3' : 'mt-0.5',
                      isMe ? 'flex-row-reverse' : 'flex-row',
                      isHighlighted && 'bg-sky-400/25 dark:bg-sky-500/20'
                    )}
                  >
                    {/* Incoming Sender Avatar (aligned at bottom of group like Telegram) */}
                    {!isMe && (
                      <div className="w-8 shrink-0">
                        {isLastInGroup ? (
                          msg.senderAvatar ? (
                            <img
                              src={msg.senderAvatar}
                              alt={msg.senderName}
                              className="h-8 w-8 rounded-full object-cover shadow-xs"
                            />
                          ) : (
                            <div
                              className={cn(
                                'flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-extrabold shadow-xs',
                                palette.avatar
                              )}
                              title={`${msg.senderName} (${getRoleLabel(msg.senderRole)})`}
                            >
                              {getInitials(msg.senderName)}
                            </div>
                          )
                        ) : null}
                      </div>
                    )}

                    {/* Bubble Wrapper */}
                    <div
                      className={cn(
                        'relative flex max-w-[85%] sm:max-w-[72%] flex-col',
                        isMe ? 'items-end' : 'items-start'
                      )}
                    >
                      {/* Floating Telegram Hover / Tap Action Bar */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                          'absolute -top-9 z-20 flex items-center gap-0.5 rounded-full border border-slate-200/90 bg-white/95 px-1.5 py-1 shadow-md backdrop-blur-xs transition-all duration-150 dark:border-slate-700 dark:bg-[#1f2c3a]/95',
                          isMe ? 'left-0' : 'right-0',
                          isSelected || isEmojiOpen
                            ? 'pointer-events-auto opacity-100 translate-y-0'
                            : 'pointer-events-none opacity-0 translate-y-1 group-hover:pointer-events-auto group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => startReply(msg)}
                          className="rounded-full p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-sky-600 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-sky-400"
                          title="پاسخ (دوبار کلیک روی پیام)"
                          aria-label="پاسخ به پیام"
                        >
                          <Reply className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setEmojiPickerMsgId((cur) => (cur === msg.id ? null : msg.id))
                          }
                          className={cn(
                            'rounded-full p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-amber-600 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-amber-400',
                            isEmojiOpen && 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                          )}
                          title="واکنش سریع"
                          aria-label="افزودن واکنش"
                        >
                          <SmilePlus className="h-3.5 w-3.5" />
                        </button>

                        {isMe && (
                          <button
                            type="button"
                            onClick={() => startEdit(msg)}
                            className="rounded-full p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-emerald-600 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-emerald-400"
                            title="ویرایش پیام"
                            aria-label="ویرایش پیام"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleTogglePin(msg)}
                          className={cn(
                            'rounded-full p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-sky-600 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-sky-400',
                            msg.pinnedAt && 'text-sky-600 dark:text-sky-400'
                          )}
                          title={msg.pinnedAt ? 'برداشتن سنجاق' : 'سنجاق کردن پیام'}
                          aria-label={msg.pinnedAt ? 'برداشتن سنجاق' : 'سنجاق پیام'}
                        >
                          {msg.pinnedAt ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>

                        {msg.message && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.message)}
                            className="rounded-full p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-white"
                            title="کپی متن پیام"
                            aria-label="کپی متن پیام"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {(isMe || user?.role === 'superadmin') && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMessage(msg.id)}
                            className="rounded-full p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            title="حذف پیام"
                            aria-label="حذف پیام"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Quick Telegram Emoji Strip Popover */}
                      {isEmojiOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={cn(
                            'absolute -top-[74px] z-30 flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-1 shadow-lg dark:border-slate-700 dark:bg-[#1f2c3a]',
                            isMe ? 'left-0' : 'right-0'
                          )}
                        >
                          {QUICK_EMOJIS.map((emoji) => {
                            const reacted = Array.isArray(msg.reactions?.[emoji])
                              ? msg.reactions[emoji].includes(user?.id)
                              : false
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => void handleReaction(msg.id, emoji)}
                                className={cn(
                                  'flex h-7 w-7 items-center justify-center rounded-full text-sm transition-transform hover:scale-125',
                                  reacted && 'bg-sky-100 dark:bg-sky-900/60'
                                )}
                              >
                                {emoji}
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {/* Authentic Telegram Message Bubble */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedMsgId((cur) => (cur === msg.id ? null : msg.id))
                        }}
                        onDoubleClick={() => startReply(msg)}
                        className={cn(
                          'relative min-w-[112px] cursor-pointer rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed shadow-[0_1px_1.5px_rgba(15,23,42,0.08)] transition-all',
                          isMe
                            ? cn(
                                'bg-[#effdde] text-slate-900 border border-[#d6efc2] dark:bg-[#2b5278] dark:text-slate-50 dark:border-[#366491]/60',
                                isLastInGroup && 'rounded-bl-xs'
                              )
                            : cn(
                                'bg-white text-slate-900 border border-slate-200/80 dark:bg-[#182533] dark:text-slate-100 dark:border-[#233243]',
                                isLastInGroup && 'rounded-br-xs'
                              ),
                          isSelected && 'ring-2 ring-sky-400/70'
                        )}
                      >
                        {/* Incoming Sender Name + Role (first bubble in group only) */}
                        {!isMe && isFirstInGroup && (
                          <div className="mb-1 flex items-center gap-1.5">
                            <span className={cn('text-xs font-extrabold', palette.name)}>
                              {msg.senderName}
                            </span>
                            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-400">
                              {getRoleLabel(msg.senderRole)}
                            </span>
                          </div>
                        )}

                        {/* Classic Telegram Reply Quote Block — Inside Top of Bubble */}
                        {msg.replyTo && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              if (repliedMsg) jumpToMessage(repliedMsg.id)
                            }}
                            className={cn(
                              'mb-2 flex w-full flex-col rounded-lg border-r-2 px-2.5 py-1.5 text-right transition-opacity hover:opacity-85',
                              isMe
                                ? 'border-emerald-600 bg-emerald-900/5 dark:border-sky-300 dark:bg-white/10'
                                : 'border-sky-500 bg-sky-500/8 dark:border-sky-400 dark:bg-sky-400/10'
                            )}
                          >
                            <span
                              className={cn(
                                'truncate text-[11px] font-bold',
                                isMe
                                  ? 'text-emerald-800 dark:text-sky-200'
                                  : 'text-sky-700 dark:text-sky-300'
                              )}
                            >
                              {repliedMsg ? repliedMsg.senderName : 'پیام مرجع'}
                            </span>
                            <span className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                              {repliedMsg
                                ? repliedMsg.message || repliedMsg.attachmentName || 'پیوست رسانه‌ای'
                                : 'این پیام حذف شده است'}
                            </span>
                          </button>
                        )}

                        {/* Media / File Attachment */}
                        {msg.attachmentUrl && (
                          <div className={cn(msg.message ? 'mb-2' : 'mb-1')}>
                            {msg.attachmentType === 'image' ||
                            msg.attachmentUrl.startsWith('data:image/') ? (
                              <div className="overflow-hidden rounded-xl">
                                <img
                                  src={msg.attachmentUrl}
                                  alt={msg.attachmentName || 'تصویر ارسالی'}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setViewingImage(msg.attachmentUrl)
                                  }}
                                  className="max-h-64 w-full cursor-zoom-in rounded-xl object-cover transition-opacity hover:opacity-95"
                                />
                              </div>
                            ) : (
                              <a
                                href={msg.attachmentUrl}
                                download={msg.attachmentName || 'file'}
                                onClick={(e) => e.stopPropagation()}
                                className={cn(
                                  'flex items-center gap-2.5 rounded-xl p-2.5 transition-colors',
                                  isMe
                                    ? 'bg-emerald-900/8 hover:bg-emerald-900/12 dark:bg-white/10 dark:hover:bg-white/15'
                                    : 'bg-slate-100 hover:bg-slate-200/70 dark:bg-[#233243] dark:hover:bg-[#2a3b4f]'
                                )}
                              >
                                <span
                                  className={cn(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                                    isMe
                                      ? 'bg-emerald-600 text-white dark:bg-sky-400 dark:text-slate-950'
                                      : 'bg-sky-500 text-white'
                                  )}
                                >
                                  <FileText className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-bold">
                                    {msg.attachmentName || 'فایل پیوست'}
                                  </span>
                                  <span className="block text-[10px] opacity-70">
                                    برای دانلود کلیک کنید
                                  </span>
                                </span>
                                <Download className="h-4 w-4 shrink-0 opacity-75" />
                              </a>
                            )}
                          </div>
                        )}

                        {/* Message Body */}
                        {msg.message && (
                          <p className="whitespace-pre-wrap break-words text-[13px] leading-[1.7]">
                            {msg.message}
                          </p>
                        )}

                        {/* Bottom Footer inside Bubble: Reactions + Inline Timestamp & CheckCheck */}
                        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-2">
                          {/* Reaction Chips */}
                          {reactionEntries.length > 0 ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex flex-wrap items-center gap-1"
                            >
                              {reactionEntries.map(([emoji, uids]: [string, any]) => {
                                const reactedByMe = uids.includes(user?.id)
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => void handleReaction(msg.id, emoji)}
                                    className={cn(
                                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors',
                                      reactedByMe
                                        ? isMe
                                          ? 'bg-emerald-600 text-white dark:bg-sky-400 dark:text-slate-950'
                                          : 'bg-sky-500 text-white'
                                        : isMe
                                          ? 'bg-emerald-900/10 text-emerald-950 hover:bg-emerald-900/15 dark:bg-white/12 dark:text-slate-100 dark:hover:bg-white/20'
                                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-[#233243] dark:text-slate-200 dark:hover:bg-[#2d4055]'
                                    )}
                                  >
                                    <span>{emoji}</span>
                                    <span className="tabular-nums text-[10px]">
                                      {uids.length.toLocaleString('fa-IR')}
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                          ) : (
                            <span />
                          )}

                          {/* Inline Meta: Pin / Edited / Time / Double-Check */}
                          <span
                            className={cn(
                              'mr-auto inline-flex items-center gap-1 text-[10px] tabular-nums select-none',
                              isMe
                                ? 'text-emerald-800/75 dark:text-sky-200/80'
                                : 'text-slate-400 dark:text-slate-400'
                            )}
                          >
                            {msg.pinnedAt && <Pin className="h-2.5 w-2.5" />}
                            {msg.editedAt && <span>ویرایش‌شده</span>}
                            <span>{formatMessageTime(msg.timestamp)}</span>
                            {isMe && (
                              <CheckCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-sky-300" />
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Floating Scroll-to-Bottom Telegram FAB */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          aria-label="رفتن به آخرین پیام‌ها"
          title="آخرین پیام‌ها"
          className="absolute bottom-20 left-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-lg transition-transform hover:scale-105 hover:text-sky-600 dark:border-slate-700 dark:bg-[#1f2c3a] dark:text-slate-200 dark:hover:text-sky-400"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}

      {/* 4. Telegram Reply / Edit Banner */}
      {(replyTo || editingMsg) && (
        <div className="flex items-center gap-2.5 border-t border-slate-200/90 bg-white px-4 py-2 dark:border-[#0e1621] dark:bg-[#17212b]">
          <div
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
              editingMsg
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                : 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
            )}
          >
            {editingMsg ? <Pencil className="h-3.5 w-3.5" /> : <Reply className="h-3.5 w-3.5" />}
          </div>
          <div
            className={cn(
              'min-w-0 flex-1 border-r-2 pr-2.5',
              editingMsg ? 'border-amber-500' : 'border-sky-500'
            )}
          >
            <p
              className={cn(
                'text-[11px] font-extrabold',
                editingMsg
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-sky-600 dark:text-sky-400'
              )}
            >
              {editingMsg
                ? 'در حال ویرایش پیام'
                : `پاسخ به ${replyTargetMsg?.senderName || 'پیام انتخاب‌شده'}`}
            </p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">
              {editingMsg
                ? editingMsg.original
                : replyTargetMsg?.message || replyTargetMsg?.attachmentName || 'پیوست رسانه‌ای'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setReplyTo(null)
              if (editingMsg) {
                setEditingMsg(null)
                setInputText('')
              }
            }}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#232e3c] dark:hover:text-slate-200"
            aria-label="لغو"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Attachment Preview Strip */}
      {attachment && (
        <div className="flex items-center justify-between gap-3 border-t border-slate-200/90 bg-slate-50 px-4 py-2 text-xs dark:border-[#0e1621] dark:bg-[#1e2c3a]">
          <div className="flex min-w-0 items-center gap-2.5">
            {attachment.type === 'image' ? (
              <img
                src={attachment.url}
                alt="پیش‌نمایش تصویر"
                className="h-10 w-10 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                <FileText className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900 dark:text-white">{attachment.name}</p>
              <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {formatFileSize(attachment.size)} · آماده ارسال
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            className="rounded-full p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
            aria-label="حذف پیوست"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 5. Telegram Composer Bar */}
      <form
        onSubmit={handleSend}
        className="flex items-end gap-2 border-t border-slate-200/90 bg-white px-3 py-2.5 dark:border-[#0e1621] dark:bg-[#17212b]"
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => void handleFileSelect(e, false)}
          accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.xlsx,.pptx,.zip,.txt,.csv,.json,.mp3"
          className="hidden"
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => void handleFileSelect(e, true)}
        />

        <div className="flex items-center gap-0.5 pb-0.5 shrink-0">
          <button
            type="button"
            disabled={uploading || Boolean(editingMsg)}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-sky-600 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-[#232e3c] dark:hover:text-sky-400"
            title="ارسال فایل اصلی بدون فشرده‌سازی (حداکثر ۵۰ مگابایت)"
            aria-label="پیوست فایل"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={uploading || Boolean(editingMsg)}
            onClick={() => imageInputRef.current?.click()}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-sky-600 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-[#232e3c] dark:hover:text-sky-400"
            title="ارسال تصویر با فشرده‌سازی خودکار"
            aria-label="ارسال تصویر"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 rounded-2xl border border-slate-200/90 bg-slate-50 px-3.5 py-2 focus-within:border-sky-400 focus-within:bg-white dark:border-[#243447] dark:bg-[#0e1621] dark:focus-within:border-sky-500/70">
          <textarea
            ref={composerRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleComposerKeyDown}
            placeholder={
              uploading
                ? 'در حال پردازش و بارگذاری پیوست...'
                : editingMsg
                  ? 'متن ویرایش‌شده را بنویسید...'
                  : 'پیامی بنویسید... (Enter برای ارسال، Shift+Enter خط جدید)'
            }
            className="block max-h-[124px] w-full resize-none bg-transparent text-xs leading-5 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <button
          type="submit"
          disabled={sending || uploading || (!inputText.trim() && !attachment)}
          aria-label={editingMsg ? 'ذخیره ویرایش' : 'ارسال پیام'}
          title={editingMsg ? 'ذخیره ویرایش' : 'ارسال پیام'}
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-xs transition-all disabled:cursor-not-allowed disabled:opacity-40',
            editingMsg
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-sky-500 hover:bg-sky-600 active:scale-95'
          )}
        >
          {editingMsg ? (
            <Check className="h-4 w-4" />
          ) : (
            <Send className={cn('h-4 w-4', sending && 'animate-pulse')} />
          )}
        </button>
      </form>

      {/* Clear Chat Modal (Superadmin Only) */}
      {showClearModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowClearModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-right shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="flex items-center gap-2 text-sm font-bold text-navy dark:text-white">
                <Trash2 className="h-4 w-4 text-rose-500" />
                مدیریت حافظه و پاکسازی تاریخچه گفت‌وگوها
              </span>
              <button
                type="button"
                onClick={() => setShowClearModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              جهت جلوگیری از رشد حجم دیتابیس و حفظ چالاکی پنل مدیریت، می‌توانید پیام‌های قدیمی گفت‌وگو را پاکسازی نمایید:
            </p>

            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="mb-1 flex items-center justify-between gap-2 text-xs font-bold text-navy dark:text-white">
                  <span>گزینه ۱: پاکسازی پیام‌های قدیمی‌تر از بازه انتخابی</span>
                  <div className="flex items-center gap-1">
                    {[7, 15, 30].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setActiveDays(days)}
                        className={cn(
                          'rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors',
                          activeDays === days
                            ? 'bg-primary text-white'
                            : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                        )}
                      >
                        {days.toLocaleString('fa-IR')} روز
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                  تنها گفت‌وگوهای {activeDays.toLocaleString('fa-IR')} روز اخیر حفظ شده و پیام‌ها و تصاویر قدیمی‌تر از پایگاه داده حذف می‌گردند.
                </p>
                <Button
                  type="button"
                  size="sm"
                  disabled={clearing}
                  onClick={() => void handleClearHistory('days')}
                  className="h-9 w-full bg-primary text-xs text-white hover:bg-primary/90"
                >
                  <Clock className="ml-1.5 h-3.5 w-3.5" />
                  {clearing ? 'در حال پاکسازی...' : `حذف پیام‌های قدیمی‌تر از ${activeDays.toLocaleString('fa-IR')} روز`}
                </Button>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
                <div className="mb-1 text-xs font-bold text-rose-800 dark:text-rose-300">
                  گزینه ۲: حذف کامل تمام پیام‌ها (Reset)
                </div>
                <p className="mb-3 text-[11px] text-rose-700 dark:text-rose-400">
                  کل پیام‌ها پاکسازی شده و تاریخچه گفت‌وگو از صفر آغاز می‌شود.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={clearing}
                  onClick={async () => {
                    if (
                      await confirmAction('آیا از حذف کامل تمام پیام‌های چت اداری اطمینان دارید؟', {
                        title: 'پاکسازی کامل تاریخچه چت',
                        confirmLabel: 'بله، همه حذف شود'
                      })
                    ) {
                      void handleClearHistory('all')
                    }
                  }}
                  className="h-9 w-full border-rose-300 text-xs text-rose-600 hover:bg-rose-100 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="ml-1.5 h-3.5 w-3.5" />
                  حذف کامل تمام پیام‌ها
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {viewingImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setViewingImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-slate-950 p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setViewingImage(null)}
              className="absolute top-3 left-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
              aria-label="بستن پیش‌نمایش"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={viewingImage}
              alt="پیوست تصویری"
              className="mx-auto max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
