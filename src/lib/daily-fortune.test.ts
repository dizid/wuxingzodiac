import { describe, expect, it } from 'vitest'
import { BRANCH_ORDER } from './branch-relations'
import { captionFor, dayPillar, fortuneFor, MESSAGES, TIPS, upcomingDays } from './daily-fortune'
import { easeIn, wrapLines } from './fortune-card'

const ANIMALS = BRANCH_ORDER.map(branch => branch.animal)

describe('dayPillar', () => {
  it('matches known days of the traditional 60-day count', () => {
    expect(dayPillar(new Date(1949, 9, 1)).chinese).toBe('甲子')
    expect(dayPillar(new Date(2000, 0, 1)).chinese).toBe('戊午')
    expect(dayPillar(new Date(2000, 0, 1)).name).toBe('Earth Horse')
  })

  it('moves one place per calendar day, whatever the time of day', () => {
    expect(dayPillar(new Date(2027, 0, 2, 0, 1)).index).toBe(dayPillar(new Date(2027, 0, 2, 23, 59)).index)
    const places = upcomingDays(new Date(2027, 2, 20), 120).map(day => dayPillar(day).index)
    places.slice(1).forEach((place, index) => expect(place).toBe((places[index]! + 1) % 60))
  })
})

describe('fortuneFor', () => {
  it('names the tie between the animal and the day', () => {
    const horseDay = new Date(2000, 0, 1)
    expect(fortuneFor('horse', horseDay).relation).toBe('same')
    expect(fortuneFor('rat', horseDay).relation).toBe('clash')
    expect(fortuneFor('goat', horseDay).relation).toBe('secret-friend')
    expect(fortuneFor('tiger', horseDay).relation).toBe('trine')
    expect(fortuneFor('ox', horseDay).relation).toBe('harm')
    expect(fortuneFor('dragon', horseDay).relation).toBe('neutral')
  })

  it('gives the 12 animals 12 different messages on every day of the cycle', () => {
    for (const day of upcomingDays(new Date(2027, 0, 1), 60)) {
      expect(new Set(ANIMALS.map(animal => fortuneFor(animal, day).message)).size).toBe(12)
    }
  })

  it('uses every line and never repeats one within a tie’s next visit', () => {
    const days = upcomingDays(new Date(2027, 0, 1), 400)
    const used = new Set(days.flatMap(day => ANIMALS.flatMap(animal => {
      const fortune = fortuneFor(animal, day)
      return [fortune.message, fortune.tip]
    })))
    expect(used.size).toBe(Object.values(MESSAGES).flat().length + Object.values(TIPS).flat().length)
    for (const animal of ANIMALS) {
      days.slice(12).forEach((day, index) =>
        expect(fortuneFor(animal, day).message).not.toBe(fortuneFor(animal, days[index]!).message))
    }
  })
})

describe('captionFor', () => {
  it('holds the animal, the date, the day and the link', () => {
    const caption = captionFor(fortuneFor('horse', new Date(2000, 0, 1)))
    expect(caption).toContain('Horse, Saturday 1 January 2000: an Earth Horse day.')
    expect(caption).toContain('wuxingzodiac.me/daily-fortune')
    expect(caption).toContain('#horsezodiac')
  })
})

describe('card helpers', () => {
  it('wraps on words and keeps an over-long word whole', () => {
    const measure = (line: string) => line.length
    expect(wrapLines('one two three', 7, measure)).toEqual(['one two', 'three'])
    expect(wrapLines('extraordinary day', 5, measure)).toEqual(['extraordinary', 'day'])
  })

  it('shows everything in the last frame', () => {
    expect(easeIn(0, 5)).toBe(0)
    expect(easeIn(8, 5)).toBe(1)
  })
})
