// @vitest-environment node
// T-0696: the webhook accepts a signature from STRIPE_WEBHOOK_SECRET or the
// optional STRIPE_WEBHOOK_SECRET_NEW (a second Stripe endpoint, e.g. the
// wuxing.dizid.com alias), and logs only which env var name matched.
// Stripe and Neon are mocked; the secrets are obviously fake.
// Lives outside netlify/functions/ so Netlify never mistakes it for a function.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Context } from '@netlify/functions'
import stripeWebhook from '../functions/stripe-webhook'

const OLD_SECRET = 'whsec_fake_old'
const NEW_SECRET = 'whsec_fake_new'
const SIGNATURE = 't=1,v1=fakesig'

const { constructEvent, sqlCalls } = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  sqlCalls: [] as string[],
}))

// `new Stripe(key)` needs a constructable mock, so a function, not an arrow
vi.mock('stripe', () => ({
  default: vi.fn(function () {
    return { webhooks: { constructEvent } }
  }),
}))

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings: TemplateStringsArray) => {
    sqlCalls.push(strings.join('?'))
    return []
  },
}))

const context = {} as Context
// An event this webhook acknowledges without touching the database
const IGNORED_EVENT = { id: 'evt_1', type: 'checkout.session.expired', data: { object: {} } }
// Another app's checkout on the shared Stripe account (no sign_slug)
const FOREIGN_CHECKOUT = {
  id: 'evt_2',
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_live_foreground1', payment_status: 'paid', metadata: { plan: 'starter' } } },
}

/** constructEvent accepts only `goodSecret` */
function acceptOnly(goodSecret: string, event: unknown = IGNORED_EVENT) {
  constructEvent.mockImplementation((_body: string, _sig: string, secret: string) => {
    if (secret === goodSecret) return event
    throw new Error('No signatures found matching the expected signature for payload')
  })
}

function post() {
  return stripeWebhook(new Request('https://wuxingzodiac.me/api/stripe-webhook', {
    method: 'POST',
    headers: { 'stripe-signature': SIGNATURE },
    body: JSON.stringify({ id: 'evt_1' }),
  }), context)
}

let logLines: string[]

beforeEach(() => {
  constructEvent.mockReset()
  sqlCalls.length = 0
  logLines = []
  const record = (...args: unknown[]) => { logLines.push(args.map(String).join(' ')) }
  vi.spyOn(console, 'log').mockImplementation(record)
  vi.spyOn(console, 'error').mockImplementation(record)
  vi.spyOn(console, 'warn').mockImplementation(record)
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy')
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', OLD_SECRET)
  vi.stubEnv('STRIPE_WEBHOOK_SECRET_NEW', '')
  vi.stubEnv('STRIPE_WEBHOOK_SECRET_DIZID', '')
  vi.stubEnv('DATABASE_URL', 'postgres://test-only-secret')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

/** No secret, and not the signature header, ever reaches the logs */
function expectNoSecretsLogged() {
  const logs = logLines.join('\n')
  expect(logs).not.toContain(OLD_SECRET)
  expect(logs).not.toContain(NEW_SECRET)
  expect(logs).not.toContain(SIGNATURE)
}

describe('stripe-webhook signing secrets', () => {
  it('the old secret alone still works, and the log names it', async () => {
    acceptOnly(OLD_SECRET)
    const res = await post()
    expect(res.status).toBe(200)
    expect(constructEvent).toHaveBeenCalledTimes(1)
    expect(logLines).toContain('Stripe webhook signature matched STRIPE_WEBHOOK_SECRET')
    expectNoSecretsLogged()
  })

  it('accepts STRIPE_WEBHOOK_SECRET_NEW when the old secret does not match', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET_NEW', NEW_SECRET)
    acceptOnly(NEW_SECRET)
    const res = await post()
    expect(res.status).toBe(200)
    expect(constructEvent).toHaveBeenNthCalledWith(1, expect.anything(), SIGNATURE, OLD_SECRET)
    expect(constructEvent).toHaveBeenNthCalledWith(2, expect.anything(), SIGNATURE, NEW_SECRET)
    expect(logLines).toContain('Stripe webhook signature matched STRIPE_WEBHOOK_SECRET_NEW')
    expectNoSecretsLogged()
  })

  it('rejects with 400 and processes nothing when neither secret matches', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET_NEW', NEW_SECRET)
    acceptOnly('whsec_fake_other', FOREIGN_CHECKOUT)
    const res = await post()
    expect(res.status).toBe(400)
    expect(constructEvent).toHaveBeenCalledTimes(2)
    expect(sqlCalls).toHaveLength(0)
    expectNoSecretsLogged()
  })

  it('rejects with 400 when no signing secret is set at all', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '')
    const res = await post()
    expect(res.status).toBe(400)
    expect(constructEvent).not.toHaveBeenCalled()
  })

  it('still acknowledges and ignores other apps\' checkouts when signed with the new secret', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET_NEW', NEW_SECRET)
    acceptOnly(NEW_SECRET, FOREIGN_CHECKOUT)
    const res = await post()
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ received: true, ignored: 'not a WuXing checkout' })
    expect(sqlCalls).toHaveLength(0)
  })
})
