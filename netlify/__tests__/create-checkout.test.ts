// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Context } from '@netlify/functions'
import createCheckout from '../functions/create-checkout'

// Lives outside netlify/functions/ so Netlify never mistakes it for a function.
// Stripe is always mocked: nothing here talks to Stripe.
const { createSession } = vi.hoisted(() => ({ createSession: vi.fn() }))
// `new Stripe(key)` needs a constructable mock, so a function, not an arrow
vi.mock('stripe', () => ({
  default: vi.fn(function () {
    return { checkout: { sessions: { create: createSession } } }
  }),
}))

const context = {} as Context

function post(body: Record<string, unknown>) {
  return new Request('http://localhost/api/create-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const validReading = {
  readingType: 'personal',
  names: ['Anna'],
  birthDates: ['1990-05-14'],
  email: 'anna@example.com',
  isGift: false,
}

// No consent box, no friction (Marc, 2026-10-21): this policy or finality
// wording must never come back
const BANNED_POLICY_COPY = /sales are final|refund|withdraw|waive|14-day/i

beforeEach(() => {
  createSession.mockReset()
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy')
  vi.stubEnv('STRIPE_PRICE_ID', 'price_test_dummy')
  vi.stubEnv('SITE_URL', 'https://wuxingzodiac.me')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('create-checkout function', () => {
  it('still answers 405 for non-POST requests', async () => {
    const res = await createCheckout(new Request('http://localhost/api/create-checkout'), context)
    expect(res.status).toBe(405)
  })

  describe('READING_LIVE unset (not on sale)', () => {
    it('refuses a valid reading checkout with a clear 410', async () => {
      vi.stubEnv('READING_LIVE', '')
      const res = await createCheckout(post(validReading), context)

      expect(res.status).toBe(410)
      expect(await res.json()).toEqual({ error: 'The personal reading is not on sale yet.' })
      expect(createSession).not.toHaveBeenCalled()
    })
  })

  describe('READING_LIVE=true (on sale)', () => {
    beforeEach(() => {
      vi.stubEnv('READING_LIVE', 'true')
    })

    it('refuses the old Elemental Blueprint body ({ slug }) without calling Stripe', async () => {
      const res = await createCheckout(post({ slug: 'fire-horse' }), context)

      expect(res.status).toBe(400)
      expect(createSession).not.toHaveBeenCalled()
    })

    it('creates a checkout for a valid personal reading and returns its URL', async () => {
      createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })

      const res = await createCheckout(post(validReading), context)

      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })
      expect(createSession).toHaveBeenCalledTimes(1)

      const params = createSession.mock.calls[0]![0]
      expect(params.line_items).toEqual([{ price: 'price_test_dummy', quantity: 1 }])
      expect(params.customer_email).toBe('anna@example.com')
      expect(params.metadata.product).toBe('personal_reading')
      expect(params.metadata.sign_slug).toBe('metal-horse')
      expect(params.cancel_url).toBe('https://wuxingzodiac.me/reading')
      expect(params.success_url).toBe('https://wuxingzodiac.me/report/download?session_id={CHECKOUT_SESSION_ID}')
    })

    it('needs no consent field: the order body alone starts a checkout (no 400)', async () => {
      createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })

      expect(validReading).not.toHaveProperty('withdrawalWaiver')
      const res = await createCheckout(post(validReading), context)

      expect(res.status).toBe(200)
      expect(createSession).toHaveBeenCalledTimes(1)
    })

    it('stores no consent keys in the Stripe metadata, only the order details', async () => {
      createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })

      await createCheckout(post(validReading), context)

      const { metadata } = createSession.mock.calls[0]![0]
      expect(metadata).not.toHaveProperty('withdrawal_waiver')
      expect(metadata).not.toHaveProperty('withdrawal_waiver_at')
      expect(Object.keys(metadata).filter(key => /withdrawal|waiver/i.test(key))).toEqual([])
      expect(metadata.reading_type).toBe('personal')
      expect(metadata.email).toBe('anna@example.com')
      expect(metadata.plugaff_app).toBe('wuxingzodiac')
    })

    describe('affiliate cookie (plugaff_ref)', () => {
      function postWithCookie(cookie: string) {
        return new Request('http://localhost/api/create-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', cookie },
          body: JSON.stringify(validReading),
        })
      }

      beforeEach(() => {
        createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })
      })

      it('passes a normal ref code to Stripe', async () => {
        const res = await createCheckout(postWithCookie('_ga=GA1.1.123.456; plugaff_ref=anna_2026'), context)

        expect(res.status).toBe(200)
        expect(createSession.mock.calls[0]![0].metadata.plugaff_ref).toBe('anna_2026')
      })

      it('still starts the checkout when a cookie holds a broken % sequence', async () => {
        const res = await createCheckout(postWithCookie('other=%E0%A4%A; plugaff_ref=%zz'), context)

        expect(res.status).toBe(200)
        expect(createSession.mock.calls[0]![0].metadata.plugaff_ref).toBe('')
      })

      it('drops an overlong or odd ref instead of sending it to Stripe (500-char metadata cap)', async () => {
        for (const ref of ['x'.repeat(600), '<script>', 'a%20b']) {
          createSession.mockClear()
          const res = await createCheckout(postWithCookie(`plugaff_ref=${ref}`), context)

          expect(res.status).toBe(200)
          expect(createSession.mock.calls[0]![0].metadata.plugaff_ref).toBe('')
        }
      })
    })

    // T-1117: SITE_URL is the live address in every Netlify context, previews included
    describe('where Stripe sends the buyer back to', () => {
      const PREVIEW = 'https://deploy-preview-15--wuxingzodiac.netlify.app'
      const orderOn = async (origin: string, deployContext: string) => {
        createSession.mockClear()
        createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })
        const req = new Request(`${origin}/api/create-checkout`, post(validReading))
        await createCheckout(req, { deploy: { context: deployContext } } as Context)
        return createSession.mock.calls[0]![0]
      }

      it.each(['deploy-preview', 'branch-deploy'])('%s: back to the preview itself', async (deployContext) => {
        const params = await orderOn(PREVIEW, deployContext)
        expect(params.success_url).toBe(`${PREVIEW}/report/download?session_id={CHECKOUT_SESSION_ID}`)
        expect(params.cancel_url).toBe(`${PREVIEW}/reading`)
      })

      it('production: always the live address, whatever host the request came in on', async () => {
        const params = await orderOn('https://wuxingzodiac.netlify.app', 'production')
        expect(params.success_url).toBe('https://wuxingzodiac.me/report/download?session_id={CHECKOUT_SESSION_ID}')
        expect(params.cancel_url).toBe('https://wuxingzodiac.me/reading')
      })
    })

    it('keeps a plain delivery note above the pay button, without policy wording', async () => {
      createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' })

      await createCheckout(post(validReading), context)

      const message: string = createSession.mock.calls[0]![0].custom_text.submit.message
      expect(message).toBe(
        'Your Personal Reading is based on your birth-year sign (Metal Horse) and the five elements, written for you by name, and emailed to you as a PDF.',
      )
      expect(message).not.toMatch(BANNED_POLICY_COPY)
    })
  })
})

