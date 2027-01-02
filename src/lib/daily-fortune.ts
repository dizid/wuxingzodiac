// ============================================
// Daily zodiac fortune (free): what the day says for each of the 12 animals.
// The day's stem and branch come from the traditional 60-day count; the text is picked
// from fixed lines, so everyone sees the same fortune for the same animal and day.
// Runs in the visitor's browser: no server, no AI, nothing stored.
// ============================================

import { BRANCH_ORDER, relationBetween, type Relation } from './branch-relations'
import { withArticle } from './grammar'
import { zodiacAnimals } from './zodiac-data'
import type { ZodiacAnimal, ZodiacElement } from '../types'

export const DAILY_FORTUNE_PATH = '/daily-fortune'

/** The 10 Heavenly Stems in order; each element covers two */
const STEM_CHARS = '甲乙丙丁戊己庚辛壬癸'
const STEM_ELEMENTS: ZodiacElement[] = ['wood', 'fire', 'earth', 'metal', 'water']

/** The color tradition gives each element (black for Water is shown as deep blue on the site) */
const ELEMENT_COLORS: Record<ZodiacElement, string> = {
  wood: 'Green',
  fire: 'Red',
  earth: 'Yellow',
  metal: 'White',
  water: 'Black or deep blue',
}

const LABELS: Record<Relation, string> = {
  same: 'Your own animal’s day',
  trine: 'An ally’s day',
  'secret-friend': 'Your secret friend’s day',
  clash: 'Your opposite’s day',
  harm: 'A gentle day',
  neutral: 'An easy, open day',
}

/**
 * Kind lines per tie with the day's animal. The pool sizes share no factor with the
 * 12-day animal cycle, so an animal gets a new line each time the same tie returns.
 */
export const MESSAGES: Record<Relation, string[]> = {
  same: [
    'The day carries your own sign. Be yourself, a little louder than usual.',
    'Today feels like home ground. Start with the thing only you can do.',
    'Your sign is in the spotlight. Enjoy it, and save some energy for tonight.',
    'A good day to look in the mirror and say: you are doing fine.',
    'Your own rhythm is the right one today. Let others catch up.',
  ],
  trine: [
    'An old ally walks beside you. Team up and the work feels half as heavy.',
    'Good company is close by. Say yes to the invitation.',
    'Your ideas land easily today. Share the one you have been saving.',
    'A friendly wind is at your back. Take the first step.',
    'Someone is on your side today. Let them know you noticed.',
  ],
  'secret-friend': [
    'Quiet support is around you. Ask for help: it is closer than you think.',
    'A small kindness finds you today. Pass it on.',
    'Someone is thinking of you. Send the first message.',
    'Help may come from a quiet corner. Keep your eyes open.',
    'A gentle day for an honest talk with someone you trust.',
  ],
  clash: [
    'The day looks the other way from you. Move slowly and you will still get there.',
    'Plans may wobble. Keep a spare one and your sense of humor.',
    'Not every argument needs you today. Pick peace, and a good lunch.',
    'A change of plan may turn out to be a present. Unwrap it calmly.',
    'Take the long way round today. The view is better.',
  ],
  harm: [
    'Small mix-ups are easy today. Read it twice, then press send.',
    'Be soft with words, and with yourself.',
    'If something stings, sleep on it. Tomorrow has better light.',
    'Say what you mean, kindly. It saves everyone a guess.',
    'Keep the day light: fewer promises, more fresh air.',
  ],
  neutral: [
    'Nothing pulls and nothing pushes. The day is yours to fill.',
    'A calm day is a gift. Use it for something you love.',
    'Small steps count double today. Take two.',
    'Finish one little thing and let yourself be proud of it.',
    'The best part of today may be something you did not plan.',
    'Make something with your hands, even if it is only soup.',
    'Curiosity is your lucky charm today. Ask one more question.',
    'Tidy one corner and watch your head clear up too.',
    'A good laugh is on its way. Leave the door open.',
    'You have more time than you think. Breathe first, then begin.',
    'Someone could use your smile today. Hand it out for free.',
    'Try the other route, the other café, the other song.',
    'Today is a blank page. Start with one cheerful line.',
  ],
}

