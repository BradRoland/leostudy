import assert from 'node:assert/strict'
import test from 'node:test'
import { scoreSeries } from './scoreSeries.ts'

test('omits invalid samples and keeps a real zero score', () => {
  const invalid = [{ at: NaN, score: 5 }, { at: 2, score: Infinity }, { at: 1, score: -1 }]
  assert.deepEqual(scoreSeries(invalid, 20).values, [])
  const series = scoreSeries([...invalid, { at: 3, score: 0 }], 20)
  assert.deepEqual(series.values, [{ at: 3, score: 0, average: 0, count: 1 }])
  assert.ok(series.step > 0)
})

test('trailing averages stay consistent across ranges without changing history', () => {
  const points = [10, 10, 2, 4, 50, 99].map((score, i) => ({ score, at: 6 - i }))
  const full = scoreSeries(points, 20)
  assert.equal(full.values[1].average, 74.5)
  const recent = scoreSeries(points, 2)
  assert.deepEqual(recent.values, full.values.slice(-2))
  assert.equal(recent.values[1].average, 15.2)
  assert.equal(recent.peak, 1)
  assert.ok(recent.step * 4 >= recent.values[0].average)
  assert.equal(points[0].at, 6)
})
