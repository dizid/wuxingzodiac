// @vitest-environment node
// T-0693: a paid $9.90 reading must reach the buyer by email, and a failure
// must never leave the order silently stuck or send the reading twice.
// Lives outside netlify/functions/ so Netlify never mistakes it for a function.
// Stripe, Neon, Claude/PDF rendering and Resend are all mocked: nothing here
// talks to a live service, spends money or sends an email.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Context } from '@netlify/functions'
import stripeWebhook from '../functions/stripe-webhook'
import generateReadingBackground from '../functions/generate-reading-background'
import { toStripeMetadata, type ReadingInput } from '../../src/lib/readings/types'
import { bookGiftOrder } from '../../src/lib/readings/server/orders'
import { signReadingTrigger, TRIGGER_SIGNATURE_HEADER } from '../../src/lib/readings/server/trigger'

const {
  retrieveSession, constructEvent, sqlCalls, generateReading, order, markDelivered, markFailed,
} = vi.hoisted(() => ({
  retrieveSession: vi.fn(),
  constructEvent: vi.fn(),
  sqlCalls: [] as string[],
  generateReading: vi.fn(),
  // In-memory stand-in for the report_orders row of the test order
  order: { status: 'queued' as string, attempts: 0, claimError: null as Error | null, booked: false, bookError: null as Error | null },
  markDelivered: vi.fn(),
  markFailed: vi.fn(),
}))

// `new Stripe(key)` needs a constructable mock, so a function, not an arrow
vi.mock('stripe', () => ({
  default: vi.fn(function () {
    return {
      checkout: { sessions: { retrieve: retrieveSession } },
      webhooks: { constructEvent },
    }
  }),
}))

// The webhook's INSERT only needs to succeed; the SQL text is recorded
vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings: TemplateStringsArray) => {
    sqlCalls.push(strings.join('?'))
    return []
  },
}))

// Claude + Chromium are replaced by a fixed tiny PDF
vi.mock('../../src/lib/readings/server/engine', () => ({ generateReading }))

// Same rules as the real atomic claim in orders.ts, kept in memory
vi.mock('../../src/lib/readings/server/orders', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/lib/readings/server/orders')>()
  return {
    ...real,
    claimReadingOrder: vi.fn(async () => {
      if (order.claimError) throw order.claimError
      if (!['queued', 'failed'].includes(order.status) || order.attempts >= real.MAX_READING_ATTEMPTS) return null
      order.status = 'generating'
      order.attempts += 1
      return { attempt: order.attempts }
    }),
    // True for the first booking only, like the real INSERT … ON CONFLICT
    bookGiftOrder: vi.fn(async () => {
      if (order.bookError) throw order.bookError
      if (order.booked || order.status !== 'queued') return false
      order.booked = true
      return true
    }),
    markReadingDelivered: markDelivered,
    markReadingFailed: markFailed,
  }
})

const context = {} as Context
const SESSION = 'cs_live_a1b2c3d4e5f6g7h8'
const BUYER = 'anna@example.com'
const PDF = Buffer.from('%PDF-1.4 test reading')

const input: ReadingInput = {
  type: 'personal',
  names: ['Anna'],
  birthDates: ['1990-05-14'],
  email: BUYER,
  isGift: false,
}

// Just the fields the reading email uses
const readingContext = {
  input,
  people: [{
    name: 'Anna',
    birthDateLabel: '14 May 1990',
    sign: { name: 'Metal Horse', chineseName: '金马', archetype: 'The Free Spirit', slug: 'metal-horse' },
  }],
  year: { year: 2027, signName: 'Fire Goat' },
}

const paidSession = {
  id: SESSION,
  payment_status: 'paid',
  payment_intent: 'pi_test_1',
  amount_total: 990,
  currency: 'usd',
  customer_details: { email: BUYER },
  metadata: toStripeMetadata(input, 'metal-horse'),
}

/** Everything sent to Resend, plus the background runs the webhook started */
let resendEmails: Array<Record<string, unknown>>
let backgroundRuns: Array<Promise<unknown>>
/** How many of the next Resend calls answer 500 */
let resendFailures: number

