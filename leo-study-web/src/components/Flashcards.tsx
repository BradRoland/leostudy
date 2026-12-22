import { useEffect, useRef, useState } from 'react'
import { StudioIcon } from './StudioIcon'
import { cardsInOrder, quickSize, type FlashRound } from './flashcardRound'
import './Flashcards.css'

const subjects = { all: 'All codes', penal: 'Penal', hs: 'Health & Safety', vehicle: 'Vehicle' }
type Subject = keyof typeof subjects
export type Flashcard = { id: string; front: string; title: string; back: string; codeSet: Exclude<Subject, 'all'> }
type Insights = {
  totalCards: number
  trackedCards: number
  totalAttempts: number
  averageAccuracyPercent: number | null
  topFocus: {
    section: { id: string; sectionNumber: string; title: string }
    accuracyPercent: number | null
    attempts: number
  }[]
}

export function FlashcardSetup({ subject, onSubject, insights, adaptive, onStart }: {
  subject: Subject
  onSubject: (subject: Subject) => void
  insights: Insights
  adaptive: boolean
  onStart: (round: FlashRound) => void
}) {
  const { totalCards, trackedCards, totalAttempts, averageAccuracyPercent, topFocus } = insights
  return <section className="deck-setup">
    <h1>Flashcards</h1>
    <div className="deck-options">
      <article>
        <h2>Choose a subject</h2>
        <div role="group" aria-label="Subject" className="deck-subjects">
          {(Object.keys(subjects) as Subject[]).map(key =>
            <button key={key} aria-pressed={key === subject} onClick={() => onSubject(key)}>
              {key === 'all' ? 'All' : key === 'hs' ? 'H&S' : subjects[key]}
            </button>)}
        </div>
        <div className="deck-size">
          <StudioIcon name="cards" />
          <div><strong>{subjects[subject]}</strong><small>{totalCards} {totalCards === 1 ? 'card' : 'cards'} available</small></div>
        </div>
        <p>{adaptive ? 'The full deck repeats codes that need more practice.' : 'The full deck shows every code once in random order.'}</p>
        <button className="primary" disabled={!totalCards} onClick={() => onStart('full')}>
          Start Flashcards <StudioIcon name="arrow" />
        </button>
        {totalCards > quickSize && <button className="secondary" onClick={() => onStart('quick')}>
          <StudioIcon name="time" /> Quick review · {quickSize} cards
        </button>}
        <dl>{[
          ['Tracked', trackedCards], ['Attempts', totalAttempts],
          ['Accuracy', averageAccuracyPercent === null ? '—' : averageAccuracyPercent + '%'],
        ].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      </article>
      <article>
        <h2>Focus review</h2>
        {topFocus.length ? <>
          <p>Practice just the codes with your lowest accuracy.</p>
          <ol>{topFocus.map(({ section, accuracyPercent, attempts }) =>
            <li key={section.id}>
              <b>{section.sectionNumber}</b><span>{section.title}</span>
              <small title={attempts + ' attempts'}>{accuracyPercent}%</small>
            </li>)}</ol>
          <button className="secondary" onClick={() => onStart('focus')}>
            <StudioIcon name="target" /> Review {topFocus.length} {topFocus.length === 1 ? 'code' : 'codes'}
          </button>
        </> : <p>Answer questions in a code test to see which {subject === 'all' ? '' : subjects[subject]} codes to practice here.</p>}
      </article>
    </div>
  </section>
}

type DeckProps = {
  subject: Subject
  round: FlashRound
  cards: Flashcard[]
  onActivity: () => void
  onReview: () => void
  onShuffle: () => void
  onExit: () => void
  onSetup: () => void
  ignoreShortcut: (event: KeyboardEvent) => boolean
}

export function FlashcardDeck({ subject, round, cards, onActivity, onReview, onShuffle, onExit, onSetup, ignoreShortcut }: DeckProps) {
  const [position, setPosition] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [stars, setStars] = useState<string[]>([])
  const [review, setReview] = useState<Flashcard[] | null>(null)
  const [resumeAt, setResumeAt] = useState({ position: 0, flipped: false })
  const deck = review ?? cards
  const current = deck[position]
  const starred = stars.includes(current?.id)
  const last = position === deck.length - 1
  const stage = useRef<HTMLElement>(null)
  const answer = useRef<HTMLSpanElement>(null)
  const title = review ? 'Starred cards' : round === 'focus' ? 'Focus review' : round === 'quick' ? 'Quick review' : 'Flashcards'
  const finished = !current

  useEffect(() => {
    stage.current?.focus({ preventScroll: true })
  }, [finished, review])

  function flip() {
    onActivity()
    setFlipped(value => !value)
  }
  function toggleStar() {
    onActivity()
    setStars(list => list.includes(current.id) ? list.filter(id => id !== current.id) : [...list, current.id])
  }
  function move(direction: 1 | -1) {
    if (direction === -1 && !position) return
    onActivity()
    setFlipped(false)
    setPosition(position + direction)
    if (direction === 1) onReview()
  }
  function startReview() {
    if (!review) setResumeAt({ position, flipped })
    setReview(cardsInOrder(cards, stars))
    setPosition(0)
    setFlipped(false)
  }
  function resume() {
    setReview(null)
    setPosition(resumeAt.position)
    setFlipped(resumeAt.flipped)
  }

  useEffect(() => {
    if (finished) return
    function handleKey(event: KeyboardEvent) {
      if (ignoreShortcut(event) || event.shiftKey) return
      if (event.target instanceof Element && !stage.current?.contains(event.target) && event.target !== document.body) return
      if (flipped && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && answer.current) {
        const el = answer.current
        if (el.scrollHeight <= el.clientHeight) return
        event.preventDefault()
        el.scrollTop += event.key === 'ArrowDown' ? 60 : -60
        return
      }
      if (event.repeat) return
      if (event.key === ' ' && event.target instanceof Element && event.target.closest('button:focus-visible')) return
      if (event.key === ' ') flip()
      else if (event.key === 'ArrowLeft') move(-1)
      else if (event.key === 'ArrowRight') move(1)
      else if (event.key.toLowerCase() === 's') toggleStar()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  return <section className="deck-session" tabIndex={-1} ref={stage} aria-label={title}
    onClick={event => {
      // Keep Space bound to flip after a pointer click. Tab users retain native button activation.
      if (event.detail > 0) stage.current?.focus({ preventScroll: true })
    }}>
    <header>
      <div><h1>{title}</h1><small>{subjects[subject]} · {Math.min(position + 1, deck.length)} of {deck.length}</small></div>
      {review ? <button onClick={resume}><StudioIcon name="back" /> Deck</button> :
        stars.length > 0 && !finished && <button className="deck-starred" onClick={startReview} aria-label={'Review starred cards, ' + stars.length}>
          <StudioIcon name="star" /> {stars.length}
        </button>}
      <button onClick={onExit}>Exit</button>
    </header>
    <div className="deck-progress" aria-hidden="true">
      <span style={{ transform: 'scaleX(' + Math.min(1, (position + 1) / Math.max(1, deck.length)) + ')' }}/>
    </div>
    {current ? <>
      <div className="deck-frame" aria-live="polite" aria-atomic="true">
        <div className="deck-tools">
          <span><StudioIcon name="cards" />{subjects[current.codeSet]}</span>
          <button aria-pressed={starred} aria-label="Star for this session" title="Star for this session (S)" onClick={toggleStar}>
            <StudioIcon name="star" />
          </button>
        </div>
        <button className="deck-card" aria-pressed={flipped} onClick={flip}>
          <span className="deck-copy" ref={answer} key={position + '-' + flipped}>
            {flipped ? <>
              <small>{current.front}</small>
              <strong>{current.title}</strong>
              {current.back && current.back !== current.title && <span>{current.back}</span>}
            </> : <strong>{current.front}</strong>}
          </span>
        </button>
        <span className="deck-hint"><StudioIcon name="flip" />{flipped ? 'Show code' : 'Reveal answer'}</span>
      </div>
      <div className="deck-actions">
        <button className="secondary" disabled={!position} onClick={() => move(-1)}><StudioIcon name="back" /> Previous</button>
        <button className="secondary" onClick={flip}><StudioIcon name="flip" /> Flip</button>
        <button className="primary" onClick={() => move(1)}>{last ? 'Finish' : 'Next'}<StudioIcon name={last ? 'check' : 'arrow'} /></button>
      </div>
      <div className="deck-keys"><span><kbd>←</kbd> <kbd>→</kbd> Navigate</span><span><kbd>Space</kbd> Flip</span><span><kbd>S</kbd> Star for this session</span></div>
    </> : <div className="deck-done">
      <StudioIcon name={deck.length ? 'check' : 'cards'} />
      <h2 role="status">{deck.length ? 'Round complete' : 'No cards available'}</h2>
      {deck.length > 0 && <p>{deck.length} {deck.length === 1 ? 'card' : 'cards'} reviewed · {stars.length} starred</p>}
      {stars.length > 0 && <button className="primary" onClick={startReview}>Review starred cards</button>}
      {review ? <button className="secondary" onClick={resume}>Return to deck</button> :
        deck.length > 0 && <button className="secondary" onClick={() => { onShuffle(); setPosition(0) }}>Shuffle again</button>}
      <button className="secondary" onClick={onSetup}>Choose another set</button>
    </div>}
  </section>
}
