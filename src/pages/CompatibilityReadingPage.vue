<script setup lang="ts">
// /reading/compatibility — the paid Compatibility Reading for two people
// (T-1058). Reached from the free pair page (/compatibility/:a/:b) with
// ?a=<sign slug>&b=<sign slug>, which only sets the heading and a hint in
// the form; the order form asks both names and birth dates. Selling only
// where COMPATIBILITY_READING_LIVE is on; otherwise "coming soon" + noindex.
import { computed, ref, nextTick, onMounted, defineAsyncComponent, type Component } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import ReadingArt from '@/components/warm/ReadingArt.vue'
import OfferOverview from '@/components/warm/OfferOverview.vue'
import { useWarmTheme } from '@/composables/useWarmTheme'
import { usePageSeo } from '@/composables/useSignSeo'
import { useAnalytics } from '@/composables/useAnalytics'
import { useReadingYear } from '@/composables/useReadingYear'
import { getAllSignSlugs } from '@/lib/zodiac-data'
import {
  COMPATIBILITY_READING_LIVE,
  COMPATIBILITY_READING_PATH,
  COMPATIBILITY_READING_PRICE,
  COMPATIBILITY_READING_PAGE_COUNT,
} from '@/lib/reading-offer'

const pageDescription = `An ${COMPATIBILITY_READING_PAGE_COUNT}-page PDF for two people, based on both birth-year Chinese zodiac signs and the five elements, written to you both by name. ${COMPATIBILITY_READING_PRICE}, by email.`
usePageSeo(`Compatibility Reading for Two — ${COMPATIBILITY_READING_PRICE} PDF`, pageDescription, '/reading/compatibility')
if (!COMPATIBILITY_READING_LIVE) {
  useHead({ meta: [{ name: 'robots', content: 'noindex' }] })
}

useWarmTheme()

const route = useRoute()
const { trackEvent } = useAnalytics()
const readingYear = useReadingYear()

const formModules = import.meta.glob<{ default: Component }>('@/components/readings/CompatibilityIntakeForm.vue')
const loadForm = Object.values(formModules)[0]
const IntakeForm = COMPATIBILITY_READING_LIVE && loadForm ? defineAsyncComponent(loadForm) : null

// The two signs from the pair page, when they're real sign slugs
const validSlugs = new Set(getAllSignSlugs())
function signName(slug: string): string {
  return slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}
// The pre-built page knows no query, so the signs are filled in after mount (clean hydration)
const mounted = ref(false)
const picked = computed(() => {
  if (!mounted.value) return null
  const a = typeof route.query.a === 'string' ? route.query.a : ''
  const b = typeof route.query.b === 'string' ? route.query.b : ''
  if (!validSlugs.has(a) || !validSlugs.has(b)) return null
  return { slugs: [a, b] as [string, string], names: [signName(a), signName(b)] as [string, string] }
})

