import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { createMailbox, MailboxError } from '../lib/privateMessages'
import type { Contact, Conversation, ConnectionStatus, DirectMessage, Mailbox } from '../lib/privateMessages'
import { roomMessage, sharedRoom } from '../lib/duelDisplay'
import { StudioIcon } from './StudioIcon'
import './PrivateMessages.css'

type SharedRoom = { game: string; code: string }
export type MessagesHandle = { open: (peer?: Contact, room?: SharedRoom) => void }
export type MessageActions = {
  controller: RefObject<MessagesHandle | null>
  className?: string
  unread: number
  inLobby: boolean
  playing: boolean
  useCode?: (code: string) => void
  setUnread: (count: number) => void
  resolveAvatar: (path: string) => string
}

type DockProps = {
  self: string
  classId: string
  full: boolean
  classOpen: boolean
  showClass: () => void
  closeClass: () => void
  viewProfile: (id: string) => void
  actions: MessageActions
}
type Panel = Contact | 'inbox' | null
type Outgoing = { recipientId: string; text: string; clientId: string; sentAt: number; error?: string }

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const calendar = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString()
const fallback = (import.meta.env.BASE_URL || '/') + 'default-avatar.svg'
const errorLabel = (err: unknown) => err instanceof MailboxError ? err.message : 'Could not reach messages. Please try again.'

function useToday() {
  const [today, setToday] = useState(() => Date.now())
  useEffect(() => {
    const midnight = new Date(today).setHours(24, 0, 0, 0)
    const timer = window.setTimeout(() => setToday(Date.now()), Math.max(1, midnight - Date.now()))
    return () => window.clearTimeout(timer)
  }, [today])
  return today
}

