// ============================================
// WUXING PERSONAL READING — shared offer facts
// ============================================
// One place for what every reading CTA and the /reading landing page say,
// so the price, page count and URL can't drift apart.

/**
 * Feature flag, read at build time: "true" sells the reading on /reading, anything
 * else = off: /reading collects launch-notification emails instead.
 * `npm run build` uses "true" when READING_LIVE is not set, so a laptop build can't
 * take the reading off sale by accident (T-1342). To stop selling, set it to "false"
 * in Netlify (the create-checkout function reads it there) and redeploy.
 */
export const READING_LIVE: boolean = import.meta.env.READING_LIVE === 'true'

/** The one stable URL every CTA and social post links to. */
export const READING_PATH = '/reading'

export const READING_PRICE = '$9.90'
export const READING_PAGE_COUNT = 8

/**
 * The Compatibility Reading for two people (T-1058): its own build-time
 * switch, COMPATIBILITY_READING_LIVE=true (needs READING_LIVE too). Off =
 * no buy button on the pair pages and /reading/compatibility says "coming
 * soon"; create-checkout also refuses it without STRIPE_COMPATIBILITY_PRICE_ID.
 */
export const COMPATIBILITY_READING_LIVE: boolean =
  READING_LIVE && import.meta.env.COMPATIBILITY_READING_LIVE === 'true'
export const COMPATIBILITY_READING_PATH = '/reading/compatibility'
export const COMPATIBILITY_READING_PRICE = '$14.90'
export const COMPATIBILITY_READING_PAGE_COUNT = 8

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
