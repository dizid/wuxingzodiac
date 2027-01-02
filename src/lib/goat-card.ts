// ============================================
// 2027 Fire Goat share card (free): what the card says and how it is drawn.
// Everything runs in the visitor's browser: no server, no AI, nothing stored.
// ============================================

import { getZodiacFromBirthdate, getSignSlug, zodiacAnimals } from './zodiac-data'
import { relationBetween, type Relation } from './branch-relations'
import type { ZodiacAnimal, ZodiacElement } from '../types'

export const GOAT_CARD_PATH = '/fire-goat-card'
export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
export const MAX_NAME_LENGTH = 24

/** How each traditional tie with the Goat is put on the card: a label and a kind line */
const TIES: Record<Relation, { label: string; line: string }> = {
  same: {
    label: 'Your own zodiac year',
    line: 'Tradition calls this ben ming nian. Go gently, wear something red and look after yourself.',
  },
  trine: {
    label: 'A trine ally of the Goat',
    line: 'A friendly year for you. Team up, share your ideas and say yes to good company.',
  },
  'secret-friend': {
    label: 'The Goat’s secret friend',
    line: 'Quiet support is around you this year. Ask for help: it is closer than you think.',
  },
  clash: {
    label: 'Opposite the Goat',
    line: 'A year that may bring change. Take your time, stay flexible and keep your favourite people close.',
  },
  harm: {
    label: 'A harm pair with the Goat',
    line: 'Small mix-ups are easier with patience. Speak clearly and be kind, to yourself too.',
  },
  neutral: {
    label: 'A steady tie with the Goat',
    line: 'No clash and no special bond: a calm page on which you can write your own year.',
  },
}

export interface GoatCard {
  slug: string
  signName: string
  animal: ZodiacAnimal
  element: ZodiacElement
  emoji: string
  relation: Relation
  label: string
  line: string
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** The card for a birth date (January and February birthdays follow the Lunar New Year) */
export function goatCardFor(year: number, month: number, day: number): GoatCard {
  const { animal, element } = getZodiacFromBirthdate(year, month, day)
  const data = zodiacAnimals.find(item => item.animal === animal)!
  const relation = relationBetween('goat', animal)
  return {
    slug: getSignSlug(animal, element),
    signName: `${capitalize(element)} ${data.name}`,
    animal,
    element,
    emoji: data.emoji,
    relation,
    ...TIES[relation],
  }
}

/** Splits text into lines no wider than maxWidth, as measured by `measure` */
export function wrapText(text: string, maxWidth: number, measure: (line: string) => number): string[] {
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

const HEADING_FONT = 'Cinzel, Georgia, serif'
const BODY_FONT = 'Inter, system-ui, sans-serif'

/** Draws the card (1080 x 1350, a 4:5 picture that fits social feeds and chats) */
export function drawGoatCard(ctx: CanvasRenderingContext2D, card: GoatCard, name: string): void {
  const center = CARD_WIDTH / 2
  const maxTextWidth = CARD_WIDTH - 180

  /** One centred line, made smaller when it would not fit */
  function write(text: string, y: number, size: number, color: string, font = BODY_FONT, weight = 400) {
    let fontSize = size
    ctx.font = `${weight} ${fontSize}px ${font}`
    while (ctx.measureText(text).width > maxTextWidth && fontSize > 20) {
      fontSize -= 2
      ctx.font = `${weight} ${fontSize}px ${font}`
    }
    ctx.fillStyle = color
    ctx.fillText(text, center, y)
  }

  // Warm red-to-night background with a soft glow behind the animals
  const background = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT)
  background.addColorStop(0, '#7c2d12')
  background.addColorStop(0.55, '#431407')
  background.addColorStop(1, '#1c0a04')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  const glow = ctx.createRadialGradient(center, 530, 20, center, 530, 420)
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.35)')
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 100, CARD_WIDTH, 860)

  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 4
  ctx.strokeRect(36, 36, CARD_WIDTH - 72, CARD_HEIGHT - 72)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  write('2027 · 丁未', 130, 44, '#fcd34d')
  write('Year of the Fire Goat', 210, 72, '#fff7ed', HEADING_FONT, 700)

  const trimmedName = name.trim().slice(0, MAX_NAME_LENGTH)
  write(trimmedName ? `${trimmedName}’s card` : 'My card', 300, 40, '#fdba74')

  // The visitor's animal next to the Goat (one Goat is enough for Goats)
  ctx.font = `200px ${BODY_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.fillText(card.animal === 'goat' ? card.emoji : `${card.emoji}  \u{1F410}`, center, 520)

  write(`I’m a ${card.signName}`, 730, 76, '#ffffff', HEADING_FONT, 700)
  write(card.label, 830, 46, '#fcd34d', BODY_FONT, 600)

  ctx.font = `400 42px ${BODY_FONT}`
  ctx.fillStyle = '#fed7aa'
  wrapText(card.line, maxTextWidth - 40, line => ctx.measureText(line).width)
    .forEach((line, index) => ctx.fillText(line, center, 930 + index * 62))

  write('What’s your sign? Make your free card', 1190, 36, '#fff7ed')
  write(`wuxingzodiac.me${GOAT_CARD_PATH}`, 1250, 40, '#fcd34d', BODY_FONT, 700)
}
