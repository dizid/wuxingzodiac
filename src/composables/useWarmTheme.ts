// ============================================
// useWarmTheme: light, warm look for one page (src/styles/warm.css)
// ============================================
// Puts class="warm" on <body> while the page is shown, also in the pre-built HTML, so
// there is no dark flash on load. Pages that don't call this keep the dark theme.

import { useHead } from '@unhead/vue'

export function useWarmTheme() {
  useHead({
    bodyAttrs: { class: 'warm' },
    meta: [{ name: 'theme-color', content: '#fff8ec' }],
  })
}
