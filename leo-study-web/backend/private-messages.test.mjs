import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { academyMessageDirectory, createPrivateMessages } from './private-messages.mjs'

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const [firstClass, secondClass] = [id(1), id(2)]
const [alex, blair, casey, devon] = ['Alex', 'Blair', 'Casey', 'Devon'].map((name, index) => ({
  id: id(index + 10), name, avatarPath: '',
}))

function fixture(t, filename = ':memory:', cleanup) {
  const directory = new Map([
    [firstClass, new Set([alex, blair, casey])],
    [secondClass, new Set([alex, blair, devon])],
  ])
  const open = () => createPrivateMessages({
    filename,
    identify: name => [alex, blair, casey, devon].find(user => user.name === name)?.id,
    classmates: (classId, ids) => [...(directory.get(classId) || [])].filter(user => !ids || ids.includes(user.id)),
  })
  let service = open()
  const restart = () => { service.close(); service = open() }
  t.after(() => {
    service.close()
    cleanup?.()
  })

  // Exercise the request handler without a socket or external directory.
  async function call(user, action, fields = {}, expected = 200) {
    const write = action === 'send' || action === 'read'
    const data = { classId: firstClass, ...fields }
    const req = Object.assign(Readable.from(write ? [Buffer.from(JSON.stringify(data))] : []), {
      method: write ? 'POST' : 'GET',
      url: '/api/messages/' + action + (write ? '' : '?' + new URLSearchParams(data)),
      headers: { authorization: user ? 'Bearer ' + user.name : '', 'content-type': 'application/json' },
    })
    const chunks = []
    const headers = {}
    const res = Object.assign(new EventEmitter(), {
      setHeader(name, value) { headers[name] = value },
      writeHead(status, values) {
        this.statusCode = status
        this.headersSent = true
        Object.assign(headers, values)
      },
      write(chunk) { chunks.push(chunk); return true },
      end(chunk) {
        if (chunk) chunks.push(chunk)
        this.emit('close')
      },
    })
    await service.handle(req, res)
    assert.equal(res.statusCode, expected, action + ' returned ' + chunks.join(''))
    if (action === 'events' && expected === 200) {
      assert.match(headers['Content-Type'], /^text\/event-stream/)
      return chunks
    }
    const body = JSON.parse(chunks.join(''))
    if (expected >= 400) assert.ok(body.error)
    return body
  }

  async function send(sender, recipient, n, text, { classId = firstClass, expected = 201 } = {}) {
    const result = await call(sender, 'send', { classId, peerId: recipient.id, clientId: id(100 + n), text }, expected)
    return result.message
  }
  const inbox = async (user, classId = firstClass) => (await call(user, 'inbox', { classId })).threads
  const thread = (user, peer, fields = {}) => call(user, 'thread', { peerId: peer.id, ...fields })
  const read = (user, peer, through) => call(user, 'read', { peerId: peer.id, through })
  return { directory, call, send, inbox, thread, read, restart }
}

test('the two participants can reload a conversation and only their inboxes list it', async t => {
  const { call, send, inbox, thread } = fixture(t)
  assert.deepEqual((await call(alex, 'people')).people, [blair, casey])
  const first = await send(alex, blair, 1, '  Study at 4?  ')
  assert.equal(first.senderId, alex.id)
  assert.equal(first.recipientId, blair.id)
  assert.equal(first.text, 'Study at 4?')
  const reply = await send(blair, alex, 2, 'Yes, see you then.')
  const history = { messages: [first, reply], more: false }
  assert.deepEqual(await thread(alex, blair), { ...history, peer: blair })
  assert.deepEqual(await thread(blair, alex), { ...history, peer: alex })
  assert.deepEqual(await inbox(alex), [{ peer: blair, last: reply, unread: 1 }])
  assert.deepEqual(await inbox(blair), [{ peer: alex, last: reply, unread: 1 }])
  assert.deepEqual(await inbox(casey), [])
  assert.deepEqual((await thread(casey, blair)).messages, [])
})

test('membership, history and unread counts are scoped to the selected class', async t => {
  const { directory, call, send, inbox, thread } = fixture(t)
  const first = await send(alex, blair, 1, 'Class one')
  const second = await send(alex, blair, 1, 'Class two', { classId: secondClass })
  assert.deepEqual((await thread(alex, blair)).messages, [first])
  assert.deepEqual((await thread(alex, blair, { classId: secondClass })).messages, [second])
  await call(blair, 'read', { classId: secondClass, peerId: alex.id, through: second.id })
  assert.equal((await inbox(blair))[0].unread, 1)
  assert.equal((await inbox(blair, secondClass))[0].unread, 0)
  await send(alex, devon, 2, 'Wrong class', { expected: 403 })

  directory.get(firstClass).delete(blair)
  assert.deepEqual(await inbox(alex), [])
  await call(blair, 'inbox', {}, 403)
  await call(blair, 'events', {}, 403)
  await call(alex, 'thread', { peerId: blair.id }, 403)
  await call(alex, 'read', { peerId: blair.id, through: first.id }, 403)
  await send(alex, blair, 3, 'After departure', { expected: 403 })
  assert.deepEqual((await thread(blair, alex, { classId: secondClass })).messages, [second])
})

