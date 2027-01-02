<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { zodiacElements, zodiacAnimals } from '@/lib/zodiac-data'
import NewsletterForm from '@/components/ui/NewsletterForm.vue'
import ShareBar from '@/components/ui/ShareBar.vue'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import HeroArt from '@/components/warm/HeroArt.vue'
import StepArt from '@/components/warm/StepArt.vue'
import ElementFriend from '@/components/warm/ElementFriend.vue'
import OfferOverview from '@/components/warm/OfferOverview.vue'
import { READING_PATH, READING_PRICE, READING_PAGE_COUNT } from '@/lib/reading-offer'
import { useHomeSeo, HOME_FAQ_ENTRIES } from '@/composables/useSignSeo'
import { useUserSign } from '@/composables/useUserSign'
import { useWarmTheme } from '@/composables/useWarmTheme'

useHomeSeo()
useWarmTheme()

const { userSign } = useUserSign()

const elements = zodiacElements
const animals = zodiacAnimals

const howItWorks = [
  { art: 'birthday' as const, title: 'Tell us your birthday', description: 'Just the date. No name, no email, no account.' },
  { art: 'sign' as const, title: 'Meet your sign', description: 'One of 60: your animal and your element together, like Metal Horse or Water Rabbit.' },
  { art: 'profile' as const, title: 'Read all about it', description: 'Personality, love, work and your best matches. The whole profile is free.' },
]

// Soft colours behind the twelve animals, in turn
const animalTints = ['#ffe3cf', '#e6f3dc', '#fff0c9', '#e0eefb']
</script>

