import type { CSSProperties, ReactNode } from 'react'
import { StudioIcon } from './StudioIcon'
import './Standings.css'

const games = [
  { title: 'Matching', icon: 'match' },
  { title: 'Speed Test', icon: 'speed' },
  { title: 'Code Blaster', icon: 'blaster' },
] as const
const subjects = [
  { id: 'all', label: 'All codes' },
  { id: 'penal', label: 'Penal' },
  { id: 'hs', label: 'Health & Safety' },
  { id: 'vehicle', label: 'Vehicle' },
] as const
type Subject = typeof subjects[number]['id']
type Game = typeof games[number]['title']
type Duration = 15 | 30 | 60
type Period = 'weekly' | 'alltime'
type Player = { userId: string; playerName: string; score: number }
type Department = { key: string; agency: string; balancedScore: number; playerCount: number; topKUsed: number }
type Winner<T> = {
  entry: T
  firstPlaceCount: number
  leaderboardAppearances: number
  bestSingleScore: number
  totalScore: number
}
type StandingsProps<T extends Player> = {
  game: Game
  scope: Period
  duration: Duration
  subject: Subject
  onGame: (game: Game) => void
  onScope: (scope: Period) => void
  onDuration: (duration: Duration) => void
  onSubject: (subject: Subject) => void
  onPlay: () => void
  entries: T[]
  runs: Record<Subject, number>
  error?: string | null
  currentUserId?: string | null
  onProfile: (player: T, top: boolean) => void
  renderPlayer: (player: T, top: boolean) => ReactNode
  levelForScore: (score: number) => number
  winner: Winner<T> | null
  departments: Department[]
  showInfo: boolean
  toggleInfo: () => void
}

function runCount(n: number) {
  return n.toLocaleString() + (n === 1 ? ' run' : ' runs')
}

