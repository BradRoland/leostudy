import 'dotenv/config'
import http from 'node:http'
import { handleStripeRequest } from './stripe-http.mjs'
import { createStripeTierService } from './stripe-tier-service.mjs'

const port = Number(process.env.STRIPE_WEBHOOK_PORT || 8788)
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || ''

if (!stripeWebhookSecret || !process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY || !(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)) {
  console.error('Missing env vars. Required: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const { handleStripeWebhook, verifySupabaseServiceAccess } = createStripeTierService()

try {
  await verifySupabaseServiceAccess()
} catch {
  console.error('Check that SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY point to the same Supabase backend used by the website.')
  process.exit(1)
}

const server = http.createServer((req, res) => handleStripeRequest(req, res, handleStripeWebhook, stripeWebhookSecret))

server.listen(port, () => {
  console.log(`Stripe webhook server listening on http://localhost:${port}`)
  console.log('POST Stripe events to /stripe/webhook')
})