/** One small thing to do, by the element of the day */
export const TIPS: Record<ZodiacElement, string[]> = {
  wood: ['Water a plant, or walk past some trees.', 'Start one thing you want to grow.', 'Stretch for two minutes by an open window.'],
  fire: ['Light a candle and call a friend.', 'Tell someone what you like about them.', 'Put on a song that makes you move.'],
  earth: ['Cook something simple and eat it slowly.', 'Clear one shelf, drawer or bag.', 'Share a meal or a snack with someone.'],
  metal: ['Cross one thing off your list for good.', 'Finish what is almost finished.', 'Say one clear, friendly no.'],
  water: ['Drink a glass of water and rest your eyes.', 'Write down one idea before it floats away.', 'Listen a little longer than you talk.'],
}

export interface DayPillar {
  /** Place in the 60-day cycle, 0 (甲子) to 59 (癸亥) */
  index: number
  /** Days since a fixed start, used to rotate the lines */
  dayNumber: number
  animal: ZodiacAnimal
  element: ZodiacElement
  chinese: string
  /** e.g. 'Metal Snake' */
  name: string
}

export interface DailyFortune {
  animal: ZodiacAnimal
  animalName: string
  emoji: string
  day: DayPillar
  /** e.g. 'Saturday 2 January 2027' */
  dateText: string
  relation: Relation
  label: string
  message: string
  tip: string
  color: string
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
const animalData = (animal: ZodiacAnimal) => zodiacAnimals.find(item => item.animal === animal)!

/** Stem and branch of a calendar day (the date the visitor sees on their own calendar) */
export function dayPillar(date: Date): DayPillar {
  // Counted in UTC so that daylight saving never adds or drops a day
  const daysSince1970 = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  // 1 January 1970 was 辛巳, number 17 of the cycle (counting from 0)
  const dayNumber = daysSince1970 + 17
  const index = ((dayNumber % 60) + 60) % 60
  const branch = BRANCH_ORDER[index % 12]!
  const element = STEM_ELEMENTS[Math.floor((index % 10) / 2)]!
  return {
    index,
    dayNumber,
    animal: branch.animal,
    element,
    chinese: STEM_CHARS[index % 10]! + branch.char,
    name: `${capitalize(element)} ${animalData(branch.animal).name}`,
  }
}

const pick = (lines: string[], turn: number) => lines[((turn % lines.length) + lines.length) % lines.length]!

/** The fortune of one animal for one calendar day */
export function fortuneFor(animal: ZodiacAnimal, date: Date): DailyFortune {
  const day = dayPillar(date)
  const data = animalData(animal)
  const relation = relationBetween(animal, day.animal)
  // Adding the animal's place gives animals with the same tie different lines on one day
  const turn = day.dayNumber + BRANCH_ORDER.findIndex(branch => branch.animal === animal)
  return {
    animal,
    animalName: data.name,
    emoji: data.emoji,
    day,
    dateText: formatDay(date),
    relation,
    label: LABELS[relation],
    message: pick(MESSAGES[relation], turn),
    tip: pick(TIPS[day.element], turn),
    color: ELEMENT_COLORS[day.element],
  }
}

/** 'Saturday 2 January 2027' */
export function formatDay(date: Date): string {
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-GB', options)
  return `${part({ weekday: 'long' })} ${part({ day: 'numeric', month: 'long', year: 'numeric' })}`
}

/** Today and the days after it, at local noon */
export function upcomingDays(today: Date, count: number): Date[] {
  return Array.from({ length: count }, (_, offset) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, 12))
}

/** Text to post with the picture or video */
export function captionFor(fortune: DailyFortune): string {
  return [
    `${fortune.emoji} ${fortune.animalName}, ${fortune.dateText}: ${withArticle(fortune.day.name)} day.`,
    fortune.message,
    `Try this: ${fortune.tip}`,
    `Lucky color: ${fortune.color.toLowerCase()}.`,
    '',
    `Free fortune for all 12 animals: wuxingzodiac.me${DAILY_FORTUNE_PATH}`,
    `#chinesezodiac #dailyfortune #${fortune.animal}zodiac`,
  ].join('\n')
}
