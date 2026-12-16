// The element career post (T-0895): the site and the reading use the birth-year sign only,
// so the post must not promise a birth-time or full-chart reading, and its offer line
// must match the reading (src/lib/reading-offer.ts).
import { describe, expect, it } from 'vitest'
import { CODE_BLOG_POSTS, getCodeBlogPost } from '../blog-posts'
import { zodiacElements } from '@/lib/zodiac-data'
import { READING_PAGE_COUNT, READING_PRICE } from '@/lib/reading-offer'

const SLUG = 'chinese-element-work-style-career'
const post = getCodeBlogPost(SLUG)!

describe('element career post', () => {
  it('is registered once, with a title up to 60 and an excerpt up to 160 characters, and no em dashes', () => {
    expect(CODE_BLOG_POSTS.filter(item => item.slug === SLUG)).toHaveLength(1)
    expect(post.title.length).toBeLessThanOrEqual(60)
    expect(post.excerpt.length).toBeLessThanOrEqual(160)
    expect(`${post.title} ${post.excerpt} ${post.content}`).not.toMatch(/[—–]/)
    const allowedTags = new Set(['h2', 'h3', 'p', 'strong', 'em', 'a'])
    for (const [, tag] of post.content.matchAll(/<\/?([a-z0-9]+)/g)) expect(allowedTags).toContain(tag)
  })

  it('has a section and an element page link for each of the five elements', () => {
    for (const { element, name } of zodiacElements) {
      expect(post.content).toContain(`<h2>${name}: `)
      expect(post.content).toContain(`<a href="/zodiac/element/${element}">${name} signs</a>`)
    }
  })

  it('says the element comes from the birth year, and never promises a birth-time or full-chart reading', () => {
    expect(post.content).toContain('On this site your element comes from your birth year.')
    expect(post.content).not.toMatch(/birth date and time|full chart/i)
  })

  it('states the reading offer as the reading page does', () => {
    expect(post.content).toContain(`<a href="/reading">personal reading</a> is an ${READING_PAGE_COUNT}-page PDF written to you by name`)
    expect(post.content).toContain(`It costs ${READING_PRICE} one-time, with no subscription`)
  })
})
