import { SignalField } from './SignalField'
import { useId, useState, type ReactNode } from 'react'

export function Wordmark() {
  const mark = useId()
  return (
    <span className="leo-brand">
      <svg viewBox="0 0 36 40" width="32" height="36" aria-hidden="true">
        <defs>
          <linearGradient id={mark} x1="0%" x2="85%" y1="8%" y2="100%">
            <stop stopColor="#66f1dc" />
            <stop offset=".54" stopColor="#77c2ff" />
            <stop offset="1" stopColor="#a091ff" />
          </linearGradient>
        </defs>
        <g fill={`url(#${mark})`}>
          <path d="M18 1 34 8v11c0 8.5-6.3 15-16 20C8.3 34 2 27.5 2 19V8Zm0 4.8L6.2 10.9V19c0 6 4.4 11 11.8 15.2C25.4 30 29.8 25 29.8 19v-8.1Z" fillRule="evenodd" />
          <path d="m9 14 9-4.2 9 4.2v4.7l-9-4.2-9 4.2Zm.3 8.4 8.7-4.2 8.7 4.2-2.4 3.5-6.3-3-6.3 3Z" />
        </g>
      </svg>
      <span>LEO <span>Study</span></span>
    </span>
  )
}

type Stage = 'signin' | 'account' | 'class' | 'profile' | 'request' | 'invite'
const steps = ['Account', 'Class', 'Profile']

export function AccountFrame({ stage, children }: { stage: Stage, children: ReactNode }) {
  const step = ['account', 'class', 'profile'].indexOf(stage)
  return (
    <div className="account-screen" data-stage={stage}>
      <div className="account-layout">
        <div className="account-mark"><SignalField /><Wordmark /></div>
        <div className="account-form" key={stage}>
          {step >= 0 && (
            <ol className="account-steps" aria-label="Account setup">
              {steps.map((label, index) => (
                <li key={label} aria-current={step === index ? 'step' : undefined} data-complete={index < step}>
                  <span>
                    {index < step ? (
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-label="Complete" role="img">
                        <path d="m3 8 3.5 3.5L13 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : index + 1}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" className="secondary" onClick={onClick} disabled={disabled}>
      <span className="google-mark" aria-hidden>
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.49 0-.71-.06-1.4-.18-2.06H12z" />
          <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.63-2.44l-3.3-2.56c-.9.61-2.06.97-3.33.97-2.56 0-4.73-1.73-5.5-4.05l-3.4 2.63C4.75 19.82 8.12 22 12 22z" />
          <path fill="#4A90E2" d="M6.5 13.92c-.2-.6-.32-1.24-.32-1.92s.12-1.32.32-1.92l-3.4-2.63A9.99 9.99 0 0 0 2 12c0 1.62.39 3.15 1.1 4.55l3.4-2.63z" />
          <path fill="#FBBC05" d="M12 6.03c1.47 0 2.8.5 3.85 1.48l2.89-2.9C16.96 2.95 14.7 2 12 2 8.12 2 4.75 4.18 3.1 7.45l3.4 2.63c.77-2.32 2.94-4.05 5.5-4.05z" />
        </svg>
      </span>
      Continue with Google
    </button>
  )
}

type PasswordProps = {
  kind: 'signin' | 'new' | 'repeat'
  value: string
  onChange: (value: string) => void
  invalid?: boolean
}

export function PasswordField({ kind, value, onChange, invalid }: PasswordProps) {
  const [visible, setVisible] = useState(false)
  const fieldId = useId()
  const confirm = kind === 'repeat'
  const placeholder = confirm ? 'Repeat password' : kind === 'new' ? 'Create a password' : 'Enter your password'
  return (
    <div className="account-password">
      <label htmlFor={fieldId}>{confirm ? 'Confirm password' : 'Password'}</label>
      <div className="password-row">
        <input
          id={fieldId}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={kind === 'signin' ? 'current-password' : 'new-password'}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'password-mismatch' : undefined}
          required
        />
        <button type="button" className="password-eye" onClick={() => setVisible(show => !show)}
          aria-label={confirm ? 'Show confirmation password' : 'Show password'} aria-pressed={visible} aria-controls={fieldId}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {visible ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 10.7A3 3 0 0013.3 13.4" />
                <path d="M9.5 4.6A11.3 11.3 0 0112 4.3c6.7 0 10.5 7.7 10.5 7.7a16.9 16.9 0 01-4 5.2" />
                <path d="M6.1 6.2A16.8 16.8 0 001.5 12s3.8 7.7 10.5 7.7a11 11 0 004.2-.8" />
              </>
            ) : (
              <>
                <path d="M1.5 12S5.3 4.3 12 4.3 22.5 12 22.5 12 18.7 19.7 12 19.7a11 11 0 01-10.5-7.7z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </div>
    </div>
  )
}

type RegistrationProps = {
  email: string
  username: string
  password: string
  confirmation: string
  setEmail: (value: string) => void
  setUsername: (value: string) => void
  setPassword: (value: string) => void
  setConfirmation: (value: string) => void
}

export function RegistrationFields(props: RegistrationProps) {
  const mismatch = props.confirmation.length > 0 && props.password !== props.confirmation
  return (
    <>
      <label>
        Email
        <input type="email" value={props.email} onChange={event => props.setEmail(event.target.value)}
          placeholder="you@example.com" autoComplete="email" required />
      </label>
      <label>
        Username
        <input value={props.username} onChange={event => props.setUsername(event.target.value)}
          placeholder="Your username" autoComplete="username" required />
      </label>
      <PasswordField kind="new" value={props.password} onChange={props.setPassword} />
      <PasswordField kind="repeat" value={props.confirmation} onChange={props.setConfirmation} invalid={mismatch} />
      {mismatch && <p id="password-mismatch" role="alert" className="bad">Passwords do not match.</p>}
    </>
  )
}
