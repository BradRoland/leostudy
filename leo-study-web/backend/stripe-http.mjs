// Kept separate from startup so request handling can be tested without a socket.
export async function handleStripeRequest(req, res, handleStripeWebhook, stripeWebhookSecret) {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true }))
    return
  }

  if (req.method !== 'POST' || req.url !== '/stripe/webhook') {
    res.writeHead(404)
    res.end('Not found')
    return
  }

  const signature = req.headers['stripe-signature']
  if (!signature) {
    res.writeHead(400)
    res.end('Missing stripe-signature header')
    return
  }

  try {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 1024 * 1024) {
        res.writeHead(413)
        res.end('Request too large')
        return
      }
      chunks.push(chunk)
    }
    const { status, body } = await handleStripeWebhook(Buffer.concat(chunks), signature, stripeWebhookSecret)
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  } catch {
    console.error('Stripe webhook processing failed')
    res.writeHead(500)
    res.end('Webhook processing failed')
  }
}
