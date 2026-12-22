import assert from 'node:assert/strict'
import test from 'node:test'
import { cardsInOrder, roundOrder } from './flashcardRound.ts'

test('quick review keeps the first ten unique sections without changing the full deck', () => {
  const ids = Array.from({ length: 15 }, (_, i) => String(i))
  const adaptive = ids.flatMap(id => [id, id])
  assert.deepEqual(roundOrder('quick', adaptive, []), ids.slice(0, 10))
  assert.deepEqual(roundOrder('full', adaptive, []), ids.flatMap(id => [id, id]))
})

test('focus rounds follow the selection in accuracy order, including empty subjects', () => {
  assert.deepEqual(roundOrder('focus', ['a', 'b', 'c'], ['c', 'a']), ['c', 'a'])
  assert.deepEqual(roundOrder('focus', ['a'], []), [])
})

test('starred reviews retain star order, omit missing codes and avoid adaptive repeats', () => {
  const a = { id: 'a' }
  const b = { id: 'b' }
  const full = cardsInOrder([a, b], ['a', 'b', 'a'])
  assert.deepEqual(full, [a, b, a])
  assert.deepEqual(cardsInOrder(full, ['b', 'deleted', 'a']), [b, a])
})
