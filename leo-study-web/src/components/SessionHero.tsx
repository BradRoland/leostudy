import { useState, type ReactNode } from 'react'
import { StudioIcon } from './StudioIcon'

const training: Record<string, string> = {
  '/study/guide': 'Study guide',
  '/study/practice-test': 'Practice test',
  '/study/flashcards': 'Flashcards',
  '/study/test': 'Custom test',
  '/scenarios': 'Scenarios',
  '/games/blaster': 'Code Blaster',
  '/games/speed': 'Speed Test',
  '/games/matching': 'Matching',
  '/games/duel': '1v1',
}

type WelcomeProps = {
  name: ReactNode
  className: string
  storageKey: string
  onStart: () => void
  onOpen: (path: string) => void
}

export function SessionHero({ name, className, storageKey, onStart, onOpen }: WelcomeProps) {
  const [last] = useState(() => {
    try { return localStorage.getItem(storageKey) ?? '' } catch { return '' }
  })
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const hasLast = Object.hasOwn(training, last)
  return (
    <header className="session-hero">
      <div className="session-copy">
        <h1>{greeting}, <span>{name}</span></h1>
        <p><StudioIcon name="class" />{className}</p>
        <div className="start-actions">
          <button className="session-start" onClick={onStart} aria-haspopup="dialog">
            Start a session <StudioIcon name="arrow" />
          </button>
          <button className="session-return" onClick={() => onOpen(hasLast ? last : '/games/duel')}>
            <StudioIcon name={hasLast ? 'time' : 'duel'} />
            {hasLast ? training[last] : 'Play 1v1'}
          </button>
        </div>
      </div>
    </header>
  )
}
