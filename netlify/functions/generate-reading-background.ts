import type { Context } from "@netlify/functions"
import Stripe from 'stripe'
import { fromStripeMetadata, READING_PRODUCT } from '../../src/lib/readings/types'
import { generateReading } from '../../src/lib/readings/server/engine'
import { sendReadingEmail, sendGiftBookedEmail, sendOwnerAlert } from '../../src/lib/readings/server/email'
import {
  bookGiftOrder,
  claimReadingOrder,
  markReadingDelivered,
  markReadingFailed,
  isCheckoutSessionId,
  MAX_READING_ATTEMPTS,
} from '../../src/lib/readings/server/orders'
import { deliveryTime } from '../../src/lib/readings/delivery'
import { signReadingTrigger, TRIGGER_SIGNATURE_HEADER, verifyReadingTrigger } from '../../src/lib/readings/server/trigger'

// Pause between attempts (transient API/network trouble usually clears quickly)
const RETRY_DELAY_MS = 30_000
// Pause before retrying the 'delivered' status write after the email went out
const SAVE_RETRY_DELAY_MS = 5_000

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Background function (15-min limit, responds 202 immediately).
 * Generates a personalized reading for a paid Stripe Checkout session and
 * emails the PDF to the buyer. Nothing is stored: inputs come from Stripe
 * metadata, the PDF only exists in memory until it's sent.
 *
 * Triggered by stripe-webhook.ts and reading-sweeper.ts with { sessionId }. The
 * URL is public, so a call without their signature (server/trigger.ts) is refused
 * before anything else happens. Payment and reading details are then re-read from
 * Stripe, and the order row is claimed atomically (paid, not delivered, not
 * running, under the attempt cap) — Claude spend is bounded per paid order.
 *
 * Retries happen inside this invocation (Netlify does not reliably retry
 * background functions): up to MAX_READING_ATTEMPTS, 30s apart, each one a
 * fresh atomic claim. After the last failure the owner gets an alert.
 * A run that stops early (Stripe/Neon error, or Netlify killing it) leaves the
 * order queued/generating/failed; reading-sweeper.ts calls this function again.
 * Manual retry after fixing a problem: run the two lines from the "Reading delivery
 * failed" alert email (an UPDATE that resets the order, and a signed curl call).
 */
