<script setup lang="ts">
// One of the five elements as a small smiling character: leaf, flame, hill, bell, drop.
// Decorative: the element's name is always written next to it.
import type { ZodiacElement } from '@/types'

defineProps<{ element: ZodiacElement }>()
</script>

<template>
  <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
    <g v-if="element === 'wood'">
      <path d="M40 74V60" stroke="#2f7d46" stroke-width="5" stroke-linecap="round" />
      <path d="M40 6c20 10 28 24 26 38-2 13-13 21-26 21s-24-8-26-21C12 30 20 16 40 6z" fill="#7cc98a" />
      <path d="M40 14v20M40 26l9-7M40 30l-9-7" stroke="#2f7d46" stroke-width="2.5" stroke-linecap="round" fill="none" opacity=".55" />
    </g>
    <g v-else-if="element === 'fire'">
      <path d="M42 4c2 14 24 22 24 44 0 16-12 26-26 26S14 64 14 48c0-12 8-18 12-28 4 4 6 7 7 11 5-6 9-15 9-27z" fill="#f58a4b" />
      <path d="M41 34c2 8 13 12 13 23 0 9-6 15-14 15s-14-6-14-15c0-6 4-10 6-15 3 2 4 4 5 6 2-4 4-8 4-14z" fill="#ffd27a" />
    </g>
    <g v-else-if="element === 'earth'">
      <path d="M4 70c6-26 18-52 34-54 18-2 30 28 38 54z" fill="#d9a35f" />
      <path d="M25 29c4-7 8-12 13-13 7-1 13 5 18 14-4 4-7 0-10 3s-6 3-9-1-8 2-12-3z" fill="#fff3dc" />
      <path d="M8 70c2-6 8-8 12-4 4-5 10-4 12 4z" fill="#8fc98a" />
    </g>
    <g v-else-if="element === 'metal'">
      <circle cx="40" cy="10" r="6" fill="none" stroke="#7b8ba1" stroke-width="4" />
      <path d="M40 14c17 0 23 14 23 28 0 9 3 13 7 18H10c4-5 7-9 7-18 0-14 6-28 23-28z" fill="#bccadb" />
      <path d="M8 60h64" stroke="#7b8ba1" stroke-width="6" stroke-linecap="round" />
      <circle cx="40" cy="69" r="6" fill="#f2b84b" />
      <path d="M25 30c2-5 5-8 9-9" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8" />
    </g>
    <g v-else>
      <path d="M40 5c12 16 25 28 25 43 0 15-11 26-25 26S15 63 15 48C15 33 28 21 40 5z" fill="#8fc4f2" />
      <path d="M25 46c0-7 3-12 7-17" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8" />
    </g>

    <!-- The same friendly face on all five -->
    <circle cx="32" cy="48" r="2.8" fill="#38221a" />
    <circle cx="48" cy="48" r="2.8" fill="#38221a" />
    <path d="M35 54q5 5 10 0" fill="none" stroke="#38221a" stroke-width="2.6" stroke-linecap="round" />
    <circle cx="26.5" cy="53.5" r="3.4" fill="#ee7f70" opacity=".55" />
    <circle cx="53.5" cy="53.5" r="3.4" fill="#ee7f70" opacity=".55" />
  </svg>
</template>
