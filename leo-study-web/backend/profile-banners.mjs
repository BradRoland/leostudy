import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

const maxBytes = 8 * 1024 * 1024
const ownerPath = /^\/api\/profile-banners\/([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i
const formats = new Set(['jpeg', 'png', 'webp', 'gif'])

export async function prepareBanner(input, focus = 'centre') {
  const { default: sharp } = await import('sharp')
  const image = sharp(input, { animated: true, limitInputPixels: 60000000, failOn: 'error' })
  const info = await image.metadata()
  if (!formats.has(info.format) || (info.pages || 1) > 240) throw Error('Unsupported image')
  const width = Math.min(info.width, (info.pages || 1) > 1 ? 960 : 1600)
  const output = await image.autoOrient()
    .resize({ width, height: Math.max(1, Math.round(width / 4)), fit: 'cover', position: focus })
    .webp({ quality: 84, effort: 2 }).timeout({ seconds: 16 }).toBuffer()
  if (output.length > maxBytes) throw Error('Output is too large')
  return output
}

// Only the sanitized artwork is retained. It lives outside the static site
// and outside both the message database and Supabase.
export function bannerHandler(directory, supabase) {
  const saving = new Set()
  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const owner = ownerPath.exec(url.pathname)?.[1].toLowerCase()
    const fail = (status, error) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error }))
    }
    const empty = () => { res.writeHead(204); res.end() }
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (!owner) return fail(404, 'Profile not found.')
    if (!['GET', 'PUT', 'DELETE'].includes(req.method)) return fail(405, 'Method not allowed.')
    if (!directory) return fail(503, 'Banner storage is unavailable.')
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization || '')?.[1]
    if (!token) return fail(401, 'Sign in to view banners.')
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data.user) return fail(401, 'Please sign in again.')
    if (req.method !== 'GET' && owner !== data.user.id) return fail(403, 'Choose your own profile.')
    const file = join(directory, owner + '.webp')
    if (req.method !== 'DELETE') {
      const profile = await supabase.from('profiles').select('supporter_tier').eq('user_id', owner).maybeSingle()
      if (profile.error) return fail(503, 'Could not verify this profile.')
      if (profile.data?.supporter_tier !== 'tier10') {
        return req.method === 'GET' ? empty() : fail(403, 'A Pro Supporter plan is required.')
      }
    }
    if (req.method === 'GET') {
      let bytes
      try { bytes = await readFile(file) } catch (err) {
        if (err.code === 'ENOENT') return empty()
        throw err
      }
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': bytes.length })
      return res.end(bytes)
    }
    if (saving.has(owner) || saving.size >= 2) return fail(429, 'Another upload is in progress. Try again shortly.')
    saving.add(owner)
    try {
      if (req.method === 'DELETE') {
        await unlink(file).catch(err => { if (err.code !== 'ENOENT') throw err })
        return empty()
      }
      if (!/^image\/(gif|png|jpeg|webp)$/i.test(req.headers['content-type'] || '')) return fail(415, 'Choose a JPG, PNG, WebP or GIF.')
      const size = Number(req.headers['content-length'])
      if (!Number.isSafeInteger(size) || size <= 0 || size > maxBytes) return fail(413, 'Choose a file up to 8 MB.')
      const chunks = []
      let received = 0
      for await (const chunk of req) {
        received += chunk.length
        if (received > maxBytes) return fail(413, 'Choose a file up to 8 MB.')
        chunks.push(chunk)
      }
      const focus = url.searchParams.get('focus')
      let bytes
      try {
        bytes = await prepareBanner(Buffer.concat(chunks), ['north','south','west','east'].includes(focus) ? focus : 'centre')
      } catch {
        return fail(422, 'Could not process that image. Try a smaller photo or shorter GIF.')
      }
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const temp = file + '.' + randomUUID()
      try {
        await writeFile(temp, bytes, { flag: 'wx', mode: 0o600 })
        await rename(temp, file)
      } finally {
        await unlink(temp).catch(() => {})
      }
      return empty()
    } finally {
      saving.delete(owner)
    }
  }
}
