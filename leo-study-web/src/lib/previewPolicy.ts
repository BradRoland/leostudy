// Dedicated browser-only preview. The normal application does not install this transport.
// PostgREST executes GET and HEAD in read-only transactions. Never infer safety from
// a function's name: several "list" functions also expire invites or clean up rooms.
export const academyOrigin = 'https://supabase.180.academy'
const readable = new Set([
  'app_settings', 'app_state', 'banned_users', 'class_creation_requests',
  'class_departments', 'class_memberships', 'class_messages', 'class_message_reactions',
  'content_items', 'duel_player_stats', 'game_attempt_history', 'leaderboard',
  'profiles', 'user_roles', 'weekly_leaderboard',
].map(name => '/rest/v1/' + name))

export function acceptsAccountRequest(request: Request) {
  const url = new URL(request.url)
  if (url.origin !== academyOrigin || url.username || url.password || url.hash) return false
  const { method } = request
  if (method === 'GET' || method === 'HEAD') {
    if (readable.has(url.pathname)) return true
    if (url.pathname === '/auth/v1/user') return method === 'GET' && !url.search
    // Force even this STABLE roster function through a read-only transaction.
    if (url.pathname === '/rest/v1/rpc/list_class_member_departments') {
      const classId = url.searchParams.get('p_class_id')
      return url.searchParams.size === 1 && Boolean(classId && /^[a-z0-9-]+$/i.test(classId))
    }
    return false
  }
  // A real login necessarily creates an Auth session. Only its normal lifecycle
  // is available here. No account creation, identity edits, or global revocation.
  if (method !== 'POST') return false
  if (url.pathname === '/auth/v1/token') {
    return url.search === '?grant_type=password' || url.search === '?grant_type=refresh_token'
  }
  return url.pathname === '/auth/v1/logout' && url.search === '?scope=local'
}

export function accountPreviewTransport(send: typeof fetch): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init)
    if (!acceptsAccountRequest(request)) {
      return Response.json({
        code: 'READ_ONLY_PREVIEW',
        message: 'This action is unavailable in the read-only preview. Use the simulator to try it.',
      }, { status: 403 })
    }
    return send(request, { redirect: 'error', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
  }
}
