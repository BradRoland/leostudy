import { useEffect, useState } from 'react'
import { readOnlyPreview, localDesignPreview, supabase } from '../lib/supabase'
import { WhatsNew } from './WhatsNew'

async function receipt(user: string, method: 'GET' | 'POST') {
  const session = (await supabase?.auth.getSession())?.data.session
  if (!session || session.user.id !== user) throw Error('Session changed')
  const response = await fetch('/api/releases/070', {
    method, headers: { Authorization: 'Bearer ' + session.access_token },
    cache: 'no-store', credentials: 'omit', redirect: 'error',
  })
  if (!response.ok) throw Error('Release history unavailable')
  return (await response.json()).seen
}

export function ReleasePrompt({ user, manual, close, ...props }: React.ComponentProps<typeof WhatsNew> & {
  user: string; manual: boolean
}) {
  const [automatic, setAutomatic] = useState(false)
  const open = automatic || manual
  const key = 'leo:release:070:' + user

  useEffect(() => {
    if (open || !user || localDesignPreview || readOnlyPreview) return
    try { if (localStorage.getItem(key)) return } catch { /* use server */ }
    let active = true
    const timer = window.setTimeout(async () => {
      const seen = await receipt(user, 'GET').catch(() => undefined)
      if (!active || seen === undefined) return
      if (seen) {
        try { localStorage.setItem(key, '1') } catch { /* already on server */ }
      } else if (!document.querySelector('dialog[open]')) setAutomatic(true)
    }, 400)
    return () => { active = false; window.clearTimeout(timer) }
  }, [key, open, user])

  useEffect(() => {
    if (!open || !user || localDesignPreview || readOnlyPreview) return
    try { localStorage.setItem(key, '1') } catch { /* server receipt still works */ }
    void receipt(user, 'POST').catch(() => {})
  }, [open, user, key])

  if (!open) return null
  return <WhatsNew {...props} close={() => { setAutomatic(false); close() }} />
}
