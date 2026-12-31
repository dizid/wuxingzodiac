// The path from a free result to a paid reading (T-1091): the CTA sits right under
// the result, the calculator's birth date reaches the order form, and GA4 gets
// begin_checkout and purchase exactly once.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { useUserSign } from '@/composables/useUserSign'
import CompatibilityPage from '@/pages/CompatibilityPage.vue'
import CalculatorPage from '@/pages/CalculatorPage.vue'
import ReportDownloadPage from '@/pages/ReportDownloadPage.vue'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import ReadingIntakeForm from '@/components/readings/ReadingIntakeForm.vue'
import { loadReadingBirthDate, saveReadingBirthDate } from '@/lib/reading-prefill'

const route = vi.hoisted(() => ({
  name: '',
  params: {} as Record<string, string>,
  query: {} as Record<string, string>,
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@unhead/vue', () => ({ useHead: vi.fn(), useSeoMeta: vi.fn() }))

const gtag = vi.fn()
const global = { stubs: { RouterLink: RouterLinkStub } }
const eventsNamed = (name: string) => gtag.mock.calls.filter((call) => call[1] === name)

function stubFetch(body: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
}

beforeEach(() => {
  gtag.mockClear()
  window.gtag = gtag
  localStorage.clear()
  sessionStorage.clear()
  // The visitor's sign is shared module state: don't let one test leave it for the next
  useUserSign().clearUserSign()
  route.query = {}
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(window, 'gtag')
})

describe('calculator result', () => {
  async function calculate(picks: { month?: number; day?: number }) {
    const wrapper = mount(CalculatorPage, { global })
    await wrapper.find('#calc-birth-year').setValue(1984)
    if (picks.month) await wrapper.find('#calc-birth-month').setValue(picks.month)
    if (picks.day) await wrapper.find('#calc-birth-day').setValue(picks.day)
    await wrapper.find('button.btn-element').trigger('click')
    return wrapper
  }

  it('offers the personal reading for the own sign, with samples and payment facts', async () => {
    const cta = (await calculate({ month: 6, day: 12 })).findComponent(ReadingCTA)
    expect(cta.text()).toContain('Your personal Wood Rat reading')
    expect(cta.text()).toContain('An 8-page personalized PDF')
    expect(cta.text()).toContain('$9.90')
    expect(cta.text()).toContain('One-time payment, no subscription. Delivered by email')
    expect(cta.findAll('img')).toHaveLength(3)
  })

  it('passes a picked birth date on to the order form', async () => {
    await calculate({ month: 6, day: 12 })
    const form = mount(ReadingIntakeForm, { global })
    await flushPromises()
    expect((form.find('#reading-birthdate').element as HTMLInputElement).value).toBe('1984-06-12')
  })

  it('does not pass on the 1 January default, and forgets an earlier date', async () => {
    saveReadingBirthDate('1990-05-14')
    await calculate({})
    expect(loadReadingBirthDate()).toBe('')
  })
})

describe('compatibility result', () => {
  function openPair() {
    route.name = 'compatibility-pair'
    route.params = { slugA: 'fire-dragon', slugB: 'fire-horse' }
    return mount(CompatibilityPage, { global })
  }

  it('shows the reading right after the overview, before the detailed sections', () => {
    const text = openPair().text()
    const cta = text.indexOf('Fire Dragon or Fire Horse? Get your personal reading')
    expect(cta).toBeGreaterThan(text.indexOf('Overview'))
    expect(cta).toBeLessThan(text.indexOf('Wu Xing Element Interaction'))
    // One reading card on the page, not a second one at the bottom
    expect(text.match(/WuXing Personal Reading/g)).toHaveLength(1)
  })

  it("uses the visitor's own sign when the calculator already found it", () => {
    useUserSign().setUserSign('fire-horse')
    expect(openPair().text()).toContain('Your personal Fire Horse reading')
  })
})

describe('reading birth date prefill', () => {
  it.each(['2043-01-02', '1984-02-31', 'not a date'])('ignores %s, which the order form would refuse', (date) => {
    saveReadingBirthDate(date)
    expect(loadReadingBirthDate()).toBe('')
  })
})

describe('begin_checkout', () => {
  async function submitForm() {
    const wrapper = mount(ReadingIntakeForm, { global })
    await wrapper.find('#reading-name').setValue('Anna')
    await wrapper.find('#reading-birthdate').setValue('1990-05-14')
    await wrapper.find('#reading-email').setValue('anna@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  it('is sent once the checkout exists, without personal data', async () => {
    // A hash URL: jsdom can "navigate" to it
    stubFetch({ url: '#stripe-checkout' })
    await submitForm()
    expect(eventsNamed('begin_checkout')).toEqual([['event', 'begin_checkout', {
      currency: 'USD',
      value: 9.9,
      items: [{ item_id: 'personal-reading', item_name: 'WuXing Personal Reading', price: 9.9, quantity: 1, item_variant: 'metal-horse' }],
    }]])
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/anna|1990/i)
  })

  it('is not sent when the checkout is refused', async () => {
    stubFetch({ error: 'No' }, 400)
    await submitForm()
    expect(eventsNamed('begin_checkout')).toHaveLength(0)
    // The existing event keeps working
    expect(eventsNamed('blueprint_purchase_click')).toHaveLength(1)
  })
})

describe('purchase', () => {
  const paidReading = {
    status: 'delivered', productName: 'Personal Reading', signName: 'Metal Horse',
    signSlug: 'metal-horse', email: 'a•••@example.com', orderRef: 'WX-7', amount: 9.9, currency: 'USD',
  }

  async function openPage(query: Record<string, string>) {
    route.query = query
    const wrapper = mount(ReportDownloadPage, { global })
    await flushPromises()
    wrapper.unmount()
  }

  it('is sent with the paid amount, once per order even after a reload', async () => {
    stubFetch(paidReading)
    await openPage({ session_id: 'cs_1' })
    await openPage({ session_id: 'cs_1' })
    expect(eventsNamed('purchase')).toEqual([['event', 'purchase', {
      transaction_id: 'WX-7',
      currency: 'USD',
      value: 9.9,
      items: [{ item_id: 'personal-reading', item_name: 'WuXing Personal Reading', price: 9.9, quantity: 1, item_variant: 'metal-horse' }],
    }]])

    stubFetch({ ...paidReading, orderRef: 'WX-8' })
    await openPage({ session_id: 'cs_2' })
    expect(eventsNamed('purchase')).toHaveLength(2)
  })

  it('is not sent for an unpaid order or a legacy Blueprint link', async () => {
    stubFetch({ error: 'Payment not completed' }, 402)
    await openPage({ session_id: 'cs_unpaid' })
    stubFetch({ status: 'ready', productName: 'Elemental Blueprint', signName: 'Fire Horse', signSlug: 'fire-horse', downloadToken: 't' })
    await openPage({ session: 'cs_legacy' })
    expect(eventsNamed('purchase')).toHaveLength(0)
  })
})
