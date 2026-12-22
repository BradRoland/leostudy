import { useCallback, useEffect, useState } from 'react'
import { StudioOverlay } from '../components/StudioOverlay'

type Confirmation = {
  title: string
  description: string
  action: string
  cancel?: string
}

type Request = Confirmation & {
  resolve: (confirmed: boolean) => void
}

// Keep the decision local to the screen that requested it. Navigating away
// or closing a prompt never confirms a pending action.
export function useConfirmation(className = '') {
  const [request, setRequest] = useState<Request | null>(null)
  const confirmAction = useCallback((options: Confirmation) => {
    return new Promise<boolean>(resolve => setRequest({ ...options, resolve }))
  }, [])

  useEffect(() => () => request?.resolve(false), [request])

  const finish = (confirmed: boolean) => {
    request?.resolve(confirmed)
    setRequest(null)
  }

  const confirmation = request && (
    <StudioOverlay title={request.title} className={'profile-modal-overlay studio-confirm ' + className} dismiss={() => finish(false)}>
      <div className="card">
        <h3>{request.title}</h3>
        <p>{request.description}</p>
        <div className="actions-row">
          <button type="button" className="secondary" onClick={() => finish(false)}>{request.cancel ?? 'Cancel'}</button>
          <button type="button" className="danger" onClick={() => finish(true)}>{request.action}</button>
        </div>
      </div>
    </StudioOverlay>
  )
  return { confirmAction, confirmation }
}
