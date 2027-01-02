<script setup lang="ts">
// Free 2027 Fire Goat share card: birth date in, a picture to save or send out.
// The card is drawn in the browser; nothing the visitor types is sent anywhere.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import { usePageSeo } from '@/composables/useSignSeo'
import { useElementTheme } from '@/composables/useElementTheme'
import { useAnalytics } from '@/composables/useAnalytics'
import {
  CARD_HEIGHT, CARD_WIDTH, GOAT_CARD_PATH, MAX_NAME_LENGTH,
  drawGoatCard, goatCardFor, type GoatCard,
} from '@/lib/goat-card'
import type { ZodiacElement } from '@/types'

usePageSeo(
  'Free 2027 Year of the Fire Goat Card',
  'Make a free 2027 Fire Goat card with your Chinese zodiac sign and its traditional tie with the Goat. Save the picture or send it to a friend. No sign-up.',
  GOAT_CARD_PATH,
)
useElementTheme(ref<ZodiacElement | null>('fire'))

const { trackEvent } = useAnalytics()

const FIRST_YEAR = 1924
const LAST_YEAR = 2027
const years = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, index) => LAST_YEAR - index)
const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const name = ref('')
const day = ref<number | null>(null)
const month = ref<number | null>(null)
const year = ref<number | null>(null)
const card = ref<GoatCard | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const status = ref('')
const canShareFiles = ref(false)

const daysInMonth = computed(() =>
  month.value ? new Date(year.value ?? 2000, month.value, 0).getDate() : 31,
)
watch(daysInMonth, max => {
  if (day.value && day.value > max) day.value = max
})

const shareUrl = `https://wuxingzodiac.me${GOAT_CARD_PATH}`
const fileName = computed(() => `fire-goat-2027-${card.value?.slug ?? 'card'}.png`)

onMounted(() => {
  const probe = new File([], 'card.png', { type: 'image/png' })
  canShareFiles.value = !!navigator.canShare?.({ files: [probe] })
})

async function draw() {
  const context = canvas.value?.getContext('2d')
  if (!context || !card.value) return
  drawGoatCard(context, card.value, name.value)
}

async function makeCard() {
  if (!year.value || !month.value || !day.value) return
  card.value = goatCardFor(year.value, month.value, day.value)
  status.value = ''
  await nextTick()
  // Web fonts must be ready before they can be painted; system fonts if they fail
  await Promise.allSettled([
    document.fonts.load('700 72px Cinzel'),
    document.fonts.load('400 40px Inter'),
    document.fonts.load('600 40px Inter'),
    document.fonts.load('700 40px Inter'),
  ])
  await draw()
  canvas.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  trackEvent('goat_card_created', { sign: card.value.slug })
}

watch(name, draw)

function cardBlob(): Promise<Blob | null> {
  return new Promise(resolve => {
    if (!canvas.value) resolve(null)
    else canvas.value.toBlob(resolve, 'image/png')
  })
}

async function saveCard() {
  const blob = await cardBlob()
  if (!blob) {
    status.value = 'Sorry, the picture could not be made. Try a screenshot instead.'
    return
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName.value
  link.click()
  // Give the browser a moment to start the download before freeing the picture
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  trackEvent('goat_card_save', { sign: card.value?.slug })
}

async function shareCard() {
  const blob = await cardBlob()
  if (!blob) return saveCard()
  try {
    await navigator.share({
      files: [new File([blob], fileName.value, { type: 'image/png' })],
      text: `My 2027 Fire Goat card. Make yours free: ${shareUrl}`,
    })
    trackEvent('goat_card_share', { sign: card.value?.slug })
  } catch (error) {
    // Closing the share sheet is not a problem; anything else falls back to saving
    if ((error as DOMException).name !== 'AbortError') await saveCard()
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareUrl)
    status.value = 'Link copied.'
    trackEvent('goat_card_copy_link')
  } catch {
    status.value = `Copy this link: ${shareUrl}`
  }
}
</script>