beforeEach(() => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy')
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_test_dummy')
  vi.stubEnv('DATABASE_URL', 'postgres://test-only-secret')
  vi.stubEnv('RESEND_API_KEY', 're_test_dummy')
  vi.stubEnv('SUPPORT_EMAIL', '')
  vi.stubEnv('GA4_API_SECRET', '')

  order.status = 'queued'
  order.attempts = 0
  order.claimError = null
  order.booked = false
  order.bookError = null
  sqlCalls.length = 0
  resendEmails = []
  backgroundRuns = []
  resendFailures = 0

  retrieveSession.mockReset().mockResolvedValue(paidSession)
  constructEvent.mockReset().mockReturnValue({ type: 'checkout.session.completed', data: { object: paidSession } })
  generateReading.mockReset().mockResolvedValue({ context: readingContext, pdf: PDF })
  markDelivered.mockReset().mockImplementation(async () => { order.status = 'delivered' })
  markFailed.mockReset().mockImplementation(async () => { order.status = 'failed' })

  // Network: the webhook's call to the background function runs it in-process
  // (Netlify answers 202 straight away); Resend calls are recorded.
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/.netlify/functions/generate-reading-background')) {
      const req = new Request(url, { method: 'POST', headers: init?.headers, body: init?.body as string })
      backgroundRuns.push(generateReadingBackground(req, context))
      return new Response(null, { status: 202 })
    }
    if (url === 'https://api.resend.com/emails') {
      resendEmails.push(JSON.parse(String(init?.body)))
      if (resendFailures > 0) {
        resendFailures -= 1
        return new Response('{"message":"down"}', { status: 500 })
      }
      return new Response('{"id":"email_1"}', { status: 200 })
    }
    throw new Error(`unexpected fetch ${url}`)
  }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function webhookRequest() {
  return new Request('https://wuxingzodiac.me/api/stripe-webhook', {
    method: 'POST',
    headers: { 'stripe-signature': 't=1,v1=test' },
    body: JSON.stringify({ id: 'evt_test' }),
  })
}

function backgroundRequest(sessionId = SESSION, signature: string | null = signReadingTrigger(sessionId)) {
  return new Request('https://wuxingzodiac.me/.netlify/functions/generate-reading-background', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(signature === null ? {} : { [TRIGGER_SIGNATURE_HEADER]: signature }),
    },
    body: JSON.stringify({ sessionId }),
  })
}

/** Run a call that sleeps between retries to completion under fake timers */
async function runWithTimers<T>(promise: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync()
  return promise
}

const readingEmails = () => resendEmails.filter((email) => (email.to as string[])[0] === BUYER)
const ownerAlerts = () => resendEmails.filter((email) => (email.to as string[])[0] !== BUYER)

describe('paid reading: checkout → webhook → generator → email', () => {
  it('emails the PDF to the buyer once and marks the order delivered', async () => {
    const res = await stripeWebhook(webhookRequest(), context)
    expect(res.status).toBe(200)
    expect(sqlCalls.some((sql) => sql.includes('INSERT INTO report_orders'))).toBe(true)
    expect(backgroundRuns).toHaveLength(1)
    await Promise.all(backgroundRuns)

    expect(readingEmails()).toHaveLength(1)
    const email = readingEmails()[0]!
    expect(email.from).toBe('Wu Xing Zodiac <readings@wuxingzodiac.me>')
    expect(email.subject).toContain('Anna, your Personal Reading is here')
    const attachments = email.attachments as Array<{ filename: string; content: string }>
    expect(attachments).toHaveLength(1)
    expect(attachments[0]!.filename).toBe('wuxing-reading-anna-metal-horse.pdf')
    expect(Buffer.from(attachments[0]!.content, 'base64').toString()).toBe(PDF.toString())

    expect(order.status).toBe('delivered')
    expect(ownerAlerts()).toHaveLength(0)
  })

  it('ignores another app\'s checkout on the shared Stripe account (200, nothing generated)', async () => {
    constructEvent.mockReturnValue({
      type: 'checkout.session.completed',
      data: { object: { ...paidSession, id: 'cs_live_foreground1234', metadata: { plan: 'starter' } } },
    })
    const res = await stripeWebhook(webhookRequest(), context)
    expect(res.status).toBe(200)
    expect(sqlCalls).toHaveLength(0)
    expect(backgroundRuns).toHaveLength(0)
  })

  it('the purchase event for Google Analytics never holds the session id (T-1197)', async () => {
    vi.stubEnv('GA4_API_SECRET', 'ga_test_dummy')
    await stripeWebhook(webhookRequest(), context)
    await Promise.all(backgroundRuns)
    const call = vi.mocked(fetch).mock.calls.find(([url]) => String(url).startsWith('https://www.google-analytics.com/mp/collect'))
    const body = String(call?.[1]?.body)
    expect(JSON.parse(body).events[0]).toMatchObject({ name: 'purchase', params: { transaction_id: expect.stringMatching(/^[0-9a-f]{32}$/) } })
    expect(body).not.toContain(SESSION)
  })

  it('a Stripe retry of the same webhook does not send a second reading', async () => {
    await stripeWebhook(webhookRequest(), context)
    await Promise.all(backgroundRuns)
    await stripeWebhook(webhookRequest(), context)
    await Promise.all(backgroundRuns)
    expect(readingEmails()).toHaveLength(1)
  })
})

