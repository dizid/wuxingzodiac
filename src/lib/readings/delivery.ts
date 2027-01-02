// ============================================
// GIFT DELIVERY DATE (T-1276) — browser-safe
// ============================================
// A gift can be sent on a chosen date. Nothing extra is stored: the date sits in
// the Stripe session metadata, the order stays 'queued' and reading-sweeper
// starts the generator once the date is due.

/** How far ahead a gift can be booked (reading-sweeper looks this far back in Stripe) */
export const MAX_GIFT_DAYS_AHEAD = 60

/** Gifts go out from 09:00 UTC: that day in Europe, the Americas and Asia */
const DELIVERY_HOUR_UTC = 9

const DAY_MS = 24 * 60 * 60 * 1000

function isoDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10)
}

/** When a gift booked for `deliverOn` is sent (ms), or null without a usable date */
export function deliveryTime(deliverOn: string | null | undefined): number | null {
  if (!deliverOn) return null
  const time = Date.parse(`${deliverOn}T${String(DELIVERY_HOUR_UTC).padStart(2, '0')}:00:00Z`)
  return Number.isNaN(time) ? null : time
}

/** First and last date that can be booked. "Yesterday" allows for buyers behind UTC. */
export function deliveryDateRange(now: number = Date.now()): { min: string; max: string } {
  return { min: isoDay(now - DAY_MS), max: isoDay(now + MAX_GIFT_DAYS_AHEAD * DAY_MS) }
}

/** Checked when ordering. Returns an error message or null. */
export function validateDeliveryDate(deliverOn: string, now: number = Date.now()): string | null {
  const { min, max } = deliveryDateRange(now)
  return deliverOn < min || deliverOn > max
    ? `Pick a delivery date from today up to ${MAX_GIFT_DAYS_AHEAD} days ahead`
    : null
}

/** "2027-02-14" → "14 February 2027" */
export function formatDeliveryDate(deliverOn: string): string {
  return new Date(`${deliverOn}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  })
}

/** The coming 14 February if it can be booked, otherwise `today` (YYYY-MM-DD) */
export function defaultDeliveryDate(today: string): string {
  const year = Number(today.slice(0, 4))
  const valentine = today <= `${year}-02-14` ? `${year}-02-14` : `${year + 1}-02-14`
  return validateDeliveryDate(valentine, Date.parse(`${today}T00:00:00Z`)) ? today : valentine
}