test('read acknowledgments only cover incoming messages through the displayed ID', async t => {
  const { send, inbox, read } = fixture(t)
  const first = await send(alex, blair, 1, 'First')
  const other = await send(casey, blair, 2, 'Other thread')
  await send(blair, alex, 3, 'Reply')
  const latest = await send(alex, blair, 4, 'Arrived while reading')
  await read(blair, alex, first.id)
  await read(blair, alex, first.id)
  assert.deepEqual(await inbox(blair), [
    { peer: alex, last: latest, unread: 1 },
    { peer: casey, last: other, unread: 1 },
  ])
  await read(blair, alex, latest.id)
  assert.deepEqual((await inbox(blair)).map(item => item.unread), [0, 1])
  assert.deepEqual(await inbox(alex), [{ peer: blair, last: latest, unread: 1 }])
})

test('retries return the original row, but a changed recipient or text needs a new client ID', async t => {
  const { send, thread, inbox, read } = fixture(t)
  const original = await send(alex, blair, 1, 'Same message')
  await read(blair, alex, original.id)
  assert.deepEqual(await send(alex, blair, 1, ' Same message ', { expected: 200 }), original)
  await send(alex, blair, 1, 'Different', { expected: 409 })
  await send(alex, casey, 1, 'Same message', { expected: 409 })
  assert.deepEqual(await inbox(casey), [])
  assert.equal((await inbox(blair))[0].unread, 0)
  const reverse = await send(blair, alex, 1, 'Same ID from another sender')
  assert.deepEqual((await thread(alex, blair)).messages, [original, reverse])
})

test('older pages use an exclusive cursor and stay ordered when new messages arrive', async t => {
  const { send, thread, call } = fixture(t)
  let now = 1_700_000_000_000
  t.mock.method(Date, 'now', () => now)
  const messages = []
  for (let n = 1; n <= 41; n++) {
    now += 1000
    const [sender, peer] = n % 2 ? [alex, blair] : [blair, alex]
    messages.push(await send(sender, peer, n, 'Message ' + n))
  }
  const page = await thread(alex, blair)
  assert.equal(page.more, true)
  assert.deepEqual(page.messages, messages.slice(-40))
  await send(alex, blair, 42, 'New arrival')
  const older = await thread(alex, blair, { before: page.messages[0].id })
  assert.equal(older.more, false)
  assert.deepEqual(older.messages, [messages[0]])
  const missed = await thread(blair, alex, { after: messages[0].id })
  assert.equal(missed.more, true)
  assert.deepEqual(missed.messages, messages.slice(1))
  const tail = await thread(blair, alex, { after: missed.messages.at(-1).id })
  assert.equal(tail.more, false)
  assert.deepEqual(tail.messages.map(item => item.text), ['New arrival'])
  await call(alex, 'thread', { peerId: blair.id, before: 3, after: 1 }, 400)
})

test('a full send window still acknowledges an existing message and clears after ten seconds', async t => {
  const { send, thread } = fixture(t)
  let now = 1_700_000_000_000
  t.mock.method(Date, 'now', () => now)
  const first = await send(alex, blair, 1, 'First')
  for (let n = 2; n <= 12; n++) await send(alex, blair, n, 'Message ' + n)
  await send(alex, blair, 13, 'Next', { expected: 429 })
  assert.deepEqual(await send(alex, blair, 1, 'First', { expected: 200 }), first)
  now += 10_000
  await send(alex, blair, 13, 'Next')
  assert.equal((await thread(alex, blair)).messages.length, 13)
})

test('invalid inputs fail without adding messages and the maximum text length is accepted', async t => {
  const { call, send, inbox } = fixture(t)
  await call(null, 'inbox', {}, 401)
  await call(alex, 'thread', { peerId: alex.id }, 400)
  await call(alex, 'thread', { peerId: blair.id, before: -1 }, 400)
  await call(alex, 'read', { peerId: blair.id, through: 1.5 }, 400)
  await call(alex, 'send', { peerId: blair.id, text: 'Missing ID' }, 400)
  for (const text of ['   ', null, 'a\0b', 'x'.repeat(1001)]) {
    await send(alex, blair, 1, text, { expected: 400 })
  }
  assert.deepEqual(await inbox(blair), [])
  assert.equal((await send(alex, blair, 1, 'x'.repeat(1000))).text.length, 1000)
})

