import { DatabaseSync } from 'node:sqlite'
import { isAbsolute } from 'node:path'

const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
const pageSize = 40
const numericId = n => Number.isSafeInteger(n) && n > 0
const isId = value => typeof value === 'string' && uuid.test(value)

class MessageError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw new MessageError(415, 'JSON required.')
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > 8192) throw new MessageError(413, 'Message too long.')
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch { /* Invalid body */ }
  throw new MessageError(400, 'Invalid message.')
}

// The class directory and identity provider are read-only. Private content never
// enters public_messages, class_messages, or Supabase Realtime.
export function academyMessageDirectory(supabase) {
  const rows = async query => {
    const { data, error } = await query
    if (error) throw new MessageError(503, 'Could not check class membership. Please retry.')
    return data || []
  }
  return {
    // Check the production role and the actual directory columns without
    // fetching any user data. This runs once at startup, never per health hit.
    async checkAccess() {
      const signal = AbortSignal.timeout(10000)
      const checks = [
        ['class_memberships', 'class_id,user_id,status'],
        ['profiles', 'user_id,username,avatar_path'],
        ['banned_users', 'user_id'],
      ]
      await Promise.all(checks.map(([table, columns]) =>
        rows(supabase.from(table).select(columns, { head: true }).limit(1).abortSignal(signal))
      ))
    },
    async identify(token) {
      const { data, error } = await supabase.auth.getUser(token)
      return !error && data?.user?.id || null
    },
    async classmates(classId, ids) {
      const members = () => supabase.from('class_memberships').select('user_id')
        .eq('class_id', classId).eq('status', 'active')
      const users = []
      const batchSize = 80
      if (ids) {
        for (let i = 0; i < ids.length; i += batchSize) {
          const group = await rows(members().in('user_id', ids.slice(i, i + batchSize)))
          users.push(...group.map(m => m.user_id))
        }
      } else {
        // Paginate the whole roster in a stable order for directory searches.
        for (let start = 0; ; start += batchSize) {
          const group = await rows(members().order('user_id').range(start, start + batchSize - 1))
          users.push(...group.map(m => m.user_id))
          if (group.length < batchSize) break
        }
      }
      const people = []
      // Keep member lists within PostgREST URL limits even in large classes.
      for (let i = 0; i < users.length; i += batchSize) {
        const group = users.slice(i, i + batchSize)
        const [profiles, bans] = await Promise.all([
          rows(supabase.from('profiles').select('user_id,username,avatar_path').in('user_id', group)),
          rows(supabase.from('banned_users').select('user_id').in('user_id', group)),
        ])
        const banned = new Set(bans.map(b => b.user_id))
        for (const row of profiles) {
          if (banned.has(row.user_id)) continue
          people.push({ id: row.user_id, name: row.username || 'Classmate', avatarPath: row.avatar_path || '' })
        }
      }
      return people
    },
  }
}

