// ============================================
// READING GENERATOR: SIGNED START CALL
// ============================================
// generate-reading-background is a public URL. Only stripe-webhook and
// reading-sweeper may start it, so they sign the session id and the generator
// refuses calls without a valid signature before it contacts Stripe, Neon or
// Claude. Keyed with DATABASE_URL (server-only, in every function), the same
// secret download-report.ts uses for its tokens, so no extra env var is needed.

import { createHmac, timingSafeEqual } from 'node:crypto'

export const TRIGGER_SIGNATURE_HEADER = 'x-reading-signature'

/** HMAC-SHA256 of the session id; throws when the server secret is missing */
export function signReadingTrigger(sessionId: string): string {
  const key = process.env.DATABASE_URL
  if (!key) throw new Error('DATABASE_URL is not set')
  return createHmac('sha256', key).update(`generate-reading:${sessionId}`).digest('base64url')
}

/** True only for a signature made by signReadingTrigger for this session id */
export function verifyReadingTrigger(sessionId: string, signature: string | null): boolean {
  if (!signature || !process.env.DATABASE_URL) return false
  const expected = Buffer.from(signReadingTrigger(sessionId))
  const given = Buffer.from(signature)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** Start the background generator; it answers 202 at once and runs for up to 15 minutes */
export function startReadingGenerator(origin: string, sessionId: string): Promise<Response> {
  return fetch(`${origin}/.netlify/functions/generate-reading-background`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [TRIGGER_SIGNATURE_HEADER]: signReadingTrigger(sessionId),
    },
    body: JSON.stringify({ sessionId }),
  })
}