export default async (req: Request, _context: Context) => {
  if (req.method !== 'POST') return

  const body: unknown = await req.json().catch(() => null)
  const sessionId = body && typeof body === 'object' ? (body as Record<string, unknown>).sessionId : null
  if (!isCheckoutSessionId(sessionId)) {
    console.error('generate-reading: invalid session id')
    return
  }
  if (!verifyReadingTrigger(sessionId, req.headers.get(TRIGGER_SIGNATURE_HEADER))) {
    console.error('generate-reading: refused a call without a valid signature')
    return
  }

  // Stripe is the source of truth for payment and the reading inputs.
  // If Stripe can't be reached the order stays 'queued' and reading-sweeper retries it.
  let session: Stripe.Checkout.Session
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
    // The charge shows whether a gift booked for later was refunded in the meantime
    session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge'] })
  } catch (error) {
    console.error(`generate-reading: could not load session ${sessionId} from Stripe:`, errorMessage(error))
    return
  }
  if (session.payment_status !== 'paid' || session.metadata?.product !== READING_PRODUCT) {
    console.error(`generate-reading: session ${sessionId} is not a paid reading`)
    return
  }

  const input = fromStripeMetadata(session.metadata)
  if (!input) {
    // Validated at checkout, so this means tampered or corrupt metadata
    console.error(`generate-reading: invalid reading metadata for ${sessionId}`)
    await sendOwnerAlert('Invalid reading metadata', `Paid session ${sessionId} has invalid reading details in Stripe metadata.`)
    return
  }

  const to = session.customer_details?.email || input.email

  // Gift with a delivery date (T-1276). Before that date: store the booking, tell the
  // buyer once and stop. The order stays 'queued'; reading-sweeper calls again when it is due.
  if (input.deliverOn) {
    const isDue = Date.now() >= (deliveryTime(input.deliverOn) ?? 0)
    if (isDue && isRefunded(session)) {
      console.log(`generate-reading: ${sessionId} was refunded, the gift is not sent`)
      return
    }
    let firstBooking: boolean
    try {
      firstBooking = await bookGiftOrder({
        sessionId,
        paymentIntent: paymentIntentId(session),
        email: to,
        signSlug: session.metadata.sign_slug ?? '',
        amountCents: session.amount_total ?? 0,
        currency: session.currency || 'usd',
      })
    } catch (error) {
      // Database trouble: reading-sweeper starts the gift on its date, with or without a row
      console.error(`generate-reading: could not book gift ${sessionId}:`, errorMessage(error))
      return
    }
    if (!isDue) {
      if (firstBooking) await sendGiftBookedEmail(to, input)
      return
    }
  }

  // Each loop iteration is one attempt: an atomic claim skips delivered,
  // running and exhausted orders, so concurrent invocations can't double up.
  for (;;) {
    let claim: Awaited<ReturnType<typeof claimReadingOrder>>
    try {
      claim = await claimReadingOrder(sessionId)
    } catch (error) {
      // Database trouble: the order keeps its state and reading-sweeper retries it
      console.error(`generate-reading: could not claim ${sessionId}:`, errorMessage(error))
      return
    }
    if (!claim) return

    let emailed = false
    try {
      const reading = await generateReading(input)
      await sendReadingEmail(to, reading.context, reading.pdf)
      emailed = true
      await markReadingDelivered(sessionId)
      return
    } catch (error) {
      const message = errorMessage(error)

      if (emailed) {
        // The buyer already has their reading; only saving 'delivered' failed.
        // Never generate or send a second one from this run.
        await saveDeliveredOrAlert(sessionId, to, message)
        return
      }

      console.error(`generate-reading: attempt ${claim.attempt} failed for ${sessionId}:`, message)
      try {
        await markReadingFailed(sessionId, message)
      } catch (saveError) {
        console.error(`generate-reading: could not save the failure for ${sessionId}:`, errorMessage(saveError))
      }

      if (claim.attempt < MAX_READING_ATTEMPTS) {
        await sleep(RETRY_DELAY_MS)
        continue
      }

      await sendOwnerAlert(
        'Reading delivery failed',
        [
          `A paid reading could not be delivered after ${claim.attempt} attempts.`,
          `Session: ${sessionId}`,
          `Customer email: ${to}`,
          `Last error: ${message}`,
          '',
          'To retry after fixing the cause, reset the order and trigger the generator:',
          `UPDATE report_orders SET reading_attempts = 0, reading_status = 'failed' WHERE stripe_session_id = '${sessionId}';`,
          `curl -X POST https://wuxingzodiac.me/.netlify/functions/generate-reading-background -H 'Content-Type: application/json' -H '${TRIGGER_SIGNATURE_HEADER}: ${signReadingTrigger(sessionId)}' -d '{"sessionId":"${sessionId}"}'`,
        ].join('\n'),
      )
      return
    }
  }
}

function paymentIntentId(session: Stripe.Checkout.Session): string | null {
  const intent = session.payment_intent
  return typeof intent === 'string' ? intent : intent?.id ?? null
}

function isRefunded(session: Stripe.Checkout.Session): boolean {
  const intent = session.payment_intent
  if (!intent || typeof intent === 'string') return false
  const charge = intent.latest_charge
  return Boolean(charge && typeof charge !== 'string' && charge.refunded)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error'
}

/**
 * The reading email went out but the 'delivered' status didn't save. Try once
 * more; if that fails too, tell the owner so the order can be closed by hand
 * (otherwise reading-sweeper would see a stuck order and send a second reading).
 */
async function saveDeliveredOrAlert(sessionId: string, to: string, firstError: string) {
  console.error(`generate-reading: reading sent to buyer but status not saved for ${sessionId}:`, firstError)
  await sleep(SAVE_RETRY_DELAY_MS)
  try {
    await markReadingDelivered(sessionId)
  } catch (error) {
    await sendOwnerAlert(
      'Reading sent, but not marked delivered',
      [
        `The reading email for ${sessionId} was sent to ${to}, but the order could not be marked delivered.`,
        `Error: ${errorMessage(error)}`,
        '',
        'Mark it delivered so it is not generated and sent a second time:',
        `UPDATE report_orders SET reading_status = 'delivered', delivered_at = NOW(), reading_updated_at = NOW() WHERE stripe_session_id = '${sessionId}';`,
      ].join('\n'),
    )
  }
}
