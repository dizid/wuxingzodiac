import type { Context } from "@netlify/functions"
import Stripe from 'stripe'
import { neon } from '@neondatabase/serverless'
import { createHash } from 'node:crypto'
import { getProductLabel, READING_PRODUCT } from '../../src/lib/readings/types'
import { startReadingGenerator } from '../../src/lib/readings/server/trigger'

// Events that can complete a purchase. async_payment_succeeded only fires for
// delayed payment methods (e.g. SEPA debit), where "completed" arrives unpaid.
const HANDLED_EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded'])

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

// Signing secrets, tried in this order. One Stripe endpoint per URL, each with
// its own secret: STRIPE_WEBHOOK_SECRET (wuxingzodiac.me), the optional
// STRIPE_WEBHOOK_SECRET_NEW (second endpoint, e.g. the wuxing.dizid.com alias),
// and STRIPE_WEBHOOK_SECRET_DIZID (earlier name for that second secret, still accepted).
const WEBHOOK_SECRET_NAMES = [
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_WEBHOOK_SECRET_NEW',
  'STRIPE_WEBHOOK_SECRET_DIZID',
] as const

/** The configured signing secrets with their env var names (first one wins on duplicates) */
function stripeWebhookSecrets(): Array<{ name: string; secret: string }> {
  const seen = new Set<string>()
  const secrets: Array<{ name: string; secret: string }> = []
  for (const name of WEBHOOK_SECRET_NAMES) {
    const secret = process.env[name]?.trim()
    if (secret && !seen.has(secret)) {
      seen.add(secret)
      secrets.push({ name, secret })
    }
  }
  return secrets
}

function constructStripeEvent(stripe: Stripe, body: string, signature: string): Stripe.Event {
  const secrets = stripeWebhookSecrets()
  if (!secrets.length) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not set')
  }
  let lastError: unknown
  for (const { name, secret } of secrets) {
    try {
      const event = stripe.webhooks.constructEvent(body, signature, secret)
      // Only the env var's name, never the secret or the signature
      console.log(`Stripe webhook signature matched ${name}`)
      return event
    } catch (e) {
      lastError = e
    }
  }
  throw lastError
}

/**
 * Kick off the background generator for a paid reading. Safe to repeat on
 * Stripe retries: the generator atomically claims the order, so delivered
 * or running readings are never regenerated.
 * Throws if the background function can't be reached, so Stripe retries the webhook.
 */
async function triggerReading(sessionId: string, origin: string) {
  const res = await startReadingGenerator(origin, sessionId)
  if (!res.ok) {
    throw new Error(`Background generator returned ${res.status}`)
  }
}

export default async (req: Request, _context: Context) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
  const sig = req.headers.get('stripe-signature')

  if (!sig) {
    return jsonResponse({ error: 'Missing stripe-signature header' }, 400)
  }

  let event: Stripe.Event

  try {
    const body = await req.text()
    event = constructStripeEvent(stripe, body, sig)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Webhook signature verification failed:', message)
    return jsonResponse({ error: 'Webhook signature verification failed' }, 400)
  }

  // Only process checkout sessions that complete a purchase
  if (!HANDLED_EVENTS.has(event.type)) {
    return jsonResponse({ received: true }, 200)
  }

  try {
    const session = event.data.object as Stripe.Checkout.Session
    const signSlug = session.metadata?.sign_slug
    const email = session.customer_details?.email || session.metadata?.email
    const isPaid = session.payment_status === 'paid'
    const isReading = session.metadata?.product === READING_PRODUCT
    const amountCents = session.amount_total ?? 0
    const currency = session.currency || 'usd'

    // The Stripe account is shared with other apps (e.g. Foreground), so their checkouts
    // arrive here too. Every WuXing checkout sets sign_slug (create-checkout.ts); anything
    // without it isn't ours: acknowledge it. A 400 made Stripe retry it for days and can get
    // this endpoint disabled, after which WuXing buyers would pay and get nothing.
    if (!signSlug) {
      return jsonResponse({ received: true, ignored: 'not a WuXing checkout' }, 200)
    }
    if (!email) {
      console.error('Missing email in WuXing checkout session:', session.id)
      return jsonResponse({ error: 'Missing required session data' }, 400)
    }

    const sql = neon(process.env.DATABASE_URL!)

    // Unpaid (delayed payment) orders stay 'pending' until async_payment_succeeded.
    // A paid order is never downgraded, and fulfilled_at keeps the first payment time.
    // Readings start 'queued'; a Stripe retry never resets their delivery state.
    await sql`
      INSERT INTO report_orders (
        stripe_session_id,
        stripe_payment_intent,
        customer_email,
        sign_slug,
        amount_cents,
        currency,
        status,
        fulfilled_at,
        reading_status
      ) VALUES (
        ${session.id},
        ${session.payment_intent as string},
        ${email},
        ${signSlug},
        ${amountCents},
        ${currency},
        ${isPaid ? 'paid' : 'pending'},
        ${isPaid ? new Date().toISOString() : null},
        ${isReading ? 'queued' : null}
      )
      ON CONFLICT (stripe_session_id)
      DO UPDATE SET
        status = CASE WHEN report_orders.status = 'paid' THEN 'paid' ELSE EXCLUDED.status END,
        fulfilled_at = COALESCE(report_orders.fulfilled_at, EXCLUDED.fulfilled_at),
        reading_status = COALESCE(report_orders.reading_status, EXCLUDED.reading_status)
    `

    if (!isPaid) {
      return jsonResponse({ received: true }, 200)
    }

    // Personalized readings: generate + email (legacy Blueprint orders need nothing more)
    if (isReading) {
      await triggerReading(session.id, new URL(req.url).origin)
    }

    // Fire GA4 purchase event via Measurement Protocol (server-side)
    if (process.env.GA4_API_SECRET) {
      // The session id opens the buyer's order status, so Google gets a one-way hash of it
      const orderReference = createHash('sha256').update(session.id).digest('hex').slice(0, 32)
      try {
        await fetch(
          `https://www.google-analytics.com/mp/collect?measurement_id=G-5M7CY55LL8&api_secret=${process.env.GA4_API_SECRET}`,
          {
            method: 'POST',
            body: JSON.stringify({
              client_id: session.client_reference_id || orderReference,
              events: [{
                name: 'purchase',
                params: {
                  transaction_id: orderReference,
                  value: amountCents / 100,
                  currency,
                  items: [{
                    item_name: `${getProductLabel(session.metadata)} - ${signSlug}`,
                    price: amountCents / 100,
                    quantity: 1,
                  }],
                },
              }],
            }),
          }
        )
      } catch (ga4Error) {
        // Non-blocking — don't fail the webhook if GA4 is down
        console.error('GA4 Measurement Protocol error:', ga4Error)
      }
    }

    return jsonResponse({ received: true }, 200)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Webhook processing error:', message)
    return jsonResponse({ error: 'Webhook processing failed' }, 500)
  }
}

export const config = { path: "/api/stripe-webhook" }
