// The yin/yang post (T-0763): its table and FAQ must match the yin or yang every sign profile
// shows (atAGlance.energy in the 60 sign files), and its offer line must match the reading.
import { describe, expect, it } from 'vitest'
import { CODE_BLOG_POSTS, getCodeBlogPost } from '../blog-posts'
import { ANIMAL_POLARITY, animalsWith } from '../posts/yin-yang-chinese-zodiac-animals'
import { zodiacAnimals } from '@/lib/zodiac-data'
import { loadSignContent, signProfiles } from '@/lib/sign-content'
import { READING_PAGE_COUNT, READING_PRICE } from '@/lib/reading-offer'

const SLUG = 'yin-yang-chinese-zodiac-animals'
const post = getCodeBlogPost(SLUG)!

/** The table rows as [animal, name, polarity] */
const rows = [
  ...post.content.matchAll(/<tr><td><a href="\/zodiac\/animal\/([a-z]+)">([A-Za-z]+)<\/a> \S<\/td><td>(Yin|Yang)<\/td><\/tr>/gu),
].map(([, animal, name, polarity]) => ({ animal: animal!, name: name!, polarity: polarity! }))

describe('yin/yang post', () => {
  it('is registered once, with a title up to 60 and an excerpt up to 160 characters, and no em dashes', () => {
    expect(CODE_BLOG_POSTS.filter(item => item.slug === SLUG)).toHaveLength(1)
    expect(post.title.length).toBeLessThanOrEqual(60)
    expect(post.excerpt.length).toBeLessThanOrEqual(160)
    expect(`${post.title} ${post.excerpt} ${post.content}`).not.toMatch(/[—–]/)
    expect(post.content).not.toContain('VERIFY')
    const allowedTags = new Set(['h2', 'h3', 'p', 'strong', 'a', 'div', 'table', 'thead', 'tbody', 'tr', 'th', 'td'])
    for (const [, tag] of post.content.matchAll(/<\/?([a-z0-9]+)/g)) expect(allowedTags).toContain(tag)
  })

  it('lists the 12 animals once, in zodiac order, alternating yang and yin from the Rat', () => {
    expect(rows.map(row => row.animal)).toEqual(zodiacAnimals.map(animal => animal.animal))
    expect(rows.map(row => row.name)).toEqual(zodiacAnimals.map(animal => animal.name))
    rows.forEach((row, index) => expect(row.polarity, row.animal).toBe(index % 2 === 0 ? 'Yang' : 'Yin'))
  })

  it('matches the yin or yang on all 60 sign profiles', async () => {
    expect(signProfiles).toHaveLength(60)
    for (const profile of signProfiles) {
      const sign = await loadSignContent(profile.slug)
      expect(sign.atAGlance.energy, profile.slug).toBe(ANIMAL_POLARITY[profile.animal])
    }
  })

  it('answers the FAQ with the same animals as the table', () => {
    const named = (polarity: string) => rows.filter(row => row.polarity === polarity).map(row => row.name)
    expect(animalsWith('Yin')).toBe('Ox, Rabbit, Snake, Goat, Rooster and Pig')
    expect(animalsWith('Yang')).toBe('Rat, Tiger, Dragon, Horse, Monkey and Dog')
    expect(post.content).toContain(`In the common alternating pattern, ${animalsWith('Yin')} are yin.`)
    expect(post.content).toContain(`In that same common pattern, ${animalsWith('Yang')} are yang.`)
    expect(named('Yin').join(', ')).toBe('Ox, Rabbit, Snake, Goat, Rooster, Pig')
  })

  it('describes the reading as the site sells it', () => {
    expect(post.content).toContain(`${READING_PAGE_COUNT}-page PDF`)
    expect(post.content).toContain(`${READING_PRICE} one-time`)
    expect(post.content).toContain('<a href="/reading">')
  })
})