export function Standings<T extends Player>(props: StandingsProps<T>) {
  const {
    scope, game, duration, subject, runs, entries, currentUserId, renderPlayer, onProfile,
    winner, departments, error, showInfo, toggleInfo,
  } = props
  const fixed = game === 'Code Blaster'
  const mode = [game, fixed ? 'Fixed run' : duration + 's', subjects.find(item => item.id === subject)?.label].join(' · ')
  const leaderScore = entries[0]?.score || 0

  return (
    <section className="standings">
      <article className="standings-panel standings-main" aria-labelledby="game-rankings">
        <div className="standings-header">
          <h2 id="game-rankings"><span className="standings-prefix">Game </span>rankings</h2>
          <div className="standings-switch" role="group" aria-label="Ranking period">
            <button aria-pressed={scope === 'weekly'} onClick={() => props.onScope('weekly')}>Weekly</button>
            <button aria-pressed={scope === 'alltime'} onClick={() => props.onScope('alltime')}>All time</button>
          </div>
          <p className="standings-note">
            {scope === 'weekly' ? 'Scores reset Monday at midnight.' : 'Best scores for each player in this class.'}
          </p>
        </div>
        <div className="standings-games" role="group" aria-label="Game">
          {games.map(({ title, icon }) => (
            <button key={title} aria-pressed={game === title} onClick={() => props.onGame(title)}>
              <StudioIcon name={icon} />{title}
            </button>
          ))}
        </div>
        <div className="standings-controls">
          {fixed ? (
            <span className="standings-fixed"><StudioIcon name="blaster" />Fixed run</span>
          ) : (
            <div className="standings-switch" role="group" aria-label="Duration">
              {([15, 30, 60] as const).map(seconds => (
                <button key={seconds} aria-pressed={duration === seconds} onClick={() => props.onDuration(seconds)}>
                  {seconds}s
                </button>
              ))}
            </div>
          )}
          <button className="standings-play" onClick={props.onPlay}>
            Play this mode <StudioIcon name="arrow" />
          </button>
        </div>
        <div className="standings-subjects" role="group" aria-label="Code subject">
          {subjects.map(({ id, label }) => (
            <button key={id} onClick={() => props.onSubject(id)} aria-pressed={subject === id}
              aria-label={label + ', ' + runCount(runs[id])}>
              {id === 'hs' ? <><span className="standings-long">{label}</span><span className="standings-short">H&amp;S</span></>
                : id === 'all' ? <span>All<span className="standings-prefix"> codes</span></span> : label}
              <small>{runCount(runs[id])}</small>
            </button>
          ))}
        </div>
        <div role="status" className="standings-a11y">
          {scope === 'weekly' ? 'Weekly' : 'All time'} · {mode} · {runCount(runs[subject])}.
          {entries.length ? ' Top score ' + leaderScore + ' points.' : ' No scores yet.'}
        </div>
        {error && <p role="alert" className="standings-error">{error}</p>}
        {entries.length ? (
          <ol className="standings-scores" aria-label={mode} key={scope + mode}>
            {entries.map((entry, index) => {
              const mine = entry.userId === currentUserId
              const level = fixed ? 'Level ' + props.levelForScore(entry.score) : ''
              return (
                <li key={entry.userId}>
                  <button className="leader-row-button"
                    aria-label={['Rank ' + (index + 1), entry.playerName, mine && 'you', entry.score + ' points', level, 'View profile'].filter(Boolean).join(', ')}
                    aria-haspopup="dialog" onClick={() => onProfile(entry, index === 0)}>
                    <span className="leader-rank">#{index + 1}</span>
                    <span className="standings-identity">
                      <span className="leader-player">{renderPlayer(entry, index === 0)}</span>
                      {mine && <small>You</small>}
                    </span>
                    <span className="standings-track" aria-hidden="true">
                      <span style={{ '--score': leaderScore ? entry.score / leaderScore : 0 } as CSSProperties} />
                    </span>
                    <span className="standings-score">
                      <strong>{entry.score.toLocaleString()} pts</strong>
                      {level && <small>{level}</small>}
                    </span>
                    <StudioIcon name="right" />
                  </button>
                </li>
              )
            })}
          </ol>
        ) : !error && (
          <div className="standings-empty">
            <StudioIcon name="leaderboard" />
            <h3>No scores {scope === 'weekly' ? 'this week' : 'yet'}</h3>
            <p>Play this mode to set the first score.</p>
          </div>
        )}
      </article>

      <aside className="standings-highlights" aria-label="Weekly highlights">
        <article className="standings-panel standings-star">
          <h2><StudioIcon name="leaderboard" />Player of the week</h2>
          {winner ? (
            <>
              <button className="standings-winner" aria-haspopup="dialog"
                aria-label={'View profile for ' + winner.entry.playerName + ', ' + winner.totalScore + ' weekly points'}
                onClick={() => onProfile(winner.entry, true)}>
                <span className="leader-player">{renderPlayer(winner.entry, true)}</span>
                <span className="standings-score">
                  <strong>{winner.totalScore.toLocaleString()} pts</strong>
                  <small>All modes</small>
                </span>
                <StudioIcon name="right" />
              </button>
              <dl>
                <div><dt>First places</dt><dd>{winner.firstPlaceCount}</dd></div>
                <div><dt>Boards</dt><dd>{winner.leaderboardAppearances}</dd></div>
                <div><dt>Best score</dt><dd>{winner.bestSingleScore.toLocaleString()}</dd></div>
              </dl>
            </>
          ) : <p className="standings-note">No weekly scores yet.</p>}
        </article>
        <article className="standings-panel standings-departments">
          <div className="standings-header">
            <h2>Departments this week</h2>
            <button onClick={toggleInfo} aria-label="Department ranking info" aria-expanded={showInfo}
              aria-controls="standings-explanation">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7v2" />
              </svg>
            </button>
          </div>
          <p id="standings-explanation" hidden={!showInfo}>
            Each player’s rating uses their percentile in up to three top game modes.
            Playing fewer than three lowers the rating slightly.
            The department rating averages its top six players, or everyone if there are fewer than six.
          </p>
          {departments.length ? (
            <ol aria-label="Department ratings">
              {departments.slice(0, 5).map((entry, index) => (
                <li key={entry.key}>
                  <span className="leader-rank">#{index + 1}</span>
                  <span>
                    {entry.agency}
                    <small>{entry.playerCount} {entry.playerCount === 1 ? 'player' : 'players'} · Top {entry.topKUsed} average</small>
                  </span>
                  <strong>{entry.balancedScore.toLocaleString()}<small>Rating</small></strong>
                </li>
              ))}
            </ol>
          ) : <p className="standings-note">No department scores yet.</p>}
        </article>
      </aside>
    </section>
  )
}