// One server process owns this independent store. The simulator uses :memory:.
// The Coolify runtime requires an explicit path on a persistent, private volume.
export function createPrivateMessages({ filename, identify, classmates }) {
  if (filename !== ':memory:' && !isAbsolute(filename || '')) throw Error('Provide an absolute private message storage path.')
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 800;
    CREATE TABLE IF NOT EXISTS private_messages (
      id INTEGER PRIMARY KEY,
      classId TEXT NOT NULL,
      senderId TEXT NOT NULL,
      recipientId TEXT NOT NULL,
      clientId TEXT NOT NULL,
      text TEXT NOT NULL,
      sentAt INTEGER NOT NULL,
      seen INTEGER NOT NULL DEFAULT 0,
      CHECK (senderId <> recipientId),
      UNIQUE (classId, senderId, clientId)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS pm_outgoing ON private_messages(classId, senderId, recipientId, id DESC);
    CREATE INDEX IF NOT EXISTS pm_incoming ON private_messages(classId, recipientId, senderId, id DESC);
    CREATE INDEX IF NOT EXISTS pm_rate ON private_messages(senderId, sentAt);
  `)
  const columns = 'id, senderId, recipientId, clientId, text, sentAt'
  const history = db.prepare(`SELECT ${columns} FROM private_messages
    WHERE classId = ? AND id < ? AND ((senderId = ? AND recipientId = ?) OR (senderId = ? AND recipientId = ?))
    ORDER BY id DESC LIMIT ?`)
  const newer = db.prepare(`SELECT ${columns} FROM private_messages
    WHERE classId = ? AND id > ? AND ((senderId = ? AND recipientId = ?) OR (senderId = ? AND recipientId = ?))
    ORDER BY id LIMIT ?`)
  const inbox = db.prepare(`WITH threads AS (
    SELECT CASE WHEN senderId = ? THEN recipientId ELSE senderId END AS peerId,
      max(id) AS lastId, sum(CASE WHEN recipientId = ? AND seen = 0 THEN 1 ELSE 0 END) AS unread
    FROM private_messages WHERE classId = ? AND (senderId = ? OR recipientId = ?) GROUP BY peerId
  )
  SELECT peerId, unread, ${columns} FROM threads JOIN private_messages ON lastId = id ORDER BY lastId DESC`)
  const previous = db.prepare(`SELECT ${columns} FROM private_messages WHERE classId = ? AND senderId = ? AND clientId = ?`)
  const post = db.prepare(`INSERT INTO private_messages (classId,senderId,recipientId,clientId,text,sentAt)
    VALUES (?,?,?,?,?,?) RETURNING ${columns}`)
  const rate = db.prepare('SELECT count(*) AS n FROM private_messages WHERE senderId = ? AND sentAt > ?')
  const read = db.prepare(`UPDATE private_messages SET seen = 1
    WHERE classId = ? AND recipientId = ? AND senderId = ? AND id <= ? AND seen = 0`)

  // Streams carry invalidations only. Every actual read and write rechecks both
  // participants, including after someone loses access to a class.
  const listeners = new Map()
  function signal(classId, member) {
    for (const stream of listeners.get(classId + '/' + member) || []) {
      if (!stream.destroyed && !stream.write('data: changed\n\n')) stream.end()
    }
  }
  function subscribe(res, classId, member) {
    const key = classId + '/' + member
    const channels = listeners.get(key) || new Set()
    if (channels.size >= 8) throw new MessageError(429, 'Too many open chats.')
    if (res.destroyed) return
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'X-Accel-Buffering': 'no',
      'Cache-Control': 'no-store, no-transform',
    })
    channels.add(res)
    listeners.set(key, channels)
    res.write('data: ready\n\n')
    const beat = setInterval(() => {
      if (!res.write(': keep-alive\n\n')) res.end()
    }, 20000)
    const renew = setTimeout(() => res.end(), 4 * 60000)
    res.on('close', () => {
      clearInterval(beat)
      clearTimeout(renew)
      channels.delete(res)
      if (!channels.size) listeners.delete(key)
    })
  }

  async function handle(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const reply = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(payload))
    }
    try {
      const url = new URL(req.url, 'http://localhost')
      const route = url.pathname.slice('/api/messages/'.length)
      const write = ['send', 'read'].includes(route)
      if (!write && !['events', 'inbox', 'thread', 'people'].includes(route)) return reply(404, { error: 'Unknown action.' })
      if (req.method !== (write ? 'POST' : 'GET')) return reply(405, { error: 'Method not allowed.' })
      const token = /^Bearer (\S+)$/i.exec(req.headers.authorization || '')?.[1]
      const self = token && await identify(token)
      if (!isId(self)) return reply(401, { error: 'Sign in again to view messages.' })

      const body = write ? await readBody(req) : Object.fromEntries(url.searchParams)
      const { classId, peerId } = body
      const oneToOne = write || route === 'thread'
      if (!isId(classId) || (oneToOne && (!isId(peerId) || peerId === self))) {
        return reply(400, { error: 'Select another classmate.' })
      }
      // Resolve class membership and the active peers in one directory lookup.
      // No stored message is returned until both participants are verified.
      const conversations = route === 'inbox' ? inbox.all(self, self, classId, self, self) : null
      const ids = conversations ? [self, ...conversations.map(row => row.peerId)] : oneToOne ? [self, peerId] : [self]
      const people = await classmates(classId, ids)
      if (!people.some(p => p.id === self)) return reply(403, { error: 'Class access is required.' })
      if (route === 'events') return subscribe(res, classId, self)
      if (route === 'people') {
        const users = await classmates(classId)
        return reply(200, { people: users.filter(p => p.id !== self) })
      }
      if (conversations) {
        const peers = new Map(people.map(p => [p.id, p]))
        const threads = conversations.filter(row => peers.has(row.peerId)).map(({ peerId, unread, ...last }) => (
          { peer: peers.get(peerId), unread, last }
        ))
        return reply(200, { threads })
      }

      const peer = people.find(p => p.id === peerId)
      if (!peer) return reply(403, { error: 'This classmate is unavailable.' })
      if (route === 'thread') {
        const forward = body.after !== undefined
        const cursor = forward ? Number(body.after) : Number(body.before ?? Number.MAX_SAFE_INTEGER)
        if (!numericId(cursor) || (forward && body.before !== undefined)) return reply(400, { error: 'Invalid page.' })
        const items = (forward ? newer : history).all(classId, cursor, self, peerId, peerId, self, pageSize + 1)
        const messages = items.slice(0, pageSize)
        return reply(200, { peer, messages: forward ? messages : messages.reverse(), more: items.length > pageSize })
      }
      if (route === 'read') {
        if (!numericId(body.through)) return reply(400, { error: 'Invalid message.' })
        if (read.run(classId, self, peerId, body.through).changes) signal(classId, self)
        return reply(200, { ok: true })
      }

      const text = typeof body.text === 'string' ? body.text.trim() : ''
      if (!text || text.length > 1000 || !isId(body.clientId) || text.includes('\0')) {
        return reply(400, { error: 'Use between 1 and 1,000 characters.' })
      }
      const sent = previous.get(classId, self, body.clientId)
      if (sent) {
        if (sent.recipientId !== peerId || sent.text !== text) return reply(409, { error: 'Please send this as a new message.' })
        return reply(200, { message: sent })
      }
      const now = Date.now()
      if (rate.get(self, now - 10000).n >= 12) return reply(429, { error: 'Give it a moment, then try again.' })
      const message = post.get(classId, self, peerId, body.clientId, text, now)
      signal(classId, peerId)
      signal(classId, self)
      return reply(201, { message })
    } catch (error) {
      if (res.headersSent || res.destroyed) return
      if (error instanceof MessageError) return reply(error.status, { error: error.message })
      return reply(503, { error: 'Messages are temporarily unavailable.' })
    }
  }
  return {
    handle,
    close() {
      for (const channels of listeners.values()) for (const stream of channels) stream.end()
      db.close()
    },
  }
}
