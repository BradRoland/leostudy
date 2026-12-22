import assert from 'node:assert/strict'
import test from 'node:test'
import { inviteDescription, inviteGameType, remainingInviteSeconds } from './duelDisplay.ts'

test('invite labels use the room mode and only the relevant rules', () => {
  const describe = (key: string, rounds = 5) => inviteDescription({ gameType: inviteGameType(key), category: 'pc', rounds })
  assert.equal(describe('quiz'), 'Quiz · Penal Codes · 5 questions')
  assert.equal(describe('matching', 1), 'Matching · Penal Codes · 1 round')
  assert.equal(describe('blaster'), 'Rope Blaster · Penal Codes')
  assert.equal(describe('connect4'), 'Connect 4')
  assert.equal(inviteGameType(undefined), 'quiz')
  assert.equal(inviteGameType('toString'), 'quiz')
})

test('an expired invite cannot show a negative or stale countdown', () => {
  const expiry = '2026-12-01T11:00:00Z'
  const end = Date.parse(expiry)
  assert.equal(remainingInviteSeconds(expiry, end - 1100), 2)
  assert.equal(remainingInviteSeconds(expiry, end - 1), 1)
  assert.equal(remainingInviteSeconds(expiry, end), 0)
  assert.equal(remainingInviteSeconds(expiry, end + 300), 0)
  assert.equal(remainingInviteSeconds('', end), null)
})
