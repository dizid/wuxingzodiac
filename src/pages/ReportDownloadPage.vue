<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import { usePageSeo } from '@/composables/useSignSeo'
import { useAnalytics } from '@/composables/useAnalytics'

usePageSeo(
  'Download Your Reading',
  'Download your personalized Wu Xing Zodiac PDF reading.',
  '/report/download',
)

// Private post-purchase page: keep it out of search results (also excluded from the sitemap in vite.config.ts)
useHead({
  meta: [{ name: 'robots', content: 'noindex' }],
})

const { trackEvent, trackPurchase } = useAnalytics()
const route = useRoute()

type PageState = 'loading' | 'race-condition' | 'generating' | 'delivered' | 'ready' | 'downloading' | 'error'

const state = ref<PageState>('loading')
const errorMessage = ref('')
const downloadUrl = ref('')
const signName = ref('')
const productName = ref('Elemental Blueprint')
const maskedEmail = ref('')
const retryCount = ref(0)
// Stripe sends the buyer here at once; the order row only exists after the webhook. 3 tries
// (~9 s) showed 'Something Went Wrong' to buyers who had just paid; now ~2 minutes.
const MAX_RETRIES = 40

// Personalized readings take ~1–3 minutes to write, then they're emailed
const GENERATING_POLL_MS = 4000
const MAX_GENERATING_MS = 10 * 60 * 1000
let generatingSince = 0
// A buyer may wait up to 10 minutes here: one server hiccup (5xx) or network
// blip shouldn't end that wait with an error, so retry a few times first
const MAX_SERVER_RETRIES = 3
const SERVER_RETRY_MS = 4000
let serverRetries = 0
let pollTimer: ReturnType<typeof setTimeout> | undefined
// Stop polling after MAX_GENERATING_MS — the email still arrives when ready
const slowGeneration = ref(false)

// "Blueprint" for legacy static reports, "Reading" for personalized ones
const productShort = computed(() => (productName.value === 'Elemental Blueprint' ? 'Blueprint' : 'Reading'))
// Shown in a span with wrap-break-word: a long domain without hyphens
// ("j•••@studentmail.universiteitvanamsterdam.nl") is one unbreakable word otherwise
const inbox = computed(() => maskedEmail.value || 'your email')
// Support address (Chief T-0490, Nov 12 2026); the mail opens with the session ID filled in.
const supportMailto = computed(
  () => `mailto:marc@dizid.com?subject=${encodeURIComponent(`Wu Xing reading, session ${getSessionId()}`)}`,
)

// session_id: personalized readings (Stripe success_url); session: legacy Blueprint links
function getSessionId(): string {
  const raw = route.query.session_id ?? route.query.session
  return typeof raw === 'string' ? raw : ''
}

function schedule(fn: () => void, ms: number) {
  clearTimeout(pollTimer)
  pollTimer = setTimeout(fn, ms)
}

// Last order reported to GA4, so a reload or a later visit doesn't count it twice
const TRACKED_PURCHASE_KEY = 'wuxing_tracked_purchase'
let purchaseTracked = false

/**
 * GA4 purchase event for a paid personal reading. The status check only answers 200
 * for a paid order. stripe-webhook.ts can send the same event from the server when
 * GA4_API_SECRET is set (it isn't, Dec 31 2026): keep only one of the two, because
 * the server one counts as another visitor and GA4 wouldn't merge them.
 */
function reportPurchase(order: { orderRef?: unknown; amount?: unknown; currency?: unknown; signSlug?: unknown }) {
  if (purchaseTracked || typeof order.orderRef !== 'string' || typeof order.amount !== 'number') return
  purchaseTracked = true
  try {
    if (localStorage.getItem(TRACKED_PURCHASE_KEY) === order.orderRef) return
    localStorage.setItem(TRACKED_PURCHASE_KEY, order.orderRef)
  } catch {
    // Storage blocked: still report it once for this page view
  }
  trackPurchase({
    transactionId: order.orderRef,
    value: order.amount,
    currency: typeof order.currency === 'string' ? order.currency : 'USD',
    itemId: 'personal-reading',
    itemName: 'WuXing Personal Reading',
    variant: typeof order.signSlug === 'string' ? order.signSlug : '',
  })
}