test('event streams signal changes without transmitting messages or echoing retries', async t => {
  const { call, send, read } = fixture(t)
  const sender = await call(alex, 'events')
  const recipient = await call(blair, 'events')
  const unrelated = await call(casey, 'events')
  const otherClass = await call(blair, 'events', { classId: secondClass })
  const ready = 'data: ready\n\n'
  const changed = 'data: changed\n\n'
  const message = await send(alex, blair, 1, 'Study tonight?')
  await send(alex, blair, 1, message.text, { expected: 200 })
  assert.deepEqual(sender, [ready, changed])
  assert.deepEqual(recipient, [ready, changed])
  await read(blair, alex, message.id)
  await read(blair, alex, message.id)
  assert.deepEqual(sender, [ready, changed])
  assert.deepEqual(recipient, [ready, changed, changed])
  assert.deepEqual(unrelated, [ready])
  assert.deepEqual(otherClass, [ready])
})

test('a private volume keeps the conversation, unread state and retry identity across restarts', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'leo-mail-test-'))
  const filename = join(dir, 'test.sqlite')
  const { restart, send, inbox, read, thread } = fixture(t, filename, () => {
    unlinkSync(filename)
    rmdirSync(dir)
  })
  const sent = await send(alex, blair, 1, 'See you at four')
  restart()
  assert.equal((await inbox(blair))[0].unread, 1)
  assert.deepEqual(await send(alex, blair, 1, sent.text, { expected: 200 }), sent)
  await read(blair, alex, sent.id)
  restart()
  assert.equal((await inbox(blair))[0].unread, 0)
  assert.deepEqual((await thread(alex, blair)).messages, [sent])
  assert.deepEqual(await inbox(casey), [])
})

test('PM startup verifies directory access without retrieving member records', async () => {
  const checks = new Map()
  let denied = ''
  const directory = academyMessageDirectory({
    from(table) {
      return {
        select(columns, options) {
          assert.deepEqual(options, { head: true })
          checks.set(table, columns)
          return this
        },
        limit(n) { assert.equal(n, 1); return this },
        abortSignal(signal) {
          assert.ok(signal instanceof AbortSignal)
          return { data: null, error: table === denied ? Error('Access denied') : null }
        },
      }
    },
  })
  await directory.checkAccess()
  assert.deepEqual(Object.fromEntries(checks), {
    class_memberships: 'class_id,user_id,status',
    profiles: 'user_id,username,avatar_path',
    banned_users: 'user_id',
  })
  for (denied of checks.keys()) {
    await assert.rejects(directory.checkAccess(), /Could not check class membership/)
  }
})

test('large directories page memberships and filter inactive, banned and removed contacts', async () => {
  const ids = Array.from({ length: 180 }, (_, i) => id(i + 1))
  const active = ids.slice(0, -1)
  const banned = new Set([ids[0], ids[82]])
  const calls = []
  const directory = academyMessageDirectory({
    from(table) {
      return {
        select() { return this },
        eq(column, value) {
          assert.equal(table, 'class_memberships')
          assert.equal(value, column === 'status' ? 'active' : firstClass)
          return this
        },
        order(column) { assert.equal(column, 'user_id'); return this },
        range(start, end) {
          assert.equal(table, 'class_memberships')
          calls.push(start)
          return { data: active.slice(start, end + 1).map(user_id => ({ user_id })) }
        },
        in(column, users) {
          assert.equal(column, 'user_id')
          assert.ok(users.length > 0 && users.length <= 80)
          if (table === 'class_memberships') return { data: users.filter(uid => active.includes(uid)).map(user_id => ({ user_id })) }
          if (table === 'banned_users') return { data: users.filter(uid => banned.has(uid)).map(user_id => ({ user_id })) }
          assert.equal(table, 'profiles')
          return { data: users.map(user_id => ({ user_id, username: 'Test', avatar_path: null })) }
        },
      }
    },
  })
  const expected = active.filter(uid => !banned.has(uid))
  assert.deepEqual((await directory.classmates(firstClass)).map(p => p.id), expected)
  assert.deepEqual(calls, [0, 80, 160])
  assert.deepEqual((await directory.classmates(firstClass, ids)).map(p => p.id), expected)
  assert.deepEqual(await directory.classmates(firstClass, []), [])
})
