import { useEffect, useRef, useState, useCallback, type SyntheticEvent } from 'react'
import { getEffectiveProfileDecorationForLevel } from '../lib/profileDecorationData'
import { RankFrame, RankBanner } from './RankArt'
import { RankMedal } from './RankMedal'
import { ProfileAvatarDecoration } from '../lib/profileDecorations'
import { readOnlyPreview, supabase } from '../lib/supabase'
import { MessagesButton, PrivateMessages, type MessageActions } from './PrivateMessages'
import { StudioIcon } from './StudioIcon'

function Smile() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14a4.3 4.3 0 0 0 7 0M9 9h.1m5.8 0h.1" />
    </svg>
  )
}

// Keep chat scrolling inside its own viewport. scrollIntoView also moves the page.
function scrollFeed(element: HTMLDivElement | null, behavior: ScrollBehavior) {
  if (!element) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || element.closest('.reduced-effects')
  element.scrollTo({ top: element.scrollHeight, behavior: reduced ? 'auto' : behavior })
}

type PublicMessage = {
  id: string
  user_id: string
  display_name: string
  agency: string | null
  department_name?: string | null
  message: string
  created_at: string
  is_deleted: boolean
}

type PublicMessageReaction = {
  id: string
  message_id: string
  user_id: string
  emoji: string
  created_at: string
}

type MessageReactionMap = Record<string, Record<string, string[]>>

type UserProfileStats = {
  bannerUser?: string
  user_id: string
  username: string
  avatarUrl: string
  agency: string
  bio: string
  leaderboardFirstSpotsAllTime: number
  leaderboardFirstSpotsWeekly: number
  // Study stats
  studySeconds: number
  studyDayStreak: number
  masteredCodes: number
  mostStudiedMode: string
  // Duel stats
  duelWins: number
  duelLosses: number
  duelCurrentWinStreak: number
  // Level stats
  level: number
  tierName: string
  totalXp: number
  haloClass: string
  profileDecorationKey: string
  autoDecorationKey?: string
}

type ChatLevelProfile = {
  avatarUrl?: string
  equippedKey?: string
  level: number
  tierName: string
  totalXp: number
  haloClass: string
  autoDecorationKey?: string
}

type Props = {
  currentUserId: string
  currentUsername: string
  userAgency?: string
  isOwner?: boolean
  classId?: string
  canModerateClass?: boolean
  leaderboardFirstSpotCounts?: {
    allTime: Record<string, number>
    weekly: Record<string, number>
  }
  userLevels?: Record<string, ChatLevelProfile>
  messageActions?: MessageActions
  onOpenProfile?: (userId: string) => void
  mode?: 'widget' | 'full'
}

const MAX_MESSAGES = 100
const MESSAGE_MAX_LENGTH = 280
const RATE_LIMIT_MS = 2000
const CHAT_CACHE_KEY = 'leo_global_chat_cache_v1'
const CHAT_CACHE_TTL_MS = 5 * 60 * 1000

type ChatCacheEntry = {
  messages: PublicMessage[]
  reactions: MessageReactionMap
  at: number
}

const hotChatCacheByScope: Record<string, ChatCacheEntry> = {}

function chatCacheScope(classId?: string) {
  return classId ? `class:${classId}` : 'public'
}

