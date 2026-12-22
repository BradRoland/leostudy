import { useEffect, useRef, useState } from 'react'
import { readOnlyPreview, supabase } from '../lib/supabase'
import { StudioIcon } from './StudioIcon'
import './ProfileBanner.css'

const maxBytes = 8 * 1024 * 1024
const changed = 'leo-banner-changed'
const types = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

async function request(user: string, method: 'GET' | 'PUT' | 'DELETE', file?: File, focus = 'centre') {
  const session = (await supabase?.auth.getSession())?.data.session
  if (!session || readOnlyPreview) throw Error('Please sign in again.')
  const response = await fetch('/api/profile-banners/' + encodeURIComponent(user) + '?focus=' + focus, {
    method, headers: { Authorization: 'Bearer ' + session.access_token }, body: file,
    credentials: 'omit', redirect: 'error', cache: 'no-store',
  })
  if (!response.ok) {
    const reason = await response.json().catch(() => null)
    throw Error(reason?.error || 'Could not update your banner. Try again.')
  }
  if (method !== 'GET' || response.status === 204) return null
  if (!response.headers.get('content-type')?.startsWith('image/webp')) throw Error('Banner storage is unavailable.')
  return response.blob()
}

function useBanner(user: string) {
  const [saved, setSaved] = useState<{ user: string; url: string; error?: boolean }>()
  useEffect(() => {
    if (!user || readOnlyPreview) return
    let current = ''
    let generation = 0
    const load = async () => {
      const id = ++generation
      try {
        const blob = await request(user, 'GET')
        if (id !== generation) return
        URL.revokeObjectURL(current)
        current = blob ? URL.createObjectURL(blob) : ''
        setSaved({ user, url: current })
      } catch {
        if (id === generation) setSaved({ user, url: '', error: true })
      }
    }
    const reload = (event: Event) => { if ((event as CustomEvent).detail === user) void load() }
    void load()
    window.addEventListener(changed, reload)
    return () => {
      generation++
      window.removeEventListener(changed, reload)
      URL.revokeObjectURL(current)
    }
  }, [user])
  return saved?.user === user ? saved : undefined
}

function Artwork({ url, focus = 'centre' }: { url: string; focus?: string }) {
  const still = useRef<HTMLCanvasElement>(null)
  return <span className="banner-media" data-focus={focus}>
    <img src={url} alt="" onLoad={event => {
      const image = event.currentTarget
      const canvas = still.current
      if (!canvas) return
      canvas.width = Math.min(image.naturalWidth, 1440)
      canvas.height = Math.max(1, Math.min(1440, Math.round(canvas.width * image.naturalHeight / image.naturalWidth)))
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    }} />
    <canvas ref={still} />
  </span>
}

export function BannerPicture({ user }: { user: string }) {
  const saved = useBanner(user)
  return saved?.url ? <Artwork url={saved.url} /> : null
}

export function BannerEditor({ user, name, avatar, onSupport }: {
  user: string; name: string; avatar: string; onSupport: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const saved = useBanner(user)
  const [draft, setDraft] = useState<{ file: File; url: string; wide: boolean }>()
  const [focus, setFocus] = useState('centre')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url) }, [draft])

  async function choose(file: File) {
    setError('')
    setNotice('')
    setRemoving(false)
    if (!types.includes(file.type) || file.size > maxBytes) {
      setError('Choose a JPG, PNG, WebP or GIF up to 8 MB.')
      return
    }
    setBusy(true)
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.src = url
    try {
      await image.decode()
      setDraft({ file, url, wide: image.naturalWidth > 4 * image.naturalHeight })
      setFocus('centre')
    } catch {
      URL.revokeObjectURL(url)
      setError('That image could not be opened. Try another file.')
    } finally { setBusy(false) }
  }
  async function save() {
    if (busy || (!draft && !removing)) return
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await request(user, removing ? 'DELETE' : 'PUT', draft?.file, focus)
      setDraft(undefined)
      setRemoving(false)
      window.dispatchEvent(new CustomEvent(changed, { detail: user }))
      setNotice(removing ? 'Rank banner restored.' : 'Banner saved to your profile.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.')
    } finally { setBusy(false) }
  }
  const url = draft?.url || saved?.url
  const positions = draft?.wide ? [['west','Left'], ['centre','Center'], ['east','Right']] :
    [['north','Top'], ['centre','Center'], ['south','Bottom']]
  return <section className="banner-editor" aria-label="Profile banner">
    <div className="look-heading">
      <div><h3>Profile banner</h3>
        <p className="look-hint">{!user ? 'Pro Supporters can upload a photo or animated GIF.' :
          'JPG, PNG, WebP or animated GIF up to 8 MB. A wide image works best.'}</p>
      </div>
      {!user && <button type="button" className="secondary" onClick={onSupport}>View plans <StudioIcon name="arrow" /></button>}
    </div>
    {user && <>
      <div className="banner-preview">
        {url && <Artwork url={url} focus={draft ? focus : 'centre'} />}
        <img src={avatar} alt="" /><strong>{name}</strong>
      </div>
      <input type="file" ref={input} hidden accept={types.join(',')} aria-label="Choose banner image"
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void choose(file) }} />
      <div className="banner-controls">
        {draft && <div className="look-mode" role="group" aria-label="Crop position">
          {positions.map(([value,label]) => <button key={value} disabled={busy} type="button"
            aria-pressed={focus === value} onClick={() => setFocus(value)}>{label}</button>)}
        </div>}
        {removing && <span>Restore your rank banner?</span>}
        {draft || removing ? <>
          <button className="secondary" type="button" disabled={busy} onClick={() => {
            setDraft(undefined); setRemoving(false); setError('')
          }}>Cancel</button>
          <button className="primary" type="button" disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : removing ? 'Restore banner' : 'Save banner'}</button>
        </> : <>
          <button className="secondary" type="button" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Opening…' : url ? 'Change image' : 'Upload image'}</button>
          {saved?.url && <button type="button" disabled={busy} onClick={() => {setRemoving(true); setNotice('')}}>Use rank banner</button>}
        </>}
      </div>
      {(error || saved?.error) && <p className="bad" role="alert">{error || 'Could not load the saved banner.'}</p>}
      {notice && <p role="status">{notice}</p>}
    </>}
  </section>
}
