import { useMemo, useState } from 'react'
import { scoreSeries, type ScoreSample } from './scoreSeries'
import './ScoreHistory.css'

const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const tick = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

function line(values: number[], top: number) {
  // Horizontal control points keep the curve between actual sample values.
  const dx = 100 / (values.length - 1)
  const y = values.map(value => 100 - value * 100 / top)
  return y.map((v, i) => i === 0 ? 'M0 ' + v :
    `C${(i - .6) * dx} ${y[i - 1]} ${(i - .4) * dx} ${v} ${i * dx} ${v}`).join(' ')
}

type Props = { points: ScoreSample[]; onPlay: () => void; daily?: boolean; attempts?: never }
  | { attempts: number[]; points?: never; onPlay?: never; daily?: never }

export function ScoreHistory({ points, attempts, onPlay, daily = false }: Props) {
  // Game tracks hold scores in play order without timestamps.
  const samples = useMemo(() => attempts?.map((score, i) => ({ score, at: i + 1 })) ?? points ?? [], [attempts, points])
  const [limit, setLimit] = useState(20)
  const [selection, setSelection] = useState<number | null>(null)
  const { values, step, peak, length } = useMemo(() => scoreSeries(samples, daily || attempts ? samples.length : limit), [samples, limit, daily, attempts])
  const last = values.length - 1
  if (last < 0 && attempts) return null
  if (last < 0 && daily) return <p className="muted">No scores in this period. Play a game or select a longer range.</p>
  if (last < 0) {
    return (
      <section className="score-history score-history-empty">
        <h3>Score history</h3>
        <p>Play a round of Matching, Speed Test, or Code Blaster to see your first score here.</p>
        <button type="button" className="primary" onClick={onPlay}>Play a game</button>
      </section>
    )
  }
  const index = selection !== null && selection <= last ? selection : peak
  const active = values[index]
  const top = step * 4
  const x = (i: number) => last ? 100 * i / last : 50
  const pos = (i: number, value: number) => ({ left: x(i) + '%', bottom: 100 * value / top + '%' })
  const showTime = !daily && new Date(values[0].at).toDateString() === new Date(values[last].at).toDateString()
  const labels = Math.min(last, 4)
  const avgIndex = selection === null ? last : index
  const avgValue = values[avgIndex].average
  const nearScore = Math.abs(x(index) - x(avgIndex)) < 30
  const placeBelow = nearScore && active.score > avgValue && avgValue > top * .31
  const showAverageMarker = last > 0 && (!nearScore || Math.abs(active.score - avgValue) > top * (placeBelow ? .09 : .36))
  const score = number.format(active.score)
  const average = number.format(active.average)
  const stamp = attempts ? 'Round ' + active.at : date.format(active.at) + (daily ? '' : ', ' + time.format(active.at))

  return (
    <section className="score-history" aria-label={daily ? "Daily score averages" : "Score history"}>
      {!daily && !attempts && <div className="score-history-head">
        <h3>Score history</h3>
        {length > 10 && (
          <select aria-label="Score history range" value={limit} onChange={event => {
            setLimit(Number(event.target.value))
            setSelection(null)
          }}>
            {[10, 20, 40].map(n => n / 2 < length && (
              <option key={n} value={n}>Last {Math.min(length, n)}</option>
            ))}
          </select>
        )}
      </div>}
      <div className="score-history-meta">
        <span>{selection === null && last > 0
          ? attempts ? values.length + ' rounds' : showTime ? date.format(active.at) : date.formatRange(values[0].at, values[last].at)
          : stamp}</span>
        <div className="score-history-key">
          <span>{selection === null && last > 0 ? daily ? 'Best day' : 'Best' : daily ? 'Daily avg' : 'Score'} <b>{score}</b></span>
          <span title={daily ? "Average of up to five days with scores" : "Average of up to five consecutive scores"}>
            {daily ? 'Rolling avg' : values[avgIndex].count === 5 ? '5-score avg' : 'Average'} <b>{number.format(avgValue)}</b>
          </span>
        </div>
      </div>
      <div className="score-history-plot">
        {[0, 1, 2, 3, 4].map(n => (
          <span key={n} className="score-history-guide" style={{ bottom: n * 25 + '%' }}>
            <span>{tick.format(step * n)}</span>
          </span>
        ))}
        {Array.from({ length: labels + 1 }, (_, n) => {
          const i = labels ? Math.round(n * last / labels) : 0
          return <span key={i} className="score-history-date" data-hide={labels > 2 && n !== 0 && n !== labels && !(labels === 4 && n === 2)}
            style={{ left: x(i) + '%' }}>{attempts ? '#' + values[i].at : (showTime ? time : date).format(values[i].at)}</span>
        })}
        <span className="score-history-track" style={{ left: x(index) + '%', height: active.score * 100 / top + '%' }} />
        {last > 0 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" key={limit}>
            <defs>
              <linearGradient id="saved-scores" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--score-line)" stopOpacity=".21" />
                <stop offset="1" stopColor="var(--score-line)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={line(values.map(row => row.score), top) + " L100 100 H0Z"} fill="url(#saved-scores)" />
            <path d={line(values.map(row => row.average), top)} vectorEffect="non-scaling-stroke" stroke="var(--score-average)" />
            <path d={line(values.map(row => row.score), top)} vectorEffect="non-scaling-stroke" stroke="var(--score-line)" />
          </svg>
        )}
        <span className="score-history-point" style={pos(index, active.score)} aria-hidden="true">
          <span>{tick.format(active.score)}</span>
        </span>
        {showAverageMarker && (
          <span className="score-history-point score-history-average" data-below={placeBelow} style={pos(avgIndex, avgValue)} aria-hidden="true">
            <span>{tick.format(avgValue)}</span>
          </span>
        )}
        {last > 0 && (
          <input type="range" min="0" max={last} value={index}
            aria-label={daily ? "Explore daily averages" : "Explore recorded scores"}
            aria-valuetext={`${stamp}, ${daily ? 'daily average' : 'score'} ${score}, average of last ${active.count} ${daily ? 'active days' : 'scores'}: ${average}`}
            onChange={event => setSelection(Number(event.target.value))}
            onPointerMove={event => {
              if (event.pointerType !== 'mouse' || event.buttons) return
              const bounds = event.currentTarget.getBoundingClientRect()
              setSelection(Math.round(last * (event.clientX - bounds.left) / bounds.width))
            }}
            onPointerLeave={event => {
              if (event.pointerType === 'mouse' && !event.currentTarget.matches(':focus-visible')) setSelection(null)
            }}
            onBlur={() => setSelection(null)}
          />
        )}
      </div>
    </section>
  )
}
