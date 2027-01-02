<script setup lang="ts">
// Free daily fortune maker: pick an animal and a day, then save or send a picture or a
// short silent video for social. Everything is made in the browser, nothing is uploaded.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import { usePageSeo } from '@/composables/useSignSeo'
import { useElementTheme } from '@/composables/useElementTheme'
import { useAnalytics } from '@/composables/useAnalytics'
import { zodiacAnimals } from '@/lib/zodiac-data'
import { recordCanvas, supportedVideoType } from '@/lib/canvas-video'
import { captionFor, DAILY_FORTUNE_PATH, formatDay, fortuneFor, upcomingDays } from '@/lib/daily-fortune'
import { CARD_FONTS, CARD_HEIGHT, CARD_WIDTH, drawFortune, VIDEO_SECONDS } from '@/lib/fortune-card'
import type { ZodiacAnimal, ZodiacElement } from '@/types'

usePageSeo(
  'Free Daily Chinese Zodiac Fortune Maker',
  'Pick your Chinese zodiac animal and get today’s fortune as a picture or short video for Stories, Reels and TikTok. Free, no sign-up, made in your browser.',
  DAILY_FORTUNE_PATH,
)

const { trackEvent } = useAnalytics()

/** Today and the six days after it, so a week of posts can be made in one go */
const DAYS_AHEAD = 7
/** The video is recorded at 720 x 1280, which phones can keep up with */
const VIDEO_WIDTH = 720

const animal = ref<ZodiacAnimal>('rat')
const days = ref<Date[]>([])
const dayIndex = ref(0)
const canvas = ref<HTMLCanvasElement | null>(null)
const status = ref('')
const videoType = ref<string | null>(null)
const recording = ref(false)
const video = ref<Blob | null>(null)
const canShareFiles = ref(false)

// The date is only known in the browser, so the prebuilt page holds no fortune
const fortune = computed(() => {
  const day = days.value[dayIndex.value]
  return day ? fortuneFor(animal.value, day) : null
})
const caption = computed(() => (fortune.value ? captionFor(fortune.value) : ''))
useElementTheme(computed<ZodiacElement | null>(() => fortune.value?.day.element ?? 'fire'))

const fileBase = computed(() => {
  const day = days.value[dayIndex.value]
  if (!day) return 'zodiac-fortune'
  const date = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(part => String(part).padStart(2, '0')).join('-')
  return `zodiac-fortune-${animal.value}-${date}`
})
const isMp4 = computed(() => videoType.value?.startsWith('video/mp4') ?? false)

onMounted(async () => {
  days.value = upcomingDays(new Date(), DAYS_AHEAD)
  videoType.value = supportedVideoType()
  canShareFiles.value = !!navigator.canShare?.({ files: [new File([], 'card.png', { type: 'image/png' })] })
  // Web fonts must be ready before they can be painted; system fonts if they fail
  await Promise.allSettled(CARD_FONTS.map(font => document.fonts.load(font)))
  drawPicture()
})

let gone = false
onBeforeUnmount(() => { gone = true })

/** Sets the drawing size (which also clears the canvas) and returns its context */
function prepareCanvas(width: number): CanvasRenderingContext2D | null {
  const target = canvas.value
  const context = target?.getContext('2d') ?? null
  if (!target || !context) return null
  target.width = width
  target.height = (width * CARD_HEIGHT) / CARD_WIDTH
  context.scale(width / CARD_WIDTH, width / CARD_WIDTH)
  return context
}

function drawPicture() {
  if (!fortune.value || recording.value) return
  const context = prepareCanvas(CARD_WIDTH)
  if (context) drawFortune(context, fortune.value)
}

watch(fortune, async () => {
  video.value = null
  status.value = ''
  await nextTick()
  drawPicture()
})