<template>
  <div class="min-h-screen">
    <!-- Hero Section -->
    <section class="px-4 pt-10 pb-8 md:pt-14 max-w-6xl mx-auto">
      <div class="grid md:grid-cols-2 items-center gap-6 md:gap-10">
        <div class="text-center md:text-left">
          <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-ash-100 mb-5 leading-tight">
            Which Chinese zodiac sign are you?
          </h1>
          <p class="text-ash-300 text-lg md:text-xl mb-7">
            Enter your birth date to meet your animal and your element. It&rsquo;s free, and you don&rsquo;t need an account.
          </p>
          <div class="flex flex-wrap justify-center md:justify-start gap-3">
            <RouterLink to="/calculator" class="btn-element text-lg text-center">
              Find Your Sign (Free)
            </RouterLink>
            <ReadingCTA variant="button" placement="home_hero" />
          </div>
          <p class="text-ash-300 mt-4">
            The reading is a personal {{ READING_PAGE_COUNT }}-page PDF, written to you by name and sent by email.
            You pay {{ READING_PRICE }} once, no subscription.
          </p>
          <p class="mt-5 flex flex-wrap justify-center md:justify-start gap-x-6 gap-y-2 font-medium">
            <RouterLink to="/compatibility" class="warm-link">Check Compatibility</RouterLink>
            <RouterLink to="/zodiac" class="warm-link">Browse All Signs</RouterLink>
          </p>
        </div>
        <HeroArt class="w-full max-w-md md:max-w-none mx-auto h-auto" />
      </div>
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
          <RouterLink :to="`/compatibility?sign=${userSign.slug}`" class="btn-outline btn-small text-sm">
            Check Compatibility
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- How It Works Section -->
    <section class="px-4 py-12 max-w-5xl mx-auto">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-8">
        How It Works
      </h2>
      <ol class="grid grid-cols-1 md:grid-cols-3 gap-5">
        <li
          v-for="item in howItWorks"
          :key="item.title"
          class="glass rounded-3xl p-6 flex md:flex-col items-center md:text-center gap-4 md:gap-3"
        >
          <StepArt :name="item.art" class="w-24 md:w-32 shrink-0" />
          <div>
            <h3 class="font-display font-bold text-ash-100 text-xl mb-1">{{ item.title }}</h3>
            <p class="text-ash-300">{{ item.description }}</p>
          </div>
        </li>
      </ol>
    </section>

    <!-- Free, paid, how you pay -->
    <OfferOverview placement="home_block" />

    <!-- Element Wheel Section -->
    <section class="px-4 py-12 max-w-5xl mx-auto">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-3">
        The Five Elements
      </h2>
      <p class="text-ash-300 text-center mb-8">Your birth year comes with one of these five.</p>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
        <RouterLink
          v-for="el in elements"
          :key="el.element"
          :to="`/zodiac/element/${el.element}`"
          :data-element="el.element"
          class="glass rounded-3xl p-5 text-center element-glow transition-transform hover:scale-105 block last:col-span-2 md:last:col-span-1"
        >
          <ElementFriend :element="el.element" class="w-20 h-20 mx-auto mb-2" />
          <div class="element-text font-display font-bold text-lg">{{ el.name }}</div>
          <div class="text-ash-450 text-sm mt-1">{{ el.chinese }}</div>
          <div class="text-ash-400 text-sm mt-2">12 Signs &rarr;</div>
        </RouterLink>
      </div>
    </section>

    <!-- Featured: 2026 Year of the Fire Horse -->
    <section class="px-4 py-12 max-w-4xl mx-auto">
      <div data-element="fire" class="glass element-glow rounded-3xl p-6 md:p-12 text-center">
        <div class="text-5xl mb-4">🐎🔥</div>
        <h2 class="element-text font-display text-3xl md:text-4xl font-bold mb-4">
          2026: Year of the Fire Horse
        </h2>
        <p class="text-ash-300 text-lg mb-6 max-w-2xl mx-auto">
          It comes round once every 60 years, and Fire Horses are known for their free spirit. The year runs through
          5 February 2027. After that it&rsquo;s the turn of the
          <RouterLink to="/blog/2027-year-of-the-fire-goat" class="warm-link">Fire Goat</RouterLink>.
        </p>
        <div class="flex flex-wrap justify-center gap-4">
          <RouterLink to="/zodiac/fire-horse" class="btn-element px-6 py-3">
            Read About Fire Horse &rarr;
          </RouterLink>
          <a
            href="https://firehorse.info"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-outline"
          >
            Visit firehorse.info
          </a>
        </div>
      </div>
    </section>

    <!-- Compatibility Section -->
    <section class="px-4 py-16 text-center">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-ash-100 mb-4">
        Zodiac Compatibility
      </h2>
      <p class="text-ash-300 text-lg max-w-2xl mx-auto mb-8">
        You and your partner, your best friend or your mom: pick two signs and see how they get along. Free for any pair.
      </p>
      <RouterLink to="/compatibility" class="btn-element text-lg px-8 py-3">
        Check Compatibility
      </RouterLink>
    </section>

    <!-- Animal Carousel -->
    <section class="px-4 py-12 max-w-5xl mx-auto">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-3">
        The Twelve Animals
      </h2>
      <p class="text-ash-300 text-center mb-8">Tap yours to say hello.</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        <RouterLink
          v-for="(a, index) in animals"
          :key="a.animal"
          :to="`/zodiac/animal/${a.animal}`"
          class="glass rounded-3xl p-5 text-center transition-transform hover:scale-105 block"
        >
          <div
            class="w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center text-4xl"
            :style="{ background: animalTints[index % animalTints.length] }"
            aria-hidden="true"
          >{{ a.emoji }}</div>
          <div class="font-display font-bold text-ash-100">{{ a.name }}</div>
          <div class="text-ash-450 text-sm">{{ a.chinese }}</div>
        </RouterLink>
      </div>
    </section>

    <!-- Newsletter Section -->
    <section class="px-4 py-12 max-w-4xl mx-auto">
      <div class="glass rounded-3xl p-6 md:p-12 text-center">
        <h2 class="font-display text-3xl md:text-4xl font-bold text-ash-100 mb-4">
          Stay in the Loop
        </h2>
        <p class="text-ash-300 text-lg mb-8 max-w-2xl mx-auto">
          Leave your email and we'll write when there's a new zodiac guide or offer.
        </p>
        <NewsletterForm />
      </div>
    </section>

    <!-- FAQ Section -->
    <section class="px-4 py-12 pb-20 max-w-3xl mx-auto">
      <h2 class="font-display text-3xl md:text-4xl font-bold text-center text-ash-100 mb-8">
        Frequently Asked Questions
      </h2>
      <!-- Plain "what is this" answer, quotable by visitors and AI search engines (GEO) -->
      <p class="text-ash-300 mb-8 leading-relaxed">
        Wu Xing Zodiac (wuxingzodiac.me) is a free guide to the Chinese zodiac through the five elements:
        Wood, Fire, Earth, Metal and Water. Each of the 12 animal signs meets each element once in the
        60-year cycle, so there are 60 signs. Enter your birth date to find yours, read its profile and
        check compatibility with any other sign; an optional
        <RouterLink :to="READING_PATH" class="warm-link">personal PDF reading</RouterLink>
        costs {{ READING_PRICE }}.
      </p>
      <div class="space-y-4">
        <div
          v-for="faq in HOME_FAQ_ENTRIES"
          :key="faq.question"
          class="glass rounded-3xl p-6"
        >
          <h3 class="font-display font-bold text-ash-100 text-lg mb-2">{{ faq.question }}</h3>
          <p class="text-ash-300">{{ faq.answer }}</p>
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
