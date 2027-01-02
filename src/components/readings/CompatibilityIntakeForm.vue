<script setup lang="ts">
// Order form for the Compatibility Reading (two people, T-1058): both first
// names and birth dates plus the buyer's email, validated with the same rules
// as the server (validateReadingInput), then on to Stripe. Same look as
// ReadingIntakeForm.vue. The signs picked on the free pair page are shown as
// a hint; the reading always uses the signs of the birth dates entered.
import { ref, computed, onMounted } from 'vue'
import { useAnalytics } from '@/composables/useAnalytics'
import {
  validateReadingInput,
  validateBirthDate,
  todayIso,
  READING_LIMITS,
  MIN_BIRTH_DATE,
  type CheckoutRequestBody,
} from '@/lib/readings/types'
import { getSignForBirthDate } from '@/lib/readings/sign'
import { COMPATIBILITY_READING_PRICE } from '@/lib/reading-offer'
import { defaultDeliveryDate, deliveryDateRange, validateDeliveryDate } from '@/lib/readings/delivery'

const props = defineProps<{
  /** Sign slugs picked on /compatibility/:a/:b, e.g. 'metal-horse' (hint only) */
  expectedSlugs?: [string, string]
  expectedNames?: [string, string]
  /** Gift order (T-1276): delivery date, optional message and recipient email */
  gift?: boolean
}>()

const { trackEvent } = useAnalytics()

const people = ref([
  { name: '', birthDate: '' },
  { name: '', birthDate: '' },
])
const email = ref('')
const deliverOn = ref(defaultDeliveryDate(todayIso()))
const recipientEmail = ref('')
const giftMessage = ref('')
const deliveryRange = { min: todayIso(), max: deliveryDateRange().max }
const legends = props.gift ? ['Your valentine', 'You'] : ['First person', 'Second person']
const submitting = ref(false)
const error = ref('')
const firstInput = ref<HTMLInputElement | null>(null)

// Only rendered client-side (opened by a click), so "today" is the visitor's date
const maxBirthDate = todayIso()

const signPreviews = computed(() =>
  people.value.map((person, index) => {
    if (!person.birthDate || validateBirthDate(person.birthDate)) return null
    const sign = getSignForBirthDate(person.birthDate)
    const expected = props.expectedSlugs?.[index]
    return { sign, differs: Boolean(expected) && expected !== sign.slug, expectedName: props.expectedNames?.[index] }
  }),
)

const inputClass =
  'w-full px-4 py-3 bg-ash-900/50 border border-ash-700 rounded-xl text-ash-100 placeholder-ash-500 focus:border-[var(--el-500)] focus:ring-2 focus:ring-[var(--el-500)]/20 outline-none transition-all disabled:opacity-50'

onMounted(() => {
  firstInput.value?.focus()
})

async function handleSubmit() {
  if (submitting.value) return
  error.value = ''

  const body: CheckoutRequestBody = {
    readingType: 'relationship',
    names: people.value.map((p) => p.name),
    birthDates: people.value.map((p) => p.birthDate),
    email: email.value,
    isGift: Boolean(props.gift),
    ...(props.gift && {
      giftMessage: giftMessage.value,
      deliverOn: deliverOn.value,
      recipientEmail: recipientEmail.value,
    }),
  }

  const validation = validateReadingInput(body)
  const problem = !validation.ok
    ? validation.error
    : validation.input.deliverOn
      ? validateDeliveryDate(validation.input.deliverOn)
      : props.gift ? 'Pick a delivery date' : null
  if (!validation.ok || problem) {
    error.value = problem ?? ''
    return
  }

  submitting.value = true
  const [signA, signB] = validation.input.birthDates.map((d) => getSignForBirthDate(d))
  trackEvent('blueprint_purchase_click', {
    reading_type: 'relationship',
    slug: `${signA!.slug}+${signB!.slug}`,
    is_gift: body.isGift,
  })

  try {
    const res = await fetch('/api/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.url) {
      throw new Error(res.status < 500 && data.error ? data.error : 'Failed to create checkout session')
    }
    window.location.href = data.url
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
    submitting.value = false
  }
}
</script>

