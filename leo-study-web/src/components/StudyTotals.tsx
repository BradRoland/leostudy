type Props = {
  time: string
  streak: number
  cards: number
  onStats: () => void
  onStudy: () => void
  onFlashcards: () => void
}

export function StudyTotals({ time, streak, cards, onStats, onStudy, onFlashcards }: Props) {
  const totals = [
    { title: 'Study time', label: 'Total time', value: time, action: onStats, target: 'View stats' },
    { title: 'Flashcards', label: 'Reviewed', value: cards.toLocaleString(), action: onFlashcards, target: 'Open flashcards' },
    { title: 'Study streak', label: 'Current streak', value: streak + (streak === 1 ? ' day' : ' days'), action: onStudy, target: 'Open study hub' },
  ]
  return (
    <div className="study-totals">
      {totals.map(({ title, label, value, action, target }) => (
        <button type="button" key={title} onClick={action} title={target}>
          <span>{title}</span>
          <span className="total-figure"><small>{label}</small><strong>{value}</strong></span>
          <svg aria-hidden="true" viewBox="0 0 32 32" width="36" height="36">
            <circle cx="16" cy="16" r="16" />
            <path d="M11.5 20.5 20.5 11.5M12 11.5H20.5V20" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
    </div>
  )
}
