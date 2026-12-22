import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptsAccountRequest, accountPreviewTransport, academyOrigin } from './previewPolicy.ts'

const allowed = (path: string, method = 'GET') => acceptsAccountRequest(new Request(academyOrigin + path, { method }))

test('the account preview reads study and class data only via GET or HEAD', () => {
  for (const table of ['profiles', 'content_items', 'class_memberships', 'app_state', 'weekly_leaderboard', 'class_messages']) {
    const path = '/rest/v1/' + table + '?select=id'
    for (const method of ['GET', 'HEAD']) assert.equal(allowed(path, method), true)
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) assert.equal(allowed(path, method), false)
  }
  assert.equal(allowed('/rest/v1/other'), false)
  assert.equal(allowed('/storage/v1/object/avatars/abc', 'POST'), false)
  assert.equal(allowed('/functions/v1/other', 'POST'), false)
})

test('only the class roster function can run in a read-only transaction', () => {
  const call = '/rest/v1/rpc/list_class_member_departments'
  assert.equal(allowed(call + '?p_class_id=180-a'), true)
  assert.equal(allowed(call), false)
  assert.equal(allowed(call + '?p_class_id=180-a&p_class_id=180-b'), false)
  assert.equal(allowed(call + '?p_class_id=180-a', 'POST'), false)
  for (const action of ['list_public_1v1_rooms', 'list_pending_1v1_invites', 'reset_user_progress_data', 'upsert_weekly_leaderboard']) {
    assert.equal(allowed('/rest/v1/rpc/' + action), false)
    assert.equal(allowed('/rest/v1/rpc/' + action, 'POST'), false)
  }
})

test('preview Auth is limited to the current sign-in session', () => {
  for (const path of ['token?grant_type=password', 'token?grant_type=refresh_token', 'logout?scope=local']) {
    assert.equal(allowed('/auth/v1/' + path, 'POST'), true)
  }
  for (const path of ['signup', 'logout', 'logout?scope=global', 'recover', 'user', 'token?grant_type=pkce']) {
    assert.equal(allowed('/auth/v1/' + path, 'POST'), false)
  }
  assert.equal(allowed('/auth/v1/user', 'PUT'), false)
})

test('blocked requests never reach the transport, including Request overrides', async () => {
  let count = 0
  const send = accountPreviewTransport(async (_, options) => {
    count++
    assert.equal(options?.redirect, 'error')
    assert.equal(options?.cache, 'no-store')
    return Response.json([])
  })
  const profile = new Request(academyOrigin + '/rest/v1/profiles')
  assert.equal((await send(profile, { method: 'DELETE' })).status, 403)
  assert.equal((await send('https://example.invalid/rest/v1/profiles')).status, 403)
  assert.equal(count, 0)
  assert.equal((await send(profile)).status, 200)
  assert.equal(count, 1)
})
