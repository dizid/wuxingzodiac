// @vitest-environment node
// T-0693: the scheduled sweeper re-starts paid readings that got stuck and
// tells the owner once when one is late. Stripe, Neon and Resend are mocked:
// nothing here talks to a live service or sends an email.
// Lives outside netlify/functions/ so Netlify never mistakes it for a function.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Context } from '@netlify/functions'
import readingSweeper, { config } from '../functions/reading-sweeper'
import { READING_PRODUCT } from '../../src/lib/readings/types'

const { stripeSessions, orderRows, sqlCalls, listParams } = vi.hoisted(() => ({
  listParams: [] as Array<{ created: { gte: number } }>,
  stripeSessions: [] as Array<Record<string, unknown>>,
  orderRows: [] as Array<Record<string, unknown>>,
  sqlCalls: [] as string[],
}))

// `new Stripe(key)` needs a constructable mock; list() is async-iterable like Stripe's auto-pagination
vi.mock('stripe', () => ({
  default: vi.fn(function () {
    return {
      checkout: {
        sessions: {
          list: (params: { created: { gte: number } }) => (listParams.push(params), {
            async *[Symbol.asyncIterator]() {
              yield* stripeSessions
            },
          }),
        },
      },
    }
  }),
}))

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings: TemplateStringsArray) => {
    sqlCalls.push(strings.join('?'))
    return orderRows
  },
}))

const context = { site: { url: 'https://wuxingzodiac.me' } } as unknown as Context
const NOW = new Date('2026-12-04T12:00:00Z').getTime()
let fetchCalls: Array<{ url: string; body: Record<string, unknown> }>

function minutesAgo(minutes: number) {
  return new Date(NOW - minutes * 60_000)
}

function paidReading(id: string, paidMinutesAgo: number) {
  stripeSessions.push({
    id,
    created: Math.floor(minutesAgo(paidMinutesAgo).getTime() / 1000),
    payment_status: 'paid',
    customer_details: { email: 'anna@example.com' },
    metadata: { product: READING_PRODUCT },
  })
}

function orderRow(id: string, status: string, attempts: number, updatedMinutesAgo: number) {
  orderRows.push({
    stripe_session_id: id,
    reading_status: status,
    reading_attempts: attempts,
    reading_updated_at: minutesAgo(updatedMinutesAgo).toISOString(),
  })
}

