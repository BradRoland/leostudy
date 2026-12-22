import { useConfirmation } from '../hooks/useConfirmation'
import './GameToolbar.css'

type Props = {
  game: 'Matching' | 'Speed Test' | 'Code Blaster'
  exitClass: string
  onExit: () => void
  metrics: [string, string | number][]
}

export function GameToolbar({ game, metrics, exitClass, onExit }: Props) {
  const { confirmAction, confirmation } = useConfirmation('play-exit')
  const requestExit = async () => {
    if (await confirmAction({
      title: 'Exit ' + game + '?',
      description: 'The timer is still running. Leaving now ends this round without saving the score.',
      cancel: 'Keep playing',
      action: 'Exit round',
    })) onExit()
  }
  return (
    <>
      <header className="play-toolbar" aria-label={game}>
        <h2>{game}</h2>
        <dl>
          {metrics.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <button type="button" className={'secondary ' + exitClass}
          aria-haspopup="dialog" aria-label={'Exit ' + game} onClick={() => void requestExit()}>Exit</button>
      </header>
      {confirmation}
    </>
  )
}