// The Compatibility Reading for two people (T-1058): own price, own switch
describe('create-checkout: Compatibility Reading', () => {
  const pair = {
    readingType: 'relationship',
    names: ['Anna', 'Ben'],
    birthDates: ['1990-05-14', '1984-06-12'],
    email: 'anna@example.com',
    isGift: false,
  }

  beforeEach(() => {
    vi.stubEnv('READING_LIVE', 'true')
    createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/pay/cs_test_pair' })
  })

  it('is refused (410) without its own switch, even with a price set', async () => {
    vi.stubEnv('COMPATIBILITY_READING_LIVE', '')
    vi.stubEnv('STRIPE_COMPATIBILITY_PRICE_ID', 'price_test_pair')
    const res = await createCheckout(post(pair), context)
    expect(res.status).toBe(410)
    expect(createSession).not.toHaveBeenCalled()
  })

  it('is refused (410) with the switch on but no price', async () => {
    vi.stubEnv('COMPATIBILITY_READING_LIVE', 'true')
    vi.stubEnv('STRIPE_COMPATIBILITY_PRICE_ID', '')
    const res = await createCheckout(post(pair), context)
    expect(res.status).toBe(410)
    expect(createSession).not.toHaveBeenCalled()
  })

  it('uses its own price, both people in metadata, and its own return pages', async () => {
    vi.stubEnv('COMPATIBILITY_READING_LIVE', 'true')
    vi.stubEnv('STRIPE_COMPATIBILITY_PRICE_ID', 'price_test_pair')
    const res = await createCheckout(post(pair), context)
    expect(res.status).toBe(200)
    const args = createSession.mock.calls[0]![0]
    expect(args.line_items).toEqual([{ price: 'price_test_pair', quantity: 1 }])
    expect(args.metadata.reading_type).toBe('relationship')
    expect(JSON.parse(args.metadata.names)).toEqual(['Anna', 'Ben'])
    expect(JSON.parse(args.metadata.birth_dates)).toEqual(['1990-05-14', '1984-06-12'])
    expect(args.success_url).toContain('&reading=compatibility')
    expect(args.cancel_url).toBe('https://wuxingzodiac.me/reading/compatibility')
    expect(args.custom_text.submit.message).toMatch(/Metal Horse and Wood Rat/)
    expect(args.custom_text.submit.message).not.toMatch(BANNED_POLICY_COPY)
  })

  it('needs exactly two people', async () => {
    vi.stubEnv('COMPATIBILITY_READING_LIVE', 'true')
    vi.stubEnv('STRIPE_COMPATIBILITY_PRICE_ID', 'price_test_pair')
    const res = await createCheckout(post({ ...pair, names: ['Anna'], birthDates: ['1990-05-14'] }), context)
    expect(res.status).toBe(400)
  })

  it('leaves the personal reading on its own price', async () => {
    vi.stubEnv('COMPATIBILITY_READING_LIVE', 'true')
    vi.stubEnv('STRIPE_COMPATIBILITY_PRICE_ID', 'price_test_pair')
    await createCheckout(post(validReading), context)
    expect(createSession.mock.calls[0]![0].line_items).toEqual([{ price: 'price_test_dummy', quantity: 1 }])
  })
})
