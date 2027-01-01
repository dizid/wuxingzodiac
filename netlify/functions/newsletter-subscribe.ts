import type { Config, Context } from "@netlify/functions"
import 'dotenv/config'
// Relative import: the `@/` alias only works in Vite, not in the functions bundle
import { getAllSignSlugs } from '../../src/lib/zodiac-data'

// Launch waitlist for the personal reading (READING_WAITLIST_TAG in src/lib/reading-offer.ts)
const WAITLIST_TAG = 'reading-waitlist'

// Extra tags a signup form may ask for, on top of the visitor's sign.
// Anything else is ignored so visitors can't create arbitrary Buttondown tags.
const ALLOWED_EXTRA_TAGS = [WAITLIST_TAG]

// The sign also becomes a Buttondown tag, so only the 60 real sign slugs
// ('fire-horse', ...) are accepted; anything else is dropped and the signup still works.
const SIGN_SLUGS = new Set(getAllSignSlugs())

// Longest valid email address (RFC 5321)
const MAX_EMAIL_LENGTH = 254

export default async (req: Request, _context: Context) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    })
  }

  // "/api/newsletter/subscribe/" also reaches this function, but outside the rate limit
  if (new URL(req.url).pathname.endsWith('/')) {
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    })
  }

  try {
    // A missing or broken JSON body falls through to the email check below (400)
    const body: unknown = await req.json().catch(() => null)
    const fields = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
    const { email, honeypot, sign: requestedSign, tags: requestedTags } = fields

    // Spam bot check — honeypot field should be empty
    if (honeypot) {
      // Pretend success so bots don't retry
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    if (!email || typeof email !== 'string' || !email.includes('@') || email.length > MAX_EMAIL_LENGTH) {
      return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const apiKey = process.env.BUTTONDOWN_API_KEY
    if (!apiKey) {
      console.error('BUTTONDOWN_API_KEY not configured')
      return new Response(JSON.stringify({ error: 'Newsletter service not configured.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const extraTags: string[] = Array.isArray(requestedTags)
      ? requestedTags.filter((tag): tag is string => typeof tag === 'string' && ALLOWED_EXTRA_TAGS.includes(tag))
      : []
    const isWaitlist = extraTags.includes(WAITLIST_TAG)
    const sign = typeof requestedSign === 'string' && SIGN_SLUGS.has(requestedSign) ? requestedSign : null
    const tags = [...(sign ? [sign] : []), ...extraTags]
    const metadata: Record<string, string> = {
      ...(sign ? { zodiac_sign: sign } : {}),
      // Also in metadata, so a waitlist signup still shows if the tag can't be applied
      ...(isWaitlist ? { reading_waitlist: 'yes' } : {}),
    }

    const subscribe = (withTags: boolean) => fetch('https://api.buttondown.com/v1/subscribers', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${apiKey}`,
        'Content-Type': 'application/json',
        // Waitlist: merge the tag into an existing subscriber instead of rejecting the duplicate
        ...(isWaitlist ? { 'X-Buttondown-Collision-Behavior': 'add' } : {}),
      },
      body: JSON.stringify({
        email_address: email,
        // Double opt-in: Buttondown emails a confirm link and only sends newsletters after
        // the click. 'regular' skipped that (Buttondown: only for consent given elsewhere),
        // so anyone could subscribe someone else's address, and with the waitlist's 'add'
        // collision mode a person who had unsubscribed was silently re-subscribed. With
        // 'unactivated', Buttondown sends a fresh confirmation instead (T-0558).
        type: 'unactivated',
        ...(withTags && tags.length > 0 ? { tags } : {}),
        ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      }),
    })

    let res = await subscribe(true)

    // Buttondown plans without tags reject tags that don't exist yet (403 feature_disabled).
    // Retry without tags so the signup itself still goes through; metadata keeps the sign/waitlist.
    if (res.status === 403 && tags.length > 0) {
      console.error('Buttondown rejected tags, retrying without them:', await res.text())
      res = await subscribe(false)
    }

    // Duplicate subscriber — Buttondown returns 400 with specific error
    if (res.status === 400) {
      const data = await res.json()
      const isDuplicate = JSON.stringify(data).toLowerCase().includes('already')
      if (isDuplicate) {
        return new Response(JSON.stringify({ ok: true, message: "You're already subscribed!" }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      }
      return new Response(JSON.stringify({ error: 'Could not subscribe. Please check your email and try again.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    if (!res.ok) {
      const text = await res.text()
      console.error('Buttondown API error:', res.status, text)
      return new Response(JSON.stringify({ error: 'Something went wrong. Please try again later.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const message = isWaitlist
      ? "Almost there! Tap the link in the email we just sent to join the list."
      : "Almost there! Tap the link in the email we just sent to confirm."
    return new Response(JSON.stringify({ ok: true, message }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Newsletter subscribe error:', message)
    return new Response(JSON.stringify({ error: 'Something went wrong. Please try again.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}

// Every signup makes Buttondown email the given address, so one visitor can't send
// those without limit. Netlify only enforces rate limits while at most 2 functions
// have one (this and create-checkout.ts). Keep these literals: Netlify reads them at build time.
export const config: Config = {
  path: "/api/newsletter/subscribe",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
}
