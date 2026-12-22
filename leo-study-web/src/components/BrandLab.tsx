import { useEffect, useState } from 'react'
import { BrandMark } from './BrandMarks'
import { brandKey, brandMarks, getBrandChoice, getBrandIcon, isMarkId, type MarkId } from './brandData'
import { StudioIcon } from './StudioIcon'
import './BrandLab.css'

function HeaderSample({ mark }: { mark: MarkId }) {
  return (
    <div className="brand-sample" aria-hidden="true">
      <div className="brand-browser">
        <span className="brand-dots" />
        <div className="brand-tab"><BrandMark mark={mark} size={16} />LEO Study<StudioIcon name="close" /></div>
      </div>
      <div className="brand-navbar">
        <span className="leo-brand">
          <BrandMark mark={mark} /><span>LEO <span>Study</span></span>
        </span>
        <div className="brand-links"><span>Home</span><span>Study</span><span>Games</span></div>
        <StudioIcon name="search" />
      </div>
    </div>
  )
}

export default function BrandLab() {
  const params = new URLSearchParams(window.location.search)
  const requested = params.get('mark')
  const back = params.get('return') === '/profile' ? '/profile' : '/signin'
  const [mark, setMark] = useState<MarkId>(() => isMarkId(requested) ? requested : getBrandChoice())
  const [light, setLight] = useState(false)
  const [error, setError] = useState(false)
  const choice = brandMarks[mark]

  useEffect(() => {
    const icon = document.createElement('link')
    icon.rel = 'icon'
    icon.type = 'image/svg+xml'
    icon.href = getBrandIcon(mark)
    document.head.append(icon)
    return () => icon.remove()
  }, [mark])

  function select(id: MarkId) {
    setMark(id)
    const url = new URL(window.location.href)
    url.searchParams.set('mark', id)
    window.history.replaceState(window.history.state, '', url)
  }

  function tryMark() {
    try {
      window.localStorage.setItem(brandKey, mark)
    } catch {
      setError(true)
      return
    }
    window.location.assign(back)
  }

  return (
    <main className="brand-lab" data-light={light}>
      <div className="brand-board">
        <div className="brand-tools">
          <a href={back}><StudioIcon name="back" />Back to LEO Study</a>
          <div role="group" aria-label="Preview background">
            <button aria-pressed={!light} onClick={() => setLight(false)}>Dark</button>
            <button aria-pressed={light} onClick={() => setLight(true)}>Light</button>
          </div>
        </div>
        <h1>Choose a logo</h1>
        <p>Select a design to preview it in the header and browser tab. Only this browser will use your choice.</p>
        <div className="brand-preview">
          <HeaderSample mark={mark} />
          <div className="brand-caption" aria-live="polite" aria-atomic="true">
            <h2><span>{mark}</span>{choice.name}</h2>
            <p>{choice.detail}</p>
          </div>
          <button type="button" className="brand-apply" onClick={tryMark}>
            Try on site <StudioIcon name="arrow" />
          </button>
          {error && <p role="alert">Your browser blocked saving. Allow site storage to try this logo.</p>}
        </div>
        <fieldset className="brand-options">
          <legend>LEO Study logo designs</legend>
          {(Object.keys(brandMarks) as MarkId[]).map(id => (
            <label key={id}>
              <input type="radio" name="brand" value={id} checked={mark === id} onChange={() => select(id)} />
              <span className="brand-card">
                <BrandMark mark={id} size={80} />
                <span className="brand-label">
                  <span>{id}</span>{brandMarks[id].name}
                  <span className="brand-check"><StudioIcon name="check" /></span>
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
    </main>
  )
}
