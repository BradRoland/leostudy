import assert from 'node:assert/strict'
import test from 'node:test'
import {
  autoDecorationKeyForLevel, getEffectiveProfileDecorationForLevel, levelFromXp,
  maxLevel, profileDecorationCatalog, rewardCollection, rewardsEarnedBetween, xpRequiredForLevel,
} from './profileDecorationData.ts'

test('saved decoration identifiers and unlock levels stay compatible with existing profiles', () => {
  const levels = [1, 2, 4, 6, 8, 10, 12, 15, 18, 22, 26, 30, 35, 42, 50]
  const keys = levels.map((_, i) => 'rank_' + String(i + 1).padStart(2, '0'))
  assert.deepEqual(profileDecorationCatalog.map(item => item.key), ['auto', 'none', ...keys])
  assert.deepEqual(rewardCollection.map(item => item.unlockLevel), levels)
  for (const [i, level] of levels.entries()) {
    assert.equal(autoDecorationKeyForLevel(level), keys[i])
    if (i > 0) assert.equal(autoDecorationKeyForLevel(level - 1), keys[i - 1])
  }
})

test('automatic, manual and unframed choices respect unlocks', () => {
  const choice = (level: number, key?: string) => getEffectiveProfileDecorationForLevel(level, key).key
  assert.equal(choice(NaN), 'rank_01')
  assert.equal(choice(-1), 'rank_01')
  assert.equal(choice(9), 'rank_05')
  assert.equal(choice(9, 'rank_02'), 'rank_02')
  assert.equal(choice(9, 'rank_06'), 'rank_05')
  assert.equal(choice(9, 'obsolete'), 'rank_05')
  assert.equal(choice(100, 'none'), 'none')
  assert.equal(choice(100, 'auto'), 'rank_15')
})

test('the original XP curve and cap hold on both sides of every level boundary', () => {
  assert.equal(maxLevel, 100)
  assert.equal(xpRequiredForLevel(1), 0)
  assert.equal(xpRequiredForLevel(4), 1419)
  assert.equal(levelFromXp(-1), 1)
  let total = 0
  for (let i = 1; i < maxLevel; i++) {
    total += 260 + i * 70 + Math.floor(i ** 1.52 * 24)
    assert.equal(xpRequiredForLevel(i + 1), total)
    assert.equal(levelFromXp(total - 1), i)
    assert.equal(levelFromXp(total), i + 1)
  }
  assert.equal(levelFromXp(total * 2), maxLevel)
})

test('a session announces only newly earned sets, even across multiple levels', () => {
  const unlocks = (from: number, to: number) => rewardsEarnedBetween(from, to).map(item => item.key)
  assert.deepEqual(unlocks(7, 8), ['rank_05'])
  assert.deepEqual(unlocks(7, 11), ['rank_05', 'rank_06'])
  assert.deepEqual(unlocks(8, 9), [])
  assert.deepEqual(unlocks(42, 42), [])
  assert.deepEqual(unlocks(50, 100), [])
})
