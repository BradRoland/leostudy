import assert from 'node:assert/strict'
import test from 'node:test'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { createStripeTierService, createTierResolver } from './stripe-tier-service.mjs'
import { handleStripeRequest } from './stripe-http.mjs'

test('resolves tier from Payment Link id before fetching line items', async () => {
  const resolver = createTierResolver({
    paymentLinkToTier: new Map([['plink_tier5', 'tier5']]),
    retrieveSession: async () => {
      throw new Error('line items should not be fetched when payment link maps directly')
    },
  })

  const tier = await resolver.resolveTierFromSession({
    id: 'cs_test_123',
    payment_link: 'plink_tier5',
  })

  assert.equal(tier, 'tier5')
})

test('resolves tier from expanded checkout line item price id', async () => {
  const resolver = createTierResolver({
    priceToTier: new Map([['price_tier10', 'tier10']]),
    retrieveSession: async () => ({
      line_items: {
        data: [
          {
            price: { id: 'price_tier10', unit_amount: 1000 },
            amount_subtotal: 1000,
          },
        ],
      },
    }),
  })

  const tier = await resolver.resolveTierFromSession({
    id: 'cs_test_456',
  })

  assert.equal(tier, 'tier10')
})

test('a restricted key can use a single known Price when Payment Link lookup is unavailable', async () => {
  const item = { price: 'price_two' }
  const lineItems = { data: [item] }
  const resolver = createTierResolver({
    urlToTier: new Map([['https://buy.stripe.com/sample', 'tier2']]),
    priceToTier: new Map([['price_two', 'tier2']]),
    retrievePaymentLink: async () => { throw new Error('not available') },
    retrieveSession: async () => ({ line_items: lineItems }),
  })
  const session = { id: 'cs_synthetic', payment_link: 'plink_synthetic' }
  assert.equal(await resolver.resolveTierFromSession(session), 'tier2')
  lineItems.has_more = true
  assert.equal(await resolver.resolveTierFromSession(session), null)
  lineItems.has_more = false
  lineItems.data.push({ price: 'price_another' })
  assert.equal(await resolver.resolveTierFromSession(session), null)
})

const userId = 'ce3d69ec-7181-4eb5-96f6-fdc88ab75c87'

test('deployment verifies all three active Payment Link URLs using a read-only product listing', async () => {
  const data = [2, 5, 10].map(n => ({ id: 'plink_' + n, url: 'https://buy.stripe.com/' + n, livemode: true }))
  const { verifySupportLinks } = createStripeTierService({
    env: {
      STRIPE_SECRET_KEY: 'rk_live_fixture',
      VITE_STRIPE_LINK_TIER2: data[0].url,
      VITE_STRIPE_LINK_TIER5: data[1].url,
      VITE_STRIPE_LINK_TIER10: data[2].url,
    },
    stripe: { paymentLinks: { list: async options => {
      assert.equal(options.active, true)
      return { data }
    } } },
    supabase: {},
  })
  assert.equal(await verifySupportLinks(), 'ready')
  data.pop()
  assert.equal(await verifySupportLinks(), 'unverified')
})
const billingEmail = 'sample@example.invalid'
const completed = 'checkout.session.completed'
const asyncPaid = 'checkout.session.async_payment_succeeded'
const secret = 'synthetic-signing-fixture'
const webhooks = new Stripe('synthetic-test-only').webhooks