function Portrait({ peer, resolveAvatar }: { peer: Contact; resolveAvatar: MessageActions['resolveAvatar'] }) {
  return <img alt="" className="pm-avatar" src={peer.avatarUrl || resolveAvatar(peer.avatarPath || '') || fallback}
    onError={event => { if (event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback }} />
}

export function MessagesButton({ actions, compact = false }: { actions: MessageActions; compact?: boolean }) {
  return (
    <button className="pm-entry" type="button" aria-label={'Open private messages' + (actions.unread ? ', ' + actions.unread + ' unread' : '')}
      title="Private messages" onClick={() => actions.controller.current?.open()}>
      <StudioIcon name="mail" />
      {!compact && <span>Messages</span>}
      {actions.unread > 0 && <b>{Math.min(99, actions.unread)}{actions.unread > 99 ? '+' : ''}</b>}
    </button>
  )
}

export function PrivateMessages({ self, classId, full, classOpen, showClass, closeClass, viewProfile, actions }: DockProps) {
  const { controller, resolveAvatar, setUnread } = actions
  const api = useMemo(() => createMailbox(self, classId), [self, classId])
  const [panel, setPanel] = useState<Panel>(null)
  const [share, setShare] = useState<SharedRoom | null>(null)
  const [threads, setThreads] = useState<Conversation[]>([])
  const [outbox, setOutbox] = useState<Outgoing[]>([])
  const [connection, setConnection] = useState<ConnectionStatus>('connecting')
  const [inboxError, setInboxError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [reconnect, setReconnect] = useState(0)
  const refreshInbox = useCallback(() => setRefresh(n => n + 1), [])
  const [drafts] = useState(() => new Map<string, string>())
  const root = useRef<HTMLElement>(null)
  const backTo = useRef<HTMLElement | null>(null)
  const pending = useRef(new Map<string, AbortController>())
  const peer = panel && panel !== 'inbox' ? panel : null
  const current = peer ? threads.find(t => t.peer.id === peer.id) : null

  useImperativeHandle(controller, () => ({
    open(contact, room) {
      if (contact?.id === self) return
      if (document.activeElement instanceof HTMLElement && !root.current?.contains(document.activeElement)) {
        backTo.current = document.activeElement
      }
      setShare(room || null)
      setPanel(contact || 'inbox')
      refreshInbox()
      requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[data-compose]')?.focus({ preventScroll: true }))
    },
  }), [self, refreshInbox])

  useEffect(() => {
    if (!actions.inLobby) setShare(null)
    if (actions.playing) setPanel(null)
  }, [actions.inLobby, actions.playing])

  useEffect(() => api.watch(refreshInbox, setConnection), [api, refreshInbox, reconnect])

  useEffect(() => {
    const inFlight = pending.current
    return () => {
      for (const task of inFlight.values()) task.abort()
      setUnread(0)
    }
  }, [setUnread])

  function tryAgain() {
    if (connection !== 'connected') {
      setConnection('connecting')
      setReconnect(n => n + 1)
    }
    refreshInbox()
  }

  useEffect(() => {
    if (connection === 'unavailable') {
      setThreads([])
      setUnread(0)
      setInboxError('Private messages are unavailable for this class.')
      return
    }
    if (!refresh) return
    const request = new AbortController()
    // Coalesce a burst of notifications, including read receipts on another tab.
    const timer = window.setTimeout(() => {
      api.inbox(request.signal).then(({ threads }) => {
        if (request.signal.aborted) return
        setThreads(threads)
        setUnread(threads.reduce((n, t) => n + t.unread, 0))
        setInboxError('')
      }).catch(err => {
        if (request.signal.aborted) return
        if (err instanceof MailboxError && [401, 403, 404].includes(err.status)) setConnection('unavailable')
        setInboxError(errorLabel(err))
      })
    }, 45)
    return () => { window.clearTimeout(timer); request.abort() }
  }, [api, connection, refresh, setUnread])

  function close() {
    setPanel(null)
    setShare(null)
    const previous = backTo.current
    requestAnimationFrame(() => {
      const target = previous?.isConnected && previous.getClientRects().length ? previous :
        document.querySelector<HTMLElement>('.duel-share-code') || document.querySelector<HTMLElement>('.studio-face')
      target?.focus({ preventScroll: true })
    })
  }

  async function deliver(item: Outgoing) {
    if (pending.current.has(item.clientId)) return
    const send = new AbortController()
    pending.current.set(item.clientId, send)
    setOutbox(previous => [...previous.filter(p => p.clientId !== item.clientId), { ...item, error: undefined }])
    const timer = window.setTimeout(() => send.abort(), 16000)
    try {
      const { message } = await api.send(item.recipientId, item.text, item.clientId, send.signal)
      // Keep the optimistic bubble in place until the server-confirmed row is present.
      setThreads(previous => {
        const thread = previous.find(t => t.peer.id === item.recipientId)
        if ((!thread && !peer) || (thread && thread.last.id >= message.id)) return previous
        return [{ peer: thread?.peer || peer!, last: message, unread: thread?.unread || 0 },
          ...previous.filter(t => t.peer.id !== item.recipientId)]
      })
      if (connection !== 'connected') refreshInbox()
    } catch (err) {
      setOutbox(previous => previous.map(p => p.clientId === item.clientId ? { ...p, error: errorLabel(err) } : p))
    } finally {
      window.clearTimeout(timer)
      pending.current.delete(item.clientId)
    }
  }

  const acknowledge = useCallback((items: DirectMessage[]) => {
    const confirmed = new Set(items.filter(m => m.senderId === self).map(m => m.clientId))
    setOutbox(previous => previous.some(p => confirmed.has(p.clientId)) ? previous.filter(p => !confirmed.has(p.clientId)) : previous)
  }, [self])

  if (!panel) return null
  const heading = current?.peer || peer
  return (
    <aside className="pm-window" aria-label={heading ? 'Private chat with ' + heading.name : 'Private messages'} ref={root}
      data-beside={classOpen && !full} onKeyDown={e => {
        if (e.key === 'Escape') { e.stopPropagation(); close() }
        else if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) e.stopPropagation()
      }}>
      <div className="pm-card">
        <header className="pm-header">
          {heading ? <>
            <button type="button" className="pm-icon" aria-label="Back to messages" title="All messages"
              onClick={() => setPanel('inbox')}><StudioIcon name="back" /></button>
            <button type="button" className="pm-person" onClick={() => viewProfile(heading.id)}
              aria-label={'View ' + heading.name + '’s profile'}>
              <Portrait peer={heading} resolveAvatar={resolveAvatar} />
              <span><strong>{heading.name}</strong><small><StudioIcon name="lock" />Private chat</small></span>
            </button>
          </> : <h2><StudioIcon name="mail" />{share ? 'Share room code' : 'Messages'}</h2>}
          <div className="pm-actions">
            <button type="button" className="pm-icon pm-return-class" title="Class chat" aria-label="Show class chat"
              onClick={() => {
                if (full || window.matchMedia('(max-width: 849px)').matches) setPanel(null)
                showClass()
              }}><StudioIcon name="chat" /></button>
            <button type="button" className="pm-icon" aria-label="Close messages" onClick={close}><StudioIcon name="close" /></button>
          </div>
        </header>
        {share && actions.inLobby && connection !== 'unavailable' && (
          <div className="pm-share">
            <div>
              <small>{peer ? share.game + ' · Private room' : 'Choose a classmate'}</small>
              <strong>{share.code}</strong>
            </div>
            {peer && <button type="button" className="pm-send-code" onClick={() => {
              void deliver({
                recipientId: peer.id, text: roomMessage(share.game, share.code),
                clientId: crypto.randomUUID(), sentAt: Date.now(),
              })
              setShare(null)
            }}>Send code <StudioIcon name="send" /></button>}
            <button type="button" className="pm-icon" aria-label="Cancel sharing code" onClick={() => setShare(null)}>
              <StudioIcon name="close" />
            </button>
          </div>
        )}
        {connection === 'offline' && <p className="pm-network" role="status">Reconnecting…</p>}
        {inboxError && <div className="pm-warning" role="alert">{inboxError}
          <button type="button" onClick={tryAgain}>Try again</button>
        </div>}
        {connection === 'unavailable' ? null : peer ? (
          <Thread key={peer.id} api={api} self={self} peer={current?.peer || peer}
            onUseCode={actions.useCode && (code => {
              setPanel(null)
              setShare(null)
              closeClass()
              actions.useCode?.(code)
            })}
            last={current?.last} outgoing={outbox.filter(m => m.recipientId === peer.id)}
            drafts={drafts} unread={current?.unread || 0} deliver={deliver} acknowledge={acknowledge} resolveAvatar={resolveAvatar} />
        ) : (
          <Inbox api={api} className={actions.className} threads={threads} select={setPanel} resolveAvatar={resolveAvatar} />
        )}
      </div>
    </aside>
  )
}

function Inbox({ api, className, threads, select, resolveAvatar }: {
  className?: string
  api: Mailbox; threads: Conversation[]; select: (peer: Contact) => void; resolveAvatar: MessageActions['resolveAvatar']
}) {
  const today = useToday()
  const [list, setList] = useState<Contact[] | null>(null)
  const [term, setTerm] = useState('')
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    const task = new AbortController()
    api.people(task.signal).then(({ people }) => {
      setList(people.sort((a, b) => a.name.localeCompare(b.name)))
      setError('')
    }).catch(err => { if (!task.signal.aborted) setError(errorLabel(err)) })
    return () => task.abort()
  }, [api, retry])
  const match = (peer: Contact) => peer.name.toLowerCase().includes(term.trim().toLowerCase())
  const recent = threads.filter(t => match(t.peer))
  const peers = new Set(recent.map(t => t.peer.id))
  const classmates = list?.filter(p => !peers.has(p.id) && match(p)) || []
  return (
    <div className="pm-inbox">
      <label><StudioIcon name="search" />
        <input type="search" data-compose aria-label="Find classmates" placeholder={className ? 'Search ' + className : 'Find a classmate'} value={term}
          onChange={e => setTerm(e.target.value)} />
      </label>
      <div className="pm-contacts">
        {recent.length > 0 && <h3>Recent</h3>}
        {recent.map(({ peer, last, unread }) => (
          <button type="button" className="pm-contact" key={peer.id} onClick={() => select(peer)}>
            <Portrait peer={peer} resolveAvatar={resolveAvatar} />
            <span><strong>{peer.name}</strong><small>{last.senderId === peer.id ? '' : 'You · '}{last.text}</small></span>
            <span className="pm-when"><time dateTime={new Date(last.sentAt).toISOString()}>
              {(sameDay(last.sentAt, today) ? clock : calendar).format(last.sentAt)}
            </time>{unread > 0 && <b aria-label={unread + ' unread'}>{unread}</b>}</span>
          </button>
        ))}
        {classmates.length > 0 && <h3>Classmates</h3>}
        {classmates.map(peer => (
          <button type="button" className="pm-contact" key={peer.id} onClick={() => select(peer)}>
            <Portrait peer={peer} resolveAvatar={resolveAvatar} /><strong>{peer.name}</strong><StudioIcon name="right" />
          </button>
        ))}
        {error ? <div className="pm-warning" role="alert">{error}
          <button type="button" onClick={() => setRetry(n => n + 1)}>Try again</button>
        </div> : !list ? <p role="status">Loading classmates…</p> :
          !recent.length && !classmates.length && <p role="status">{term ? 'No classmates found.' : 'No other classmates yet.'}</p>}
      </div>
    </div>
  )
}

