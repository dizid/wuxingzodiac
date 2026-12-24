<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import { getProfileBySlug, loadSignContent } from '@/lib/sign-content'
import { withArticle } from '@/lib/grammar'
import { useElementTheme } from '@/composables/useElementTheme'
import type { SignContentV2, ZodiacElement } from '@/types'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import ShareBar from '@/components/ui/ShareBar.vue'

const route = useRoute()
const sign = route.params.sign as string

const profile = getProfileBySlug(sign)!
const content = ref<SignContentV2 | null>(null)

// Apply element theme
const elementRef = computed<ZodiacElement | null>(() => profile?.element ?? null)
useElementTheme(elementRef)

// Condensed personality: first 3-4 sentences from personality.body
const condensedPersonality = computed(() => {
  if (!content.value?.personality?.body) return ''
  const sentences = content.value.personality.body.split('. ')
  return sentences.slice(0, 4).join('. ') + (sentences.length > 4 ? '.' : '')
})

// SEO meta tags — static for SSG pre-rendering
const siteUrl = 'https://wuxingzodiac.me'
useHead({
  title: `I'm ${withArticle(profile.name)} — ${profile.tagline}`,
  meta: [
    { name: 'description', content: `Discover the ${profile.name} — ${profile.tagline}. Find your Chinese zodiac sign and element at Wu Xing Zodiac.` },
    { property: 'og:title', content: `I'm ${withArticle(profile.name)} — ${profile.tagline}` },
    { property: 'og:description', content: `Discover the ${profile.name} — ${profile.tagline}. Find your Chinese zodiac sign and element at Wu Xing Zodiac.` },
    { property: 'og:image', content: `${siteUrl}/og/${sign}.png` },
    { property: 'og:url', content: `${siteUrl}/result/${sign}` },
    { property: 'og:type', content: 'article' },
    { property: 'og:site_name', content: 'Wu Xing Zodiac' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: `I'm ${withArticle(profile.name)} — ${profile.tagline}` },
    { name: 'twitter:description', content: `Discover the ${profile.name} — ${profile.tagline}. Find your Chinese zodiac sign and element at Wu Xing Zodiac.` },
    { name: 'twitter:image', content: `${siteUrl}/og/${sign}.png` },
  ],
  link: [
    { rel: 'canonical', href: `${siteUrl}/result/${sign}` },
  ],
})

onMounted(async () => {
  try {
    content.value = await loadSignContent(sign)
  } catch {
    // Content may not be available yet; page still renders with profile data
  }
})
</script>

<template>
  <div class="min-h-screen gradient-element-bg">
    <div class="max-w-2xl mx-auto px-4 py-16 md:py-24">

      <!-- Hero -->
      <section class="text-center mb-10">
        <p class="text-ash-450 text-sm uppercase tracking-widest mb-2">Your Chinese Zodiac Sign</p>
        <h1 class="element-text font-display text-4xl md:text-5xl lg:text-6xl font-bold mb-3">
          {{ profile.name }}
        </h1>
        <p class="text-ash-300 text-xl md:text-2xl font-display mb-2">
          {{ profile.tagline }}
        </p>
        <p class="text-ash-450 text-lg">{{ profile.chineseName }}</p>
      </section>

      <!-- At-a-Glance card -->
      <section class="glass rounded-2xl p-6 md:p-8 mb-8">
        <h2 class="font-display text-lg font-bold text-ash-100 mb-4">At a Glance</h2>
        <div class="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span class="text-ash-450 block">Element</span>
            <span class="text-ash-100 font-semibold capitalize">{{ profile.element }}</span>
          </div>
          <div>
            <span class="text-ash-450 block">Animal</span>
            <span class="text-ash-100 font-semibold capitalize">{{ profile.animal }}</span>
          </div>
          <div>
            <span class="text-ash-450 block">Archetype</span>
            <span class="text-ash-100 font-semibold">{{ profile.tagline }}</span>
          </div>
          <div>
            <span class="text-ash-450 block">Years</span>
            <span class="text-ash-100 font-semibold">{{ profile.years.join(', ') }}</span>
          </div>
          <div v-if="content?.atAGlance?.coreStrength" class="col-span-2">
            <span class="text-ash-450 block">Core Strength</span>
            <span class="text-ash-100 font-semibold">{{ content.atAGlance.coreStrength }}</span>
          </div>
        </div>
      </section>

      <!-- Condensed personality -->
      <section v-if="condensedPersonality" class="glass rounded-2xl p-6 md:p-8 mb-8">
        <h2 class="font-display text-lg font-bold text-ash-100 mb-4">Personality</h2>
        <p class="text-ash-300 leading-relaxed">{{ condensedPersonality }}</p>
      </section>

      <!-- Personal reading -->
      <ReadingCTA placement="result_page" :sign-name="profile.name" />

      <!-- CTA Buttons -->
      <section class="space-y-3 mb-10 mt-8">
        <RouterLink
          :to="`/zodiac/${sign}`"
          class="btn-element block w-full text-center text-lg py-3"
        >
          Read Your Full Profile
        </RouterLink>
        <RouterLink
          to="/calculator"
          class="block w-full text-center text-lg py-3 border border-ash-500 text-ash-200 hover:border-ash-300 hover:text-ash-100 rounded-xl transition-all"
        >
          Discover Your Own Element
        </RouterLink>
      </section>

      <!-- Share your result (share-bar--001): result text from the DeepSeek
           viral-hooks list (T-0839); only the sign, never the paid reading. -->
      <section>
        <ShareBar
          class="text-ash-300"
          :url="`${siteUrl}/result/${sign}`"
          :title="`I'm ${withArticle(profile.name)} — ${profile.tagline}`"
          :text="`I'm ${withArticle(profile.name)} in the Chinese five elements. Get your free element and animal:`"
          heading="Share Your Result"
        />
      </section>

    </div>
  </div>
</template>