function fixture({ env = {}, users = [], link, initial = 'free' } = {}) {
  const requests = []
  const state = { tier: initial, writes: 0, error: false, blocked: false }
  // Exercise real PostgREST serialization without a socket, database or credentials.
  const supabase = createClient('https://unit.invalid', 'synthetic-test-only', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      async fetch(input, { method, body }) {
        const { pathname, searchParams } = new URL(input)
        requests.push({ method, pathname })
        if (pathname === '/auth/v1/admin/users') return Response.json({ users })
        assert.equal(pathname, '/rest/v1/profiles')
        assert.equal(searchParams.get('user_id'), 'eq.' + userId)
        assert.equal(searchParams.get('select'), 'supporter_tier')
        if (state.error) return Response.json({ message: billingEmail }, { status: 403 })
        if (method === 'PATCH') {
          const update = JSON.parse(body)
          assert.deepEqual(Object.keys(update), ['supporter_tier'])
          const allowed = searchParams.get('supporter_tier').match(/^in\.\((.+)\)$/)[1].split(',')
          if (state.blocked || !allowed.includes(state.tier)) return Response.json([])
          state.tier = update.supporter_tier
          state.writes++
        } else {
          assert.equal(method, 'GET')
        }
        return Response.json(state.tier ? [{ supporter_tier: state.tier }] : [])
      },
    },
  })
  const { handleStripeWebhook } = createStripeTierService({
    env: {
      STRIPE_PAYMENT_LINK_ID_TIER2: 'plink_two',
      STRIPE_PAYMENT_LINK_ID_TIER5: 'plink_five',
      STRIPE_PAYMENT_LINK_ID_TIER10: 'plink_ten',
      ...env,
    },
    stripe: { webhooks, paymentLinks: { retrieve: async () => link } },
    supabase,
  })

  function deliver(overrides = {}, type = completed, valid = true) {
    const session = {
      id: 'cs_synthetic', object: 'checkout.session', mode: 'payment', livemode: false,
      amount_total: 500, payment_status: 'paid', status: 'complete', payment_link: 'plink_five',
      client_reference_id: userId, customer_details: { email: billingEmail }, created: 1700000000,
      ...overrides,
    }
    const payload = JSON.stringify({ type, livemode: session.livemode, data: { object: session } })
    const signature = webhooks.generateTestHeaderString({ payload, secret })
    return handleStripeWebhook(Buffer.from(valid ? payload : payload + ' '), signature, secret)
  }

  return { deliver, requests, state }
}

test('checks the signature over the raw bytes and ignores failed, nonpayment and wrong-mode events', async () => {
  const { deliver, requests } = fixture()
  assert.deepEqual(await deliver({}, completed, false), { status: 400, body: { received: false } })
  for (const changes of [
    { payment_status: 'unpaid' }, { payment_status: 'no_payment_required' }, { payment_status: null },
    { amount_total: 0 }, { mode: 'setup' }, { mode: 'subscription' }, { livemode: true }, { status: 'expired' },
  ]) {
    assert.equal((await deliver(changes)).status, 200)
  }
  assert.equal((await deliver({}, 'checkout.session.async_payment_failed')).status, 200)
  assert.equal((await deliver({}, 'payment_intent.succeeded')).status, 200)
  assert.deepEqual(requests, [])
})

test('waits for payment, grants the referenced account once, and cannot downgrade on replay', async () => {
  const { state, deliver, requests } = fixture()
  await deliver({ payment_status: 'unpaid' })
  assert.equal(state.tier, 'free')
  assert.equal((await deliver({}, asyncPaid)).status, 200)
  assert.equal(state.tier, 'tier5')
  assert.equal((await deliver()).status, 200)
  assert.equal(state.writes, 1)
  const results = await Promise.all([
    deliver({ payment_link: 'plink_ten', amount_total: 1000 }),
    deliver({ payment_link: 'plink_two', amount_total: 200 }),
    deliver({}, asyncPaid),
  ])
  assert.ok(results.every(({ status }) => status === 200))
  assert.equal(state.tier, 'tier10')
  assert.equal(state.writes, 2)
  assert.ok(requests.every(req => req.pathname === '/rest/v1/profiles'))
})

test('matches a configured public URL only to its Stripe-retrieved Payment Link', async t => {
  t.mock.method(console, 'warn', () => {})
  const env = { VITE_STRIPE_LINK_TIER2: 'https://buy.stripe.com/support?locale=en#checkout' }
  const link = { id: 'plink_other', url: 'https://buy.stripe.com/support?locale=auto' }
  const { deliver, state } = fixture({ env, link })
  const session = { payment_link: link.id, amount_total: 200 }
  assert.equal((await deliver(session)).status, 200)
  assert.equal(state.tier, 'tier2')

  for (const mismatch of [{ id: 'plink_wrong' }, { url: link.url.replace('support', 'elsewhere') }]) {
    const other = fixture({ env, link: { ...link, ...mismatch } })
    assert.equal((await other.deliver(session)).status, 500)
    assert.equal(other.state.writes, 0)
  }
})

