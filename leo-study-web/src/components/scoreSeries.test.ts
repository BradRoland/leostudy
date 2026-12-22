import assert from 'node:assert/strict'
import test from 'node:test'
import { scoreSeries, scoreWindow } from './scoreSeries.ts'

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

test('study ranges count exactly the requested local dates across both clock changes', () => {
  for (const month of [2, 10]) {
    const date = (d: number, hour: number) => new Date(2026, month, d, hour).getTime()
    const runs = Array.from({ length: 65 }, (_, i) => ({ at: date(11 - i, 8), score: 5 }))
    for (const days of [7, 14, 30] as const) {
      const window = scoreWindow(runs, date(11, 10), days)
      assert.equal(window.currentAttempts, days)
      assert.equal(window.previousAttempts, days)
      assert.equal(window.trendDates.length, days)
      assert.equal(window.trendDates[0], date(12 - days, 0))
      assert.equal(window.trendDates.at(-1), date(11, 0))
    }
  }
})

test('daily averages preserve real zeroes and never substitute older history for empty ranges', () => {
  const date = (d: number, h: number) => new Date(2026, 11, d, h).getTime()
  const data = [
    { at: date(9, 23), score: 20 },
    { at: date(10, 1), score: 0 },
    { at: date(10, 3), score: 10 },
    { at: date(16, 11), score: 1 },
    { at: date(16, 18), score: 999 },
  ]
  const window = scoreWindow(data, date(16, 12), 7)
  assert.deepEqual(window.trendValues, [5, 1])
  assert.equal(window.currentAverageScore, 4)
  assert.equal(window.previousAverageScore, 20)
  assert.equal(window.scoreDelta, -16)
  const empty = scoreWindow(data, date(24, 12), 7)
  assert.equal(empty.currentAverageScore, null)
  assert.deepEqual(empty.trendValues, [])
})
