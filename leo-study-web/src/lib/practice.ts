import { createClient } from '@supabase/supabase-js'
import { academyOrigin, accountPreviewTransport } from './previewPolicy'

// A temporary browser-only Auth client. Neither the password nor a real session
// goes to the simulator. A display name is cosmetic, never an authorization grant.
export async function practiceTicket(email: string, password: string) {
  const publicKey = import.meta.env.VITE_PRACTICE_PUBLIC_KEY
  if (window.location.hostname !== '127.0.0.1' || !publicKey?.startsWith('sb_publishable_')) {
    throw new Error('Open the local practice launcher to sign in.')
  }
  const client = createClient(academyOrigin, publicKey, {
    auth: { storageKey: 'practice-verification', autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: accountPreviewTransport(window.fetch.bind(window)) },
  })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.user) throw new Error(error?.message || 'Could not verify your account.')
  let name = ''
  try {
    const result = await client.from('profiles').select('username').eq('user_id', data.user.id).maybeSingle()
    if (result.error) throw new Error('Could not read your display name. Please try again.')
    name = result.data?.username?.trim() || 'Player'
  } finally {
    await client.auth.signOut({ scope: 'local' })
  }
  const response = await fetch('/api/practice/start', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }), redirect: 'error',
  })
  if (!response.ok) throw new Error('Could not start a local session. Restart the practice launcher.')
  const { ticket } = await response.json()
  return { email: 'player@example.invalid', password: ticket }
}