describe('generator failure paths', () => {
  it('Stripe unreachable: stops quietly and leaves the order queued for the sweeper', async () => {
    retrieveSession.mockRejectedValue(new Error('Stripe connection error'))
    await expect(generateReadingBackground(backgroundRequest(), context)).resolves.toBeUndefined()
    expect(order).toMatchObject({ status: 'queued', attempts: 0 })
    expect(resendEmails).toHaveLength(0)
  })

  it('database unreachable at claim time: stops quietly, order untouched', async () => {
    order.claimError = new Error('Neon: connection terminated')
    await expect(generateReadingBackground(backgroundRequest(), context)).resolves.toBeUndefined()
    expect(order).toMatchObject({ status: 'queued', attempts: 0 })
    expect(generateReading).not.toHaveBeenCalled()
  })

  it('retries a failed reading and delivers it on the next attempt', async () => {
    vi.useFakeTimers()
    generateReading.mockRejectedValueOnce(new Error('Claude overloaded'))
    await runWithTimers(generateReadingBackground(backgroundRequest(), context))
    expect(generateReading).toHaveBeenCalledTimes(2)
    expect(readingEmails()).toHaveLength(1)
    expect(order).toMatchObject({ status: 'delivered', attempts: 2 })
  })

  it('a Resend failure is not counted as delivered, and is retried', async () => {
    vi.useFakeTimers()
    resendFailures = 1
    await runWithTimers(generateReadingBackground(backgroundRequest(), context))
    expect(markFailed).toHaveBeenCalledWith(SESSION, expect.stringContaining('Resend error 500'))
    expect(order.status).toBe('delivered')
    expect(readingEmails()).toHaveLength(2) // the refused one, then the one that went out
  })

  it('after the last failed attempt the owner is alerted, even with SUPPORT_EMAIL unset', async () => {
    vi.useFakeTimers()
    generateReading.mockRejectedValue(new Error('Claude overloaded'))
    await runWithTimers(generateReadingBackground(backgroundRequest(), context))
    expect(generateReading).toHaveBeenCalledTimes(3)
    expect(ownerAlerts()).toHaveLength(1)
    expect(ownerAlerts()[0]).toMatchObject({ to: ['marc@dizid.com'], subject: '[wuxingzodiac] Reading delivery failed' })
    // The retry command in the alert carries the signature the generator asks for
    expect(String(ownerAlerts()[0]!.text)).toContain(`${TRIGGER_SIGNATURE_HEADER}: ${signReadingTrigger(SESSION)}`)
  })

  it('keeps retrying even when saving the failure itself fails', async () => {
    vi.useFakeTimers()
    generateReading.mockRejectedValueOnce(new Error('Claude overloaded'))
    markFailed.mockImplementation(async () => {
      order.status = 'failed' // the claim moved on; only the write errors
      throw new Error('Neon: connection terminated')
    })
    await runWithTimers(generateReadingBackground(backgroundRequest(), context))
    expect(readingEmails()).toHaveLength(1)
    expect(order.status).toBe('delivered')
  })

  it('email sent but "delivered" not saved: never sends a second reading; saves on the retry', async () => {
    vi.useFakeTimers()
    markDelivered.mockRejectedValueOnce(new Error('Neon: connection terminated'))
    await runWithTimers(generateReadingBackground(backgroundRequest(), context))
    expect(generateReading).toHaveBeenCalledTimes(1)
    expect(readingEmails()).toHaveLength(1)
    expect(markDelivered).toHaveBeenCalledTimes(2)
    expect(order.status).toBe('delivered')
    expect(ownerAlerts()).toHaveLength(0)
  })

  it('email sent and "delivered" never saves: one reading only, owner told how to close it', async () => {
    vi.useFakeTimers()
    markDelivered.mockRejectedValue(new Error('Neon: connection terminated'))
    await runWithTimers(generateReadingBackground(backgroundRequest(), context))
    expect(generateReading).toHaveBeenCalledTimes(1)
    expect(readingEmails()).toHaveLength(1)
    expect(ownerAlerts()).toHaveLength(1)
    expect(ownerAlerts()[0]!.subject).toBe('[wuxingzodiac] Reading sent, but not marked delivered')
    expect(String(ownerAlerts()[0]!.text)).toContain(`reading_status = 'delivered'`)
  })

  it.each([
    ['no signature', null],
    ['a made-up signature', 'x'.repeat(43)],
    ['the signature of another order', 'other-order'],
  ])('refuses a direct call with %s before contacting Stripe (T-1197)', async (_label, signature) => {
    const sent = signature === 'other-order' ? signReadingTrigger('cs_live_someoneelse1234') : signature
    await generateReadingBackground(backgroundRequest(SESSION, sent), context)
    expect(retrieveSession).not.toHaveBeenCalled()
    expect(generateReading).not.toHaveBeenCalled()
    expect(order).toMatchObject({ status: 'queued', attempts: 0 })
  })

  it('an unpaid or non-reading session never generates anything', async () => {
    retrieveSession.mockResolvedValue({ ...paidSession, payment_status: 'unpaid' })
    await generateReadingBackground(backgroundRequest(), context)
    expect(generateReading).not.toHaveBeenCalled()
    expect(order.attempts).toBe(0)
  })
})

