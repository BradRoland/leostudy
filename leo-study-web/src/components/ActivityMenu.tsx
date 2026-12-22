import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'

const paths = {
  guide: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  exam: 'M8 5H5v16h14V5h-3 M8 3h8v4H8Z M8.5 13l2.5 2.5 4.5-5',
  cards: 'M3 9h18v12H3z M5 6h14 M8 3h8',
  test: 'M3 6h4m4 0h10 M3 12h4m4 0h10 M3 18h4m4 0h7',
  matching: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 18l2.5 2.5 5-6',
  speed: 'M20.7 18a10 10 0 1 0-17.4 0Z M12 14l5-6 M12 4v2 M4 9l2 1 M20 9l-1 1',
  blaster: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 1v6m0 10v6M1 12h6m10 0h6 M12 12h.01',
  duel: 'M3 3l.6 4.6L17 21m4-4L7.6 3.6 3 3 M14 20l6-6 M15 5l1.4-1.4L21 3l-.6 4.6L19 9 M4 14l6 6 M7 15l-4 4v2h2l4-4',
  bot: 'M12 3v4M10 3h4 M4 7h16v13H4z M1 12v3m22-3v3M9 12v2m6-2v2',
  invite: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 20a7 6 0 0 1 14 0 M19 7v6m-3-3h6',
  room: 'M12 3l9 5v9l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v9',
  fire: 'M14 2c2 5-3 5 1 10 2-2 3-4 3-5 7 11-2 15-6 15S1 18 6 9c1 3 3 4 3 4C7 8 12 7 14 2Z',
  forward: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
}

export function ActivityIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" className="activity-glyph" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}

const menus = {
  study: [
    ['guide', 'Study Guide', 'Browse TMAS 1, 2 and 3 by domain or chapter.'],
    ['exam', 'Practice Test', 'Work through exam scenarios and review your results.'],
    ['cards', 'Flashcards', 'Review code sections at your own pace.'],
    ['test', 'Custom Test', 'Choose a subject, difficulty and question count.'],
  ],
  games: [
    ['matching', 'Matching', 'Pair each code with its description.'],
    ['speed', 'Speed Test', 'Answer questions against the clock.'],
    ['blaster', 'Code Blaster', 'Find the right code and clear the targets.'],
    ['duel', '1v1', 'Challenge a classmate, join a room or play a bot.'],
  ],
} as const

type Section = keyof typeof menus
type MenuProps<T extends Section> = {
  section: T
  actions: Record<typeof menus[T][number][0], () => void>
}

export function ActivityBack({ section }: { section: Section }) {
  return <Link className="activity-back" to={'/' + section}><ActivityIcon name="back" />{section === 'games' ? 'Games' : 'Study'}</Link>
}

function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
  const delta = { ArrowUp: -1, ArrowDown: 1, ArrowRight: 1, ArrowLeft: -1 }[event.key]
  if (!delta) return
  const options = event.currentTarget.parentElement?.querySelectorAll('button')
  if (!options) return
  event.preventDefault()
  const current = Array.from(options).indexOf(event.currentTarget)
  options[(current + delta + options.length) % options.length].focus()
}

export function ActivityMenu<T extends Section>({ section, actions }: MenuProps<T>) {
  const study = section === 'study'
  return (
    <div className="activity-launch">
      <h1>{study ? 'Study' : 'Games'}</h1>
      <div className="activity-menu" role="group" aria-label={study ? 'Study tools' : 'Choose a game'}>
        {menus[section].map(([icon, title, description]) => {
          const featured = icon === 'guide' || icon === 'duel'
          return (
            <button
              type="button"
              key={icon}
              className={'activity-option ' + (study ? 'study-action-card' : 'games-hub-game-card') + (featured ? ' activity-feature' : '')}
              onClick={actions[icon as keyof typeof actions]}
              onKeyDown={moveFocus}
            >
              <ActivityIcon name={icon} />
              <span className="activity-label"><strong>{title}</strong><span>{description}</span></span>
              <span className="activity-open"><ActivityIcon name="forward" /></span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