async function checkOrderStatus() {
  const sessionId = getSessionId()
  if (!sessionId) {
    state.value = 'error'
    errorMessage.value = 'No session ID provided. Please check your email for the download link.'
    return
  }

  try {
    // Step 1: Check order status (returns JSON, doesn't trigger download)
    const res = await fetch(`/api/download-report?session_id=${encodeURIComponent(sessionId)}&action=check`)

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))

      if (res.status >= 500 && serverRetries < MAX_SERVER_RETRIES) {
        serverRetries++
        schedule(checkOrderStatus, SERVER_RETRY_MS)
        return
      }

      // Handle race condition: payment confirmed but webhook not yet processed
      if (res.status === 404 && retryCount.value < MAX_RETRIES) {
        state.value = 'race-condition'
        retryCount.value++
        schedule(checkOrderStatus, 3000)
        return
      }
      // A paid reading (session_id from Stripe) whose order still isn't visible, or whose
      // payment is still settling (402, e.g. a bank debit): show the calm 'taking longer,
      // it arrives by email' state, not an error, right after payment
      if ((res.status === 404 || res.status === 402) && route.query.session_id) {
        state.value = 'generating'
        slowGeneration.value = true
        return
      }

      throw new Error(data.error || 'Failed to retrieve your report')
    }

    serverRetries = 0
    const data = await res.json()
    signName.value = data.signName || 'Your Sign'
    productName.value = data.productName || 'Elemental Blueprint'
    maskedEmail.value = data.email || ''

    // Only personal readings carry an amount; legacy Blueprint links don't
    reportPurchase(data)

    // Personalized reading still being written — keep polling until it's emailed
    if (data.status === 'generating') {
      if (!generatingSince) generatingSince = Date.now()
      state.value = 'generating'
      if (Date.now() - generatingSince > MAX_GENERATING_MS) {
        slowGeneration.value = true
        return
      }
      schedule(checkOrderStatus, GENERATING_POLL_MS)
      return
    }

    if (data.status === 'delivered') {
      state.value = 'delivered'
      trackEvent('reading_delivered_view', { session: sessionId, sign: signName.value })
      return
    }

    if (data.status === 'failed') {
      // The owner gets an alert email for every failed paid reading
      throw new Error("We hit a problem writing your reading. We've been notified and will email it to you as soon as it's fixed — no need to order again.")
    }

    // Store the download URL for the actual PDF fetch
    // The PDF needs the short-lived token the check hands out (T-0651)
    downloadUrl.value = `/api/download-report?session_id=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(data.downloadToken || '')}`
    state.value = 'ready'

    trackEvent('blueprint_download_ready', { session: sessionId, product: productName.value })
  } catch (e) {
    // fetch() itself failed (offline for a moment): try again before giving up
    if (e instanceof TypeError && serverRetries < MAX_SERVER_RETRIES) {
      serverRetries++
      schedule(checkOrderStatus, SERVER_RETRY_MS)
      return
    }
    state.value = 'error'
    errorMessage.value = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
  }
}

async function handleDownload() {
  state.value = 'downloading'

  trackEvent('blueprint_download_start', { signName: signName.value, product: productName.value })

  try {
    // Step 2: Fetch actual PDF bytes and trigger browser download
    const res = await fetch(downloadUrl.value)
    if (!res.ok) {
      // e.g. the token expired because the page was open for over an hour
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || 'Download failed')
    }

    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `elemental-blueprint-${signName.value.toLowerCase().replace(/\s+/g, '-')}.pdf`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    state.value = 'ready'
    trackEvent('blueprint_download_complete', { signName: signName.value, product: productName.value })
  } catch (e) {
    state.value = 'error'
    errorMessage.value = e instanceof Error ? e.message : 'Download failed. Please try again.'
  }
}

function handleRetry() {
  state.value = 'loading'
  retryCount.value = 0
  // "Try Again" gets the same automatic retries for a server hiccup as the first visit
  serverRetries = 0
  generatingSince = 0
  slowGeneration.value = false
  errorMessage.value = ''
  checkOrderStatus()
}

onMounted(() => {
  checkOrderStatus()
})

onBeforeUnmount(() => {
  clearTimeout(pollTimer)
})
</script>