function mergeHistory(previous: DirectMessage[], batch: DirectMessage[]) {
  const all = new Map(previous.map(message => [message.id, message]))
  for (const message of batch) all.set(message.id, message)
  return Array.from(all.values()).sort((a, b) => a.id - b.id)
}

type ThreadProps = {
  api: Mailbox
  peer: Contact
  self: string
  onUseCode?: (code: string) => void
  last?: DirectMessage
  unread: number
  outgoing: Outgoing[]
  drafts: Map<string, string>
  deliver: (item: Outgoing) => void
  acknowledge: (messages: DirectMessage[]) => void
  resolveAvatar: MessageActions['resolveAvatar']
}

function Thread({ api, peer, self, onUseCode, last, unread, outgoing, drafts, deliver, acknowledge, resolveAvatar }: ThreadProps) {
  const today = useToday()
  const [messages, setMessages] = useState<DirectMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [more, setMore] = useState(false)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState(() => drafts.get(peer.id) || '')
  const [atBottom, setAtBottom] = useState(true)
  const atEnd = useRef(true)
  const feed = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const older = useRef<AbortController | null>(null)
  const preserve = useRef<number | null>(null)
  const loadedThrough = useRef<number | undefined>(undefined)
  const latest = last?.id
  const through = messages.at(-1)?.id
  const pending = outgoing.filter(o => !messages.some(m => m.senderId === self && m.clientId === o.clientId))
  const limit = 1000
  const valid = draft.trim().length > 0 && draft.length <= limit

  useEffect(() => {
    const task = new AbortController()
    async function sync() {
      const after = loadedThrough.current
      const received: DirectMessage[] = []
      let cursor = after
      // An inactive tab can miss more than one page. Read forward from the
      // last confirmed message until the gap is filled, preserving older pages.
      for (;;) {
        const page = await api.history(peer.id, task.signal, cursor ? { after: cursor } : undefined)
        if (task.signal.aborted) return
        if (!after) setMore(page.more)
        received.push(...page.messages)
        const end = page.messages.at(-1)?.id
        if (!cursor || !page.more || !end || end <= cursor || end >= (latest || 0)) break
        cursor = end
      }
      if (received.length) {
        loadedThrough.current = received.at(-1)?.id
        setMessages(prev => mergeHistory(prev, received))
        acknowledge(received)
      }
      setError('')
    }
    void sync().catch(err => {
      if (task.signal.aborted) return
      if (err instanceof MailboxError && [401, 403].includes(err.status)) {
        loadedThrough.current = undefined
        setMessages([])
        setMore(false)
      }
      setError(errorLabel(err))
    }).finally(() => { if (!task.signal.aborted) setLoading(false) })
    return () => task.abort()
  }, [api, peer.id, latest, retry, acknowledge])

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
    return () => older.current?.abort()
  }, [])

  useLayoutEffect(() => {
    const list = feed.current
    if (!list) return
    // Keep the latest reply in view when the keyboard changes the available height.
    const observer = new ResizeObserver(() => {
      if (list.clientHeight && atEnd.current) list.scrollTop = list.scrollHeight
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const list = feed.current
    if (!list) return
    if (preserve.current !== null) {
      list.scrollTop = list.scrollHeight - preserve.current
      preserve.current = null
    } else if (atEnd.current) {
      list.scrollTop = list.scrollHeight
    }
  }, [messages, outgoing.length, loading])

  useEffect(() => {
    if (!atBottom || !through || !unread || loading || !latest || through < latest) return
    const task = new AbortController()
    let marking = false
    const seen = () => {
      if (!marking && !document.hidden && document.hasFocus() && !document.querySelector('dialog[open]')) {
        marking = true
        void api.markRead(peer.id, through, task.signal).catch(() => { marking = false })
      }
    }
    const timer = window.setTimeout(seen, 250)
    window.addEventListener('focus', seen)
    document.addEventListener('focusin', seen)
    document.addEventListener('visibilitychange', seen)
    return () => {
      task.abort()
      window.clearTimeout(timer)
      window.removeEventListener('focus', seen)
      document.removeEventListener('focusin', seen)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [api, peer.id, through, unread, latest, loading, atBottom])

  async function earlier() {
    if (loadingEarlier || !messages.length) return
    setLoadingEarlier(true)
    const task = new AbortController()
    older.current = task
    try {
      const page = await api.history(peer.id, task.signal, { before: messages[0].id })
      if (task.signal.aborted) return
      const list = feed.current
      if (list) preserve.current = list.scrollHeight - list.scrollTop
      setMessages(previous => mergeHistory(previous, page.messages))
      setMore(page.more)
      setError('')
    } catch (err) {
      if (!task.signal.aborted) setError(errorLabel(err))
    } finally {
      setLoadingEarlier(false)
    }
  }

  function updateDraft(value: string) {
    setDraft(value)
    if (value) drafts.set(peer.id, value)
    else drafts.delete(peer.id)
  }

  function bottom() {
    atEnd.current = true
    setAtBottom(true)
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }

  function send() {
    if (!valid) return
    deliver({ recipientId: peer.id, text: draft.trim(), clientId: crypto.randomUUID(), sentAt: Date.now() })
    updateDraft('')
    bottom()
    input.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <div ref={feed} className="pm-feed" role="log" tabIndex={0} aria-label={'Messages with ' + peer.name}
        onScroll={event => {
          const list = event.currentTarget
          atEnd.current = list.scrollHeight - list.scrollTop - list.clientHeight < 35
          setAtBottom(atEnd.current)
        }}>
        {loading && <p className="pm-loading" role="status">Loading messages…</p>}
        {error && <div className="pm-warning" role="alert">{error}
          <button type="button" onClick={() => setRetry(n => n + 1)}>Try again</button></div>}
        {more && <button className="pm-earlier" type="button" disabled={loadingEarlier} onClick={() => void earlier()}>
          {loadingEarlier ? 'Loading…' : 'Earlier messages'}
        </button>}
        {!loading && !error && !messages.length && !pending.length && (
          <div className="pm-empty">
            <Portrait peer={peer} resolveAvatar={resolveAvatar} />
            <strong>{peer.name}</strong>
            <p>Start a private conversation. Your messages won’t appear in class chat.</p>
          </div>
        )}
        {messages.map((message, index) => {
          const own = message.senderId === self
          const invite = sharedRoom(message.text)
          const prev = messages[index - 1]
          const next = messages[index + 1]
          const date = !prev || !sameDay(message.sentAt, prev.sentAt)
          const end = !next || next.senderId !== message.senderId || next.sentAt - message.sentAt > 90000 || !sameDay(message.sentAt, next.sentAt)
          return (
            <div key={message.id} className={own ? 'pm-row mine' : 'pm-row'}>
              {date && <div className="pm-date">{sameDay(message.sentAt, today) ? 'Today' : calendar.format(message.sentAt)}</div>}
              {invite ? (
                <div className="pm-bubble pm-invite">
                  <span className="pm-voice">{own ? 'You' : peer.name} </span>
                  <span><StudioIcon name="duel" />{invite.game} · Private room</span>
                  <div><strong>{invite.code}</strong>
                    {!own && onUseCode && <button type="button" onClick={() => onUseCode(invite.code)}>
                      Use code <StudioIcon name="arrow" />
                    </button>}
                  </div>
                </div>
              ) : (
                <span className="pm-bubble" title={new Date(message.sentAt).toLocaleString()}>
                  <span className="pm-voice">{own ? 'You' : peer.name} </span>{message.text}
                </span>
              )}
              {end && <time dateTime={new Date(message.sentAt).toISOString()}>{clock.format(message.sentAt)}</time>}
            </div>
          )
        })}
        {pending.map(item => (
          <div key={item.clientId} className="pm-row mine pending">
            <span className="pm-bubble">{item.text}</span>
            {item.error ? <div className="pm-warning" role="alert">{item.error}
              <button type="button" onClick={() => deliver(item)}>Retry</button></div> : <small>Sending…</small>}
          </div>
        ))}
      </div>
      {!atBottom && <button type="button" className="pm-new" onClick={bottom}>
        {unread ? 'New messages' : 'Latest'} <StudioIcon name="down" />
      </button>}
      <form className="pm-compose" onSubmit={e => { e.preventDefault(); send() }}>
        <label>
          <textarea ref={input} rows={1} data-compose aria-label={'Message ' + peer.name} placeholder="Write a private message"
            value={draft} onChange={e => updateDraft(e.target.value)} maxLength={limit} enterKeyHint="send"
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                send()
              }
            }}/>
          {draft.length > limit - 100 && <small>{limit - draft.length} left</small>}
        </label>
        <button type="submit" disabled={!valid} title="Send" aria-label="Send private message"><StudioIcon name="send" /></button>
      </form>
    </>
  )
}
