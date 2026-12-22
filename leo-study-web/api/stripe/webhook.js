import { createStripeTierService } from '../../backend/stripe-tier-service.mjs'

export const config = {
  maxDuration: 30,
  api: { bodyParser: false },
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST')
    res.status(405).send('Method not allowed')
    return
  }

  const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || ''
  if (!stripeWebhookSecret) {
    res.status(500).send('Missing STRIPE_WEBHOOK_SECRET')
    return
  }

  try {
    const body = await readRawBody(req)
    const signature = req.headers['stripe-signature']
    if (!signature) {
      res.status(400).send('Missing stripe-signature header')
      return
    }

    const { handleStripeWebhook } = createStripeTierService()
    const { status, body: payload } = await handleStripeWebhook(body, signature, stripeWebhookSecret)
    res.status(status).json(payload)
  } catch {
    console.error('stripe vercel webhook handler error')
    res.status(500).send('Webhook processing failed')
  }
}
