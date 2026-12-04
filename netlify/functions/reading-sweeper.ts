import type { Config, Context } from "@netlify/functions"
import Stripe from 'stripe'
import { neon } from '@neondatabase/serverless'
import { READING_PRODUCT } from '../../src/lib/readings/types'
import { sendOwnerAlert } from '../../src/lib/readings/server/email'
import { MAX_READING_ATTEMPTS } from '../../src/lib/readings/server/orders'

/**
 * Scheduled every 15 minutes. Makes sure no paid reading is silently stuck:
 * - a paid reading that is still queued/generating/failed 20+ minutes after its
 *   last change (Netlify killed the run, Stripe/Neon hiccup) is handed to the
 *   background generator again; its atomic claim and attempt cap keep this safe.
 * - the owner gets one alert when a paid reading has no order row after 30
 *   minutes (webhook not arriving) or is still not delivered after 60 minutes.
 *
 * Stripe is asked first, so the Neon database is only woken when there were
 * reading sales in the last 24 hours.
 */

/** How far back to look for paid readings */
const LOOKBACK_HOURS = 24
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

/** Paid personal-reading checkouts from the last LOOKBACK_HOURS (the Stripe account is shared with other apps) */
async function recentPaidReadings(stripe: Stripe, now: number): Promise<Stripe.Checkout.Session[]> {
  const sessions: Stripe.Checkout.Session[] = []
  const since = Math.floor(now / 1000) - LOOKBACK_HOURS * 3600
  for await (const session of stripe.checkout.sessions.list({ created: { gte: since }, status: 'complete', limit: 100 })) {
    if (session.payment_status === 'paid' && session.metadata?.product === READING_PRODUCT) {
      sessions.push(session)
    }
  }
  return sessions
}

export default async (_req: Request, context: Context) => {
  const now = Date.now()
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
  const paid = await recentPaidReadings(stripe, now)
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
      continue
    }

    if (row.reading_status === 'delivered') continue

    const lastChange = row.reading_updated_at ? new Date(row.reading_updated_at).getTime() : session.created * 1000
    const canRetry =
      Number(row.reading_attempts) < MAX_READING_ATTEMPTS &&
      minutesSince(lastChange, now) >= RETRY_AFTER_MINUTES

    if (canRetry) {
      try {
        const res = await fetch(`${siteUrl}/.netlify/functions/generate-reading-background`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: session.id }),
        })
        if (!res.ok) console.error(`reading-sweeper: generator returned ${res.status} for ${session.id}`)
      } catch (error) {
        console.error(`reading-sweeper: could not reach the generator for ${session.id}:`, error instanceof Error ? error.message : error)
      }
    }

    if (inAlertWindow(ageMinutes, NOT_DELIVERED_ALERT_MINUTES)) {
      await sendOwnerAlert(
        'Paid reading not delivered after 1 hour',
        [
          `Checkout ${session.id} was paid ${Math.round(ageMinutes)} minutes ago and the reading is still "${row.reading_status ?? 'unknown'}" after ${row.reading_attempts} attempt(s).`,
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
