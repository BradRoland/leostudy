import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import './StudioOverlay.css'

type OverlayProps = {
  title: string
  className: string
  children: ReactNode
  style?: CSSProperties
  dismiss: () => void
}

// Opening a native modal makes the workspace inert and restores the trigger
// when the dialog is dismissed. Forms inside it keep their own submit logic.
export function StudioOverlay({ title, className, children, style, dismiss }: OverlayProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog className={'studio-overlay ' + className} aria-label={title} ref={ref} style={style}
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); dismiss() }}
      onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
      {children}
    </dialog>
  )
}
