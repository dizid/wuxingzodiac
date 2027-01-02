import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import type { Component } from 'vue'

const BANNED_COPY = /bazi|birth[- ]chart|expert|master|limited|hurry|last chance|refund|sales are final|withdraw/i

/** Import fresh, so the on/off switches are re-read from the stubbed env */
async function mountOffer(live: string, pairLive: string, props: Record<string, unknown> = {}) {
  vi.resetModules()
  vi.stubEnv('READING_LIVE', live)
  vi.stubEnv('COMPATIBILITY_READING_LIVE', pairLive)
  const { default: OfferOverview } = await import('@/components/warm/OfferOverview.vue') as { default: Component }
  const wrapper = mount(OfferOverview, {
    props: { placement: 'test_spot', ...props },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  const links = wrapper.findAllComponents(RouterLinkStub).map(link => link.props('to'))
  return { wrapper, links, text: wrapper.text() }
}

describe('OfferOverview', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    Reflect.deleteProperty(window, 'gtag')
  })

  it('shows free, both prices and how you pay when both readings are on sale', async () => {
    const { links, text } = await mountOffer('true', 'true')
    expect(links).toEqual(['/calculator', '/reading', '/reading/compatibility'])
    for (const fact of ['$0', '$9.90', '$14.90', 'How you pay', 'Stripe', 'No subscription']) expect(text).toContain(fact)
    expect(text).not.toMatch(BANNED_COPY)
  })

  it('leaves out the reading for two while that is switched off', async () => {
    const { links, text } = await mountOffer('true', '')
    expect(links).toEqual(['/calculator', '/reading'])
    expect(text).not.toContain('$14.90')
    expect(text).not.toContain('reading for two')
  })

  it('says nothing about paying while nothing is on sale', async () => {
    const { links, text } = await mountOffer('', 'true')
    expect(links).toEqual(['/calculator'])
    expect(text).not.toContain('$9.90')
    expect(text).not.toContain('$14.90')
    expect(text).not.toContain('Stripe')
    expect(text).toContain('on sale yet')
  })

  it("does not link a reading page to itself, and tracks the other reading's link", async () => {
    const gtag = vi.fn()
    window.gtag = gtag
    const { wrapper, links } = await mountOffer('true', 'true', { current: 'personal' })
    expect(links).toEqual(['/calculator', '/reading/compatibility'])
    await wrapper.findAllComponents(RouterLinkStub)[1]!.trigger('click')
    expect(gtag).toHaveBeenCalledWith('event', 'reading_cta_click', { placement: 'test_spot_pair' })
  })
})
