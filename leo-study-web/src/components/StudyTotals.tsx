import { StudioIcon } from './StudioIcon'

type Props = {
  time: string
  cards: number
  tracked: number
  accuracyPercent: number
  onStats: () => void
  onFlashcards: () => void
  onLibrary: () => void
}

export function StudyTotals({ time, cards, tracked, accuracyPercent, onStats, onFlashcards, onLibrary }: Props) {
  return (
    <div className="learning-totals">
      <button onClick={onStats} title="View study stats">
        <span><StudioIcon name="time" />Study time</span><strong>{time}</strong>
      </button>
      <button onClick={onFlashcards} title="Review flashcards">
        <span><StudioIcon name="cards" />Cards reviewed</span><strong>{cards.toLocaleString()}</strong>
      </button>
      <button onClick={onLibrary} title={tracked + ' tracked codes · Open library'}>
        <span><StudioIcon name="target" />Accuracy</span>
        <strong>{tracked ? accuracyPercent + '%' : '—'}</strong>
      </button>
    </div>
  )
}
