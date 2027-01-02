import type { Config, Context } from "@netlify/functions"
import Stripe from 'stripe'
import { neon } from '@neondatabase/serverless'
import { READING_PRODUCT } from '../../src/lib/readings/types'
import { sendOwnerAlert } from '../../src/lib/readings/server/email'
import { MAX_READING_ATTEMPTS } from '../../src/lib/readings/server/orders'
import { startReadingGenerator } from '../../src/lib/readings/server/trigger'
import { deliveryTime, MAX_GIFT_DAYS_AHEAD } from '../../src/lib/readings/delivery'

/**
 * Scheduled every 15 minutes. Makes sure no paid reading is silently stuck:
 * - a paid reading that is still queued/generating/failed 20+ minutes after its
 *   last change (Netlify killed the run, Stripe/Neon hiccup) is handed to the
 *   background generator again; its atomic claim and attempt cap keep this safe.
 * - the owner gets one alert when a paid reading has no order row after 30
 *   minutes (webhook not arriving) or is still not delivered after 60 minutes.
 *
 * A gift booked for a later date (T-1276) counts from its delivery time, not
 * from payment: this job is what sends it. When it is missed for over a day (this
 * job or a service was down), an hourly check still sends it.
 *
 * Stripe is asked first, so the Neon database is only woken when a reading was
 * paid or due in the last 24 hours, plus once an hour while a booked gift's date
 * is less than GIFT_CATCH_UP_DAYS ago.
 */

/** How far back to look for paid readings */
const LOOKBACK_HOURS = 24
/** A booked gift that was missed is still sent up to this long after its date */
const GIFT_CATCH_UP_DAYS = 14
/** Retry an unfinished order once it has been untouched this long (the generator treats 'generating' as dead after 16) */
const RETRY_AFTER_MINUTES = 20
/** Alert windows are one schedule interval wide, so each order is reported once */
const SCHEDULE_MINUTES = 15
const NO_ORDER_ROW_ALERT_MINUTES = 30
const NOT_DELIVERED_ALERT_MINUTES = 60

const PRODUCTION_URL = 'https://wuxingzodiac.me'

interface OrderRow {
  stripe_session_id: string
  reading_status: string | null
  reading_attempts: number
  reading_updated_at: string | Date | null
}

function minutesSince(time: number, now: number): number {
  return (now - time) / 60_000
}

/** True when `age` falls inside the one schedule interval that starts at `startMinutes` */
function inAlertWindow(ageMinutes: number, startMinutes: number): boolean {
  return ageMinutes >= startMinutes && ageMinutes < startMinutes + SCHEDULE_MINUTES
}

/** When this reading should go out: at payment, or later for a booked gift */
function dueTime(session: Stripe.Checkout.Session): number {
  return Math.max(session.created * 1000, deliveryTime(session.metadata?.deliver_on) ?? 0)
}

/**
 * Paid reading checkouts that were paid or due in the last LOOKBACK_HOURS, and once an hour
 * also the booked gifts due before that. Looks back far enough to find a gift booked the
 * maximum time ahead (the Stripe account is shared with other apps).
 */
async function activePaidReadings(stripe: Stripe, now: number): Promise<Stripe.Checkout.Session[]> {
  const sessions: Stripe.Checkout.Session[] = []
  const since = Math.floor(now / 1000) - (MAX_GIFT_DAYS_AHEAD + GIFT_CATCH_UP_DAYS + 1) * 24 * 3600
  const isCatchUpRun = new Date(now).getUTCMinutes() < SCHEDULE_MINUTES
  for await (const session of stripe.checkout.sessions.list({ created: { gte: since }, status: 'complete', limit: 100 })) {
    if (session.payment_status !== 'paid' || session.metadata?.product !== READING_PRODUCT) continue
    const paidRecently = minutesSince(session.created * 1000, now) < LOOKBACK_HOURS * 60
    const dueHours = isCatchUpRun && session.metadata.deliver_on ? GIFT_CATCH_UP_DAYS * 24 : LOOKBACK_HOURS
    const dueRecently = dueTime(session) <= now && minutesSince(dueTime(session), now) < dueHours * 60
    if (paidRecently || dueRecently) {
      sessions.push(session)
    }
  }
  return sessions
}