const generatorCalls = () => fetchCalls.filter((c) => c.url.endsWith('/generate-reading-background'))
const alerts = () => fetchCalls.filter((c) => c.url === 'https://api.resend.com/emails')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy')
  vi.stubEnv('DATABASE_URL', 'postgres://test-only-secret')
  vi.stubEnv('RESEND_API_KEY', 're_test_dummy')
  vi.stubEnv('SUPPORT_EMAIL', '')
  stripeSessions.length = 0
  orderRows.length = 0
  sqlCalls.length = 0
  listParams.length = 0
  fetchCalls = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    fetchCalls.push({ url, body: JSON.parse(String(init?.body)) })
    return new Response(null, { status: url.endsWith('-background') ? 202 : 200 })
  }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('reading-sweeper', () => {
  it('runs every 15 minutes', () => {
    expect(config.schedule).toBe('*/15 * * * *')
  })

  it('with no reading sales it never wakes the database', async () => {
    stripeSessions.push({ id: 'cs_live_foreground1', created: 0, payment_status: 'paid', metadata: { plan: 'starter' } })
    const res = await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(res.status).toBe(204)
    expect(sqlCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(0)
  })

  it('re-starts an order a killed run left in "generating"', async () => {
    paidReading('cs_live_stuck000001', 40)
    orderRow('cs_live_stuck000001', 'generating', 1, 25)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(generatorCalls()).toEqual([
      { url: 'https://wuxingzodiac.me/.netlify/functions/generate-reading-background', body: { sessionId: 'cs_live_stuck000001' } },
    ])
  })

  it('re-starts a queued order the generator never picked up', async () => {
    paidReading('cs_live_queued00001', 30)
    orderRow('cs_live_queued00001', 'queued', 0, 30)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(generatorCalls()).toHaveLength(1)
  })

  it('leaves delivered, recent and out-of-attempts orders alone', async () => {
    paidReading('cs_live_delivered01', 40)
    orderRow('cs_live_delivered01', 'delivered', 1, 35)
    paidReading('cs_live_running0001', 10)
    orderRow('cs_live_running0001', 'generating', 1, 5)
    paidReading('cs_live_exhausted01', 200)
    orderRow('cs_live_exhausted01', 'failed', 3, 150)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(generatorCalls()).toHaveLength(0)
    expect(alerts()).toHaveLength(0)
  })

  it('alerts the owner once when a paid reading has no order row (webhook not arriving)', async () => {
    paidReading('cs_live_norow000001', 35)
    paidReading('cs_live_norow000002', 50) // already reported by the earlier sweep
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(alerts()).toHaveLength(1)
    expect(alerts()[0]!.body).toMatchObject({ to: ['marc@dizid.com'], subject: '[wuxingzodiac] Paid reading has no order' })
    expect(String(alerts()[0]!.body.text)).toContain('cs_live_norow000001')
    expect(generatorCalls()).toHaveLength(0)
  })

  it('alerts the owner once when a reading is still not delivered after an hour', async () => {
    paidReading('cs_live_late0000001', 65)
    orderRow('cs_live_late0000001', 'failed', 3, 40)
    paidReading('cs_live_late0000002', 80) // outside the one-sweep window: no repeat
    orderRow('cs_live_late0000002', 'failed', 3, 40)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(alerts()).toHaveLength(1)
    expect(String(alerts()[0]!.body.text)).toContain('cs_live_late0000001')
  })

  // Gift booked for a later date (T-1276): counts from the delivery time, not from payment
  function bookedGift(id: string, paidDaysAgo: number, deliverOn: string) {
    paidReading(id, paidDaysAgo * 24 * 60)
    ;(stripeSessions.at(-1)!.metadata as Record<string, string>).deliver_on = deliverOn
  }

  it('leaves a gift booked for later alone, without waking the database', async () => {
    bookedGift('cs_live_future00001', 5, '2026-12-20')
    const res = await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(res.status).toBe(204)
    expect(sqlCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(0)
  })

  it('sends a booked gift once its date is due, days after payment', async () => {
    bookedGift('cs_live_today000001', 30, '2026-12-04') // due 09:00 UTC, now 12:00
    orderRow('cs_live_today000001', 'queued', 0, 1)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(generatorCalls()).toHaveLength(1)
    expect(alerts()).toHaveLength(0)
  })

  it('does not restart a gift already delivered, and alerts when one is an hour late', async () => {
    vi.setSystemTime(new Date('2026-12-04T10:05:00Z'))
    bookedGift('cs_live_done0000001', 10, '2026-12-04')
    orderRow('cs_live_done0000001', 'delivered', 1, 0)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(fetchCalls).toHaveLength(0)
    orderRows.length = 0
    orderRow('cs_live_done0000001', 'failed', 3, 0)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(alerts()).toHaveLength(1)
  })

  it('still sends a gift missed for more than a day, also one booked 60 days ahead (T-1562)', async () => {
    bookedGift('cs_live_missed00001', 63, '2026-12-01') // due 3 days ago
    orderRow('cs_live_missed00001', 'queued', 0, 63 * 24 * 60)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(generatorCalls()).toHaveLength(1)
    expect(Number(listParams.at(-1)!.created.gte) * 1000).toBeLessThan(minutesAgo(63 * 24 * 60).getTime())
  })

  it('checks missed gifts once an hour and drops them after 14 days (T-1562)', async () => {
    bookedGift('cs_live_missed00002', 30, '2026-12-01')
    orderRow('cs_live_missed00002', 'queued', 0, 30 * 24 * 60)
    vi.setSystemTime(NOW + 15 * 60_000)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    vi.setSystemTime(new Date('2026-12-16T12:00:00Z'))
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(sqlCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(0)
  })

  it('a missed gift that was delivered is not sent again (T-1562)', async () => {
    bookedGift('cs_live_missed00003', 30, '2026-12-01')
    orderRow('cs_live_missed00003', 'delivered', 1, 3 * 24 * 60)
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(fetchCalls).toHaveLength(0)
  })

  it('starts a due gift without an order row; the generator stores the row (T-1562)', async () => {
    bookedGift('cs_live_norowgift01', 10, '2026-12-04')
    await readingSweeper(new Request('https://wuxingzodiac.me/'), context)
    expect(generatorCalls()).toHaveLength(1)
    expect(alerts()).toHaveLength(0)
  })
})
