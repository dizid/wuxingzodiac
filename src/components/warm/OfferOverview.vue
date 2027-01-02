<script setup lang="ts">
// What's free, what's paid and how you pay, on the homepage and both reading pages.
// Facts (prices, page counts, on/off switches) come from src/lib/reading-offer.ts.
// Copy rules as in ReadingCTA: honest facts only, no urgency, no birth-chart claims, and
// no policy wording (Marc, 2026-10-21).
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import StepArt from './StepArt.vue'
import { useAnalytics } from '@/composables/useAnalytics'
import {
  READING_LIVE,
  READING_PATH,
  READING_PRICE,
  READING_PAGE_COUNT,
  COMPATIBILITY_READING_LIVE,
  COMPATIBILITY_READING_PATH,
  COMPATIBILITY_READING_PRICE,
  COMPATIBILITY_READING_PAGE_COUNT,
} from '@/lib/reading-offer'

const props = defineProps<{
  /** Where the block sits, sent with the reading_cta_click event */
  placement: string
  /** The reading this page already sells: its card says so instead of linking to itself */
  current?: 'personal' | 'compatibility'
}>()

const { trackReadingCtaClick } = useAnalytics()

const freeItems = [
  'Your sign, from your birth date',
  'All 60 sign profiles',
  'A compatibility check for any two signs',
  'Every guide on the blog',
]

// Each card only while its own reading is on sale
const paidCards = computed(() => [
  ...(READING_LIVE ? [{
    id: 'personal' as const,
    title: 'Personal Reading',
    price: READING_PRICE,
    text: `An ${READING_PAGE_COUNT}-page PDF about your sign, written to you by name. Also nice as a gift.`,
    to: READING_PATH,
    placement: props.placement,
  }] : []),
  ...(COMPATIBILITY_READING_LIVE ? [{
    id: 'compatibility' as const,
    title: 'Compatibility Reading',
    price: COMPATIBILITY_READING_PRICE,
    text: `An ${COMPATIBILITY_READING_PAGE_COUNT}-page PDF for the two of you, written to you both by name.`,
    to: COMPATIBILITY_READING_PATH,
    placement: `${props.placement}_pair`,
  }] : []),
])

const paySteps = [
  { art: 'details' as const, title: 'Fill in a short form', text: `First name, birth date and your email.${COMPATIBILITY_READING_LIVE ? ' For a reading for two: both names and dates.' : ''}` },
  { art: 'pay' as const, title: 'Pay once', text: 'On Stripe’s secure checkout page. No subscription, no account.' },
  { art: 'inbox' as const, title: 'Check your inbox', text: 'Your PDF comes to you by email.' },
]
</script>

<template>
  <section class="px-4 py-12 max-w-5xl mx-auto" aria-labelledby="offer-heading">
    <h2 id="offer-heading" class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-3">
      What&rsquo;s free and what&rsquo;s paid
    </h2>
    <p class="text-ash-300 text-center max-w-xl mx-auto mb-8">
      Most of this site is free. You only pay if you&rsquo;d like a reading written for you.
    </p>

    <div class="grid gap-5" :class="['max-w-md mx-auto', 'md:grid-cols-2', 'md:grid-cols-3'][paidCards.length]">
      <!-- Free -->
      <div class="offer-free rounded-3xl p-6 flex flex-col">
        <h3 class="font-display text-xl font-bold text-ash-100">Free</h3>
        <p class="font-display text-4xl font-bold text-ash-100 mt-1 mb-4">$0</p>
        <ul class="space-y-2 mb-6">
          <li v-for="item in freeItems" :key="item" class="flex gap-2 text-ash-200">
            <svg class="w-5 h-5 mt-0.5 shrink-0" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="9" fill="#15703a" />
              <path d="M6 10.5l3 3 5.5-6.5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {{ item }}
          </li>
        </ul>
        <p class="text-ash-300 text-sm mb-4 mt-auto">No account needed.</p>
        <RouterLink to="/calculator" class="btn-outline text-center">Find my sign</RouterLink>
      </div>

      <!-- Paid -->
      <div v-for="card in paidCards" :key="card.id" class="glass rounded-3xl p-6 flex flex-col">
        <h3 class="font-display text-xl font-bold text-ash-100">{{ card.title }}</h3>
        <p class="mt-1 mb-4">
          <span class="font-display text-4xl font-bold text-ash-100">{{ card.price }}</span>
          <span class="text-ash-300"> once</span>
        </p>
        <p class="text-ash-200 mb-6">{{ card.text }}</p>
        <p v-if="card.id === current" class="offer-current mt-auto rounded-full text-center font-semibold px-4 py-3">
          You&rsquo;re looking at this one
        </p>
        <RouterLink
          v-else
          :to="card.to"
          class="btn-element text-center mt-auto"
          :aria-label="`See what’s inside the ${card.title}`"
          @click="trackReadingCtaClick(card.placement)"
        >
          See what&rsquo;s inside
        </RouterLink>
      </div>
    </div>

    <!-- How you pay: only while there is something to buy -->
    <div v-if="paidCards.length" class="offer-pay rounded-3xl p-6 md:p-8 mt-5">
      <h3 class="font-display text-2xl font-bold text-center text-ash-100 mb-6">How you pay</h3>
      <ol class="grid gap-6 sm:grid-cols-3">
        <li v-for="step in paySteps" :key="step.title" class="flex sm:flex-col items-center sm:text-center gap-4 sm:gap-2">
          <StepArt :name="step.art" class="w-24 shrink-0" />
          <div>
            <p class="font-semibold text-ash-100">{{ step.title }}</p>
            <p class="text-ash-300 text-sm">{{ step.text }}</p>
          </div>
        </li>
      </ol>
    </div>
    <p v-else class="text-ash-300 text-center mt-5">The reading isn&rsquo;t on sale yet.</p>
  </section>
</template>

<style scoped>
.offer-free {
  background: #e9f5df;
  border: 1px solid #c9e3b8;
}

.offer-current {
  background: #fff0d9;
  color: var(--color-ash-200);
}

.offer-pay {
  background: #fff0d9;
  border: 1px solid #f4dcb6;
}
</style>
