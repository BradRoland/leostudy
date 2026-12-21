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
