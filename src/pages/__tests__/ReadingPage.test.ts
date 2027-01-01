import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createHead } from '@unhead/vue/client'
import type { Component } from 'vue'

// Vitest runs from the project root
const PUBLIC_DIR = resolve(process.cwd(), 'public')
// The order form ships with the personal-reading code; it may or may not be on this branch
const INTAKE_FORM_PRESENT = existsSync(resolve(process.cwd(), 'src/components/readings/ReadingIntakeForm.vue'))

// No birth-chart, BaZi, expert or master claims, no fake urgency or scarcity.
// "Birth chart" may only appear in the FAQ line that says it isn't one.
const BIRTH_CHART_DISCLAIMER = "It isn't a full birth chart"
const BANNED_COPY = /bazi|birth[- ]chart|four pillars|expert|master|limited|hurry|last chance|only \d+ left|today only/i
// No friction (Marc, 2026-10-21): never mention refunds, finality or a waiver
const BANNED_POLICY_COPY = /sales are final|refund|withdraw|waive|14-day/i

/** Import ReadingPage fresh, so READING_LIVE is re-read from the stubbed env */
async function mountReadingPage(readingLive?: string) {
  vi.resetModules()
  if (readingLive !== undefined) vi.stubEnv('READING_LIVE', readingLive)
  const { default: ReadingPage } = await import('@/pages/ReadingPage.vue') as { default: Component }
  return mount(ReadingPage, {
    global: {
      plugins: [createHead()],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('ReadingPage (/reading)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  describe('READING_LIVE unset (default)', () => {
    beforeEach(() => {
      vi.stubEnv('READING_LIVE', '')
    })

    it('main action is the launch waitlist, not checkout', async () => {
      const wrapper = await mountReadingPage()
      const buttons = wrapper.findAll('button').map(button => button.text())
      expect(buttons).toContain('Get notified when it launches')
      expect(buttons.some(label => label.includes('Get your reading'))).toBe(false)
      expect(wrapper.find('input[type="email"]').exists()).toBe(true)
    })

    it('hides the Stripe checkout FAQ while not on sale', async () => {
      const text = (await mountReadingPage()).text()
      expect(text).not.toContain('How is it delivered?')
      expect(text).not.toContain('Stripe')
    })

    it('links the free calculator', async () => {
      const wrapper = await mountReadingPage()
      const calculatorLink = wrapper.findAllComponents(RouterLinkStub).find(link => link.props('to') === '/calculator')
      expect(calculatorLink?.text()).toContain('Try the free sign calculator')
    })

    it('waitlist signup goes through the newsletter endpoint tagged reading-waitlist', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: true, message: "You're on the list!" }), { status: 200 }),
      )
      vi.stubGlobal('fetch', fetchMock)

      const wrapper = await mountReadingPage()
      await wrapper.find('input[type="email"]').setValue('anna@example.com')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(fetchMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
      expect(url).toBe('/api/newsletter/subscribe')
      expect(JSON.parse(init.body as string)).toMatchObject({ email: 'anna@example.com', tags: ['reading-waitlist'] })
      expect(wrapper.text()).toContain("You're on the list!")
    })
  })

  it('READING_LIVE=true shows the order button only when the order form exists', async () => {
    const wrapper = await mountReadingPage('true')
    const buttons = wrapper.findAll('button').map(button => button.text())
    if (INTAKE_FORM_PRESENT) {
      expect(buttons.some(label => label.includes('Get your reading'))).toBe(true)
      expect(buttons).not.toContain('Get notified when it launches')
      // The checkout FAQ comes back once the reading is on sale
      expect(wrapper.text()).toContain('pay securely through Stripe')
      expect(wrapper.text()).not.toMatch(BANNED_POLICY_COPY)
    } else {
      // Without the form there is nothing to buy with, so it stays on the waitlist
      expect(buttons).toContain('Get notified when it launches')
      expect(wrapper.text()).not.toContain('Stripe')
    }
  })

  // T-1117: a tap on the order button before the page had started did nothing
  it.runIf(INTAKE_FORM_PRESENT)('the order button works before the page has started: /reading?order=1 opens the form', async () => {
    const closed = await mountReadingPage('true')
    const orderButton = closed.findAll('button').find(button => button.text().includes('Get your reading'))!
    expect(orderButton.attributes()).toMatchObject({ type: 'submit', name: 'order', value: '1' })
    const form = closed.findAll('form').find(candidate => candidate.element.contains(orderButton.element))!
    expect(form.attributes()).toMatchObject({ action: '/reading', method: 'get' })

    window.history.replaceState(null, '', '/reading?order=1')
    try {
      const opened = await mountReadingPage('true')
      await vi.waitFor(() => expect(opened.find('#reading-name').exists()).toBe(true))
    } finally {
      window.history.replaceState(null, '', '/')
    }
  })

  it('explains the offer honestly: 8 pages, by name, $9.90, email, FAQ and disclaimer', async () => {
    const text = (await mountReadingPage('')).text()
    expect(text).toContain('8-page personalized PDF based on your birth-year sign and the five elements')
    expect(text).toContain('written to you by name')
    expect(text).toContain('$9.90')
    expect(text).toContain('delivered by email')
    expect(text).toContain("What isn't it?")
    // No friction (Marc, 2026-10-21): no refund FAQ and no policy or finality wording
    expect(text).not.toContain('Can I get a refund?')
    expect(text).not.toMatch(BANNED_POLICY_COPY)
    expect(text).toContain('for entertainment and self-reflection')
    expect(text).toContain(BIRTH_CHART_DISCLAIMER)
    expect(text.replace(BIRTH_CHART_DISCLAIMER, '')).not.toMatch(BANNED_COPY)
  })

  it('shows 3 sample pages for Anna, each an optimized image in public/', async () => {
    const images = (await mountReadingPage('')).findAll('img')
    expect(images).toHaveLength(3)
    for (const image of images) {
      const src = image.attributes('src')!
      expect(src).toMatch(/^\/reading\/sample-anna-.+\.jpg$/)
      expect(image.attributes('alt')).toContain('Anna')
      const file = `${PUBLIC_DIR}${src}`
      expect(existsSync(file)).toBe(true)
      expect(statSync(file).size).toBeLessThan(200 * 1024)
    }
  })

  // T-0224: from 1 January the reading covers the coming zodiac year, and the page says so
  describe('year section', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('November 2026: the 2026 Fire Horse year until the next Lunar New Year', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
      const wrapper = await mountReadingPage()
      await flushPromises()
      const text = wrapper.text()
      expect(text).toContain('Your 2026 Fire Horse year')
      expect(text).toContain('what to focus on until the next Lunar New Year.')
      expect(text).toContain('your 2026 outlook')
    })

    it('January 2027: the 2027 Fire Goat year, from 6 February 2027', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
      const wrapper = await mountReadingPage()
      await flushPromises()
      const text = wrapper.text()
      expect(text).toContain('Your 2027 Fire Goat year')
      expect(text).toContain('what to focus on in the year that starts on 6 February 2027.')
      expect(text).toContain('your 2027 outlook')
      expect(text).not.toContain('Fire Horse year')
    })
  })
})