function save(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Give the browser a moment to start the download before freeing the file
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

async function send(blob: Blob, fileName: string) {
  const file = new File([blob], fileName, { type: blob.type })
  if (!navigator.canShare?.({ files: [file] })) return save(blob, fileName)
  try {
    await navigator.share({ files: [file], text: caption.value })
  } catch (error) {
    // Closing the share sheet is not a problem; anything else falls back to saving
    if ((error as DOMException).name !== 'AbortError') save(blob, fileName)
  }
}

async function usePicture(action: typeof save | typeof send, eventName: string) {
  const blob = await new Promise<Blob | null>(resolve => {
    if (canvas.value) canvas.value.toBlob(resolve, 'image/png')
    else resolve(null)
  })
  if (!blob) {
    status.value = 'Sorry, the picture could not be made. Try a screenshot instead.'
    return
  }
  trackEvent(eventName, { animal: animal.value, format: 'picture' })
  await action(blob, `${fileBase.value}.png`)
}

async function makeVideo() {
  const current = fortune.value
  if (!current || !videoType.value || recording.value) return
  recording.value = true
  video.value = null
  status.value = `Making your video, ${VIDEO_SECONDS} seconds. Please keep this page open.`
  canvas.value?.scrollIntoView({ block: 'center' })
  try {
    const context = prepareCanvas(VIDEO_WIDTH)
    if (!context || !canvas.value) throw new Error('canvas')
    video.value = await recordCanvas(canvas.value, videoType.value, VIDEO_SECONDS, seconds =>
      drawFortune(context, current, seconds))
    status.value = 'Your video is ready.'
    trackEvent('daily_fortune_video_made', { animal: animal.value })
  } catch (error) {
    status.value = (error as Error).message === 'hidden'
      ? 'The video stopped because the page was hidden. Please try again and keep it open.'
      : 'Sorry, this browser could not make the video. The picture works everywhere.'
  } finally {
    recording.value = false
    if (!gone) drawPicture()
  }
}

async function useVideo(action: typeof save | typeof send, eventName: string) {
  if (!video.value) return
  trackEvent(eventName, { animal: animal.value, format: 'video' })
  await action(video.value, `${fileBase.value}.${isMp4.value ? 'mp4' : 'webm'}`)
}

async function copyCaption() {
  try {
    await navigator.clipboard.writeText(caption.value)
    status.value = 'Text copied.'
    trackEvent('daily_fortune_copy_text', { animal: animal.value })
  } catch {
    status.value = 'Copying is blocked here. Select the text below to copy it.'
  }
}

function dayLabel(day: Date, index: number): string {
  return index === 0 ? `Today, ${formatDay(day)}` : formatDay(day)
}
</script>

<template>
  <div class="min-h-screen gradient-element-bg">
    <div class="max-w-5xl mx-auto px-4 py-12 md:py-20">
      <header class="text-center mb-8 max-w-2xl mx-auto">
        <p class="text-ash-300 text-sm uppercase tracking-widest mb-2">Free &middot; no sign-up</p>
        <h1 class="element-text font-display text-3xl md:text-5xl font-bold mb-3">
          Daily zodiac fortune maker
        </h1>
        <p class="text-ash-300">
          Pick an animal and a day. You get a cheerful fortune as a picture or a short video, ready
          for Stories, Reels, TikTok or a friend.
        </p>
      </header>

      <div class="grid gap-x-8 gap-y-6 md:grid-cols-[1fr_20rem] md:grid-rows-[auto_1fr] md:items-start">
        <div class="space-y-6 min-w-0">
          <fieldset class="glass rounded-2xl p-5" :disabled="recording">
            <legend class="sr-only">Chinese zodiac animal</legend>
            <p class="text-ash-200 font-semibold mb-3" aria-hidden="true">1. Pick an animal</p>
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
              <label v-for="item in zodiacAnimals" :key="item.animal" class="animal-option">
                <input v-model="animal" type="radio" name="animal" :value="item.animal" class="sr-only">
                <span class="text-2xl" aria-hidden="true">{{ item.emoji }}</span>
                <span>{{ item.name }}</span>
              </label>
            </div>
            <p class="text-ash-300 text-sm mt-3">
              Not sure which one you are?
              <RouterLink to="/calculator" class="element-text underline">Find your sign</RouterLink>
            </p>
          </fieldset>

          <div class="glass rounded-2xl p-5">
            <label for="fortune-day" class="block text-ash-200 font-semibold mb-3">2. Pick a day</label>
            <select id="fortune-day" v-model="dayIndex" :disabled="recording" class="day-field">
              <option v-if="!days.length" :value="0">Today</option>
              <option v-for="(day, index) in days" :key="index" :value="index">{{ dayLabel(day, index) }}</option>
            </select>
          </div>
        </div>

        <section aria-label="Your fortune" class="max-w-xs w-full mx-auto md:col-start-2 md:row-start-1 md:row-span-2">
          <canvas
            ref="canvas"
            :width="CARD_WIDTH"
            :height="CARD_HEIGHT"
            class="w-full h-auto rounded-2xl bg-ash-900"
            role="img"
            :aria-label="fortune ? `${fortune.animalName} fortune for ${fortune.dateText}. ${fortune.message}` : 'Your fortune'"
          />
          <div class="grid gap-3 mt-4">
            <div class="flex gap-3">
              <button v-if="canShareFiles" type="button" class="btn-element flex-1" :disabled="recording" @click="usePicture(send, 'daily_fortune_share')">
                Send picture
              </button>
              <button type="button" class="flex-1" :class="canShareFiles ? 'plain-button' : 'btn-element'" :disabled="recording" @click="usePicture(save, 'daily_fortune_save')">
                Save picture
              </button>
            </div>
            <template v-if="videoType">
              <div v-if="video" class="flex gap-3">
                <button v-if="canShareFiles" type="button" class="btn-element flex-1" @click="useVideo(send, 'daily_fortune_share')">
                  Send video
                </button>
                <button type="button" class="flex-1" :class="canShareFiles ? 'plain-button' : 'btn-element'" @click="useVideo(save, 'daily_fortune_save')">
                  Save video
                </button>
              </div>
              <button v-else type="button" class="plain-button" :disabled="recording" @click="makeVideo">
                {{ recording ? 'Making your video…' : `Make a ${VIDEO_SECONDS}-second video` }}
              </button>
            </template>
          </div>
          <p class="text-ash-200 text-sm text-center mt-3 min-h-5" aria-live="polite">{{ status }}</p>
          <p v-if="videoType" class="text-ash-300 text-sm text-center mt-1">
            The video has no sound, so you can add your own music.
            <template v-if="!isMp4">This browser saves videos as WebM, which Instagram may refuse. Chrome, Edge and Safari save MP4.</template>
          </p>
        </section>

        <div class="glass rounded-2xl p-5 min-w-0 md:col-start-1">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 class="text-ash-200 font-semibold">Text for your post</h2>
            <button type="button" class="plain-button" :disabled="!caption" @click="copyCaption">Copy text</button>
          </div>
          <p class="text-ash-200 text-sm whitespace-pre-line break-words min-h-40">{{ caption }}</p>
        </div>
      </div>

      <section class="mt-12 max-w-2xl mx-auto text-ash-300 space-y-3">
        <h2 class="element-text font-display text-2xl font-bold">Where does the fortune come from?</h2>
        <p>
          In the traditional Chinese calendar every day has its own animal and element, in a cycle of
          60 days. We look at how your animal gets along with the animal of the day, and pick a
          friendly line that fits. The lucky color belongs to the element of the day.
        </p>
        <p>
          The lines are written by us and meant for fun, not as advice. Your picture and video are
          created on your device; we never receive them.
        </p>
      </section>

      <div class="mt-10 max-w-2xl mx-auto">
        <p class="text-ash-300 text-sm text-center mb-3">
          The daily fortune is free. The personal reading is the paid extra.
        </p>
        <ReadingCTA placement="daily_fortune" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.animal-option {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  min-height: 4.5rem;
  padding: 0.5rem;
  border-radius: 0.75rem;
  border: 1px solid #525252;
  color: #f5f5f5;
  cursor: pointer;
}
.animal-option:has(:checked) {
  border-color: var(--el-accent);
  box-shadow: inset 0 0 0 1px var(--el-accent);
  background: rgba(255, 255, 255, 0.08);
}
.animal-option:has(:focus-visible) {
  outline: 2px solid var(--el-accent);
  outline-offset: 2px;
}
.day-field {
  width: 100%;
  min-height: 2.75rem;
  border-radius: 0.75rem;
  border: 1px solid #525252;
  background: #171717;
  color: #f5f5f5;
  padding: 0.5rem 0.75rem;
  /* 16px keeps iPhones from zooming in on focus */
  font-size: 1rem;
}
.plain-button {
  min-height: 2.75rem;
  border-radius: 0.75rem;
  border: 1px solid #737373;
  color: #f5f5f5;
  padding: 0.5rem 1rem;
}
button:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
