<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { zodiacElements, zodiacAnimals } from '@/lib/zodiac-data'
import NewsletterForm from '@/components/ui/NewsletterForm.vue'
import ShareBar from '@/components/ui/ShareBar.vue'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import { READING_PATH, READING_PRICE, READING_PAGE_COUNT } from '@/lib/reading-offer'
import { useHomeSeo, HOME_FAQ_ENTRIES } from '@/composables/useSignSeo'
import { useUserSign } from '@/composables/useUserSign'

useHomeSeo()

const { userSign } = useUserSign()

const elements = zodiacElements
const animals = zodiacAnimals

const howItWorks = [
  { step: 1, title: 'Enter Your Birthdate', description: 'Provide your date of birth to calculate your lunar zodiac year.' },
  { step: 2, title: 'Discover Your Element + Animal', description: 'Find which of the 60 unique element-animal combinations is yours.' },
  { step: 3, title: 'Read Your Complete Profile', description: 'Explore personality traits, compatibility, career insights, and more.' },
]
</script>

<template>
  <div class="min-h-screen">
    <!-- Hero Section -->
    <section class="flex flex-col items-center justify-center px-4 pt-20 pb-16 md:pt-28 md:pb-24 text-center">
      <h1 class="multi-element-text font-display text-5xl md:text-7xl lg:text-8xl font-bold mb-6">
        Find your sign. Then get the full reading.
      </h1>
      <!-- Hero copy from T-0864 (T-0895, Dec 2026): free calculator first, then the paid reading -->
      <p class="text-ash-400 text-lg md:text-xl max-w-2xl mb-10">
        Free sign calculator, then a personal {{ READING_PAGE_COUNT }}-page PDF reading written for you by name,
        delivered by email. {{ READING_PRICE }} once, no subscription.
      </p>
      <div class="flex flex-wrap justify-center gap-4">
        <RouterLink to="/calculator" class="btn-element text-lg px-8 py-3">
          Find Your Sign (Free)
        </RouterLink>
        <ReadingCTA variant="button" placement="home_hero" />
        <RouterLink to="/compatibility" class="text-lg px-8 py-3 border border-ash-500 text-ash-200 hover:border-ash-300 hover:text-ash-100 rounded-lg transition-all">
          Check Compatibility
        </RouterLink>
        <RouterLink
          to="/zodiac"
          class="btn-element text-lg px-8 py-3"
          style="--btn-from: var(--color-ash-700); --btn-to: var(--color-ash-600); --btn-text: #ffffff; --btn-glow-rgb: 148, 163, 184;"
        >
          Browse All Signs
        </RouterLink>
      </div>
      <!-- Plain "what is this" answer, quotable by visitors and AI search engines (GEO) -->
      <p class="text-ash-400 text-base max-w-2xl mt-10 leading-relaxed">
        Wu Xing Zodiac (wuxingzodiac.me) is a free guide to the Chinese zodiac through the five elements:
        Wood, Fire, Earth, Metal and Water. Each of the 12 animal signs meets each element once in the
        60-year cycle, so there are 60 signs. Enter your birth date to find yours, read its profile and
        check compatibility with any other sign; an optional
        <RouterLink :to="READING_PATH" class="underline hover:text-ash-200">personal PDF reading</RouterLink>
        costs {{ READING_PRICE }}.
      </p>
    </section>

    <!-- Personalized Welcome (shown if user has saved their sign) -->
    <section v-if="userSign" class="px-4 pb-8 max-w-xl mx-auto">
      <div
        :data-element="userSign.element"
        class="glass element-glow rounded-2xl p-6 text-center"
      >
        <p class="text-ash-450 text-sm uppercase tracking-widest mb-1">Welcome back</p>
        <h2 class="element-text font-display text-2xl md:text-3xl font-bold mb-1">
          {{ userSign.name }}
        </h2>
        <p class="text-ash-400 text-sm mb-4">{{ userSign.chineseName }} &mdash; {{ userSign.tagline }}</p>
        <div class="flex flex-wrap justify-center gap-3">
          <RouterLink :to="`/zodiac/${userSign.slug}`" class="btn-element px-5 py-2 text-sm">
            Your Profile
          </RouterLink>
          <RouterLink :to="`/compatibility?sign=${userSign.slug}`" class="px-5 py-2 text-sm border border-ash-500 text-ash-200 hover:border-ash-300 hover:text-ash-100 rounded-lg transition-all">
            Check Compatibility
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- Element Wheel Section -->
    <section class="px-4 py-12 max-w-5xl mx-auto">
      <h2 class="font-display text-2xl md:text-3xl font-bold text-center text-ash-100 mb-8">
        The Five Elements
      </h2>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
        <RouterLink
          v-for="el in elements"
          :key="el.element"
          :to="`/zodiac/element/${el.element}`"
          :data-element="el.element"
          class="glass rounded-xl p-5 text-center element-glow transition-transform hover:scale-105 block"
        >
          <div class="text-4xl mb-2">{{ el.emoji }}</div>
          <div class="element-text font-display font-bold text-lg">{{ el.name }}</div>
          <div class="text-ash-450 text-sm mt-1">{{ el.chinese }}</div>
          <div class="text-ash-400 text-xs mt-2">12 Signs &rarr;</div>
        </RouterLink>
      </div>
    </section>

    <!-- Featured: 2026 Year of the Fire Horse -->
    <section class="px-4 py-12 max-w-4xl mx-auto">
      <div data-element="fire" class="glass element-glow rounded-2xl p-8 md:p-12 text-center">
        <div class="text-5xl mb-4">🐎🔥</div>
        <h2 class="element-text font-display text-3xl md:text-4xl font-bold mb-4">
          2026: Year of the Fire Horse
        </h2>
        <p class="text-ash-300 text-lg mb-6 max-w-2xl mx-auto">
          2026 is the Year of the Fire Horse — the rarest and most powerful sign in the Chinese zodiac.
          Born only once every 60 years, Fire Horses are legendary for their untamable spirit and fierce independence.
        </p>
        <div class="flex flex-wrap justify-center gap-4">
          <RouterLink to="/zodiac/fire-horse" class="btn-element px-6 py-3">
            Read About Fire Horse &rarr;
          </RouterLink>
          <a
            href="https://firehorse.info"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-element px-6 py-3"
            style="--btn-from: var(--color-ash-700); --btn-to: var(--color-ash-600); --btn-text: #ffffff; --btn-glow-rgb: 148, 163, 184;"
          >
            Visit firehorse.info
          </a>
        </div>
      </div>
    </section>

    <!-- Personal Reading -->
    <section class="px-4 py-12 max-w-3xl mx-auto">
      <ReadingCTA placement="home_block" />
    </section>

    <!-- Compatibility Section -->
    <section class="px-4 py-16 text-center">
      <h2 class="multi-element-text font-display text-3xl md:text-4xl font-bold mb-4">
        Zodiac Compatibility
      </h2>
      <p class="text-ash-400 text-lg max-w-2xl mx-auto mb-8">
        Discover how your Chinese zodiac sign pairs with others. Check compatibility scores powered by the Wu Xing five-element system.
      </p>
      <RouterLink to="/compatibility" class="btn-element text-lg px-8 py-3">
        Check Compatibility
      </RouterLink>
    </section>

    <!-- Animal Carousel -->
    <section class="px-4 py-12 max-w-5xl mx-auto">
      <h2 class="font-display text-2xl md:text-3xl font-bold text-center text-ash-100 mb-8">
        The Twelve Animals
      </h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        <RouterLink
          v-for="a in animals"
          :key="a.animal"
          :to="`/zodiac/animal/${a.animal}`"
          class="glass rounded-xl p-5 text-center transition-transform hover:scale-105 block"
        >
          <div class="text-4xl mb-2">{{ a.emoji }}</div>
          <div class="font-display font-bold text-ash-100">{{ a.name }}</div>
          <div class="text-ash-450 text-sm">{{ a.chinese }}</div>
        </RouterLink>
      </div>
    </section>

    <!-- Newsletter Section -->
    <section class="px-4 py-12 max-w-4xl mx-auto">
      <div class="glass rounded-2xl p-8 md:p-12 text-center">
        <h2 class="multi-element-text font-display text-3xl md:text-4xl font-bold mb-4">
          Stay in the Loop
        </h2>
        <p class="text-ash-300 text-lg mb-8 max-w-2xl mx-auto">
          Leave your email and we'll write when there's a new zodiac guide or offer.
        </p>
        <NewsletterForm />
      </div>
    </section>

    <!-- How It Works Section -->
    <section class="px-4 py-12 max-w-4xl mx-auto">
      <h2 class="font-display text-2xl md:text-3xl font-bold text-center text-ash-100 mb-10">
        How It Works
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div
          v-for="item in howItWorks"
          :key="item.step"
          class="glass rounded-xl p-6 text-center"
        >
          <div class="text-3xl font-display font-bold text-ash-450 mb-3">{{ item.step }}</div>
          <h3 class="font-display font-bold text-ash-100 text-lg mb-2">{{ item.title }}</h3>
          <p class="text-ash-400 text-sm">{{ item.description }}</p>
        </div>
      </div>
    </section>

    <!-- FAQ Section -->
    <section class="px-4 py-12 pb-20 max-w-3xl mx-auto">
      <h2 class="font-display text-2xl md:text-3xl font-bold text-center text-ash-100 mb-10">
        Frequently Asked Questions
      </h2>
      <div class="space-y-4">
        <div
          v-for="faq in HOME_FAQ_ENTRIES"
          :key="faq.question"
          class="glass rounded-xl p-6"
        >
          <h3 class="font-display font-bold text-ash-100 text-lg mb-2">{{ faq.question }}</h3>
          <p class="text-ash-400 text-sm">{{ faq.answer }}</p>
        </div>
      </div>
    </section>

    <!-- Share bar (share-bar--001); neutral text from the DeepSeek
         viral-hooks list (T-0839). -->
    <section class="px-4 pb-20 max-w-3xl mx-auto">
      <ShareBar
        class="text-ash-300"
        url="https://wuxingzodiac.me/"
        title="Wu Xing Zodiac"
        text="No fate stuff, just a fun self-reflection read."
        heading="Share Wu Xing Zodiac"
      />
    </section>
  </div>
</template>
