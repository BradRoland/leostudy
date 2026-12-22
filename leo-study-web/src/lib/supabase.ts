import { createClient } from '@supabase/supabase-js'
import { academyOrigin, accountPreviewTransport } from './previewPolicy'

export const readOnlyPreview = import.meta.env.VITE_READ_ONLY_PREVIEW === 'true'
export const practicePreview = import.meta.env.VITE_PRACTICE_PREVIEW === 'true'
export const demoOrigin = 'http://127.0.0.1:5186'
export const localDesignPreview = readOnlyPreview || import.meta.env.VITE_SUPABASE_ANON_KEY === 'local-preview'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (practicePreview && (readOnlyPreview || typeof window === 'undefined' || window.location.hostname !== '127.0.0.1' ||
    supabaseUrl !== window.location.origin || supabaseAnonKey !== 'local-preview')) {
  throw new Error('Practice requires the isolated local simulator.')
}

if (readOnlyPreview && (supabaseUrl !== academyOrigin || !supabaseAnonKey?.startsWith('sb_publishable_') ||
    typeof window === 'undefined' || window.location.hostname !== '127.0.0.1')) {
  throw new Error('Open the account preview on this computer using its local launcher.')
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

const browserStorage = (() => {
  if (typeof window === 'undefined') return undefined
  const candidates = readOnlyPreview || practicePreview ? [window.sessionStorage] : [window.localStorage, window.sessionStorage]
  for (const storage of candidates) {
    try {
      const testKey = '__leo_study_storage_test__'
      storage.setItem(testKey, '1')
      storage.removeItem(testKey)
      return storage
    } catch {
      // Try the next browser-backed storage option.
    }
  }
  return undefined
})()

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      ...(readOnlyPreview ? { global: { fetch: accountPreviewTransport(window.fetch.bind(window)) } } : {}),
      auth: {
        ...(readOnlyPreview ? { storageKey: 'leo-account-preview' } : {}),
        autoRefreshToken: !practicePreview,
        ...(practicePreview ? { storageKey: 'leo-practice' } : {}),
        persistSession: !readOnlyPreview || Boolean(browserStorage),
        detectSessionInUrl: !readOnlyPreview && !practicePreview,
        flowType: 'pkce',
        ...(browserStorage ? { storage: browserStorage } : {}),
      },
    })
  : null