test('amounts, labels, generic metadata and ambiguous mappings never grant a tier', async t => {
  t.mock.method(console, 'warn', () => {})
  const price = { id: 'price_other', unit_amount: 1000 }
  const item = { price, description: '$10 supporter' }
  const resolver = createTierResolver({
    priceToTier: new Map([['price_valid', 'tier10']]),
    retrieveSession: async () => ({ line_items: { data: [item] } }),
  })
  assert.equal(await resolver.resolveTierFromSession({ metadata: { tier: 'tier10' }, amount_total: 1000 }), null)
  const { deliver, state } = fixture({ env: { STRIPE_PAYMENT_LINK_ID_TIER10: 'plink_five' } })
  assert.equal((await deliver()).status, 500)
  assert.equal(state.writes, 0)
})

test('legacy email lookup requires a preexisting confirmed account and never overrides an explicit ID', async t => {
  t.mock.method(console, 'warn', () => {})
  const account = { id: userId, email: billingEmail.toUpperCase(), email_confirmed_at: '2023-01-01', created_at: '2022-12-01' }
  const { deliver, state } = fixture({ users: [account] })
  assert.equal((await deliver({ client_reference_id: null })).status, 200)
  assert.equal(state.tier, 'tier5')
  for (const changes of [{ email_confirmed_at: null }, { email_confirmed_at: '2025-01-01' }, { email: 'someone@example.invalid' }]) {
    const other = fixture({ users: [{ ...account, ...changes }] })
    assert.equal((await other.deliver({ client_reference_id: null })).status, 500)
    assert.equal(other.state.writes, 0)
  }
  const invalid = fixture({ users: [account] })
  assert.equal((await invalid.deliver({ client_reference_id: 'bad-id' })).status, 500)
  assert.deepEqual(invalid.requests, [])
})

test('missing, denied and failed writes request retry without exposing billing or account data', async t => {
  const log = t.mock.method(console, 'warn', () => {})
  const { deliver, state } = fixture({ initial: null })
  assert.equal((await deliver()).status, 500)
  state.tier = 'free'
  state.blocked = true
  assert.equal((await deliver()).status, 500)
  state.blocked = false
  state.error = true
  assert.deepEqual(await deliver(), { status: 500, body: { received: false } })
  assert.equal(state.writes, 0)
  const output = JSON.stringify(log.mock.calls.map(call => call.arguments))
  for (const sensitive of [billingEmail, userId, 'cs_synthetic']) assert.equal(output.includes(sensitive), false)
  state.error = false
  assert.deepEqual(await deliver(), { status: 200, body: { received: true } })
  assert.equal(state.writes, 1)
})

test('standalone endpoint preserves raw bytes and service responses and has no unsigned grant route', async () => {
  async function request(url, status, signature = 'signature', chunks = [Buffer.from('{ '), Buffer.from('}')]) {
    const req = Object.assign(chunks, { method: 'POST', url, headers: { 'stripe-signature': signature } })
    const res = {
      writeHead(code) { this.status = code },
      end(body) { this.body = body },
    }
    let calls = 0
    await handleStripeRequest(req, res, async (raw, header, signingSecret) => {
      calls++
      assert.equal(raw.toString(), '{ }')
      assert.equal(header, 'signature')
      assert.equal(signingSecret, secret)
      return { status, body: { received: status === 200 } }
    }, secret)
    return { status: res.status, body: res.body, calls }
  }

  for (const status of [200, 400, 500]) {
    const response = await request('/stripe/webhook', status)
    assert.equal(response.calls, 1)
    assert.equal(response.status, status)
    assert.deepEqual(JSON.parse(response.body), { received: status === 200 })
  }
  const noHeader = await request('/stripe/webhook', 200, '')
  assert.equal(noHeader.status, 400)
  assert.equal(noHeader.calls, 0)
  const oversized = await request('/stripe/webhook', 200, 'signature', [Buffer.alloc(1024 * 1024 + 1)])
  assert.equal(oversized.status, 413)
  assert.equal(oversized.calls, 0)
  const retired = await request('/stripe/test/apply', 200)
  assert.equal(retired.status, 404)
  assert.equal(retired.calls, 0)
})
