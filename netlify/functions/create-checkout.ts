import type { Config, Context } from "@netlify/functions"
import Stripe from 'stripe'
import { validateReadingInput, toStripeMetadata, READING_TYPES, type ReadingType } from '../../src/lib/readings/types'
import { getSignForBirthDate } from '../../src/lib/readings/sign'
import { validateDeliveryDate, formatDeliveryDate } from '../../src/lib/readings/delivery'

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

// Same READING_LIVE env var that switches /reading from the waitlist to the order
// form (src/lib/reading-offer.ts). While it isn't "true", calling this function
// directly can't start a checkout. The old Elemental Blueprint body ({ slug })
// is refused either way: it fails validateReadingInput below.
function isReadingLive(): boolean {
  return process.env.READING_LIVE === 'true'
}

// Affiliate refs are short codes; anything else is dropped. Stripe refuses the whole
// checkout if a metadata value is over 500 characters. (The PlugAff/Promoten tracker
// script was removed Nov 11 2026; this only reads refs left in older visitors' cookies.)
const AFFILIATE_REF_PATTERN = /^[A-Za-z0-9._-]{1,64}$/

/**
 * PlugAff affiliate ref from the visitor's cookie, or '' when missing or malformed.
 * Never throws: a broken cookie value (e.g. a stray '%') used to crash checkout.
 */
function readAffiliateRef(cookieHeader: string | null): string {
  for (const part of (cookieHeader || '').split(';')) {
    const [key, ...valueParts] = part.trim().split('=')
    if (key !== 'plugaff_ref') continue
    try {
      const value = decodeURIComponent(valueParts.join('='))
      return AFFILIATE_REF_PATTERN.test(value) ? value : ''
    } catch {
      return ''
    }
  }
  return ''
}

/**
 * Where Stripe sends the buyer back to. On a deploy preview or branch deploy that is
 * the preview itself: SITE_URL has the live address in every Netlify context, so a test
 * order on a preview used to end on the live site, which doesn't know that order.
 */
function returnOrigin(req: Request, context: Context): string {
  const deployContext = context.deploy?.context
  if (deployContext && deployContext !== 'production') return new URL(req.url).origin
  return process.env.SITE_URL || 'https://wuxingzodiac.me'
}

/** The Stripe price for a reading type, or '' when that type isn't on sale here. */
export function priceIdFor(type: ReadingType): string {
  if (type === 'personal') return process.env.STRIPE_PRICE_ID || ''
  if (type === 'relationship') {
    return process.env.COMPATIBILITY_READING_LIVE === 'true' ? process.env.STRIPE_COMPATIBILITY_PRICE_ID || '' : ''
  }
  return ''
}

export default async (req: Request, context: Context) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  // "/api/create-checkout/" also reaches this function, but outside the rate limit
  if (new URL(req.url).pathname.endsWith('/')) {
    return jsonResponse({ error: 'Not found' }, 404)
  }

  if (!isReadingLive()) {
    return jsonResponse({ error: 'The personal reading is not on sale yet.' }, 410)
  }

  const plugaffRef = readAffiliateRef(req.headers.get('cookie'))

  try {
    // Body: { readingType, names[], birthDates[], email, isGift, recipientName?, giftMessage?, deliverOn?, recipientEmail? }
    const body: unknown = await req.json().catch(() => null)
    const validation = validateReadingInput(body)
    if (!validation.ok) {
      return jsonResponse({ error: validation.error }, 400)
    }

    const input = validation.input
    if (!READING_TYPES[input.type].available) {
      return jsonResponse({ error: 'This reading is not available yet' }, 400)
    }

    const dateError = input.deliverOn ? validateDeliveryDate(input.deliverOn) : null
    if (dateError) {
      return jsonResponse({ error: dateError }, 400)
    }

    // Each reading type has its own Stripe price. The Compatibility Reading
    // (T-1058) also needs its own switch, so it can't go on sale by accident.
    const priceId = priceIdFor(input.type)
    if (!priceId) {
      return jsonResponse({ error: 'This reading is not on sale yet.' }, 410)
    }

    // Sign is always computed server-side from the birth date
    const sign = getSignForBirthDate(input.birthDates[0]!)

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

    const siteUrl = returnOrigin(req, context)
    const delivery = input.deliverOn
      ? ` Your gift will be sent on ${formatDeliveryDate(input.deliverOn)} to ${input.recipientEmail ?? 'you'}.`
      : ''

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: input.email,
      metadata: {
        ...toStripeMetadata(input, sign.slug),
        plugaff_ref: plugaffRef,
        plugaff_app: 'wuxingzodiac',
      },
      // Shown above the pay button: honest about what the reading is based on
      custom_text: {
        submit: {
          message: input.type === 'relationship'
            ? `Your ${READING_TYPES[input.type].label} is based on your two birth-year signs (${sign.name} and ${getSignForBirthDate(input.birthDates[1]!).name}) and the five elements, written for you both by name, and emailed ${input.recipientEmail ? '' : 'to you '}as a PDF.${delivery}`
            : `Your ${READING_TYPES[input.type].label} is based on your birth-year sign (${sign.name}) and the five elements, written for you by name, and emailed to you as a PDF.`,
        },
      },
      success_url: `${siteUrl}/report/download?session_id={CHECKOUT_SESSION_ID}${input.type === 'relationship' ? '&reading=compatibility' : ''}${input.deliverOn ? `&deliver=${input.deliverOn}` : ''}${input.recipientEmail ? '&sent=direct' : ''}`,
      // Back to the page the reading is ordered from
      cancel_url: input.type === 'relationship' ? `${siteUrl}/reading/${input.isGift ? 'valentine' : 'compatibility'}` : `${siteUrl}/reading`,
    })

    return jsonResponse({ url: session.url }, 200)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Checkout creation error:', message)
    return jsonResponse({ error: 'Failed to create checkout session' }, 500)
  }
}

// Every valid order opens a Stripe session on an account shared with other apps, so
// one visitor can't open them without limit. Netlify only enforces rate limits while
// at most 2 functions have one (this and newsletter-subscribe.ts). Keep these literals:
// Netlify reads them at build time.
export const config: Config = {
  path: "/api/create-checkout",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
}
