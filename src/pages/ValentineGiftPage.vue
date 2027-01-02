<script setup lang="ts">
// /reading/valentine — the Compatibility Reading given as a gift (T-1276): same
// product and price, plus a delivery date, message and optional recipient email.
// Selling only where COMPATIBILITY_READING_LIVE is on, otherwise "coming soon" + noindex.
import { ref, nextTick, onMounted, defineAsyncComponent, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import { usePageSeo } from '@/composables/useSignSeo'
import { useAnalytics } from '@/composables/useAnalytics'
import {
  COMPATIBILITY_READING_LIVE,
  COMPATIBILITY_READING_PATH,
  COMPATIBILITY_READING_PRICE,
  COMPATIBILITY_READING_PAGE_COUNT,
} from '@/lib/reading-offer'

const PAGE_PATH = '/reading/valentine'

usePageSeo(
  `Valentine Gift Reading for Two — ${COMPATIBILITY_READING_PRICE}`,
  `A Valentine gift for the two of you: an ${COMPATIBILITY_READING_PAGE_COUNT}-page Chinese zodiac compatibility PDF with your message, emailed on the day you pick. ${COMPATIBILITY_READING_PRICE}.`,
  PAGE_PATH,
)
if (!COMPATIBILITY_READING_LIVE) {
  useHead({ meta: [{ name: 'robots', content: 'noindex' }] })
}

const { trackEvent } = useAnalytics()

const formModules = import.meta.glob<{ default: Component }>('@/components/readings/CompatibilityIntakeForm.vue')
const loadForm = Object.values(formModules)[0]
const IntakeForm = COMPATIBILITY_READING_LIVE && loadForm ? defineAsyncComponent(loadForm) : null

const showForm = ref(false)
const actionSection = ref<HTMLElement | null>(null)
async function openForm() {
  showForm.value = true
  trackEvent('reading_form_open', { source: 'valentine_gift_page' })
  await nextTick()
  actionSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Same as /reading: a tap before the page has started loads ?order=1 and opens the form
onMounted(() => {
  if (IntakeForm && new URLSearchParams(window.location.search).has('order')) openForm()
})

const steps = [
  { title: 'Tell us about you two', detail: 'Both first names and birth dates.' },
  { title: 'Make it a gift', detail: 'Pick the day it arrives, add a message and, if you like, their email address.' },
  { title: 'It arrives on the day', detail: 'A PDF written to you both by name, with your message on the cover.' },
]
</script>

<template>
  <div class="min-h-screen">
    <section class="px-4 pt-16 pb-10 md:pt-24 text-center">
      <p class="text-ash-400 text-xs font-semibold uppercase tracking-widest mb-3">Valentine gift</p>
      <h1 class="multi-element-text font-display text-4xl md:text-6xl font-bold mb-5">Give them your story as a pair</h1>
      <p class="text-ash-300 text-lg md:text-xl max-w-2xl mx-auto mb-3">
        An {{ COMPATIBILITY_READING_PAGE_COUNT }}-page reading for the two of you, based on both Chinese zodiac signs
        and the five elements. It covers love, communication, making up and five things to do together.
      </p>
      <p class="text-ash-200 text-lg mb-8">
        <span class="font-semibold">{{ COMPATIBILITY_READING_PRICE }}</span>
        <span class="text-ash-400"> &middot; one payment &middot; emailed on the day you choose</span>
      </p>
      <div ref="actionSection" class="max-w-xl mx-auto scroll-mt-20">
        <template v-if="IntakeForm">
          <div v-if="showForm" class="glass rounded-2xl p-5 md:p-8">
            <component :is="IntakeForm" gift />
          </div>
          <form v-else :action="PAGE_PATH" method="get">
            <button type="submit" name="order" value="1" class="btn-element text-lg px-8 py-3" @click.prevent="openForm">
              Give the reading &mdash; {{ COMPATIBILITY_READING_PRICE }}
            </button>
          </form>
        </template>
        <p v-else class="text-ash-400">Coming soon. Meanwhile, the free pair pages show your match.</p>
      </div>
    </section>

    <section class="px-4 py-8 max-w-3xl mx-auto">
      <ol class="glass rounded-2xl p-6 md:p-8 space-y-4">
        <li v-for="(step, index) in steps" :key="step.title" class="flex gap-4">
          <span class="text-ash-450 font-mono text-sm pt-0.5">{{ index + 1 }}</span>
          <div>
            <h2 class="text-ash-100 font-semibold">{{ step.title }}</h2>
            <p class="text-ash-400 text-sm">{{ step.detail }}</p>
          </div>
        </li>
      </ol>
    </section>

    <section class="px-4 pt-4 pb-14 text-center">
      <img
        src="/reading/sample-pair-cover-640.webp"
        alt="Sample cover: a Compatibility Reading for Anna & Ben, Metal Horse + Metal Goat"
        width="640"
        height="905"
        loading="lazy"
        class="w-64 h-auto mx-auto rounded-xl ring-1 ring-ash-800 shadow-lg"
      />
      <p class="text-ash-400 text-sm mt-3 mb-6">A sample cover. Yours will show your names and your message.</p>
      <RouterLink :to="COMPATIBILITY_READING_PATH" class="text-sm font-medium text-ash-300 underline underline-offset-4 hover:text-ash-100">
        See more sample pages &rarr;
      </RouterLink>
      <p class="text-ash-450 text-xs max-w-md mx-auto mt-6">
        Based on your two birth-year signs and the Wu Xing five elements. For entertainment and self-reflection.
      </p>
    </section>
  </div>
</template>
