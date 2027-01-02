<script setup lang="ts">
// Small drawings for "How It Works" and "How you pay". Decorative only.
defineProps<{ name: 'birthday' | 'sign' | 'profile' | 'details' | 'pay' | 'inbox' }>()
</script>

<template>
  <svg viewBox="0 0 120 96" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="52" rx="52" ry="42" fill="#ffe9cb" />

    <g v-if="name === 'birthday'">
      <path d="M46 34V22M60 34V20M74 34V22" stroke="#e2572b" stroke-width="5" stroke-linecap="round" />
      <path d="M46 8c5 6 4 11 0 11s-5-5 0-11zM60 6c5 6 4 11 0 11s-5-5 0-11zM74 8c5 6 4 11 0 11s-5-5 0-11z" fill="#f2b84b" />
      <rect x="32" y="34" width="56" height="42" rx="10" fill="#f7a08f" />
      <path d="M32 44c0-8 4-10 10-10h36c6 0 10 2 10 10-4 9-10 9-14 2-4 9-10 9-14 0-4 9-10 9-14 0-4 7-10 7-14-2z" fill="#fffdf9" />
      <circle cx="51" cy="60" r="2.5" fill="#38221a" /><circle cx="69" cy="60" r="2.5" fill="#38221a" />
      <path d="M55 65q5 4 10 0" stroke="#38221a" stroke-width="2.5" stroke-linecap="round" fill="none" />
      <path d="M22 78h76" stroke="#c98f52" stroke-width="6" stroke-linecap="round" />
    </g>

    <g v-else-if="name === 'sign'">
      <g stroke="#e2572b" stroke-width="3.5" stroke-linecap="round"><path d="M18 30l7 4M102 30l-7 4M60 4v7M30 12l5 6M90 12l-5 6" /></g>
      <rect x="34" y="18" width="52" height="66" rx="10" fill="#fffdf9" stroke="#c98f52" stroke-width="3" />
      <path d="M46 42c-5-12-14-12-16-5 5 0 7 4 8 10zM74 42c5-12 14-12 16-5-5 0-7 4-8 10z" fill="#c98f52" />
      <ellipse cx="60" cy="50" rx="18" ry="19" fill="#ffe3bd" />
      <circle cx="53" cy="48" r="2.5" fill="#38221a" /><circle cx="67" cy="48" r="2.5" fill="#38221a" />
      <path d="M55 57q5 4 10 0" stroke="#38221a" stroke-width="2.5" stroke-linecap="round" fill="none" />
      <path d="M46 76h28" stroke="#f2b84b" stroke-width="5" stroke-linecap="round" />
    </g>

    <g v-else-if="name === 'profile'">
      <path d="M60 28c-10-8-24-9-38-6v50c14-3 28-2 38 6 10-8 24-9 38-6V22c-14-3-28-2-38 6z" fill="#fffdf9" stroke="#c98f52" stroke-width="3" stroke-linejoin="round" />
      <path d="M60 28v50" stroke="#c98f52" stroke-width="3" />
      <path d="M31 36c7-1 13 0 20 3M31 47c7-1 13 0 20 3M31 58c7-1 13 0 20 3" stroke="#dcbd98" stroke-width="4" stroke-linecap="round" fill="none" />
      <path d="M79 62c-10-7-13-11-13-16a6.5 6.5 0 0113-2 6.5 6.5 0 0113 2c0 5-3 9-13 16z" fill="#e2572b" />
    </g>

    <g v-else-if="name === 'details'">
      <rect x="30" y="16" width="52" height="66" rx="8" fill="#fffdf9" stroke="#c98f52" stroke-width="3" />
      <path d="M40 32h24M40 46h32M40 60h18" stroke="#dcbd98" stroke-width="5" stroke-linecap="round" />
      <path d="M68 70l24-30 9 7-24 30-12 4z" fill="#f2b84b" stroke="#8a4b22" stroke-width="2.5" stroke-linejoin="round" />
      <path d="M65 81l3-11 9 7z" fill="#8a4b22" />
    </g>

    <g v-else-if="name === 'pay'">
      <rect x="20" y="28" width="66" height="44" rx="8" fill="#e2572b" />
      <path d="M20 40h66" stroke="#8f2f08" stroke-width="8" />
      <path d="M30 60h20" stroke="#ffd9bf" stroke-width="5" stroke-linecap="round" />
      <path d="M78 60v-7a10 10 0 0120 0v7" fill="none" stroke="#3b6b4a" stroke-width="5" />
      <rect x="72" y="58" width="32" height="26" rx="7" fill="#7cc98a" />
      <path d="M81 71l5 5 9-10" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    </g>

    <g v-else>
      <path d="M22 42l38-26 38 26v36a6 6 0 01-6 6H28a6 6 0 01-6-6z" fill="#f2b84b" />
      <rect x="34" y="18" width="52" height="50" rx="6" fill="#fffdf9" stroke="#c98f52" stroke-width="2.5" />
      <path d="M60 48c-9-6-12-10-12-14a6 6 0 0112-2 6 6 0 0112 2c0 4-3 8-12 14z" fill="#e2572b" />
      <path d="M22 44l38 25 38-25v34a6 6 0 01-6 6H28a6 6 0 01-6-6z" fill="#ffd27a" />
      <path d="M24 82l27-19M96 82L69 63" stroke="#d99a35" stroke-width="2.5" stroke-linecap="round" />
    </g>
  </svg>
</template>
