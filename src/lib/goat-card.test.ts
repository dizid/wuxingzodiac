import { describe, expect, it } from 'vitest'
import { goatCardFor, wrapText } from './goat-card'

describe('goatCardFor', () => {
  it('follows the Lunar New Year for January and February birthdays', () => {
    // Lunar New Year 1990 was 27 January
    expect(goatCardFor(1990, 1, 26).signName).toBe('Earth Snake')
    expect(goatCardFor(1990, 1, 27).signName).toBe('Metal Horse')
  })

  it('names the traditional tie with the Goat', () => {
    expect(goatCardFor(1991, 6, 1).relation).toBe('same') // Goat
    expect(goatCardFor(1990, 6, 1).relation).toBe('secret-friend') // Horse
    expect(goatCardFor(1987, 6, 1).relation).toBe('trine') // Rabbit
    expect(goatCardFor(1985, 6, 1).relation).toBe('clash') // Ox
    expect(goatCardFor(1984, 6, 1).relation).toBe('harm') // Rat
    expect(goatCardFor(1988, 6, 1).relation).toBe('neutral') // Dragon
  })
})

describe('wrapText', () => {
  it('wraps on words and keeps an over-long word whole', () => {
    const measure = (line: string) => line.length
    expect(wrapText('one two three', 7, measure)).toEqual(['one two', 'three'])
    expect(wrapText('extraordinary day', 5, measure)).toEqual(['extraordinary', 'day'])
  })
})