<template>
  <div class="min-h-screen gradient-element-bg">
    <div class="max-w-xl mx-auto px-4 py-12 md:py-20">
      <header class="text-center mb-8">
        <p class="text-ash-400 text-sm uppercase tracking-widest mb-2">Free &middot; no sign-up</p>
        <h1 class="element-text font-display text-3xl md:text-5xl font-bold mb-3">
          Your 2027 Fire Goat card
        </h1>
        <p class="text-ash-300">
          Enter your birth date and get a cheerful card with your Chinese zodiac sign and its
          traditional tie with the Goat. Save it or send it to someone you like.
        </p>
      </header>

      <form class="glass rounded-2xl p-5 md:p-6 space-y-4" @submit.prevent="makeCard">
        <fieldset>
          <legend class="text-ash-200 text-sm font-semibold mb-2">Your birth date</legend>
          <div class="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
            <select v-model="day" required aria-label="Day" class="card-field">
              <option :value="null" disabled>Day</option>
              <option v-for="value in daysInMonth" :key="value" :value="value">{{ value }}</option>
            </select>
            <select v-model="month" required aria-label="Month" class="card-field">
              <option :value="null" disabled>Month</option>
              <option v-for="(label, index) in months" :key="label" :value="index + 1">{{ label }}</option>
            </select>
            <select v-model="year" required aria-label="Year" class="card-field">
              <option :value="null" disabled>Year</option>
              <option v-for="value in years" :key="value" :value="value">{{ value }}</option>
            </select>
          </div>
        </fieldset>

        <label class="block">
          <span class="text-ash-200 text-sm font-semibold">First name <span class="text-ash-400 font-normal">(optional)</span></span>
          <input
            v-model="name"
            type="text"
            autocomplete="given-name"
            :maxlength="MAX_NAME_LENGTH"
            class="card-field w-full mt-2"
          >
        </label>

        <button type="submit" class="btn-element w-full">Make my free card</button>
        <p class="text-ash-400 text-xs text-center">Your date and name stay on your device.</p>
      </form>

      <section v-show="card" class="mt-8" aria-label="Your card">
        <canvas
          ref="canvas"
          :width="CARD_WIDTH"
          :height="CARD_HEIGHT"
          class="w-full h-auto rounded-2xl scroll-mt-20"
          role="img"
          :aria-label="card ? `2027 Fire Goat card: ${card.signName}. ${card.label}. ${card.line}` : 'Your card'"
        />
        <div class="flex flex-col sm:flex-row gap-3 mt-4">
          <button v-if="canShareFiles" type="button" class="btn-element flex-1" @click="shareCard">
            Send my card
          </button>
          <button type="button" class="card-button flex-1" @click="saveCard">Save picture</button>
          <button type="button" class="card-button flex-1" @click="copyLink">Copy link</button>
        </div>
        <p class="text-ash-300 text-sm text-center mt-3" aria-live="polite">{{ status }}</p>
        <p v-if="card" class="text-center mt-2">
          <RouterLink :to="`/zodiac/${card.slug}`" class="element-text underline">
            Read the free {{ card.signName }} profile
          </RouterLink>
        </p>
      </section>

      <div class="mt-10">
        <p class="text-ash-300 text-sm text-center mb-3">
          The card and the sign profiles are free. The personal reading is the paid extra.
        </p>
        <ReadingCTA placement="goat_card" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.card-field {
  min-width: 0;
  min-height: 2.75rem;
  border-radius: 0.75rem;
  border: 1px solid #525252;
  background: #171717;
  color: #f5f5f5;
  padding: 0.5rem 0.75rem;
  /* 16px keeps iPhones from zooming in on focus */
  font-size: 1rem;
}
.card-button {
  min-height: 2.75rem;
  border-radius: 0.75rem;
  border: 1px solid #737373;
  color: #f5f5f5;
  padding: 0.5rem 1rem;
}
</style>
