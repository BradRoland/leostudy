import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, unlink, rmdir } from 'node:fs/promises'
import sharp from 'sharp'
import { bannerHandler, prepareBanner } from './profile-banners.mjs'

const pro = '00000000-0000-4000-8000-000000000001'
const other = '00000000-0000-4000-8000-000000000002'

test('banner processing keeps GIF timing and applies a four-to-one crop', async () => {
  const pixels = Buffer.alloc(256 * 256 * 3)
  pixels.fill(210, pixels.length / 2)
  const gif = await sharp(pixels, { raw: { width: 256, height: 256, channels: 3, pageHeight: 128 } })
    .gif({ delay: [110, 220], loop: 0 }).toBuffer()
  const saved = await sharp(await prepareBanner(gif, 'south'), { animated: true }).metadata()
  assert.equal(saved.format, 'webp')
  assert.equal(saved.width, 256)
  assert.equal(saved.pageHeight, 64)
  assert.equal(saved.pages, 2)
  assert.deepEqual(saved.delay, [110, 220])
  await assert.rejects(prepareBanner(Buffer.from('<svg width="50" height="50"></svg>')))
})

test('Pro banner uploads, replacement, and removal preserve the previous banner on failed saves', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'leo-banners-'))
  const directory = {
    auth: { getUser: async token => ({ data: { user: { id: token === 'pro' ? pro : other } } }) },
    from(table) {
      assert.equal(table, 'profiles')
      return {
        select(field) { assert.equal(field, 'supporter_tier'); return this },
        eq(key, id) {
          assert.equal(key, 'user_id')
          return { maybeSingle: () => ({ data: { supporter_tier: id === pro ? 'tier10' : 'tier5' } }) }
        },
      }
    },
  }
  const server = createServer(bannerHandler(dir, directory))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    server.close()
    await unlink(join(dir, pro + '.webp')).catch(() => {})
    await rmdir(dir)
  })
  const url = 'http://127.0.0.1:' + server.address().port + '/api/profile-banners/'
  const call = (id, token, method = 'GET', body) => fetch(url + id, {
    method, body, headers: { Authorization: token ? 'Bearer ' + token : '', 'Content-Type': 'image/png' },
  })
  const photo = await sharp({ create: { width: 600, height: 400, channels: 3, background: '#dd9c87' } }).png().toBuffer()
  assert.equal((await call(pro, '')).status, 401)
  assert.equal((await call(other, 'basic', 'PUT', photo)).status, 403)
  assert.equal((await call(pro, 'basic', 'PUT', photo)).status, 403)
  assert.equal((await call(pro, 'pro', 'PUT', photo)).status, 204)
  const before = await call(pro, 'basic')
  assert.equal(before.headers.get('content-type'), 'image/webp')
  const bytes = await before.arrayBuffer()
  assert.equal((await call(pro, 'pro', 'PUT', Buffer.from('invalid'))).status, 422)
  assert.equal((await call(pro, 'basic', 'DELETE')).status, 403)
  assert.deepEqual(await (await call(pro, 'pro')).arrayBuffer(), bytes)
  const otherPhoto = await sharp(photo).negate().png().toBuffer()
  assert.equal((await call(pro, 'pro', 'PUT', otherPhoto)).status, 204)
  assert.notDeepEqual(await (await call(pro, 'pro')).arrayBuffer(), bytes)
  assert.equal((await call(pro, 'pro', 'DELETE')).status, 204)
  assert.equal((await call(pro, 'pro')).status, 204)
})