// Gift booked for a later date (T-1276)
describe('booked gift', () => {
  const giftInput: ReadingInput = {
    ...input,
    isGift: true,
    recipientName: 'Anna',
    deliverOn: '2027-02-14',
    recipientEmail: 'valentine@example.com',
  }

  function giftSession(refunded: boolean) {
    retrieveSession.mockResolvedValue({
      ...paidSession,
      metadata: toStripeMetadata(giftInput, 'metal-horse'),
      payment_intent: { id: 'pi_test_1', latest_charge: { refunded } },
    })
    generateReading.mockResolvedValue({ context: { ...readingContext, input: giftInput }, pdf: PDF })
  }

  async function runAt(time: string) {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(time))
    try {
      await generateReadingBackground(backgroundRequest(), context)
    } finally {
      vi.useRealTimers()
    }
  }

  it('before the date: stores and confirms the booking, no reading is written', async () => {
    giftSession(false)
    await runAt('2027-01-02T12:00:00Z')
    expect(bookGiftOrder).toHaveBeenLastCalledWith({
      sessionId: SESSION, paymentIntent: 'pi_test_1', email: BUYER, signSlug: 'metal-horse', amountCents: 990, currency: 'usd',
    })
    expect(generateReading).not.toHaveBeenCalled()
    expect(order.attempts).toBe(0)
    expect(resendEmails).toHaveLength(1)
    expect(resendEmails[0]).toMatchObject({ to: [BUYER], subject: 'Your gift is booked for 14 February 2027' })
  })

  it('repeated webhooks before the date confirm the booking once (T-1562)', async () => {
    giftSession(false)
    await runAt('2027-01-02T12:00:00Z')
    await runAt('2027-01-02T12:01:00Z')
    await runAt('2027-01-20T12:00:00Z')
    expect(resendEmails).toHaveLength(1)
    await runAt('2027-02-14T09:05:00Z')
    expect(order.status).toBe('delivered')
    expect(resendEmails).toHaveLength(2)
  })

  it('booking not stored: no confirmation, and the gift still goes out on its date (T-1562)', async () => {
    giftSession(false)
    order.bookError = new Error('Neon: connection terminated')
    await runAt('2027-01-02T12:00:00Z')
    expect(resendEmails).toHaveLength(0)
    order.bookError = null
    await runAt('2027-02-14T09:05:00Z')
    expect(order.status).toBe('delivered')
  })

  it('on the date: sends to the recipient with a blind copy to the buyer', async () => {
    giftSession(false)
    await runAt('2027-02-14T09:05:00Z')
    expect(order.status).toBe('delivered')
    expect(resendEmails).toHaveLength(1)
    expect(resendEmails[0]).toMatchObject({ to: ['valentine@example.com'], bcc: [BUYER] })
  })

  it('refunded before the date: nothing is sent', async () => {
    giftSession(true)
    await runAt('2027-02-14T09:05:00Z')
    expect(generateReading).not.toHaveBeenCalled()
    expect(resendEmails).toHaveLength(0)
  })
})
