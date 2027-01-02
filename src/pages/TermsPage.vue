<script setup lang="ts">
import { usePageSeo } from '@/composables/useSignSeo'
// The "broken file" promise lives in reading-offer.ts with the other offer facts
import { READING_FIX_PROMISE } from '@/lib/reading-offer'

usePageSeo(
  'Terms of Service',
  'Terms of service for Wu Xing Zodiac — digital product purchases, content disclaimer, and usage terms.',
  '/terms',
)
</script>

<template>
  <div class="min-h-screen">
    <div class="max-w-3xl mx-auto px-4 py-16 md:py-24">
      <h1 class="font-display text-4xl md:text-5xl font-bold text-ash-100 mb-4">
        Terms of Service
      </h1>
      <p class="text-ash-450 mb-10">Last updated: January 2, 2027</p>

      <div class="space-y-8 text-ash-300 leading-relaxed">
        <section>
          <h2 class="font-display text-xl font-bold text-ash-100 mb-3">Acceptance of Terms</h2>
          <p>
            By accessing and using Wu Xing Zodiac ("the Site"), you accept and agree to be bound by these
            Terms of Service. If you do not agree to these terms, please do not use the Site.
          </p>
        </section>

        <section>
          <h2 class="font-display text-xl font-bold text-ash-100 mb-3">Content Disclaimer</h2>
          <p>
            All zodiac profiles, compatibility analyses, personality descriptions, and other astrological
            content on this Site are provided for <strong class="text-ash-100">entertainment and educational
            purposes only</strong>. This content should not be considered as professional medical, financial,
            psychological, or legal advice. Always consult qualified professionals for matters relating to
            health, finances, or legal decisions.
          </p>
        </section>

        <section>
          <h2 class="font-display text-xl font-bold text-ash-100 mb-3">Digital Product Purchases</h2>
          <p class="mb-3">
            The WuXing Personal Reading and the WuXing Compatibility Reading (for two people) are personalized PDFs, delivered by email. By purchasing a reading,
            you agree to the following:
          </p>
          <ul class="list-disc list-inside space-y-2 text-ash-400">
            <li>A personal reading is based on your Chinese zodiac birth-year sign and the five elements (Wu Xing), and written for you using the name you provide. Your birth day and month are only used to place you on the correct side of the Lunar New Year. It is not a full birth chart (BaZi / Four Pillars) analysis.</li>
            <li>A compatibility reading is based on the birth-year signs of two people and the five elements, and written using both names you provide. Only enter another person's details if they are fine with that. It is not relationship counselling.</li>
            <li>Your reading is emailed to you as a PDF shortly after purchase. Keep the email &mdash; we don't store a copy.</li>
            <li>{{ READING_FIX_PROMISE }}</li>
            <li>Your reading is for personal use only and may not be redistributed, resold, or shared publicly.</li>
            <li>Payment processing is handled securely by Stripe. We do not store your payment details.</li>
          </ul>
        </section>

        <section>
          <h2 class="font-display text-xl font-bold text-ash-100 mb-3">Intellectual Property</h2>
          <p>
            All content on this Site — including text, graphics, design elements, zodiac profiles, and
            compatibility analyses — is the intellectual property of Wu Xing Zodiac. You may not reproduce,
            distribute, or create derivative works from our content without prior written permission, except
            for personal, non-commercial use.
          </p>
        </section>

        <section>
          <h2 class="font-display text-xl font-bold text-ash-100 mb-3">Limitation of Liability</h2>
          <p>
            Wu Xing Zodiac is provided "as is" without warranties of any kind, either express or implied.
            We do not warrant that the Site will be uninterrupted, error-free, or free of harmful components.
            In no event shall Wu Xing Zodiac be liable for any indirect, incidental, special, or consequential
            damages arising from your use of the Site or any digital products purchased through it.
          </p>
        </section>

        <section>
          <h2 class="font-display text-xl font-bold text-ash-100 mb-3">Changes to Terms</h2>
          <p>
            We reserve the right to update these Terms of Service at any time. Changes will be posted on this
            page with an updated "Last updated" date. Continued use of the Site after changes constitutes
            acceptance of the revised terms.
          </p>
        </section>
      </div>
    </div>
  </div>
</template>