<template>
  <div class="min-h-screen flex items-center justify-center px-4 py-20">
    <div class="glass rounded-2xl p-8 md:p-12 max-w-lg w-full text-center">

      <!-- Loading state -->
      <template v-if="state === 'loading'">
        <div class="text-4xl mb-6">&#9775;</div>
        <h1 class="font-display text-2xl md:text-3xl font-bold text-ash-100 mb-4">
          Preparing Your Report...
        </h1>
        <p class="text-ash-400 mb-6">Verifying your purchase.</p>
        <div class="w-full bg-ash-800 rounded-full h-2 overflow-hidden">
          <div class="h-full bg-gradient-to-r from-ash-500 to-ash-300 rounded-full animate-pulse" style="width: 60%"></div>
        </div>
      </template>

      <!-- Race condition: webhook delay -->
      <template v-else-if="state === 'race-condition'">
        <div class="text-4xl mb-6">&#9775;</div>
        <h1 class="font-display text-2xl md:text-3xl font-bold text-ash-100 mb-4">
          Your payment is being confirmed...
        </h1>
        <p class="text-ash-400 mb-6">
          This usually takes just a few seconds. Checking again automatically...
        </p>
        <div class="w-full bg-ash-800 rounded-full h-2 overflow-hidden">
          <div class="h-full bg-gradient-to-r from-ash-500 to-ash-300 rounded-full animate-pulse" style="width: 80%"></div>
        </div>
        <p class="text-ash-450 text-sm mt-4">Attempt {{ retryCount }} of {{ MAX_RETRIES }}</p>
      </template>

      <!-- Generating: personalized reading is being written, then emailed -->
      <template v-else-if="state === 'generating'">
        <div class="text-4xl mb-6 animate-pulse">&#9775;</div>
        <h1 class="font-display text-2xl md:text-3xl font-bold text-ash-100 mb-4">
          Writing Your Reading...
        </h1>
        <p class="text-ash-300 mb-2">
          We're writing your <span class="font-semibold text-ash-100">{{ signName }}</span> reading and designing the PDF.
          It will be emailed to <span class="font-semibold text-ash-100 wrap-break-word">{{ inbox }}</span>.
        </p>
        <p v-if="slowGeneration" class="text-ash-400 mb-6">
          This is taking longer than usual. You can close this page &mdash; your reading will arrive by email as soon as it's ready.
        </p>
        <p v-else class="text-ash-400 mb-6">This usually takes 1&ndash;3 minutes. You can close this page &mdash; it arrives by email either way.</p>
        <div class="w-full bg-ash-800 rounded-full h-2 overflow-hidden">
          <div class="h-full bg-gradient-to-r from-ash-500 to-ash-300 rounded-full animate-pulse" style="width: 70%"></div>
        </div>
      </template>

      <!-- Delivered: the PDF was emailed (nothing is stored to download) -->
      <template v-else-if="state === 'delivered'">
        <div class="text-5xl mb-6">&#128236;</div>
        <h1 class="font-display text-2xl md:text-3xl font-bold text-ash-100 mb-4">
          Your Reading Is in Your Inbox
        </h1>
        <p class="text-ash-300 mb-4">
          We've emailed your {{ productName }} (<span class="font-semibold text-ash-100">{{ signName }}</span>)
          to <span class="font-semibold text-ash-100 wrap-break-word">{{ inbox }}</span> as a PDF.
        </p>
        <p class="text-ash-450 text-sm">
          Not there in a minute? Check your spam or promotions folder. Keep the email &mdash; it's your only copy.
        </p>
      </template>

      <!-- Ready / downloading -->
      <template v-else-if="state === 'ready' || state === 'downloading'">
        <div class="text-5xl mb-6">&#128220;</div>
        <h1 class="font-display text-2xl md:text-3xl font-bold text-ash-100 mb-4">
          Your {{ productShort }} is Ready
        </h1>
        <p class="text-ash-300 mb-8">
          Your personalized {{ productName }} for <span class="font-semibold text-ash-100">{{ signName }}</span> is ready to download.
        </p>
        <button
          v-if="state === 'ready'"
          class="btn-element w-full text-lg py-3"
          @click="handleDownload"
        >
          Download PDF
        </button>
        <button v-else class="btn-element w-full text-lg py-3 opacity-75 cursor-wait" disabled>
          Downloading...
        </button>
        <p class="text-ash-450 text-xs mt-4">
          Your download link is valid for 30 days.
        </p>
      </template>

      <!-- Error state -->
      <template v-else-if="state === 'error'">
        <div class="text-5xl mb-6">&#9888;&#65039;</div>
        <h1 class="font-display text-2xl md:text-3xl font-bold text-ash-100 mb-4">
          Something Went Wrong
        </h1>
        <p class="text-red-400 mb-8 break-words">{{ errorMessage }}</p>
        <button
          class="btn-element w-full text-lg py-3"
          @click="handleRetry"
        >
          Try Again
        </button>
        <p class="text-ash-450 text-sm mt-4">
          If the problem persists, email
          <a :href="supportMailto" class="text-fire-400 hover:text-fire-300 underline">marc@dizid.com</a>
          with your session ID.
        </p>
      </template>

    </div>
  </div>
</template>
