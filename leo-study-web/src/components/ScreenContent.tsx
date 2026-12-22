import { Component, Suspense, type ReactNode } from 'react'

// Keep the header, back link and other destinations usable if an activity
// chunk is slow or goes away between releases. Never reload an active game.
type ScreenProps = { name: string; children: ReactNode }

export class ScreenContent extends Component<ScreenProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    const { name, children } = this.props
    if (this.state.failed) {
      return (
        <section className="screen-message" role="alert">
          <h2>Couldn’t open {name}</h2>
          <p>Check your connection and reload this page to try again.</p>
          <button type="button" className="secondary" onClick={() => window.location.reload()}>Reload page</button>
        </section>
      )
    }
    return (
      <Suspense fallback={<p role="status" className="screen-message">Opening {name}…</p>}>
        {children}
      </Suspense>
    )
  }
}