function readChatCache(scope: string) {
  if (readOnlyPreview) return null
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(`${CHAT_CACHE_KEY}:${scope}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      at?: number
      messages?: PublicMessage[]
      reactions?: MessageReactionMap
    }
    if (!parsed || typeof parsed !== 'object') return null
    const at = Number(parsed.at || 0)
    if (!Number.isFinite(at) || at <= 0) return null
    if (Date.now() - at > CHAT_CACHE_TTL_MS) return null
    const messages = Array.isArray(parsed.messages) ? parsed.messages.slice(-MAX_MESSAGES) : []
    const reactions = parsed.reactions && typeof parsed.reactions === 'object' ? parsed.reactions : {}
    return { at, messages, reactions }
  } catch {
    return null
  }
}

function writeChatCache(scope: string, messages: PublicMessage[], reactions: MessageReactionMap) {
  if (readOnlyPreview) return
  if (typeof window === 'undefined') return
  try {
    const payload = {
      at: Date.now(),
      messages: messages.slice(-MAX_MESSAGES),
      reactions,
    }
    window.sessionStorage.setItem(`${CHAT_CACHE_KEY}:${scope}`, JSON.stringify(payload))
  } catch {
    // ignore cache write failures
  }
}

function reactionsToMap(rows: PublicMessageReaction[]) {
  const map: MessageReactionMap = {}
  for (const row of rows) {
    if (!map[row.message_id]) map[row.message_id] = {}
    if (!map[row.message_id][row.emoji]) map[row.message_id][row.emoji] = []
    if (!map[row.message_id][row.emoji].includes(row.user_id)) {
      map[row.message_id][row.emoji].push(row.user_id)
    }
  }
  return map
}

function addReactionToMap(
  prev: MessageReactionMap,
  messageId: string,
  emoji: string,
  userId: string,
) {
  const messageReactions = prev[messageId] || {}
  const currentUsers = messageReactions[emoji] || []
  if (currentUsers.includes(userId)) return prev
  return {
    ...prev,
    [messageId]: {
      ...messageReactions,
      [emoji]: [...currentUsers, userId],
    },
  }
}

function removeReactionFromMap(
  prev: MessageReactionMap,
  messageId: string,
  emoji: string,
  userId: string,
) {
  const messageReactions = prev[messageId] || {}
  const currentUsers = messageReactions[emoji] || []
  if (!currentUsers.includes(userId)) return prev
  const nextUsers = currentUsers.filter((value) => value !== userId)
  const nextMessageReactions: Record<string, string[]> = {
    ...messageReactions,
  }
  if (nextUsers.length > 0) {
    nextMessageReactions[emoji] = nextUsers
  } else {
    delete nextMessageReactions[emoji]
  }
  const nextMap = {
    ...prev,
  }
  if (Object.keys(nextMessageReactions).length > 0) {
    nextMap[messageId] = nextMessageReactions
  } else {
    delete nextMap[messageId]
  }
  return nextMap
}

export function GlobalChatWidget({
  currentUserId,
  currentUsername,
  userAgency,
  isOwner,
  leaderboardFirstSpotCounts,
  userLevels,
  onOpenProfile,
  messageActions,
  mode = 'widget',
  classId,
  canModerateClass,
}: Props) {
  const isFullMode = mode === 'full'
  const messageTable = classId ? 'class_messages' : 'public_messages'
  const reactionTable = classId ? 'class_message_reactions' : 'public_message_reactions'
  const cacheScope = readOnlyPreview ? currentUserId + ':' + chatCacheScope(classId) : chatCacheScope(classId)
  const reportTable = classId ? 'class_message_reports' : 'public_message_reports'
  const canModerateMessages = Boolean(isOwner || canModerateClass)
  const [isOpen, setIsOpen] = useState(() => {
    if (isFullMode) return true
    if (typeof window === 'undefined') return false
    const stored = localStorage.getItem('globalChatOpen')
    return stored ? stored === 'true' : false
  })
  const [messages, setMessages] = useState<PublicMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  // Track if user has seen latest message
  const [hasNewMessages, setHasNewMessages] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState('')
  const [selectedProfile, setSelectedProfile] = useState<UserProfileStats | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [reactionPicker, setReactionPicker] = useState<string | null>(null)
  const [reactionHover, setReactionHover] = useState<{
    messageId: string
    emoji: string
    users: string[]
    left: number
    top: number
    below: boolean
  } | null>(null)
  const [messageReactions, setMessageReactions] = useState<MessageReactionMap>({})
  const [reactionUserNames, setReactionUserNames] = useState<Record<string, string>>({})
  
  const pairRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<PublicMessage[]>([])
  const lastSentRef = useRef(0)
  const isNearBottomRef = useRef(true)
  const subscribedRef = useRef(false)
  const fullModeAutoScrolledRef = useRef(false)
  const reactionActionGuardRef = useRef<Record<string, number>>({})
  const reactionSyncInFlightRef = useRef(false)
  const cacheHydratedRef = useRef(false)
  const reactionUserNamesRef = useRef<Record<string, string>>({})
  const supabaseClient = supabase
  const isOpenRef = useRef(isOpen)

  const isAuthenticated = Boolean(currentUserId && supabaseClient)
  const popularReactionEmojis = ['👍', '❤️', '🔥', '😂', '👏', '💯', '🎉', '😎']
  const allReactionEmojis = [
    '😀', '😁', '😂', '🤣', '😊', '😍', '😎', '🤔', '😮', '🙌', '👏', '👍', '👎', '👌', '💪', '🔥',
    '💯', '🎯', '🎉', '🚓', '📚', '✅', '⚡', '🧠', '🫡', '👀', '🙏', '🤝', '🥳', '😤', '😬', '😅',
    '😴', '😡', '🤯', '❤️', '💙', '💚', '🧡', '💛', '⭐', '🏆', '🥇', '🚀', '💥', '🎮', '📝', '📈',
  ]
  const quickInsertEmojis = ['👍', '🔥', '🚓', '📚', '✅', '💯', '😂', '😎']

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  useEffect(() => {
    reactionUserNamesRef.current = reactionUserNames
  }, [reactionUserNames])

  const ensureReactionUserNames = useCallback(async (userIds: string[]) => {
    if (!supabaseClient || userIds.length === 0) return

    const uniqueIds = Array.from(new Set(userIds.filter(Boolean)))
    if (uniqueIds.length === 0) return

    const namesFromMessages: Record<string, string> = {}
    for (const message of messagesRef.current) {
      if (message.user_id && message.display_name) {
        namesFromMessages[message.user_id] = message.display_name
      }
    }

    if (Object.keys(namesFromMessages).length > 0) {
      setReactionUserNames((prev) => {
        const next = { ...prev }
        let changed = false
        for (const [userId, name] of Object.entries(namesFromMessages)) {
          if (!next[userId] && name) {
            next[userId] = name
            changed = true
          }
        }
        return changed ? next : prev
      })
    }

    const knownNames = {
      ...reactionUserNamesRef.current,
      ...namesFromMessages,
    }
    const unknownIds = uniqueIds.filter((userId) => !knownNames[userId])
    if (unknownIds.length === 0) return

    const { data, error } = await supabaseClient
      .from('profiles')
      .select('user_id,username')
      .in('user_id', unknownIds)

    if (error || !data) {
      if (error) {
        console.error('Failed to load reaction user names:', error)
      }
      return
    }

    const fetchedNames: Record<string, string> = {}
    for (const row of data as Array<{ user_id: string | null; username: string | null }>) {
      if (!row.user_id) continue
      fetchedNames[row.user_id] = row.username?.trim() || `User ${row.user_id.slice(0, 6)}`
    }

    if (Object.keys(fetchedNames).length === 0) return

    setReactionUserNames((prev) => ({
      ...prev,
      ...fetchedNames,
    }))
  }, [supabaseClient])

  useEffect(() => {
    const userIds = Array.from(
      new Set(
        Object.values(messageReactions).flatMap((reactionsByEmoji) =>
          Object.values(reactionsByEmoji).flatMap((users) => users),
        ),
      ),
    )
    if (userIds.length === 0) return
    void ensureReactionUserNames(userIds)
  }, [messageReactions, ensureReactionUserNames])

  useEffect(() => {
    if (!cacheHydratedRef.current) return
    hotChatCacheByScope[cacheScope] = {
      messages,
      reactions: messageReactions,
      at: Date.now(),
    }
    writeChatCache(cacheScope, messages, messageReactions)
  }, [cacheScope, messageReactions, messages])

  const loadReactionsForMessageIds = useCallback(async (messageIds: string[]) => {
    if (!supabaseClient) return {}
    if (messageIds.length === 0) return {}
    const { data, error } = await supabaseClient
      .from(reactionTable)
      .select('id,message_id,user_id,emoji,created_at')
      .in('message_id', messageIds)
      .order('created_at', { ascending: false })
    if (error || !data) {
      if (error) {
        console.error('Failed to load message reactions:', error)
      }
      return null
    }
    return reactionsToMap(data as PublicMessageReaction[])
  }, [reactionTable, supabaseClient])

  const refreshVisibleReactions = useCallback(async (messageIdsOverride?: string[]) => {
    if (!supabaseClient) return
    if (reactionSyncInFlightRef.current) return

    const visibleMessageIds = (messageIdsOverride && messageIdsOverride.length > 0
      ? messageIdsOverride
      : messagesRef.current.map((message) => message.id))
    if (visibleMessageIds.length === 0) {
      setMessageReactions({})
      hotChatCacheByScope[cacheScope] = {
        messages: messagesRef.current,
        reactions: {},
        at: Date.now(),
      }
      return
    }

    reactionSyncInFlightRef.current = true
    try {
      const reactionMap = await loadReactionsForMessageIds(visibleMessageIds)
      if (reactionMap) {
        setMessageReactions(reactionMap)
        hotChatCacheByScope[cacheScope] = {
          messages: messagesRef.current,
          reactions: reactionMap,
          at: Date.now(),
        }
        writeChatCache(cacheScope, messagesRef.current, reactionMap)
      }
    } finally {
      reactionSyncInFlightRef.current = false
    }
  }, [cacheScope, loadReactionsForMessageIds, supabaseClient])

  useEffect(() => {
    if (!isFullMode) return
    setIsOpen(true)
  }, [isFullMode])

  useEffect(() => {
    const hotCache = hotChatCacheByScope[cacheScope]
    const isHotCacheFresh = Boolean(hotCache?.messages.length && Date.now() - hotCache.at <= CHAT_CACHE_TTL_MS)
    if (isHotCacheFresh && hotCache) {
      setMessages(hotCache.messages)
      messagesRef.current = hotCache.messages
      setMessageReactions(hotCache.reactions)
      cacheHydratedRef.current = true
      return
    }

    const sessionCache = readChatCache(cacheScope)
    if (sessionCache && sessionCache.messages.length > 0) {
      setMessages(sessionCache.messages)
      messagesRef.current = sessionCache.messages
      setMessageReactions(sessionCache.reactions)
      hotChatCacheByScope[cacheScope] = {
        messages: sessionCache.messages,
        reactions: sessionCache.reactions,
        at: sessionCache.at,
      }
    }
    cacheHydratedRef.current = true
  }, [cacheScope])

  // Load initial messages once on mount
  useEffect(() => {
    if (!supabaseClient) return

    const loadMessages = async () => {
      const query = supabaseClient
        .from(messageTable)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(MAX_MESSAGES)
      if (classId) query.eq('class_id', classId)
      const { data } = await query
      if (data) {
        const latestMessages = (data as PublicMessage[]).reverse()
        setMessages(latestMessages)
        messagesRef.current = latestMessages
        hotChatCacheByScope[cacheScope] = {
          messages: latestMessages,
          reactions: hotChatCacheByScope[cacheScope]?.reactions || {},
          at: Date.now(),
        }
        const ids = latestMessages.map((message) => message.id)
        if (ids.length > 0) {
          await refreshVisibleReactions(ids)
        } else {
          setMessageReactions({})
          hotChatCacheByScope[cacheScope] = {
            messages: latestMessages,
            reactions: {},
            at: Date.now(),
          }
          writeChatCache(cacheScope, latestMessages, {})
        }
      }
    }

    void loadMessages()
  }, [cacheScope, classId, messageTable, refreshVisibleReactions, supabaseClient])

  // Keep isOpenRef in sync
  useEffect(() => {
    isOpenRef.current = isOpen
  }, [isOpen])

  // Listen for custom event to open chat from tab bar (mobile)
  useEffect(() => {
    if (isFullMode) return
    const handleOpenChat = () => {
      setIsOpen(true)
    }
    window.addEventListener('openGlobalChat', handleOpenChat)
    return () => window.removeEventListener('openGlobalChat', handleOpenChat)
  }, [isFullMode])

  // Subscribe to realtime messages
  useEffect(() => {
    if (readOnlyPreview || !supabaseClient || subscribedRef.current) return
    subscribedRef.current = true

    const messageFilter = classId ? `class_id=eq.${classId}` : undefined
    const messageSubscription = messageFilter
      ? { event: 'INSERT' as const, schema: 'public', table: messageTable, filter: messageFilter }
      : { event: 'INSERT' as const, schema: 'public', table: messageTable }
    const messageUpdateSubscription = messageFilter
      ? { event: 'UPDATE' as const, schema: 'public', table: messageTable, filter: messageFilter }
      : { event: 'UPDATE' as const, schema: 'public', table: messageTable }
    const messageDeleteSubscription = messageFilter
      ? { event: 'DELETE' as const, schema: 'public', table: messageTable, filter: messageFilter }
      : { event: 'DELETE' as const, schema: 'public', table: messageTable }

    const channel = supabaseClient
      .channel(classId ? `class_chat_${classId}` : 'public_chat')
      .on(
        'postgres_changes',
        messageSubscription,
        (payload) => {
          const newMessage = payload.new as PublicMessage
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMessage.id)) return prev
            return [...prev, newMessage].slice(-MAX_MESSAGES)
          })

          if (isOpenRef.current && isNearBottomRef.current) {
            setHasNewMessages(false)
            setTimeout(() => {
              scrollFeed(containerRef.current, 'smooth')
            }, 50)
          } else if (!isOpenRef.current) {
            setUnreadCount((c) => c + 1)
          } else {
            setHasNewMessages(true)
          }
        }
      )
      .on(
        'postgres_changes',
        messageUpdateSubscription,
        (payload) => {
          const updatedMessage = payload.new as PublicMessage
          setMessages((prev) => prev.map((message) => (message.id === updatedMessage.id ? updatedMessage : message)))
        },
      )
      .on(
        'postgres_changes',
        messageDeleteSubscription,
        (payload) => {
          const deletedMessage = payload.old as PublicMessage
          setMessages((prev) => prev.filter((message) => message.id !== deletedMessage.id))
          setMessageReactions((prev) => {
            if (!prev[deletedMessage.id]) return prev
            const next = { ...prev }
            delete next[deletedMessage.id]
            return next
          })
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: reactionTable },
        (payload) => {
          const row = payload.new as PublicMessageReaction
          void ensureReactionUserNames([row.user_id])
          setMessageReactions((prev) => addReactionToMap(prev, row.message_id, row.emoji, row.user_id))
          window.setTimeout(() => {
            void refreshVisibleReactions()
          }, 220)
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: reactionTable },
        (payload) => {
          const row = payload.old as PublicMessageReaction
          setMessageReactions((prev) => removeReactionFromMap(prev, row.message_id, row.emoji, row.user_id))
          window.setTimeout(() => {
            void refreshVisibleReactions()
          }, 220)
        },
      )
      .subscribe(() => {})

    return () => {
      subscribedRef.current = false
      supabaseClient.removeChannel(channel)
    }
  }, [classId, ensureReactionUserNames, messageTable, reactionTable, refreshVisibleReactions, supabaseClient])

  // Poll for new messages every 5 seconds (lightweight fallback)
  useEffect(() => {
    if (!supabaseClient) return

    const pollMessages = async () => {
      const query = supabaseClient
        .from(messageTable)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(MAX_MESSAGES)
      if (classId) query.eq('class_id', classId)
      const { data } = await query
      if (data) {
        const latestMessages = (data as PublicMessage[]).reverse()
        const existingIds = new Set(messagesRef.current.map((message) => message.id))
        const newMessageDetected = latestMessages.some((m) => !existingIds.has(m.id))

        setMessages(latestMessages)
        messagesRef.current = latestMessages
        hotChatCacheByScope[cacheScope] = {
          messages: latestMessages,
          reactions: hotChatCacheByScope[cacheScope]?.reactions || {},
          at: Date.now(),
        }
        void refreshVisibleReactions(latestMessages.map((message) => message.id))

        // Update unread indicator from polling too
        if (newMessageDetected) {
          if (isOpenRef.current && isNearBottomRef.current) {
            setHasNewMessages(false)
          } else if (!isOpenRef.current) {
            setUnreadCount((c) => c + 1)
          } else {
            setHasNewMessages(true)
          }
        }
      }
    }

    const interval = setInterval(pollMessages, 5000)
    return () => clearInterval(interval)
  }, [cacheScope, classId, messageTable, refreshVisibleReactions, supabaseClient])

  // Extra reaction sync so users always see others' reactions quickly, even if realtime misses an event.
  useEffect(() => {
    if (!supabaseClient) return
    const interval = window.setInterval(() => {
      void refreshVisibleReactions()
    }, 3200)
    return () => window.clearInterval(interval)
  }, [refreshVisibleReactions, supabaseClient])

  // Persist open state
  useEffect(() => {
    if (isFullMode) return
    if (typeof window === 'undefined') return
    localStorage.setItem('globalChatOpen', String(isOpen))
    if (isOpen) {
      setUnreadCount(0)
      setHasNewMessages(false)
      setTimeout(() => {
        scrollFeed(containerRef.current, 'auto')
      }, 100)
    }
  }, [isOpen, isFullMode])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (!target.closest('.global-chat-emoji-row, .global-chat-insert')) setEmojiOpen(false)
      if (target.closest('.global-chat-reaction-picker') || target.closest('.global-chat-reaction-add')) return
      setReactionPicker(null)
      if (!target.closest('.global-chat-reaction') && !target.closest('.global-chat-reaction-tooltip')) {
        setReactionHover(null)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  // Some mobile keyboards shrink the visual viewport without resizing the
  // layout viewport. Keep both chat panels reachable above the keyboard.
  useEffect(() => {
    const viewport = window.visualViewport
    const pair = pairRef.current
    if (!viewport || !pair) return
    const reposition = () => {
      const bottom = window.innerHeight - viewport.height - viewport.offsetTop
      if (viewport.scale === 1 && bottom > 90 && pair.contains(document.activeElement)) {
        pair.style.setProperty('--chat-bottom', (bottom + 8) + 'px')
        pair.style.setProperty('--chat-height', (viewport.height - 16) + 'px')
        pair.setAttribute('data-keyboard', '')
      } else {
        pair.removeAttribute('data-keyboard')
      }
    }
    reposition()
    viewport.addEventListener('resize', reposition)
    viewport.addEventListener('scroll', reposition)
    document.addEventListener('focusin', reposition)
    return () => {
      viewport.removeEventListener('resize', reposition)
      viewport.removeEventListener('scroll', reposition)
      document.removeEventListener('focusin', reposition)
    }
  }, [])

  useEffect(() => {
    const list = containerRef.current
    if (!list || !isOpen) return
    const observer = new ResizeObserver(() => {
      if (list.clientHeight && isNearBottomRef.current) list.scrollTop = list.scrollHeight
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [isOpen])

  // Check scroll position
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight
    isNearBottomRef.current = distanceFromBottom < 100
    setReactionHover(null)
    
    if (isNearBottomRef.current) {
      setHasNewMessages(false)
    }
  }, [])

  // Scroll to bottom
  const scrollToBottomWithBehavior = useCallback((behavior: ScrollBehavior = 'smooth') => {
    scrollFeed(containerRef.current, behavior)
    setHasNewMessages(false)
    isNearBottomRef.current = true
  }, [])

  const requestScrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const run = () => scrollToBottomWithBehavior(behavior)
    run()
    const raf = window.requestAnimationFrame(run)
    const timerA = window.setTimeout(run, 90)
    const timerB = window.setTimeout(run, 220)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(timerA)
      window.clearTimeout(timerB)
    }
  }, [scrollToBottomWithBehavior])

  const scrollToBottom = useCallback(() => {
    scrollToBottomWithBehavior('smooth')
  }, [scrollToBottomWithBehavior])

  // In full-page chat, auto-jump to latest message when page opens
  useEffect(() => {
    if (!isFullMode) return
    if (fullModeAutoScrolledRef.current) return
    if (messages.length === 0) return

    fullModeAutoScrolledRef.current = true
    return requestScrollToBottom('auto')
  }, [isFullMode, messages.length, requestScrollToBottom])

  // Allow forcing chat to latest from navigation while already on chat page
  useEffect(() => {
    if (!isFullMode) return
    const handleScrollRequest = () => {
      requestScrollToBottom('auto')
    }
    window.addEventListener('scrollGlobalChatToBottom', handleScrollRequest)
    return () => window.removeEventListener('scrollGlobalChatToBottom', handleScrollRequest)
  }, [isFullMode, requestScrollToBottom])

  // Send message
  const sendMessage = useCallback(async () => {
    if (!supabaseClient || !isAuthenticated) return
    
    const trimmed = inputValue.trim()
    if (!trimmed || trimmed.length > MESSAGE_MAX_LENGTH) return
    
    const now = Date.now()
    if (now - lastSentRef.current < RATE_LIMIT_MS) {
      return
    }
    lastSentRef.current = now

    setSending(true)
    setInputValue('')

    try {
      await supabaseClient.from(messageTable).insert({
        ...(classId ? { class_id: classId, department_name: userAgency || null } : { agency: userAgency || null }),
        user_id: currentUserId,
        display_name: currentUsername,
        message: trimmed,
      })
      // Reload messages after sending
      const query = supabaseClient
        .from(messageTable)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(MAX_MESSAGES)
      if (classId) query.eq('class_id', classId)
      const { data } = await query
      if (data) {
        const latestMessages = (data as PublicMessage[]).reverse()
        setMessages(latestMessages)
        messagesRef.current = latestMessages
        hotChatCacheByScope[cacheScope] = {
          messages: latestMessages,
          reactions: hotChatCacheByScope[cacheScope]?.reactions || {},
          at: Date.now(),
        }
        void refreshVisibleReactions(latestMessages.map((message) => message.id))
        // Scroll to bottom after sending
        setTimeout(() => {
          scrollFeed(containerRef.current, 'smooth')
        }, 100)
      }
    } catch (err) {
      console.error('Failed to send message:', err)
    } finally {
      setSending(false)
    }
  }, [cacheScope, classId, inputValue, currentUserId, currentUsername, messageTable, userAgency, supabaseClient, isAuthenticated, refreshVisibleReactions])

  const addEmojiToInput = useCallback((emoji: string) => {
    setInputValue((previous) => `${previous}${emoji}`)
  }, [])

  const formatReactionHoverText = useCallback((users: string[]) => {
    if (users.length === 0) return 'No reactions yet'
    return users
      .map((userId) => {
        if (userId === currentUserId) return 'You'
        return reactionUserNames[userId] || `User ${userId.slice(0, 6)}`
      })
      .join(', ')
  }, [currentUserId, reactionUserNames])

  const showReactionHover = useCallback(
    (event: SyntheticEvent<HTMLElement>, messageId: string, emoji: string, users: string[]) => {
      const target = event.currentTarget
      const rect = target.getBoundingClientRect()
      const panel = target.closest('.global-chat-panel')?.getBoundingClientRect()
      if (!panel) return
      const left = Math.max(10, Math.min(rect.left - panel.left, panel.width - 340))
      const below = rect.top - panel.top < 70
      const top = (below ? rect.bottom + 6 : rect.top - 6) - panel.top
      setReactionHover({ messageId, emoji, users: [...users], left, top, below })
      void ensureReactionUserNames(users)
    },
    [ensureReactionUserNames],
  )

  const hideReactionHover = useCallback((messageId: string, emoji: string) => {
    setReactionHover((previous) => {
      if (!previous) return previous
      if (previous.messageId !== messageId || previous.emoji !== emoji) return previous
      return null
    })
  }, [])

  const toggleReaction = useCallback(async (messageId: string, emoji: string) => {
    if (!supabaseClient || !isAuthenticated) return
    const guardKey = `${messageId}|${emoji}|${currentUserId}`
    const guardNow = Date.now()
    const lastActionAt = reactionActionGuardRef.current[guardKey] || 0
    if (guardNow - lastActionAt < 350) return
    reactionActionGuardRef.current[guardKey] = guardNow

    const currentUsers = messageReactions[messageId]?.[emoji] || []
    const hasReacted = currentUsers.includes(currentUserId)

    if (hasReacted) {
      setMessageReactions((previous) => removeReactionFromMap(previous, messageId, emoji, currentUserId))
    } else {
      setMessageReactions((previous) => addReactionToMap(previous, messageId, emoji, currentUserId))
    }

    try {
      if (hasReacted) {
        const { error } = await supabaseClient
          .from(reactionTable)
          .delete()
          .eq('message_id', messageId)
          .eq('emoji', emoji)
          .eq('user_id', currentUserId)
        if (error) throw error
      } else {
        const { error } = await supabaseClient
          .from(reactionTable)
          .insert({
            message_id: messageId,
            user_id: currentUserId,
            emoji,
          })
        if (error) throw error
      }
      window.setTimeout(() => {
        void refreshVisibleReactions()
      }, 120)
    } catch (error) {
      console.error('Failed to toggle reaction:', error)
      await refreshVisibleReactions()
    } finally {
      window.setTimeout(() => {
        delete reactionActionGuardRef.current[guardKey]
      }, 360)
    }
  }, [currentUserId, isAuthenticated, messageReactions, reactionTable, refreshVisibleReactions, supabaseClient])

  // Handle report
  const handleReport = useCallback(async (messageId: string) => {
    if (!supabaseClient || !reportReason.trim()) return

    await supabaseClient.from(reportTable).insert({
      message_id: messageId,
      reporter_user_id: currentUserId,
      reason: reportReason.trim(),
    })

    setReportModalOpen(null)
    setReportReason('')
  }, [reportReason, currentUserId, reportTable, supabaseClient])

  // Handle delete
  const handleDelete = useCallback(async (messageId: string) => {
    if (!supabaseClient || !canModerateMessages) return

    if (classId) {
      await supabaseClient.rpc('class_moderate_message', {
        p_message_id: messageId,
        p_action: 'delete',
      })
      return
    }

    await supabaseClient.from(messageTable).update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: currentUserId,
      message: '[Message deleted]',
    }).eq('id', messageId)
  }, [canModerateMessages, classId, currentUserId, messageTable, supabaseClient])

  // Fetch user profile stats
  const fetchUserProfile = useCallback(async (userId: string) => {
    if (!supabaseClient) return
    
    setProfileLoading(true)
    setSelectedProfile(null)
    
    try {
      // Get user profile
      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('user_id, username, avatar_path, agency, bio, supporter_tier')
        .eq('user_id', userId)
        .maybeSingle()
      
      // Get app_state for study stats
      const { data: appState } = await supabaseClient
        .from('app_state')
        .select('profile_details, performance')
        .eq('user_id', userId)
        .maybeSingle()
      
      // Get duel stats for 'all' game types
      const { data: duelStats } = await supabaseClient
        .from('duel_player_stats')
        .select('wins, losses, current_win_streak')
        .eq('user_id', userId)
        .eq('game_type', 'all')
        .maybeSingle()
      
      // Calculate mastered codes from performance (same logic as App.tsx)
      let masteredCodes = 0
      if (appState?.performance) {
        const perf = appState.performance as Record<string, { correctCount?: number; incorrectCount?: number; correctStreak?: number }>
        Object.values(perf).forEach(item => {
          const streak = item?.correctStreak ?? 0
          
          // Mastered = streak >= 20 (exact match to App.tsx)
          if (streak >= 20) {
            masteredCodes++
          }
        })
      }
      
      // Extract study stats from profile_details
      let studySeconds = 0
      let studyDayStreak = 0
      let mostStudiedMode = ''
      let profileDecorationKey = 'auto'
      let levelSnapshot: Record<string, unknown> | null = null
      if (appState?.profile_details) {
        const details = appState.profile_details as {
          profileDecorationKey?: string
          levelSnapshot?: Record<string, unknown>
          stats?: { studySeconds?: number; studyDayStreak?: number; studyModeCounts?: Record<string, number> }
        }
        profileDecorationKey = typeof details.profileDecorationKey === 'string' ? details.profileDecorationKey : 'auto'
        levelSnapshot = details.levelSnapshot && typeof details.levelSnapshot === 'object' ? details.levelSnapshot : null
        studySeconds = details?.stats?.studySeconds ?? 0
        studyDayStreak = details?.stats?.studyDayStreak ?? 0
        
        // Find most studied mode
        const modeCounts = details?.stats?.studyModeCounts
        if (modeCounts) {
          const entries = Object.entries(modeCounts)
          if (entries.length > 0) {
            const sorted = entries.sort((a, b) => b[1] - a[1])
            const modeMap: Record<string, string> = { penal: 'Penal', hs: 'Highway', vehicle: 'Vehicle', all: 'All' }
            mostStudiedMode = modeMap[sorted[0][0]] || sorted[0][0]
          }
        }
      }
      
      if (profile) {
        // Construct full avatar URL if avatar_path exists
        const avatarUrl = profile.avatar_path 
          ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/avatars/${profile.avatar_path}`
          : ''
        
        const levelProfile = userLevels?.[userId]
        const level = levelProfile?.level ?? Math.max(1, Math.floor(Number(levelSnapshot?.level || 1)))
        const tierName = levelProfile?.tierName ?? String(levelSnapshot?.tierName || 'Recruit')
        const totalXp = levelProfile?.totalXp ?? Math.max(0, Math.floor(Number(levelSnapshot?.totalXp || 0)))
        const haloClass = levelProfile?.haloClass ?? String(levelSnapshot?.haloClass || 'level-halo-recruit')
        const autoDecorationKey = levelProfile?.autoDecorationKey ?? (typeof levelSnapshot?.autoDecorationKey === 'string' ? levelSnapshot.autoDecorationKey : undefined)

        setSelectedProfile({
          bannerUser: profile.supporter_tier === 'tier10' ? userId : undefined,
          user_id: userId,
          username: profile.username || 'Unknown',
          avatarUrl,
          agency: profile.agency || '',
          bio: profile.bio || '',
          leaderboardFirstSpotsAllTime: leaderboardFirstSpotCounts?.allTime?.[userId] || 0,
          leaderboardFirstSpotsWeekly: leaderboardFirstSpotCounts?.weekly?.[userId] || 0,
          studySeconds,
          studyDayStreak,
          masteredCodes,
          mostStudiedMode,
          duelWins: duelStats?.wins ?? 0,
          duelLosses: duelStats?.losses ?? 0,
          duelCurrentWinStreak: duelStats?.current_win_streak ?? 0,
          level,
          tierName,
          totalXp,
          haloClass,
          profileDecorationKey,
          autoDecorationKey,
        })
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err)
    } finally {
      setProfileLoading(false)
    }
  }, [leaderboardFirstSpotCounts, supabaseClient, userLevels])

  const openUserProfile = useCallback((userId: string) => {
    if (onOpenProfile) {
      onOpenProfile(userId)
      return
    }
    void fetchUserProfile(userId)
  }, [fetchUserProfile, onOpenProfile])

  // Format timestamp
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    
    if (diff < 60000) return 'now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`
    if (diff < 86400000) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  // Format study time in hours/minutes
  const formatStudyTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    if (hours > 0) return `${hours}h ${mins}m`
    return `${mins}m`
  }

  if (!supabaseClient) return null

  const title = classId ? 'Class chat' : 'Public chat'

  const classChat = (
    <div className={isFullMode ? 'global-chat-widget global-chat-widget-full' : 'global-chat-widget'}
      onKeyDown={event => {
        if (event.key !== 'Escape') return
        if (reactionPicker) setReactionPicker(null)
        else if (emojiOpen) setEmojiOpen(false)
        else if (reportModalOpen) setReportModalOpen(null)
        else if (selectedProfile) setSelectedProfile(null)
        else if (!isFullMode) setIsOpen(false)
      }}
    >
      {!isOpen && !isFullMode && messageActions && !messageActions.playing && <MessagesButton compact actions={messageActions} />}
      {!isOpen && !isFullMode && (
        <button className="global-chat-toggle" onClick={() => setIsOpen(true)} aria-label="Open chat" title={title}>
          <StudioIcon name="chat" />
          {(unreadCount > 0 || hasNewMessages) && <span className="global-chat-badge">{unreadCount > 9 ? '9+' : (unreadCount || '•')}</span>}
        </button>
      )}

      {isOpen && (
        <div className={isFullMode ? 'global-chat-panel global-chat-panel-full' : 'global-chat-panel'} role="region" aria-label={title}>
          {(!isFullMode || messageActions) && (
            <div className="global-chat-header">
              <StudioIcon name="chat" />
              <strong>{title}</strong>
              {messageActions && <MessagesButton compact={!isFullMode} actions={messageActions} />}
              {!isFullMode && (
                <button className="global-chat-close" onClick={() => setIsOpen(false)} aria-label="Close chat">
                  <StudioIcon name="close" />
                </button>
              )}
            </div>
          )}

          <div className="global-chat-messages" ref={containerRef} onScroll={handleScroll} role="log" aria-label="Messages" tabIndex={0}>
            {!messages.length && (
              <div className="global-chat-empty">
                <StudioIcon name="chat" />
                <strong>No messages yet</strong>
                <span>Start a conversation or invite someone to practice.</span>
              </div>
            )}
            {messages.map(msg => {
              const author = String(msg.display_name || '').trim()
              const system = ['system', '🔔 system'].includes(author.toLowerCase())
              const own = msg.user_id === currentUserId && !system
              const level = userLevels?.[msg.user_id] || { level: 1, haloClass: 'level-halo-recruit', avatarUrl: '' }
              const initials = author.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()
              const agency = msg.department_name || msg.agency
              const reactions = Object.entries(messageReactions[msg.id] || {})
                .filter(([, users]) => users.length > 0)
                .sort((left, right) => right[1].length - left[1].length)
              return (
                <div key={msg.id} className={`global-chat-message ${own ? 'own' : ''} ${msg.is_deleted ? 'deleted' : ''}`}>
                  {system ? <span className="global-chat-initials" aria-hidden="true"><StudioIcon name="update" /></span> : (
                    <button type="button" className="global-chat-initials" aria-label={'View ' + (author || 'member') + '’s profile'}
                      onClick={() => openUserProfile(msg.user_id)}>
                      {level.avatarUrl ? <img src={level.avatarUrl} alt="" decoding="async" loading="lazy"
                        onError={e => {
                          const fallback = (import.meta.env.BASE_URL || '/') + 'default-avatar.svg'
                          if (e.currentTarget.getAttribute('src') !== fallback) e.currentTarget.src = fallback
                        }} /> : initials || '?'}
                      {userLevels?.[msg.user_id] && (
                        <RankFrame rankKey={getEffectiveProfileDecorationForLevel(level.level, userLevels[msg.user_id].equippedKey).key} />
                      )}
                    </button>
                  )}
                  <div className="global-chat-content">
                    <div className="global-chat-message-header">
                      {system ? <strong>System</strong> : (
                        <>
                          <button className="global-chat-name" onClick={() => openUserProfile(msg.user_id)}>
                            {author || 'Member'}
                          </button>
                          <span className={`global-chat-level ${level.haloClass}`}>Lv {level.level}</span>
                        </>
                      )}
                      <time dateTime={msg.created_at} title={new Date(msg.created_at).toLocaleString()}>{formatTime(msg.created_at)}</time>
                    </div>
                    {agency && <span className="global-chat-agency">{agency}</span>}
                    <p className="global-chat-text">{msg.message}</p>
                    {reactions.length > 0 && (
                      <div className="global-chat-reactions">
                        {reactions.map(([emoji, users]) => {
                          const active = users.includes(currentUserId)
                          const hoverLabel = formatReactionHoverText(users)
                          return (
                            <button key={emoji} type="button" aria-pressed={active}
                              className={active ? 'global-chat-reaction active' : 'global-chat-reaction'}
                              aria-label={`${emoji} reaction · ${users.length} · ${hoverLabel}`}
                              onMouseEnter={event => showReactionHover(event, msg.id, emoji, users)}
                              onMouseLeave={() => hideReactionHover(msg.id, emoji)}
                              onFocus={event => showReactionHover(event, msg.id, emoji, users)}
                              onBlur={() => hideReactionHover(msg.id, emoji)}
                              aria-disabled={readOnlyPreview} onClick={() => { if (!readOnlyPreview) void toggleReaction(msg.id, emoji) }}
                            >
                              <span>{emoji}</span> {users.length}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                  {!readOnlyPreview && !msg.is_deleted && (
                    <div className="global-chat-tools">
                      <button type="button" className="global-chat-reaction-add" aria-label="Add reaction" title="Add reaction"
                        aria-expanded={reactionPicker === msg.id}
                        onClick={() => {
                          setEmojiOpen(false)
                          setReactionHover(null)
                          setReactionPicker(previous => previous === msg.id ? null : msg.id)
                        }}
                      >
                        <Smile />
                      </button>
                      {msg.user_id !== currentUserId && (
                        <button className="global-chat-report" onClick={() => setReportModalOpen(msg.id)} aria-label="Report message" title="Report message">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 22V4Q9 2 13 4T21 4V15Q17 17 13 15T5 15" />
                          </svg>
                        </button>
                      )}
                      {canModerateMessages && (
                        <button className="global-chat-delete" onClick={() => handleDelete(msg.id)} aria-label="Delete message" title="Delete message">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7" />
                          </svg>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {reactionPicker && (
            <div className="global-chat-reaction-picker" role="group" aria-label="Add a reaction">
              <button className="global-chat-close" aria-label="Close reactions" onClick={() => setReactionPicker(null)}><StudioIcon name="close" /></button>
              {[popularReactionEmojis, allReactionEmojis].map((emojis, index) => (
                <div key={index}>
                  <p>{index ? 'All emojis' : 'Popular'}</p>
                  <div className="global-chat-reaction-picker-grid">
                    {emojis.map(emoji => (
                      <button key={emoji} type="button" className="global-chat-reaction-option"
                        onClick={() => {
                          void toggleReaction(reactionPicker, emoji)
                          setReactionPicker(null)
                        }}
                      >{emoji}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {reactionHover && (
            <div className="global-chat-reaction-tooltip" data-below={reactionHover.below}
              style={{ left: reactionHover.left, top: reactionHover.top }}>
              {formatReactionHoverText(reactionHover.users)}
            </div>
          )}

          <div className="global-chat-input-row">
            {hasNewMessages && (
              <button className="global-chat-new-indicator" onClick={scrollToBottom}>
                New messages <StudioIcon name="down" />
              </button>
            )}
            {readOnlyPreview ? <span>Read-only · Messages and reactions are off</span> : isAuthenticated ? (
              <>
                <button className="global-chat-insert" type="button" aria-label="Insert emoji" aria-expanded={emojiOpen}
                  onClick={() => {
                    setReactionPicker(null)
                    setEmojiOpen(open => !open)
                  }} disabled={sending}>
                  <Smile />
                </button>
                {emojiOpen && (
                  <div className="global-chat-emoji-row" role="group" aria-label="Quick emojis">
                    {quickInsertEmojis.map(emoji => (
                      <button key={emoji} type="button" className="global-chat-emoji-btn"
                        disabled={inputValue.length + emoji.length > MESSAGE_MAX_LENGTH}
                        onClick={() => {
                          addEmojiToInput(emoji)
                          setEmojiOpen(false)
                          inputRef.current?.focus({ preventScroll: true })
                        }}
                      >{emoji}</button>
                    ))}
                  </div>
                )}
                <input ref={inputRef} type="text" className="global-chat-input" aria-label="Message"
                  placeholder="Type a message…"
                  value={inputValue}
                  onChange={event => setInputValue(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      void sendMessage()
                    }
                  }}
                  maxLength={MESSAGE_MAX_LENGTH}
                  disabled={sending}
                />
                <button className="global-chat-send" onClick={sendMessage} aria-label="Send message"
                  disabled={sending || !inputValue.trim()}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z" />
                  </svg>
                </button>
              </>
            ) : <span>Sign in to chat</span>}
          </div>
        </div>
      )}

      {reportModalOpen && (
        <div className="global-chat-modal-overlay" onClick={() => setReportModalOpen(null)}>
          <div role="dialog" aria-modal="true" aria-label="Report message" className="global-chat-modal" onClick={(e) => e.stopPropagation()}>
            <h4>Report Message</h4>
            <select aria-label="Reason for report" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
              <option value="">Select a reason</option>
              <option value="spam">Spam</option>
              <option value="abuse">Abuse/Harassment</option>
              <option value="inappropriate">Inappropriate content</option>
              <option value="other">Other</option>
            </select>
            <div className="global-chat-modal-actions">
              <button className="secondary cancel-button" onClick={() => setReportModalOpen(null)}>Cancel</button>
              <button className="primary" onClick={() => handleReport(reportModalOpen)} disabled={!reportReason.trim()}>
                Report
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedProfile && (
        <div className="global-chat-modal-overlay" onClick={() => setSelectedProfile(null)}>
          {profileLoading ? (
            <div className="global-chat-modal profile-modal">
              <div className="profile-loading">Loading...</div>
            </div>
          ) : (
          <div className="global-chat-modal profile-modal" onClick={(e) => e.stopPropagation()}>
            <div className="profile-modal-header member-print">
              <RankBanner bannerUser={selectedProfile.bannerUser} rankKey={getEffectiveProfileDecorationForLevel(selectedProfile.level, selectedProfile.profileDecorationKey).key} />
	              <div className={`profile-modal-avatar avatar-decoration-wrap level-halo-frame ${selectedProfile.haloClass}`}>
	                {selectedProfile.avatarUrl ? (
                  <img src={selectedProfile.avatarUrl} alt={selectedProfile.username} />
                ) : (
                  <div className="profile-avatar-placeholder">
                    {selectedProfile.username.charAt(0).toUpperCase()}
                  </div>
                )}
                <ProfileAvatarDecoration decoration={getEffectiveProfileDecorationForLevel(selectedProfile.level, selectedProfile.profileDecorationKey)} />
                <RankMedal rankKey={getEffectiveProfileDecorationForLevel(selectedProfile.level, selectedProfile.profileDecorationKey).key} className="print-emblem" />
              </div>
	              <div className="profile-modal-info">
	                <h4>{selectedProfile.username}</h4>
	                <span className={`global-chat-profile-level ${selectedProfile.haloClass}`}>Lv {selectedProfile.level} • {selectedProfile.tierName} • {selectedProfile.totalXp.toLocaleString()} XP</span>
	                {selectedProfile.agency && <span className="profile-modal-agency">{selectedProfile.agency}</span>}
              </div>
            </div>
            
            {selectedProfile.bio && (
              <p className="profile-modal-bio">{selectedProfile.bio}</p>
            )}
            
            <div className="profile-modal-section">
              <h5>📚 Study</h5>
              <div className="profile-modal-stats">
                <div className="profile-stat">
                  <span className="profile-stat-value">{selectedProfile.masteredCodes}</span>
                  <span className="profile-stat-label">Mastered</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-value">{selectedProfile.leaderboardFirstSpotsAllTime}</span>
                  <span className="profile-stat-label">#1 Spots</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-value">{formatStudyTime(selectedProfile.studySeconds)}</span>
                  <span className="profile-stat-label">Study Time</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-value fire">🔥 {selectedProfile.studyDayStreak}</span>
                  <span className="profile-stat-label">Day Streak</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-value">{selectedProfile.leaderboardFirstSpotsWeekly}</span>
                  <span className="profile-stat-label">Weekly #1s</span>
                </div>
                {selectedProfile.mostStudiedMode && (
                  <div className="profile-stat">
                    <span className="profile-stat-value">{selectedProfile.mostStudiedMode}</span>
                    <span className="profile-stat-label">Top Mode</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="profile-modal-section">
              <h5>⚔️ Duel</h5>
              <div className="profile-modal-stats">
                <div className="profile-stat">
                  <span className="profile-stat-value">{selectedProfile.duelWins}-{selectedProfile.duelLosses}</span>
                  <span className="profile-stat-label">W-L</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-value">{selectedProfile.duelWins + selectedProfile.duelLosses > 0 
                    ? Math.round((selectedProfile.duelWins / (selectedProfile.duelWins + selectedProfile.duelLosses)) * 100) 
                    : 0}%</span>
                  <span className="profile-stat-label">Win Rate</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-value fire">🔥 {selectedProfile.duelCurrentWinStreak}</span>
                  <span className="profile-stat-label">Streak</span>
                </div>
              </div>
            </div>
            
            <div className="profile-modal-actions">
              <button className="secondary" onClick={() => setSelectedProfile(null)}>Close</button>
            </div>
          </div>
          )}
        </div>
      )}
    </div>
  )
  return (
    <div ref={pairRef} className={isFullMode ? 'chat-pair chat-pair-full' : 'chat-pair'}>
      {classChat}
      {messageActions && classId && (
        <PrivateMessages key={currentUserId + ':' + classId} self={currentUserId} classId={classId}
          full={isFullMode} classOpen={isOpen} showClass={() => setIsOpen(true)}
          closeClass={() => {
            // A shared code can take the full chat straight to a fresh floating widget.
            if (isFullMode) localStorage.setItem('globalChatOpen', 'false')
            else setIsOpen(false)
          }}
          viewProfile={openUserProfile} actions={messageActions} />
      )}
    </div>
  )
}
