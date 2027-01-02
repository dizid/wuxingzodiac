// ============================================
// Draws the daily fortune on a canvas: one 9:16 picture that is also the last frame of
// the short video. `seconds` is the time since the start of the video.
// ============================================

import type { DailyFortune } from './daily-fortune'
import { DAILY_FORTUNE_PATH } from './daily-fortune'
import type { ZodiacElement } from '../types'

/** 9:16, the size of Stories, Reels, TikTok and Shorts */
export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1920
export const VIDEO_SECONDS = 8

const HEADING_FONT = 'Cinzel, Georgia, serif'
const BODY_FONT = 'Inter, system-ui, sans-serif'
/** Every font the card paints with; they must be loaded before drawing */
export const CARD_FONTS = ['700 80px Cinzel', '400 48px Inter', '600 48px Inter', '700 48px Inter']

interface Palette {
  top: string
  bottom: string
  /** r, g, b of the glow and the floating lights */
  glow: string
  accent: string
  soft: string
}

/** Warm, deep colors per day element; text on them keeps a strong contrast */
const PALETTES: Record<ZodiacElement, Palette> = {
  wood: { top: '#166534', bottom: '#052e16', glow: '190, 242, 100', accent: '#d9f99d', soft: '#dcfce7' },
  fire: { top: '#9a3412', bottom: '#2a0d05', glow: '251, 191, 36', accent: '#fcd34d', soft: '#ffedd5' },
  earth: { top: '#854d0e', bottom: '#2b1704', glow: '253, 224, 71', accent: '#fde68a', soft: '#fef3c7' },
  metal: { top: '#475569', bottom: '#131b2b', glow: '253, 230, 138', accent: '#fde68a', soft: '#f1f5f9' },
  water: { top: '#1e40af', bottom: '#0a1338', glow: '125, 211, 252', accent: '#bae6fd', soft: '#e0f2fe' },
}

/** Fixed start places of the floating lights (x, y and speed as parts of the card) */
const LIGHTS = Array.from({ length: 16 }, (_, index) => ({
  x: (index * 0.381966 + 0.07) % 1,
  y: (index * 0.618034 + 0.13) % 1,
  size: 5 + (index % 4) * 4,
  speed: 0.02 + (index % 5) * 0.008,
}))

/** Splits text into lines no wider than maxWidth, as measured by `measure` */
export function wrapLines(text: string, maxWidth: number, measure: (line: string) => number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && measure(next) > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

/** 0 before `start`, 1 after `start + length`, with a soft landing in between */
export function easeIn(seconds: number, start: number, length = 0.7): number {
  const part = Math.min(1, Math.max(0, (seconds - start) / length))
  return 1 - (1 - part) ** 3
}

/**
 * Paints one frame on a CARD_WIDTH x CARD_HEIGHT drawing area. The text stays away from
 * the top, bottom and right edge, where the apps put their own buttons.
 */
export function drawFortune(ctx: CanvasRenderingContext2D, fortune: DailyFortune, seconds = VIDEO_SECONDS): void {
  const colors = PALETTES[fortune.day.element]
  const center = CARD_WIDTH / 2
  const maxTextWidth = CARD_WIDTH - 260

  const background = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT)
  background.addColorStop(0, colors.top)
  background.addColorStop(1, colors.bottom)
  ctx.globalAlpha = 1
  ctx.fillStyle = background
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  // Glow behind the animal, slowly breathing
  const glowRadius = 430 + Math.sin(seconds * 1.6) * 30
  const glow = ctx.createRadialGradient(center, 640, 20, center, 640, glowRadius)
  glow.addColorStop(0, `rgba(${colors.glow}, 0.45)`)
  glow.addColorStop(1, `rgba(${colors.glow}, 0)`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 640 - glowRadius, CARD_WIDTH, glowRadius * 2)

  // Small lights drifting up
  for (const light of LIGHTS) {
    const y = (((light.y - seconds * light.speed) % 1) + 1) % 1
    ctx.fillStyle = `rgba(${colors.glow}, 0.16)`
    ctx.beginPath()
    ctx.arc(light.x * CARD_WIDTH, y * CARD_HEIGHT, light.size, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  /** Lines of text that fade in and rise into place from `start` seconds; returns the next free y */
  function write(
    text: string,
    y: number,
    options: { size: number; color: string; start: number; font?: string; weight?: number; lineHeight?: number },
  ): number {
    const { size, color, start, font = BODY_FONT, weight = 400, lineHeight = 1.35 } = options
    const shown = easeIn(seconds, start)
    ctx.font = `${weight} ${size}px ${font}`
    ctx.fillStyle = color
    ctx.globalAlpha = shown
    const lines = wrapLines(text, maxTextWidth, line => ctx.measureText(line).width)
    lines.forEach((line, index) => {
      ctx.fillText(line, center, y + index * size * lineHeight + (1 - shown) * 40)
    })
    ctx.globalAlpha = 1
    return y + lines.length * size * lineHeight
  }

  write(fortune.dateText, 260, { size: 44, color: colors.soft, start: 0, weight: 600 })
  write(`${fortune.day.name} day · ${fortune.day.chinese}`, 330, { size: 44, color: colors.accent, start: 0.2 })

  // The animal pops in, then bobs gently
  const pop = easeIn(seconds, 0.3, 0.8)
  ctx.save()
  ctx.translate(center, 640 + Math.sin(seconds * 2) * 14)
  ctx.scale(0.6 + pop * 0.4, 0.6 + pop * 0.4)
  ctx.globalAlpha = pop
  ctx.font = `330px ${BODY_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.fillText(fortune.emoji, 0, 0)
  ctx.restore()

  write(fortune.animalName, 925, { size: 104, color: '#ffffff', start: 0.9, font: HEADING_FONT, weight: 700 })
  write(fortune.label, 1020, { size: 48, color: colors.accent, start: 1.3, weight: 600 })
  const afterMessage = write(fortune.message, 1120, { size: 54, color: '#ffffff', start: 1.9 })
  const afterTip = write(`Try this: ${fortune.tip}`, afterMessage + 40, { size: 42, color: colors.soft, start: 3.2 })
  write(`Lucky color: ${fortune.color.toLowerCase()}`, afterTip + 24, { size: 42, color: colors.accent, start: 4.1, weight: 600 })

  write(`wuxingzodiac.me${DAILY_FORTUNE_PATH}`, 1640, { size: 42, color: '#ffffff', start: 5, weight: 700 })
}