/** Hand an order to the background generator. Never throws: the next sweep tries again. */
async function startGenerator(siteUrl: string, sessionId: string): Promise<void> {
  try {
    const res = await startReadingGenerator(siteUrl, sessionId)
    if (!res.ok) console.error(`reading-sweeper: generator returned ${res.status} for ${sessionId}`)
  } catch (error) {
    console.error(`reading-sweeper: could not reach the generator for ${sessionId}:`, error instanceof Error ? error.message : error)
  }
}

export default async (_req: Request, context: Context) => {
  const now = Date.now()
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
  const paid = await activePaidReadings(stripe, now)
  if (!paid.length) return new Response(null, { status: 204 })

  const sql = neon(process.env.DATABASE_URL!)
  const rows = (await sql`
    SELECT stripe_session_id, reading_status, reading_attempts, reading_updated_at
    FROM report_orders
    WHERE stripe_session_id = ANY(${paid.map((s) => s.id)})
  `) as OrderRow[]
  const rowsById = new Map(rows.map((row) => [row.stripe_session_id, row]))
  const siteUrl = context?.site?.url || PRODUCTION_URL

  for (const session of paid) {
    const ageMinutes = minutesSince(session.created * 1000, now)
    const row = rowsById.get(session.id)
    const dueAt = dueTime(session)

    if (!row) {
      if (inAlertWindow(ageMinutes, NO_ORDER_ROW_ALERT_MINUTES)) {
        await sendOwnerAlert(
          'Paid reading has no order',
          [
            `Checkout ${session.id} was paid ${Math.round(ageMinutes)} minutes ago, but the webhook never recorded it.`,
            'Check the Stripe webhook endpoint for wuxingzodiac.me (failing or disabled?).',
            `Customer email: ${session.customer_details?.email ?? session.metadata?.email ?? 'unknown'}`,
          ].join('\n'),
        )
      }
      // The generator stores a gift's missing order row itself, so its date is still kept
      if (session.metadata?.deliver_on && dueAt <= now && ageMinutes >= NO_ORDER_ROW_ALERT_MINUTES) {
        await startGenerator(siteUrl, session.id)
      }
      continue
    }

    // A gift booked for later just waits until its date
    if (row.reading_status === 'delivered' || dueAt > now) continue
    const lateMinutes = minutesSince(dueAt, now)
    // Nothing has tried a booked gift yet on its date: start it without the retry pause
    const giftDue = Boolean(session.metadata?.deliver_on) && Number(row.reading_attempts) === 0 && row.reading_status === 'queued'

    const lastChange = row.reading_updated_at ? new Date(row.reading_updated_at).getTime() : session.created * 1000
    const canRetry =
      Number(row.reading_attempts) < MAX_READING_ATTEMPTS &&
      (giftDue || minutesSince(lastChange, now) >= RETRY_AFTER_MINUTES)

    if (canRetry) await startGenerator(siteUrl, session.id)

    if (inAlertWindow(lateMinutes, NOT_DELIVERED_ALERT_MINUTES)) {
      await sendOwnerAlert(
        'Paid reading not delivered after 1 hour',
        [
          `Checkout ${session.id} was due ${Math.round(lateMinutes)} minutes ago and the reading is still "${row.reading_status ?? 'unknown'}" after ${row.reading_attempts} attempt(s).`,
          canRetry ? 'The sweeper has asked the generator to try again.' : 'No automatic retries are left (or one is still running).',
          `Customer email: ${session.customer_details?.email ?? session.metadata?.email ?? 'unknown'}`,
        ].join('\n'),
      )
    }
  }

  return new Response(null, { status: 204 })
}

export const config: Config = {
  schedule: '*/15 * * * *',
}
