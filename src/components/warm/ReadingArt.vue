<script setup lang="ts">
// Drawing for the two reading pages: a letter being read with tea, by one goat or by a
// goat and a horse together (pair). Decorative only.
defineProps<{ pair?: boolean }>()
</script>

<template>
  <svg viewBox="0 0 360 230" aria-hidden="true" focusable="false">
    <ellipse cx="180" cy="128" rx="166" ry="94" fill="#ffe6c4" />
    <circle cx="286" cy="48" r="24" fill="#ffd27a" />
    <g fill="#e2572b" class="warm-float" :style="pair ? 'translate: -44px 22px' : undefined">
      <path d="M78 70c-11-8-15-12-15-18a7.5 7.5 0 0115-2 7.5 7.5 0 0115 2c0 6-4 10-15 18z" />
      <path v-if="pair" d="M112 46c-8-6-11-9-11-13a5.5 5.5 0 0111-2 5.5 5.5 0 0111 2c0 4-3 7-11 13z" fill="#f7a08f" />
    </g>

    <!-- Horse friend, only for two -->
    <g v-if="pair" transform="translate(66 20)">
      <path d="M128 196c-4-40 8-66 42-66s48 26 44 66z" fill="#c9773f" />
      <path d="M146 62c-5-13-3-23 3-28 8 5 12 13 12 23zM194 62c5-13 3-23-3-28-8 5-12 13-12 23z" fill="#c9773f" />
      <path d="M170 48c22 0 32 15 31 37-2 25-12 47-31 47s-29-22-31-47c-1-22 9-37 31-37z" fill="#d98a50" />
      <path d="M170 101c15 0 24 8 24 18 0 11-10 17-24 17s-24-6-24-17c0-10 9-18 24-18z" fill="#f7d9b5" />
      <path d="M158 42c7-8 18-8 25 0 2 12-2 25-8 35-3-7-5-10-7-13-2 3-4 5-7 7-3-9-4-19-3-29z" fill="#6d3a20" />
      <circle cx="152" cy="88" r="4" fill="#38221a" /><circle cx="188" cy="88" r="4" fill="#38221a" />
      <path d="M161 122q9 7 18 0" fill="none" stroke="#38221a" stroke-width="2.8" stroke-linecap="round" />
      <circle cx="147" cy="99" r="5" fill="#ee7f70" opacity=".5" /><circle cx="193" cy="99" r="5" fill="#ee7f70" opacity=".5" />
    </g>

    <!-- Goat -->
    <g :transform="pair ? 'translate(-122 -140)' : 'translate(-60 -140)'">
      <path d="M190 356c-6-46 10-72 50-72s56 26 50 72z" fill="#fff" />
      <path d="M216 214c-10-28-34-32-42-16 10-2 18 6 20 26zM264 214c10-28 34-32 42-16-10-2-18 6-20 26z" fill="#c98f52" />
      <path d="M198 240c-18-6-32 0-36 12 12 10 28 8 38 0zM282 240c18-6 32 0 36 12-12 10-28 8-38 0z" fill="#efcfa6" />
      <path d="M240 206c28 0 44 16 42 42-2 30-18 52-42 52s-40-22-42-52c-2-26 14-42 42-42z" fill="#fffdf8" />
      <path d="M218 212a11 11 0 0115-9 11 11 0 0118 0 11 11 0 0115 9c-6 9-14 6-18 3-5 6-11 6-15 0-4 3-11 4-15-3z" fill="#f3dcc0" />
      <path d="M216 248q6-6 12 0M252 248q6-6 12 0" fill="none" stroke="#38221a" stroke-width="3.5" stroke-linecap="round" />
      <path d="M234 264h12l-6 6z" fill="#c98f52" />
      <path d="M240 270v4M230 275q10 8 20 0" fill="none" stroke="#38221a" stroke-width="3" stroke-linecap="round" />
      <circle cx="211" cy="262" r="7" fill="#ee7f70" opacity=".5" /><circle cx="269" cy="262" r="7" fill="#ee7f70" opacity=".5" />
    </g>

    <!-- The reading, held open in front -->
    <g :transform="pair ? 'translate(0 0)' : 'translate(4 0)'">
      <path d="M176 168c-16-10-38-12-60-8v48c22-4 44-2 60 8 16-10 38-12 60-8v-48c-22-4-44-2-60 8z" fill="#fffdf9" stroke="#c98f52" stroke-width="3" stroke-linejoin="round" />
      <path d="M176 168v48" stroke="#c98f52" stroke-width="3" />
      <path d="M128 174c12-1 24 1 36 5M128 185c12-1 24 1 36 5M128 196c9-1 17 0 26 3" stroke="#dcbd98" stroke-width="4" stroke-linecap="round" fill="none" />
      <path d="M206 202c-11-8-15-12-15-18a7.5 7.5 0 0115-2 7.5 7.5 0 0115 2c0 6-4 10-15 18z" fill="#e2572b" />
    </g>

    <!-- Table and tea -->
    <path d="M40 220h280" stroke="#c98f52" stroke-width="9" stroke-linecap="round" />
    <g>
      <path d="M268 186h36v16a14 14 0 01-14 14h-8a14 14 0 01-14-14z" fill="#8fc4f2" />
      <path d="M304 191c13 0 13 15-1 15" fill="none" stroke="#8fc4f2" stroke-width="5" />
      <path d="M280 178c-5-7 5-9 0-17M293 178c-5-7 5-9 0-17" fill="none" stroke="#dcae7c" stroke-width="3" stroke-linecap="round" />
    </g>
    <g v-if="pair">
      <path d="M52 186h36v16a14 14 0 01-14 14h-8a14 14 0 01-14-14z" fill="#f7a08f" />
      <path d="M64 178c-5-7 5-9 0-17M77 178c-5-7 5-9 0-17" fill="none" stroke="#dcae7c" stroke-width="3" stroke-linecap="round" />
    </g>
  </svg>
</template>