<template>
  <form class="space-y-5 text-left" novalidate @submit.prevent="handleSubmit">
    <fieldset
      v-for="(person, index) in people"
      :key="index"
      class="space-y-3 rounded-xl border border-ash-800 p-4"
    >
      <legend class="px-1 text-sm font-semibold text-ash-200">
        {{ legends[index] }}
        <span v-if="expectedNames?.[index]" class="font-normal text-ash-450"> &middot; {{ expectedNames[index] }}</span>
      </legend>
      <div>
        <label :for="`pair-name-${index}`" class="block text-sm font-medium text-ash-200 mb-1.5">First name</label>
        <input
          :id="`pair-name-${index}`"
          :ref="index === 0 ? (el) => { firstInput = el as HTMLInputElement | null } : undefined"
          v-model="person.name"
          type="text"
          :autocomplete="index === (gift ? 1 : 0) ? 'given-name' : 'off'"
          :maxlength="READING_LIMITS.name"
          placeholder="Used throughout the reading"
          required
          :disabled="submitting"
          :class="inputClass"
        />
      </div>
      <div>
        <label :for="`pair-date-${index}`" class="block text-sm font-medium text-ash-200 mb-1.5">Birth date</label>
        <input
          :id="`pair-date-${index}`"
          v-model="person.birthDate"
          type="date"
          :min="MIN_BIRTH_DATE"
          :max="maxBirthDate"
          required
          :disabled="submitting"
          :class="[inputClass, '[color-scheme:dark]']"
        />
        <p v-if="signPreviews[index]" class="text-sm text-ash-400 mt-1.5" aria-live="polite">
          Sign: <span class="element-text font-semibold">{{ signPreviews[index]!.sign.name }}</span>
          <span v-if="signPreviews[index]!.differs" class="block text-ash-450 text-xs mt-0.5">
            You picked {{ signPreviews[index]!.expectedName }} on the pair page; the reading uses the sign of this birth date.
          </span>
        </p>
      </div>
    </fieldset>

    <p class="text-xs text-ash-450">
      The reading is based on your two birth-year signs and the five elements. The day and month only matter
      for January or February births, around the Lunar New Year.
    </p>

    <div>
      <label for="pair-email" class="block text-sm font-medium text-ash-200 mb-1.5">Your email</label>
      <input
        id="pair-email"
        v-model="email"
        type="email"
        autocomplete="email"
        :maxlength="READING_LIMITS.email"
        :placeholder="gift ? 'For your confirmation' : 'We\'ll email the reading here'"
        required
        :disabled="submitting"
        :class="inputClass"
      />
    </div>

    <fieldset v-if="gift" class="space-y-3 rounded-xl border border-ash-800 p-4">
      <legend class="px-1 text-sm font-semibold text-ash-200">The gift</legend>
      <div>
        <label for="gift-date" class="block text-sm font-medium text-ash-200 mb-1.5">Send it on</label>
        <input
          id="gift-date"
          v-model="deliverOn"
          type="date"
          :min="deliveryRange.min"
          :max="deliveryRange.max"
          required
          :disabled="submitting"
          :class="[inputClass, '[color-scheme:dark]']"
        />
        <p class="text-xs text-ash-450 mt-1.5">Arrives on that day. Pick today to send it right away.</p>
      </div>
      <div>
        <label for="gift-to" class="block text-sm font-medium text-ash-200 mb-1.5">
          Their email <span class="font-normal text-ash-450">(optional)</span>
        </label>
        <input
          id="gift-to"
          v-model="recipientEmail"
          type="email"
          autocomplete="off"
          :maxlength="READING_LIMITS.email"
          placeholder="Leave empty to get it yourself"
          :disabled="submitting"
          :class="inputClass"
        />
        <p class="text-xs text-ash-450 mt-1.5">
          Filled in: we send it to them and a copy to you. Empty: you get it, to forward or print.
        </p>
      </div>
      <div>
        <label for="gift-message" class="block text-sm font-medium text-ash-200 mb-1.5">
          Your message <span class="font-normal text-ash-450">(optional, printed on the cover)</span>
        </label>
        <textarea
          id="gift-message"
          v-model="giftMessage"
          rows="3"
          :maxlength="READING_LIMITS.giftMessage"
          :disabled="submitting"
          :class="inputClass"
        />
      </div>
    </fieldset>

    <button
      type="submit"
      class="btn-element w-full text-center text-lg py-3 disabled:opacity-50 disabled:cursor-not-allowed"
      :disabled="submitting"
    >
      <span v-if="submitting">Redirecting to checkout...</span>
      <span v-else>Continue to Payment &mdash; {{ COMPATIBILITY_READING_PRICE }}</span>
    </button>

    <p v-if="error" class="text-red-400 text-sm text-center" role="alert">{{ error }}</p>

    <p class="text-ash-450 text-xs text-center">
      Names and birth dates are only used to write the reading.
      <RouterLink to="/privacy" class="underline hover:text-ash-400">Privacy</RouterLink>
    </p>
  </form>
</template>
