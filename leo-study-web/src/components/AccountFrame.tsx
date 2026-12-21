import type { ReactNode } from 'react'

export function Wordmark() {
  return (
    <span className="leo-brand">
      <svg viewBox="0 0 36 36" width="34" height="34" fill="none" aria-hidden="true">
        <path d="M4 9 18 3l14 6v8c0 7-6 13-14 16C10 30 4 24 4 17Z" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M10 15 18 11l8 4" stroke="#ffcb61" strokeWidth="3.4" />
        <path d="M10 21 18 17l8 4" stroke="#bf92fb" strokeWidth="3.4" />
      </svg>
      LEO Study
    </span>
  )
}

type Stage = 'signin' | 'account' | 'class' | 'profile' | 'request' | 'invite'
const steps = ['Create your account', 'Join your class', 'Set up your profile']

export function AccountFrame({ stage, children }: { stage: Stage, children: ReactNode }) {
  const step = ['account', 'class', 'profile'].indexOf(stage)
  return (
    <div className="account-screen">
      <div className="account-layout">
        <aside className="account-welcome">
          <Wordmark />
          {step >= 0 ? (
            <>
              <h2>Get started</h2>
              <p>Set up your academy workspace in three steps.</p>
              <ol aria-label="Account setup">
                {steps.map((label, index) => (
                  <li key={label} aria-current={step === index ? 'step' : undefined}>
                    <span>{index + 1}</span>{label}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <>
              <h2>{stage === 'signin' ? 'Welcome back' : stage === 'invite' ? 'Join your classmates' : 'Add your class'}</h2>
              <p>{stage === 'signin' ? 'Pick up your study session, check your scores, or challenge a classmate.' : 'Keep study time, scores, and conversations together with your class.'}</p>
            </>
          )}
        </aside>
        <div className="account-form">{children}</div>
      </div>
    </div>
  )
}
