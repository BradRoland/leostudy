import { readOnlyPreview, supabase } from './supabase'

export type Contact = {
  id: string
  name: string
  avatarPath?: string
  avatarUrl?: string
}

export type DirectMessage = {
  id: number
  senderId: string
  recipientId: string
  clientId: string
  text: string
  sentAt: number
}

export type Conversation = {
  peer: Contact
  last: DirectMessage
  unread: number
}

export type HistoryPage = {
  peer: Contact
  messages: DirectMessage[]
  more: boolean
}

export type ConnectionStatus = 'connecting' | 'connected' | 'offline' | 'unavailable'
export type Mailbox = ReturnType<typeof createMailbox>

export class MailboxError extends Error {
  status: number
  constructor(message: string, status = 0) {
    super(message)
    this.status = status
  }
}

export function createMailbox(self: string, classId: string) {
  async function request(action: string, signal?: AbortSignal, query?: Record<string, string>, data?: object) {
    if (!supabase || readOnlyPreview || !self || !classId) throw new MailboxError('Messaging is unavailable.', 403)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session || session.user.id !== self) throw new MailboxError('Sign in again to view messages.', 401)
    const headers = new Headers({ Authorization: 'Bearer ' + session.access_token })
    const params = new URLSearchParams({ classId, ...query })
    if (data) headers.set('Content-Type', 'application/json')
    const response = await fetch('/api/messages/' + action + (data ? '' : '?' + params.toString()), {
      method: data ? 'POST' : 'GET',
      headers,
      body: data ? JSON.stringify({ ...data, classId }) : undefined,
      signal, redirect: 'error', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
    })
    if (!response.ok) {
      const payload = await response.json().catch(() => null)
      throw new MailboxError(payload?.error || 'Could not reach messages.', payload?.disabled ? 404 : response.status)
    }
    return response
  }

  async function read<T>(action: string, signal?: AbortSignal, query?: Record<string, string>, body?: object): Promise<T> {
    const timeout = AbortSignal.timeout(15000)
    const response = await request(action, signal ? AbortSignal.any([signal, timeout]) : timeout, query, body)
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new MailboxError('Messaging is unavailable on this server.', 404)
    }
    return response.json()
  }

  // Fetch supports the existing session header. The stream contains no messages
  // or names, only a signal to reconcile with the authenticated inbox.
  function watch(refresh: () => void, status: (value: ConnectionStatus) => void) {
    let requestController: AbortController | undefined
    let timer: number | undefined
    let retry = 1200
    let closed = false
    const stop = () => {
      requestController?.abort()
      window.clearTimeout(timer)
    }
    async function connect() {
      stop()
      if (closed || document.hidden) return
      requestController = new AbortController()
      const { signal } = requestController
      // A reverse proxy can hold a stream open without forwarding events.
      // The server sends a heartbeat every 20 seconds. Reconcile through
      // the normal inbox API and reconnect if that heartbeat goes missing.
      function expectData(delay: number) {
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          if (closed || signal.aborted) return
          requestController?.abort()
          status('offline')
          refresh()
          timer = window.setTimeout(connect, retry)
        }, delay)
      }
      expectData(12000)
      try {
        const response = await request('events', signal)
        if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
          throw new MailboxError('Messaging is unavailable.', 404)
        }
        if (closed || signal.aborted) return
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let ready = false
        while (!signal.aborted) {
          const { done, value } = await reader.read()
          if (signal.aborted || closed) return
          if (done) break
          expectData(35000)
          if (!ready) {
            ready = true
            status('connected')
            retry = 1200
          }
          buffer += decoder.decode(value, { stream: true })
          const frames = buffer.split('\n\n')
          buffer = frames.pop() || ''
          if (!signal.aborted && frames.some(frame => frame.startsWith('data:'))) refresh()
        }
      } catch (err) {
        if (signal.aborted || closed) return
        window.clearTimeout(timer)
        if (err instanceof MailboxError && [401, 403, 404].includes(err.status)) {
          status('unavailable')
          return
        }
        status('offline')
        // Keep the inbox usable if a proxy temporarily interrupts streaming.
        refresh()
        retry = Math.min(20000, retry * 2)
      }
      if (!signal.aborted && !closed) {
        window.clearTimeout(timer)
        timer = window.setTimeout(connect, retry)
      }
    }
    void connect()
    document.addEventListener('visibilitychange', connect)
    window.addEventListener('online', connect)
    return () => {
      closed = true
      stop()
      window.removeEventListener('online', connect)
      document.removeEventListener('visibilitychange', connect)
    }
  }

  return {
    watch,
    inbox: (signal?: AbortSignal) => read<{ threads: Conversation[] }>('inbox', signal),
    people: (signal?: AbortSignal) => read<{ people: Contact[] }>('people', signal),
    history: (peerId: string, signal: AbortSignal, cursor?: { before: number } | { after: number }) => {
      const query: Record<string, string> = { peerId }
      if (cursor && 'before' in cursor) query.before = String(cursor.before)
      if (cursor && 'after' in cursor) query.after = String(cursor.after)
      return read<HistoryPage>('thread', signal, query)
    },
    send: (peerId: string, text: string, clientId: string, signal: AbortSignal) =>
      read<{ message: DirectMessage }>('send', signal, undefined, { peerId, text, clientId }),
    markRead: (peerId: string, through: number, signal?: AbortSignal) =>
      read<{ ok: true }>('read', signal, undefined, { peerId, through }),
  }
}
