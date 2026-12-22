import { type ReactNode } from 'react'
import { ScoreHistory } from './ScoreHistory'
import { StudioIcon } from './StudioIcon'
import './GameSetup.css'

const subjects = { all: 'All', penal: 'Penal', hs: 'H&S', vehicle: 'Vehicle' }
type Subject = keyof typeof subjects
type Options = { duration: 15 | 30 | 60; filter: Subject }
const descriptions = {
  Matching: 'Pair each code with its definition. Clear the board to get a new set.',
  'Speed Test': 'Choose the right answer before time runs out. Use the number keys or tap an answer.',
  'Code Blaster': 'Hit the code that matches each prompt. Keep your three lives as you advance through the levels.',
}
type Solo = keyof typeof descriptions
type Game = Solo | '1v1'
type SetupProps = { selection: Options; onChange: (options: Options) => void }
type RecordProps = {
  track: { lastAttempt: { score: number; correct: number; incorrect: number } | null; scoreHistory: number[] }
  focus: string[]
  breakdown: { codeSet: Exclude<Subject, 'all'>; attempts: number; accuracyPercent: number }[]
}

export function Choices<T extends string | number>({ label, options, active, choose, text = String }: {
  label: string
  options: readonly T[]
  active: T
  choose: (item: T) => void
  text?: (item: T) => string
}) {
  return <div className="play-choices" role="group" aria-label={label}>
    {options.map(value => <button type="button" key={value} aria-pressed={active === value}
      onClick={() => choose(value)}>{text(value)}</button>)}
  </div>
}

function RoundOptions({ game, selection, onChange }: SetupProps & { game: Game }) {
  if (game === '1v1') return null
  return <>
    {game !== 'Code Blaster' && <div className="play-option">
      <span>Time</span>
      <Choices label="Time" options={[15, 30, 60] as const} text={n => n + 's'} active={selection.duration}
        choose={duration => onChange({ ...selection, duration })}/>
    </div>}
    <div className="play-option">
      <span>Code set</span>
      <Choices label="Code set" options={Object.keys(subjects) as Subject[]} text={key => subjects[key]} active={selection.filter}
        choose={filter => onChange({ ...selection, filter })}/>
    </div>
  </>
}

export function GameBoards({ game, setGame, openGame, children, ...options }: SetupProps & {
  game: Game
  setGame: (game: Game) => void
  openGame: () => void
  children: ReactNode
}) {
  return <div className="play-layout play-hub">
    <section className="play-panel play-controls">
      <h2>Class leaderboards</h2>
      <div className="play-option">
        <span>Game</span>
        <Choices label="Select a leaderboard" options={['Matching','Speed Test','Code Blaster','1v1'] as const}
          active={game} choose={setGame}/>
      </div>
      <RoundOptions game={game} {...options}/>
      {game === '1v1' && <p>Ranked by class wins. Practice matches against bots are tracked separately.</p>}
      <button className="play-action" onClick={openGame}>
        {game === '1v1' ? 'Open 1v1 lobby' : 'Set up ' + game}<StudioIcon name="arrow"/>
      </button>
    </section>
    {children}
  </div>
}

function GameProgress({ track, focus, breakdown }: RecordProps) {
  const { lastAttempt } = track
  const history = track.scoreHistory.length ? track.scoreHistory : lastAttempt ? [lastAttempt.score] : []
  const hasAttempts = breakdown.some(row => row.attempts > 0)
  return <section className="play-panel play-progress">
    <h2>Your progress</h2>
    {history.length > 0 ?
      <ScoreHistory attempts={history} /> :
      <p>Finish a round with these settings to see your score here.</p>}
    {lastAttempt && <div className="play-last">
      <span>Last round <b>{lastAttempt.score} pts</b></span>
      <span>{lastAttempt.correct} correct · {lastAttempt.incorrect} incorrect</span>
    </div>}
    {hasAttempts && <div className="play-breakdown">
      <h3>Accuracy by subject</h3>
      {breakdown.map(item => <div key={item.codeSet} title={item.attempts + ' attempts'}>
        <span>{subjects[item.codeSet]}</span>
        <span className="subject-track"><i style={{ width: (item.attempts ? item.accuracyPercent : 0) + '%' }}/></span>
        <b>{item.attempts ? item.accuracyPercent + '%' : '—'}</b>
      </div>)}
      {focus.length > 0 && <p>Review next · {focus.join(' · ')}</p>}
    </div>}
  </section>
}

export function GameSetup({ game, onStart, disabled, children, selection, onChange, ...progress }: SetupProps & RecordProps & {
  game: Solo
  onStart: () => void
  disabled: boolean
  children: ReactNode
}) {
  return <div className="play-layout">
    <section className="play-panel play-controls">
      <h2>Round settings</h2>
      <p>{descriptions[game]}</p>
      <RoundOptions game={game} selection={selection} onChange={onChange}/>
      <button className="play-action game-start-button" onClick={onStart} disabled={disabled}>
        {game === 'Code Blaster' ? 'Launch' : 'Start'} {game}<StudioIcon name="arrow"/>
      </button>
      {disabled && <p role="status">No questions available for this selection.</p>}
    </section>
    {children}
    <GameProgress key={selection.duration + selection.filter} {...progress}/>
  </div>
}
