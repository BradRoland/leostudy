import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

const tiers = ['free', 'tier2', 'tier5', 'tier10']
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function objectId(value) {
  return typeof value === 'string' ? value : value?.id
}

function linkUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return url.origin + url.pathname
  } catch {
    return null
  }
}

// A repeated ID must never silently pick the highest configured tier.
function tierMap(env, prefix, normalize = value => value?.trim()) {
  const entries = new Map()
  for (const tier of tiers.slice(1)) {
    const key = normalize(env[prefix + tier.toUpperCase()])
    if (key) entries.set(key, entries.has(key) ? null : tier)
  }
  return entries
}

export function createTierResolver({
  priceToTier = new Map(),
  paymentLinkToTier = new Map(),
  urlToTier = new Map(),
  retrieveSession,
  retrievePaymentLink,
}) {
  async function resolveTierFromSession(session) {
    const linkId = objectId(session.payment_link)
    if (linkId && paymentLinkToTier.has(linkId)) return paymentLinkToTier.get(linkId)

    // Public buy.stripe.com URLs contain a token, not a plink_ ID. Only trust
    // the canonical URL returned by Stripe for this checkout's Payment Link.
    if (linkId && urlToTier.size) {
      try {
        const link = await retrievePaymentLink(linkId)
        if (link.id !== linkId) return null
        const url = linkUrl(link.url)
        if (url && urlToTier.has(url)) return urlToTier.get(url)
      } catch {
        // A restricted key may have Checkout read access only.
        if (!priceToTier.size) return null
      }
    }

    // A single known price identifies the product. Totals, descriptions and
    // generic metadata can also occur on unrelated transactions.
    if (!priceToTier.size) return null
    const { line_items: items } = await retrieveSession(session.id)
    if (items?.has_more || items?.data?.length !== 1) return null
    return priceToTier.get(objectId(items.data[0].price)) ?? null
  }

  return { resolveTierFromSession }
}

export function createStripeTierService({ env = process.env, stripe, supabase } = {}) {
  const secret = env.STRIPE_SECRET_KEY
  const live = /^(sk|rk)_live_/.test(secret)
  stripe ??= new Stripe(secret)
  supabase ??= createClient(env.SUPABASE_URL || env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const paymentLinkToTier = tierMap(env, 'STRIPE_PAYMENT_LINK_ID_')
  const urlToTier = tierMap(env, 'VITE_STRIPE_LINK_', linkUrl)
  const { resolveTierFromSession } = createTierResolver({
    priceToTier: tierMap(env, 'STRIPE_PRICE_ID_'),
    paymentLinkToTier,
    urlToTier,
    retrieveSession: id => stripe.checkout.sessions.retrieve(id, { expand: ['line_items'] }),
    retrievePaymentLink: id => stripe.paymentLinks.retrieve(id),
  })

  // Check only active public products at deployment. Do not fetch any
  // customers or checkout sessions. Never block unrelated site features.
  async function verifySupportLinks() {
    if (!live) return 'test'
    const { data } = await stripe.paymentLinks.list({ active: true, limit: 100 },
      { maxNetworkRetries: 1, timeout: 8000 })
    const found = new Set()
    for (const link of data) {
      const tier = urlToTier.get(linkUrl(link.url))
      if (!tier || !link.livemode) continue
      if (paymentLinkToTier.has(link.id) && paymentLinkToTier.get(link.id) !== tier) return 'unverified'
      found.add(tier)
    }
    return found.size === 3 ? 'ready' : 'unverified'
  }

  async function verifySupabaseServiceAccess() {
    const { error } = await supabase.from('profiles').select('user_id').limit(1)
    if (error) throw new Error('Supabase service-role access check failed')
  }

  async function resolveAccount(session) {
    // A specified account takes precedence over the payer's billing address.
    // Never redirect a failed or malformed reference to a different profile.
    if (session.client_reference_id != null && session.client_reference_id !== '') {
      return uuid.test(session.client_reference_id) ? session.client_reference_id : null
    }

    // Older links lack a reference. Guard against attributing a retried
    // payment to an account that acquired the address after checkout.
    const email = (session.customer_details?.email || session.customer_email || '').trim().toLowerCase()
    if (!email || !Number.isInteger(session.created)) return null
    for (let page = 1; ; page++) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 })
      if (error) throw error
      const users = data.users
      const user = users.find(item => item.email?.toLowerCase() === email)
      if (user) {
        const confirmed = Math.floor(Date.parse(user.email_confirmed_at) / 1000)
        return confirmed <= session.created && uuid.test(user.id) ? user.id : null
      }
      if (!users.length || !data.nextPage) return null
    }
  }

  async function upgradeProfile(userId, tier) {
    const rank = tiers.indexOf(tier)
    if (rank < 1) return false
    // The rank condition is part of the UPDATE, so concurrent deliveries
    // cannot replace a higher tier, even if they arrive out of order.
    const write = await supabase.from('profiles')
      .update({ supporter_tier: tier })
      .eq('user_id', userId)
      .in('supporter_tier', tiers.slice(0, rank))
      .select('supporter_tier')
    if (write.error) throw write.error
    if (write.data?.length === 1 && write.data[0].supporter_tier === tier) return true

    // Zero affected rows could be a duplicate, a missing profile, or a denied
    // update. Only acknowledge a duplicate once the stored tier is confirmed.
    const current = await supabase.from('profiles')
      .select('supporter_tier')
      .eq('user_id', userId)
      .maybeSingle()
    if (current.error) throw current.error
    return tiers.indexOf(current.data?.supporter_tier) >= rank
  }

  async function handleStripeWebhook(rawBody, signature, signingSecret) {
    if (!signingSecret) return { status: 500, body: { received: false } }
    let event
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, signingSecret)
    } catch {
      return { status: 400, body: { received: false } }
    }

    const received = { status: 200, body: { received: true } }
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      return received
    }
    const session = event.data?.object
    if (event.livemode !== live || session?.livemode !== live || session.mode !== 'payment' ||
        session.object !== 'checkout.session' || session.status !== 'complete' ||
        session.payment_status !== 'paid' || !Number.isSafeInteger(session.amount_total) || session.amount_total <= 0) {
      return received
    }

    // Stripe should retry a paid checkout until the grant is confirmed. Keep
    // errors opaque here: SDK errors can contain account or payment details.
    let stage = 'tier'
    try {
      const tier = await resolveTierFromSession(session)
      if (tier) {
        stage = 'account'
        const userId = await resolveAccount(session)
        if (userId) {
          stage = 'profile'
          if (await upgradeProfile(userId, tier)) return received
        }
      }
    } catch {
      // Same retry policy for a failed lookup and an unconfirmed write.
    }
    console.warn('Stripe fulfillment unconfirmed at ' + stage + ' step')
    return { status: 500, body: { received: false } }
  }

  return { stripe, supabase, verifySupabaseServiceAccess, verifySupportLinks, handleStripeWebhook }
}