const showForm = ref(false)
const actionSection = ref<HTMLElement | null>(null)
async function openForm() {
  showForm.value = true
  trackEvent('reading_form_open', { source: 'compatibility_reading_page' })
  await nextTick()
  actionSection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

// Same as /reading: the order button is a real form button, so a tap before the page has
// started (slow phone) loads this page with ?order=1 and the form opens here.
onMounted(() => {
  mounted.value = true
  if (IntakeForm && new URLSearchParams(window.location.search).has('order')) openForm()
})

// Rendered from the sample PDF (fictional Anna, Metal Horse 1990, and Ben, Metal Goat 1991)
const samplePages = [
  { src: '/reading/sample-pair-cover.jpg', caption: 'The cover, with both names and signs', alt: 'Sample cover: a Compatibility Reading for Anna & Ben, Metal Horse + Metal Goat, with the Chinese characters 庚午 and 辛未' },
  { src: '/reading/sample-pair-pairing.jpg', caption: 'Your pairing', alt: 'Sample page "Your Pairing": chemistry, support and friction scores, the element and animal relation, and what each person brings' },
  { src: '/reading/sample-pair-conflict.jpg', caption: 'Where you clash and how to make up', alt: 'Sample page "Conflict": three friction points for Anna and Ben and three repair moves' },
]

const insidePages = computed(() => [
  { title: 'Cover', detail: 'Both names, both signs and their Chinese characters.' },
  { title: 'Your pairing', detail: 'Your chemistry, support and friction, how your elements and animals meet, and what each of you brings.' },
  { title: 'Love', detail: 'What keeps the spark alive, and what each of you needs to feel loved.' },
  { title: 'Communication', detail: 'What works between you, and your typical misreads with what to say instead.' },
  { title: 'Conflict', detail: 'Your friction points and concrete repair moves.' },
  { title: 'Money and work', detail: 'Where you work well as a team, and what to watch out for.' },
  {
    title: `Your ${readingYear.value.year} ${readingYear.value.signName} year together`,
    detail: 'How the year meets each of your signs, with opportunities and cautions for the two of you.',
  },
  { title: 'Your next steps', detail: 'Five things to do together in the next 90 days.' },
])
</script>

<template>
  <div class="min-h-screen">
    <section class="px-4 pt-8 pb-10 md:pt-12 text-center">
      <ReadingArt pair class="w-72 md:w-96 h-auto mx-auto mb-5" />
      <p class="text-ash-400 text-xs font-semibold uppercase tracking-widest mb-3">WuXing Compatibility Reading</p>
      <h1 class="font-display text-4xl md:text-6xl font-bold text-ash-100 mb-5">
        <template v-if="picked">{{ picked.names[0] }} + {{ picked.names[1] }}</template>
        <template v-else>A reading for the two of you</template>
      </h1>
      <p class="text-ash-300 text-lg md:text-xl max-w-2xl mx-auto mb-3">
        An {{ COMPATIBILITY_READING_PAGE_COUNT }}-page personalized PDF based on both your birth-year signs and the
        five elements, written to you both by name. It goes far beyond the free compatibility check.
      </p>
      <p class="text-ash-200 text-lg mb-8">
        <span class="font-semibold">{{ COMPATIBILITY_READING_PRICE }} once</span>
        <span class="text-ash-300"> &middot; delivered by email</span>
      </p>
      <div ref="actionSection" class="max-w-xl mx-auto">
        <template v-if="IntakeForm">
          <div v-if="showForm" class="glass rounded-3xl p-6 md:p-8">
            <component :is="IntakeForm" :expected-slugs="picked?.slugs" :expected-names="picked?.names" />
          </div>
          <form v-else :action="COMPATIBILITY_READING_PATH" method="get">
            <template v-if="picked">
              <input type="hidden" name="a" :value="picked.slugs[0]" />
              <input type="hidden" name="b" :value="picked.slugs[1]" />
            </template>
            <button
              type="submit"
              name="order"
              value="1"
              class="btn-element text-lg px-8 py-3"
              @click.prevent="openForm"
            >
              Get your Compatibility Reading &mdash; {{ COMPATIBILITY_READING_PRICE }}
            </button>
          </form>
        </template>
        <p v-else class="text-ash-400">Coming soon. Meanwhile, the free pair pages show your match.</p>
        <RouterLink
          :to="picked ? `/compatibility/${picked.slugs[0]}/${picked.slugs[1]}` : '/compatibility'"
          class="inline-block mt-6 text-sm font-medium text-ash-300 underline underline-offset-4 hover:text-ash-100 transition-colors"
        >
          {{ picked ? 'Back to your free pair page' : 'Try the free compatibility check' }} &rarr;
        </RouterLink>
      </div>
    </section>

    <!-- Sample pages: swipe on mobile, three columns from sm up (same as /reading) -->
    <section class="px-4 py-10 max-w-5xl mx-auto">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-2">A look inside</h2>
      <p class="text-ash-400 text-sm text-center mb-8">
        Sample pages from a reading for Anna (Metal Horse) and Ben (Metal Goat). Yours is written for you two.
      </p>
      <div
        class="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible"
        tabindex="0"
        role="region"
        aria-label="Sample pages"
      >
        <figure v-for="(page, index) in samplePages" :key="page.src" class="w-[75%] shrink-0 snap-center sm:w-auto">
          <picture class="block">
            <source
              type="image/webp"
              :srcset="`${page.src.replace(/\.jpg$/, '-400.webp')} 400w, ${page.src.replace(/\.jpg$/, '-640.webp')} 640w`"
              sizes="(min-width: 640px) 320px, 75vw"
            />
            <img
              :src="page.src"
              :alt="page.alt"
              width="640"
              height="905"
              :loading="index === 0 ? 'eager' : 'lazy'"
              class="w-full h-auto rounded-xl ring-1 ring-ash-800 shadow-lg"
            />
          </picture>
          <figcaption class="text-ash-400 text-sm text-center mt-3">{{ page.caption }}</figcaption>
        </figure>
      </div>
    </section>

    <section class="px-4 py-10 max-w-3xl mx-auto">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-8">What&rsquo;s inside</h2>
      <ol class="glass rounded-3xl p-6 md:p-8 space-y-4">
        <li v-for="(page, index) in insidePages" :key="page.title" class="flex gap-4">
          <span class="text-ash-450 font-mono text-sm pt-0.5">{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <h3 class="text-ash-100 font-semibold">{{ page.title }}</h3>
            <p class="text-ash-300">{{ page.detail }}</p>
          </div>
        </li>
      </ol>
      <p class="text-ash-450 text-xs text-center mt-6">
        Based on your two birth-year signs and the Wu Xing five elements. Not a birth chart. For entertainment
        and self-reflection, not relationship counselling or any other advice.
      </p>
    </section>

    <!-- Free, paid, how you pay (only says "pay" while this reading is on sale) -->
    <OfferOverview v-if="COMPATIBILITY_READING_LIVE" placement="compatibility_reading_page" current="compatibility" />
  </div>
</template>
