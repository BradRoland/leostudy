import { useId, useState, type ReactNode } from 'react'
import { StudioIcon } from './StudioIcon'
import '../statistics.css'

const tabs = ['Overview', 'Scores', 'Codes', 'Coaching'] as const
type Tab = typeof tabs[number]

export function Statistics({ panels }: { panels: Record<Tab, ReactNode> }) {
  const [current, setCurrent] = useState<Tab>('Overview')
  function select(tab: Tab) {
    setCurrent(tab)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const id = useId()
  return (
    <section className="statistics" aria-label="My progress">
      <div className="statistics-tabs" role="tablist" aria-label="Progress details">
        {tabs.map((tab, i) => (
          <button key={tab} id={id + tab} role="tab" type="button"
            aria-selected={current === tab} aria-controls={id + tab + '-panel'}
            tabIndex={current === tab ? 0 : -1} onClick={() => select(tab)}
            onKeyDown={event => {
              const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length,
                Home: 0, End: tabs.length - 1 }[event.key]
              if (next === undefined) return
              event.preventDefault()
              select(tabs[next])
              document.getElementById(id + tabs[next])?.focus()
            }}>{tab}</button>
        ))}
      </div>
      {tabs.map(tab => (
        <div className="statistics-view" role="tabpanel" key={tab} id={id + tab + '-panel'}
          tabIndex={0} aria-labelledby={id + tab} hidden={current !== tab}>
          {current === tab ? panels[tab] : null}
        </div>
      ))}
    </section>
  )
}

type Metric = [label: string, value: string | number, detail?: string]

export function MetricList({ rows }: { rows: Metric[] }) {
  return (
    <dl className="statistics-list">
      {rows.map(([label, value, detail]) => (
        <div key={label}>
          <dt>{label}{detail && <small>{detail}</small>}</dt>
          <dd>{value.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  )
}

export function MetricBar({ label, value, percent, detail }: {
  label: string
  value: string
  percent: number
  detail?: string
}) {
  return (
    <div className="statistics-bar">
      <span>{label}</span><b>{value}</b>
      <div aria-hidden="true"><div style={{ width: percent + '%' }} /></div>
      {detail && <small>{detail}</small>}
    </div>
  )
}

type Mode = {
  label: string
  runs: number
  averageScore: number
  bestScore: number
  scoreDelta: number
  recent: number[]
}

export function ScoreBreakdown({ modes, scores, renderChart }: {
  modes: Mode[]
  scores: number[]
  renderChart: (values: number[], label: string) => ReactNode
}) {
  const [selected, setSelected] = useState('')
  const mode = modes.find(item => item.label === selected)
  const values = mode ? mode.recent : scores
  return (
    <>
      <article className="statistics-panel statistics-scores">
        <div className="statistics-title">
          <h2>Score trend</h2>
          <select aria-label="Score trend mode" value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="">All modes</option>
            {modes.map(item => <option key={item.label}>{item.label}</option>)}
          </select>
        </div>
        {values.length > 1 ? renderChart(values, selected || 'All modes') :
          <p>{values.length === 1
            ? `You scored ${values[0]} pts. Complete another session to compare.`
            : 'Complete a session to see your scores here.'}</p>}
      </article>
      <article className="statistics-panel">
        <h2>Performance by mode</h2>
        <table className="statistics-table">
          <thead><tr><th scope="col">Mode</th><th scope="col">Runs</th><th scope="col">Avg</th><th scope="col">Best</th><th scope="col">Change</th></tr></thead>
          <tbody>
            {modes.map(item => (
              <tr key={item.label}>
                <th scope="row">{item.label}</th>
                <td>{item.runs.toLocaleString()}</td>
                <td>{item.runs ? item.averageScore : '—'}</td>
                <td>{item.runs ? item.bestScore : '—'}</td>
                <td data-direction={Math.sign(item.scoreDelta)}>
                  {item.runs < 2 ? '—' : (item.scoreDelta > 0 ? '+' : '') + item.scoreDelta}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <small>Change compares the first and last recorded scores in points.</small>
      </article>
    </>
  )
}

type Code = {
  section: { id: string; title: string; sectionNumber: string }
  set: string
  accuracyPercent: number
  attempts: number
}

export function CodeRanking({ title, codes, empty }: { title: string; codes: Code[]; empty: string }) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  return (
    <article className="statistics-panel">
      <h2>{title}</h2>
      {codes.length ? (
        <ol id={id} className="statistics-ranking">
          {(expanded ? codes : codes.slice(0, 4)).map(({ section, set, accuracyPercent, attempts }) => (
            <li key={section.id}>
              <span>{section.sectionNumber} · {section.title}
                <small>{set} · {attempts} {attempts === 1 ? 'attempt' : 'attempts'}</small>
              </span>
              <b>{accuracyPercent}%</b>
            </li>
          ))}
        </ol>
      ) : <p>{empty}</p>}
      {codes.length > 4 && (
        <button className="statistics-expand" type="button" aria-controls={id} aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? 'Show fewer' : 'Show all ' + codes.length} <StudioIcon name="down" />
        </button>
      )}
    </article>
  )
}
