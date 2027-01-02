<script setup lang="ts">
// Homepage drawing: three zodiac animals under the five elements. Decorative only.
import ElementFriend from './ElementFriend.vue'
</script>

<template>
  <svg viewBox="0 0 480 400" aria-hidden="true" focusable="false">
    <circle cx="240" cy="220" r="176" fill="#ffe6c4" />
    <circle cx="240" cy="196" r="66" fill="#ffd27a" />
    <path d="M64 226c30-118 322-118 352 0" fill="none" stroke="#e7b680" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 11" />

    <!-- Hills -->
    <path d="M30 352c40-62 120-76 190-50 66-30 170-22 230 50-60 30-340 34-420 0z" fill="#b9dca6" />
    <path d="M58 360c70-34 290-36 366 0-70 28-296 28-366 0z" fill="#93c98d" />

    <!-- Lanterns -->
    <g>
      <path d="M36 92V60M444 92V60" stroke="#8a4b22" stroke-width="3" stroke-linecap="round" />
      <g fill="#e2572b">
        <ellipse cx="36" cy="114" rx="22" ry="20" />
        <ellipse cx="444" cy="114" rx="22" ry="20" />
      </g>
      <path d="M24 94h24M24 134h24M432 94h24M432 134h24" stroke="#f2b84b" stroke-width="6" stroke-linecap="round" />
      <path d="M36 97v34M28 99c-5 10-5 20 0 30M44 99c5 10 5 20 0 30M444 97v34M436 99c-5 10-5 20 0 30M452 99c5 10 5 20 0 30" stroke="#f9a37c" stroke-width="2" fill="none" />
      <path d="M36 138v16M444 138v16" stroke="#f2b84b" stroke-width="4" stroke-linecap="round" />
    </g>

    <!-- The five elements on their arc -->
    <ElementFriend element="wood" x="52" y="150" width="62" height="62" class="warm-float" />
    <ElementFriend element="fire" x="118" y="82" width="62" height="62" class="warm-float" style="animation-delay: -1s" />
    <ElementFriend element="earth" x="208" y="54" width="64" height="64" class="warm-float" style="animation-delay: -2s" />
    <ElementFriend element="metal" x="300" y="82" width="62" height="62" class="warm-float" style="animation-delay: -3s" />
    <ElementFriend element="water" x="366" y="150" width="62" height="62" class="warm-float" style="animation-delay: -4s" />

    <!-- Horse -->
    <g>
      <path d="M100 356c-6-50 8-82 44-82s50 32 44 82z" fill="#c9773f" />
      <path d="M116 200c-6-16-4-28 4-34 9 6 14 16 14 28zM170 200c6-16 4-28-4-34-9 6-14 16-14 28z" fill="#c9773f" />
      <path d="M144 184c26 0 38 18 36 44-2 30-14 56-36 56s-34-26-36-56c-2-26 10-44 36-44z" fill="#d98a50" />
      <path d="M144 246c18 0 28 10 28 22 0 13-12 20-28 20s-28-7-28-20c0-12 10-22 28-22z" fill="#f7d9b5" />
      <path d="M130 176c8-10 22-10 30 0 2 14-2 30-10 42-3-8-5-12-8-16-3 4-5 6-8 8-4-10-6-22-4-34z" fill="#6d3a20" />
      <circle cx="122" cy="230" r="4.5" fill="#38221a" /><circle cx="166" cy="230" r="4.5" fill="#38221a" />
      <circle cx="134" cy="262" r="2.5" fill="#8a4b22" /><circle cx="154" cy="262" r="2.5" fill="#8a4b22" />
      <path d="M134 272q10 8 20 0" fill="none" stroke="#38221a" stroke-width="3" stroke-linecap="round" />
      <circle cx="116" cy="243" r="6" fill="#ee7f70" opacity=".5" /><circle cx="172" cy="243" r="6" fill="#ee7f70" opacity=".5" />
    </g>

    <!-- Rabbit -->
    <g>
      <path d="M296 356c-6-46 8-72 42-72s48 26 42 72z" fill="#fdf6ec" />
      <path d="M318 230c-14-30-16-60-4-68 13 0 20 34 18 66zM358 230c14-30 16-60 4-68-13 0-20 34-18 66z" fill="#fdf6ec" />
      <path d="M320 216c-7-20-8-38-4-44 6 4 9 24 9 42zM356 216c7-20 8-38 4-44-6 4-9 24-9 42z" fill="#f6b7a8" />
      <ellipse cx="338" cy="252" rx="42" ry="37" fill="#fffaf2" />
      <circle cx="322" cy="250" r="4.5" fill="#38221a" /><circle cx="354" cy="250" r="4.5" fill="#38221a" />
      <path d="M333 259h10l-5 6z" fill="#e9806f" />
      <path d="M338 265c-2 6-10 6-11 1M338 265c2 6 10 6 11 1" fill="none" stroke="#38221a" stroke-width="2.8" stroke-linecap="round" />
      <circle cx="312" cy="262" r="6" fill="#ee7f70" opacity=".5" /><circle cx="364" cy="262" r="6" fill="#ee7f70" opacity=".5" />
      <ellipse cx="322" cy="322" rx="11" ry="9" fill="#fffaf2" /><ellipse cx="354" cy="322" rx="11" ry="9" fill="#fffaf2" />
    </g>

    <!-- Goat, in front: 2027 is a Goat year -->
    <g>
      <path d="M188 368c-8-54 10-84 52-84s60 30 52 84z" fill="#fff" />
      <path d="M194 330a12 12 0 0116-14 12 12 0 0120-6 12 12 0 0120 0 12 12 0 0120 6 12 12 0 0116 14l6 38H188z" fill="#fff4e3" />
      <path d="M216 214c-10-28-34-32-42-16 10-2 18 6 20 26zM264 214c10-28 34-32 42-16-10-2-18 6-20 26z" fill="#c98f52" />
      <path d="M198 240c-18-6-32 0-36 12 12 10 28 8 38 0zM282 240c18-6 32 0 36 12-12 10-28 8-38 0z" fill="#efcfa6" />
      <path d="M240 206c28 0 44 16 42 42-2 30-18 52-42 52s-40-22-42-52c-2-26 14-42 42-42z" fill="#fffdf8" />
      <path d="M218 212a11 11 0 0115-9 11 11 0 0118 0 11 11 0 0115 9c-6 9-14 6-18 3-5 6-11 6-15 0-4 3-11 4-15-3z" fill="#f3dcc0" />
      <circle cx="222" cy="246" r="5" fill="#38221a" /><circle cx="258" cy="246" r="5" fill="#38221a" />
      <circle cx="223.5" cy="244.5" r="1.6" fill="#fff" /><circle cx="259.5" cy="244.5" r="1.6" fill="#fff" />
      <path d="M234 266h12l-6 6z" fill="#c98f52" />
      <path d="M240 272v4M230 277q10 8 20 0" fill="none" stroke="#38221a" stroke-width="3" stroke-linecap="round" />
      <path d="M232 297h16c0 10-4 17-8 21-4-4-8-11-8-21z" fill="#f3dcc0" />
      <circle cx="211" cy="262" r="7" fill="#ee7f70" opacity=".5" /><circle cx="269" cy="262" r="7" fill="#ee7f70" opacity=".5" />
    </g>

    <!-- Flowers -->
    <g v-for="[x, y] in [[84, 350], [396, 348], [284, 372], [176, 372]]" :key="x">
      <g fill="#f7a08f">
        <circle :cx="x! - 5" :cy="y" r="5" /><circle :cx="x! + 5" :cy="y" r="5" />
        <circle :cx="x" :cy="y! - 5" r="5" /><circle :cx="x" :cy="y! + 5" r="5" />
      </g>
      <circle :cx="x" :cy="y" r="4" fill="#ffd27a" />
    </g>
  </svg>
</template>
