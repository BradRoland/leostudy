export type ScoreSample = { at: number; score: number }

export function scoreSeries(points: ScoreSample[], limit: number) {
  // History can already be sampled by the app. The average is over saved
  // samples, including the ones immediately before the visible range.
  const samples = points
    .filter(({ at, score }) => Number.isFinite(new Date(at).getTime()) && Number.isFinite(score) && score >= 0)
    .sort((a, b) => a.at - b.at)
  const start = Math.max(0, samples.length - limit)
  const values = samples.slice(start).map((sample, index) => {
    const end = start + index + 1
    const window = samples.slice(Math.max(0, end - 5), end)
    const average = window.reduce((total, row) => total + row.score, 0) / window.length
    return { ...sample, average, count: window.length }
  })
  const max = Math.max(1, ...values.flatMap(({ score, average }) => [score, average]))
  const unit = 10 ** Math.floor(Math.log10(max / 4))
  const step = Math.max(1, [1, 2, 3, 4, 5, 6, 8, 10].find(n => n * unit * 4 >= max)! * unit)
  const peak = values.reduce((best, row, i) => row.score >= values[best].score ? i : best, 0)
  return { values, step, peak, length: samples.length }
}

// Compare adjacent local calendar windows, including today in the current
// window. Local midnight stays correct across daylight saving changes.
export function scoreWindow(points: ScoreSample[], now: number, days: 7 | 14 | 30) {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  const currentStart = start.getTime()
  start.setDate(start.getDate() - days)
  const previousStart = start.getTime()
  let currentTotal = 0
  let currentAttempts = 0
  let previousTotal = 0
  let previousAttempts = 0
  const daily = new Map<number, { total: number; attempts: number }>()

  for (const { at, score } of points) {
    if (!Number.isFinite(at) || !Number.isFinite(score) || score < 0 || at < previousStart || at > now) continue
    if (at < currentStart) {
      previousTotal += score
      previousAttempts++
      continue
    }
    currentTotal += score
    currentAttempts++
    const day = new Date(at).setHours(0, 0, 0, 0)
    const bucket = daily.get(day) ?? { total: 0, attempts: 0 }
    bucket.total += score
    bucket.attempts++
    daily.set(day, bucket)
  }

  const currentAverageScore = currentAttempts ? Math.round(currentTotal / currentAttempts) : null
  const previousAverageScore = previousAttempts ? Math.round(previousTotal / previousAttempts) : null
  const scoreDelta = currentAverageScore !== null && previousAverageScore !== null
    ? currentAverageScore - previousAverageScore : null
  const trendDates = [...daily.keys()].sort((a, b) => a - b)
  const trendValues = trendDates.map(day => {
    const bucket = daily.get(day)!
    return Math.round(bucket.total / bucket.attempts)
  })
  return { currentAverageScore, previousAverageScore, currentAttempts, previousAttempts, scoreDelta, trendDates, trendValues }
}
