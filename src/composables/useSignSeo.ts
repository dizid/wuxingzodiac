import { clampDescription, withSiteName } from '@/lib/meta-description'
import { useHead } from '@unhead/vue'
import { computed, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { SignProfile, SignContentV2 } from '@/types'
import { READING_PRICE, READING_PAGE_COUNT } from '@/lib/reading-offer'

const SITE_NAME = 'Wu Xing Zodiac'
const SITE_URL = 'https://wuxingzodiac.me'
/** Site-wide 1200x630 share image, for pages without their own (calculator, blog, animal/element pages...). */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og/home.png`

// Shared author schema used across all sign pages: the site itself, as an
// Organization (there is no editorial team; T-0495). Keep this neutral: no
// expert, BaZi, birth-chart or Four Pillars claims.
const EDITORIAL_AUTHOR = {
  '@type': 'Organization',
  name: SITE_NAME,
  url: `${SITE_URL}/about`,
  description:
    'WuXing Zodiac: Chinese zodiac and five-elements (Wu Xing) guides for self-reflection.',
}

/**
 * Build the full JSON-LD @graph array for a sign page.
 *
 * No FAQPage here (T-0933, Dec 2026): sign pages show no FAQ section, and
 * Google's rule is that FAQ structured data must match questions visible on
 * the page. Only Home carries FAQPage, next to its visible FAQ.
 */
function buildSignGraph(
  profile: SignProfile,
  title: string,
  description: string,
  url: string,
  image: string,
): object[] {
  return [
    // Primary Article schema
    {
      '@type': 'Article',
      headline: title,
      description,
      image,
      url,
      author: {
        '@type': 'Organization',
        name: SITE_NAME,
      },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: SITE_URL,
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': url,
      },
    },
    // Author schema (the site, as an Organization)
    EDITORIAL_AUTHOR,
    // Breadcrumb navigation
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Zodiac Signs', item: `${SITE_URL}/zodiac` },
        { '@type': 'ListItem', position: 3, name: profile.name, item: url },
      ],
    },
  ]
}

/**
 * SEO for individual zodiac sign pages.
 * Sets meta tags, OG tags, Twitter card, canonical URL, and JSON-LD.
 */
export function useSignSeo(profile: SignProfile, content?: SignContentV2 | null) {
  const title = withSiteName(`${profile.name} Chinese Zodiac: Personality, Compatibility & More`)
  const description = clampDescription(content?.personality?.body
    ? `${profile.name} — ${profile.tagline}. ${content.personality.body}`
    : `${profile.name} — ${profile.tagline}. Discover the personality, compatibility, career paths, and lucky traits of the ${profile.element} ${profile.animal} in Chinese astrology.`)
  const url = `${SITE_URL}/zodiac/${profile.slug}`
  const image = `${SITE_URL}/og/${profile.slug}.png`

  useHead({
    title,
    meta: [
      { name: 'description', content: description },
      // Open Graph
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:image', content: image },
      { property: 'og:url', content: url },
      { property: 'og:type', content: 'article' },
      { property: 'og:site_name', content: SITE_NAME },
      // Twitter Card
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
    ],
    link: [
      { rel: 'canonical', href: url },
    ],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': buildSignGraph(profile, title, description, url, image),
        }),
      },
    ],
  })
}

/**
 * SEO for generic pages (calculator, compatibility, blog, etc.).
 * Accepts plain strings, or refs/getters for pages whose route params change
 * while the component stays mounted (e.g. element pages). Call once in setup.
 */
export function usePageSeo(
  title: MaybeRefOrGetter<string>,
  description: MaybeRefOrGetter<string>,
  path: MaybeRefOrGetter<string>,
) {
  useHead(computed(() => {
    const fullTitle = withSiteName(toValue(title))
    const descriptionText = clampDescription(toValue(description))
    const url = `${SITE_URL}${toValue(path)}`

    return {
      title: fullTitle,
      meta: [
        { name: 'description', content: descriptionText },
        { property: 'og:title', content: fullTitle },
        { property: 'og:description', content: descriptionText },
        { property: 'og:url', content: url },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: SITE_NAME },
        // Without an image, shared links (WhatsApp, X, Facebook, LinkedIn) show a bare text card
        { property: 'og:image', content: DEFAULT_OG_IMAGE },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: fullTitle },
        { name: 'twitter:description', content: descriptionText },
        { name: 'twitter:image', content: DEFAULT_OG_IMAGE },
      ],
      link: [
        { rel: 'canonical', href: url },
      ],
    }
  }))
}

/**
 * Reactive version of useSignSeo — call once in setup with refs.
 * useHead is invoked once and reactively updates when refs change.
 */
export function useSignSeoReactive(
  profileRef: Ref<SignProfile | undefined>,
  contentRef: Ref<SignContentV2 | null>,
) {
  useHead(computed(() => {
    const profile = profileRef.value
    if (!profile) return {}
    const content = contentRef.value
    const title = withSiteName(`${profile.name} Chinese Zodiac: Personality, Compatibility & More`)
    const description = clampDescription(content?.personality?.body
      ? `${profile.name} — ${profile.tagline}. ${content.personality.body}`
      : `${profile.name} — ${profile.tagline}. Discover the personality, compatibility, career paths, and lucky traits of the ${profile.element} ${profile.animal} in Chinese astrology.`)
    const url = `${SITE_URL}/zodiac/${profile.slug}`
    const image = `${SITE_URL}/og/${profile.slug}.png`

    return {
      title,
      meta: [
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:image', content: image },
        { property: 'og:url', content: url },
        { property: 'og:type', content: 'article' },
        { property: 'og:site_name', content: SITE_NAME },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        { name: 'twitter:image', content: image },
      ],
      link: [
        { rel: 'canonical', href: url },
      ],
      script: [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': buildSignGraph(profile, title, description, url, image),
          }),
        },
      ],
    }
  }))
}

/**
 * Homepage FAQ entries — kept in sync with the visible FAQ section
 * rendered in HomePage.vue so the FAQPage schema matches on-page content.
 */
export const HOME_FAQ_ENTRIES = [
  {
    question: 'What is Wu Xing Zodiac?',
    answer:
      'Wu Xing Zodiac combines the Chinese zodiac\'s 12 animal signs with the Wu Xing five-element system — Wood, Fire, Earth, Metal, and Water — to create 60 unique element-animal personality profiles, one for every year in the 60-year Chinese calendar cycle.',
  },
  {
    question: 'How many Chinese zodiac sign combinations are there?',
    answer:
      'There are 60 combinations in total: each of the 12 animal signs (Rat, Ox, Tiger, Rabbit, Dragon, Snake, Horse, Goat, Monkey, Rooster, Dog, Pig) paired with one of the 5 elements (Wood, Fire, Earth, Metal, Water). Your exact element-animal combination repeats only once every 60 years.',
  },
  {
    question: 'How do I find my Chinese zodiac sign and element?',
    answer:
      'Enter your birthdate in the free zodiac calculator. Because the Chinese lunar year doesn\'t start on January 1st, the calculator accounts for the exact lunar new year date so people born in January or February still get the correct sign.',
  },
  {
    question: 'How does Chinese zodiac compatibility work?',
    answer:
      'The compatibility checker compares any two of the 60 element-animal signs using pre-computed scores based on traditional animal relationships — such as the Six Harmonies and Three Harmonies — combined with the Wu Xing five-element generating and controlling cycles.',
  },
  {
    question: 'What Chinese zodiac sign is 2026?',
    answer:
      '2026 is the Year of the Fire Horse — a combination that occurs only once every 60 years and is traditionally considered one of the most powerful and independent signs in the Chinese zodiac.',
  },
  // T-0864 FAQ (T-0895, Dec 2026): the personal reading and the calculator's range
  {
    question: `What do I get for ${READING_PRICE}?`,
    answer:
      `A personal ${READING_PAGE_COUNT}-page PDF reading of your Chinese five-elements sign, written for you by name and emailed to you, usually within a few minutes. It is a one-time payment: no subscription, no account and no login.`,
  },
  {
    question: 'Can the reading be a gift?',
    answer:
      'Yes. Tick "This is a gift" on the order form and add the recipient\'s name and an optional message. The PDF comes to your email with the cover addressed to them, so you can forward or print it.',
  },
  {
    question: 'Which birth years does the calculator cover?',
    answer:
      '1924 to 2043: two full 60-year cycles. Enter your birth date and you see your sign at once.',
  },
]

export function useHomeSeo() {
  // T-0864 copy (T-0895, Dec 2026); keeps 'Chinese zodiac' in the title for search
  const title = `${SITE_NAME}: free Chinese zodiac calculator + ${READING_PRICE} reading`
  const description = `Find your Chinese five-elements sign free, then get a personal ${READING_PAGE_COUNT}-page PDF reading by email for ${READING_PRICE} once. No subscription.`

  useHead({
    title,
    meta: [
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: SITE_URL },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:image', content: DEFAULT_OG_IMAGE },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: DEFAULT_OG_IMAGE },
    ],
    link: [
      { rel: 'canonical', href: SITE_URL },
    ],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': `${SITE_URL}/#website`,
              name: SITE_NAME,
              url: SITE_URL,
              description,
              publisher: { '@id': `${SITE_URL}/#organization` },
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: `${SITE_URL}/zodiac/{search_term_string}`,
                },
                'query-input': 'required name=search_term_string',
              },
            },
            {
              '@type': 'Organization',
              '@id': `${SITE_URL}/#organization`,
              name: SITE_NAME,
              url: SITE_URL,
              logo: `${SITE_URL}/apple-touch-icon.png`,
              sameAs: ['https://firehorse.info'],
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
              ],
            },
            {
              '@type': 'FAQPage',
              mainEntity: HOME_FAQ_ENTRIES.map((entry) => ({
                '@type': 'Question',
                name: entry.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: entry.answer,
                },
              })),
            },
          ],
        }),
      },
    ],
  })
}
