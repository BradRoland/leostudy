import { useEffect, useState } from 'react'
import { demoOrigin, localDesignPreview, readOnlyPreview } from '../lib/supabase'
import { StudioIcon } from './StudioIcon'
import { StudioOverlay } from './StudioOverlay'
import './SupportPlans.css'

const plans = [
  { id: 'tier2', name: 'Supporter', price: 2, icon: 'support',
    features: ['Supporter badge on your profile', 'Help fund new practice questions'] },
  { id: 'tier5', name: 'Supporter+', price: 5, icon: 'theme',
    features: ['Everything in Supporter', 'All website themes', 'Early access to new features'] },
  { id: 'tier10', name: 'Pro Supporter', price: 10, icon: 'settings',
    features: ['Everything in Supporter+', 'Photo and animated GIF banners', 'Custom name fonts, colors and glow', 'Saved name styles'] },
] as const

type Plan = typeof plans[number]
type Tier = Plan['id'] | 'free'
type Props = {
  current: Tier
  onPreview: (tier: Tier) => Promise<void>
  onCheckout: (tier: Plan['id']) => boolean
  onRefresh: () => Promise<boolean>
  onReport: () => void
  onCustomize: () => void
}

export function SupportPlans({ current, onPreview, onCheckout, onRefresh, onReport, onCustomize }: Props) {
  const [selected, setSelected] = useState<Plan | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checked, setChecked] = useState(false)
  const currentIndex = plans.findIndex(p => p.id === current)
  const demo = localDesignPreview && !readOnlyPreview
  const close = () => { if (!busy) { setSelected(null); setError('') } }

  useEffect(() => {
    if (localDesignPreview) return
    const check = () => { if (!document.hidden) void onRefresh().catch(() => {}) }
    const returned = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setSelected(null)
        check()
      }
    }
    window.addEventListener('pageshow', returned)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.removeEventListener('pageshow', returned)
      document.removeEventListener('visibilitychange', check)
    }
  }, [onRefresh])

  async function tryTier(tier: Tier) {
    if (!demo || busy) return
    setBusy(true)
    setError('')
    try {
      await onPreview(tier)
      setSelected(null)
      if (tier === 'tier5' || tier === 'tier10') window.requestAnimationFrame(onCustomize)
    } catch {
      setError('The simulator could not update your plan. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="giving" aria-label="Support plans">
      <div className="giving-lead">
        <div>
          <h2>Support LEO Study</h2>
          <p>Help us add practice questions and improve your study tools.</p>
        </div>
        <span role="status">{demo ? 'Demo plan' : 'Current plan'} · <b>{plans[currentIndex]?.name || 'Free'}</b></span>
      </div>
      <div className="giving-plans">
        {plans.map((plan, i) => (
          <article className="giving-option" data-plan={plan.id} key={plan.id}>
            <h3><span><StudioIcon name={plan.icon} /></span>{plan.name}</h3>
            <strong>${plan.price}</strong>
            <ul>{plan.features.map(feature => <li key={feature}><StudioIcon name="check" />{feature}</li>)}</ul>
            {currentIndex >= i ? (
              <div className="giving-included"><StudioIcon name="check" />{currentIndex === i ? 'Current plan' : 'Included'}</div>
            ) : (
              <button type="button" className={i === 1 ? 'primary' : 'secondary'}
                onClick={() => { setSelected(plan); setError('') }}>
                {demo ? 'Try ' : readOnlyPreview ? 'View ' : 'Choose '}{plan.name} <StudioIcon name="arrow" />
              </button>
            )}
          </article>
        ))}
      </div>
      <div className="giving-foot">
        <p>{demo ? 'Try a plan with sample data. No payment will be made.' :
          readOnlyPreview ? 'This preview shows your current plan. Payments are turned off.' :
          'Review your selection before continuing to Stripe.'}</p>
        {demo && currentIndex !== -1 &&
          <button type="button" disabled={busy} onClick={() => void tryTier('free')}>Reset demo plan</button>}
        {!readOnlyPreview && <button type="button" onClick={onReport}>Report a bug <StudioIcon name="diagonal" /></button>}
      </div>
      {!demo && !readOnlyPreview && <div className="giving-foot">
        <p role="status">{checked ? 'Plan refreshed. If your payment is still processing, check again in a few minutes.' :
          'Already paid? Your plan updates after Stripe confirms payment.'}</p>
        <button type="button" disabled={busy} onClick={async () => {
          setBusy(true)
          setError('')
          const ok = await onRefresh().catch(() => false)
          setChecked(ok)
          if (!ok) setError('Could not check your plan. Please try again.')
          setBusy(false)
        }}>{busy ? 'Checking…' : 'Refresh status'} <StudioIcon name="flip" /></button>
      </div>}
      {error && !selected && <p role="alert">{error}</p>}
      {selected && (
        <StudioOverlay className="giving-dialog" title={selected.name} dismiss={close}>
          <div>
            <h2>{selected.name}<strong>${selected.price}</strong></h2>
            <p>{demo ? 'Try this plan on your demo account. You can return to Free at any time. This won’t open Stripe or charge you.' :
              readOnlyPreview ? 'Payments are off in the account preview. Try the features with a sample account in the simulator.' :
              'You’ll continue to Stripe to review the payment for your signed-in account.'}</p>
            <ul>{selected.features.map(feature => <li key={feature}><StudioIcon name="check" />{feature}</li>)}</ul>
            {error && <p role="alert">{error}</p>}
            <div>
              <button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button>
              {readOnlyPreview ? (
                <a className="primary" href={demoOrigin + '/signin'} target="_blank" rel="noopener noreferrer">Open simulator</a>
              ) : demo ? (
                <button type="button" className="primary" disabled={busy} onClick={() => void tryTier(selected.id)}>
                  {busy ? 'Updating…' : 'Try on demo account'}
                </button>
              ) : (
                <button type="button" className="primary" onClick={() => {
                  if (!onCheckout(selected.id)) setError('Checkout is unavailable for this plan. No payment was made.')
                  else setSelected(null)
                }}>Continue to Stripe <StudioIcon name="diagonal" /></button>
              )}
            </div>
          </div>
        </StudioOverlay>
      )}
    </section>
  )
}
