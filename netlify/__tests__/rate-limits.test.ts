// @vitest-environment node
// T-1197: the two public endpoints that cost something per call are rate limited.
// Netlify silently enforces NO rate limit on a site where more than 2 functions have one.
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import type { Context } from '@netlify/functions'
import createCheckout, { config as checkoutConfig } from '../functions/create-checkout'
import newsletterSubscribe, { config as newsletterConfig } from '../functions/newsletter-subscribe'

const context = {} as Context

describe('rate limits', () => {
  it('checkout and newsletter signup are limited per visitor', () => {
    expect(checkoutConfig).toMatchObject({ path: '/api/create-checkout', rateLimit: { windowLimit: 10, windowSize: 60 } })
    expect(newsletterConfig).toMatchObject({ path: '/api/newsletter/subscribe', rateLimit: { windowLimit: 5, windowSize: 60 } })
  })

  it('no more than 2 functions have a rate limit', () => {
    const folder = 'netlify/functions'
    const limited = readdirSync(folder).filter((file) => /^\s*rateLimit:/m.test(readFileSync(`${folder}/${file}`, 'utf8')))
    expect(limited.sort()).toEqual(['create-checkout.ts', 'newsletter-subscribe.ts'])
  })

  it.each([
    ['create-checkout', createCheckout],
    ['newsletter/subscribe', newsletterSubscribe],
  ])('/api/%s/ (trailing slash, not counted by Netlify) is refused', async (path, handler) => {
    const res = await handler(new Request(`https://wuxingzodiac.me/api/${path}/`, { method: 'POST', body: '{}' }), context)
    expect(res.status).toBe(404)
  })
})
