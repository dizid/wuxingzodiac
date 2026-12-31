// ============================================
// WUXING PERSONAL READING — shared offer facts
// ============================================
// One place for what every reading CTA and the /reading landing page say,
// so the price, page count and URL can't drift apart.

/**
 * Feature flag: set the READING_LIVE env var to "true" (Netlify build env,
 * then redeploy) to sell the reading on /reading. Unset or anything else = off:
 * /reading collects launch-notification emails instead.
 */
export const READING_LIVE: boolean = import.meta.env.READING_LIVE === 'true'

/** The one stable URL every CTA and social post links to. */
export const READING_PATH = '/reading'

export const READING_PRICE = '$9.90'
export const READING_PAGE_COUNT = 8

/** READING_PRICE as a number, in USD, for analytics events */
export const READING_PRICE_USD = Number(READING_PRICE.replace(/^\$/, ''))

/**
 * Sample pages shown on /reading and in the CTAs under free results.
 * Rendered from the sample reading PDF (test name "Anna", born 14 May 1990).
 * Each .jpg has -400.webp and -640.webp copies next to it in public/reading/.
 */
export const READING_SAMPLE_PAGES = [
  { src: '/reading/sample-anna-cover.jpg', caption: 'The cover, with your name and sign', alt: 'Sample cover page: a reading for Anna, Metal Horse, The Armored Charger, with the Chinese characters 庚午' },
  { src: '/reading/sample-anna-elements.jpg', caption: 'Your five elements', alt: 'Sample page "Your Five Elements": element strength bars for Metal, Water, Earth, Wood and Fire, with what each means for Anna' },
  { src: '/reading/sample-anna-love.jpg', caption: 'How you love', alt: 'Sample page "How You Love": love style, what Anna needs, her best matches and what to watch out for' },
]

/**
 * What we promise if a reading file has a problem, shown in the Terms of
 * Service (/terms). Keep it friendly and low-friction (Marc, 2026-10-21):
 * no policy or finality wording anywhere in the buying flow.
 */
export const READING_FIX_PROMISE =
  "If something is wrong with your reading file, reply to the email and we'll fix it or send a new one."

/**
 * Buttondown tag for the launch waitlist. The newsletter-subscribe function
 * only accepts tags on its own allowlist, so keep the two in sync.
 */
export const READING_WAITLIST_TAG = 'reading-waitlist'

/**
 * Product structured data (JSON-LD) for /reading, so search results can show the
 * reading's name and price. Only used while the reading is on sale. The price is
 * read from READING_PRICE ('$9.90'), so the page and the data can't drift apart.
 */
export function readingProductJsonLd(siteUrl: string, description: string): Record<string, unknown> {
  const amount = READING_PRICE.replace(/^\$/, '')
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'WuXing Personal Reading',
    description,
    image: [`${siteUrl}/reading/sample-anna-cover.jpg`],
    brand: { '@type': 'Brand', name: 'WuXing Zodiac' },
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}${READING_PATH}`,
      price: amount,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
  }
}
