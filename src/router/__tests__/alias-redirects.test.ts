import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { routes } from '@/router'

/**
 * public/_redirects: the alias wuxing.dizid.com 301s every page to the canonical
 * https://wuxingzodiac.me (T-0699), but never /api/* or /.netlify/* (functions and
 * webhooks must keep working on the alias).
 */

const CANONICAL = 'https://wuxingzodiac.me'
const ALIAS_ORIGINS = [
  'https://wuxing.dizid.com',
  'http://wuxing.dizid.com',
  'https://www.wuxing.dizid.com',
  'http://www.wuxing.dizid.com',
]

interface Rule {
  from: string
  to: string
  status: string
}

/** Non-comment lines of public/_redirects as { from, to, status } */
function readRules(): Rule[] {
  const text = readFileSync(resolve(process.cwd(), 'public/_redirects'), 'utf8')
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map((line) => {
      const [from = '', to = '', status = ''] = line.split(/\s+/)
      return { from, to, status }
    })
}

/** The alias path pattern a router path needs: params become a trailing splat */
function aliasPatternFor(routePath: string): string {
  const firstParam = routePath.indexOf('/:')
  return firstParam === -1 ? routePath : `${routePath.slice(0, firstParam)}/*`
}

describe('public/_redirects: alias host -> canonical host', () => {
  const rules = readRules()

  it('only has host rules for the alias (no path-only rules that would hit wuxingzodiac.me)', () => {
    expect(rules.length).toBeGreaterThan(0)
    for (const rule of rules) {
      expect(ALIAS_ORIGINS.some(origin => rule.from.startsWith(`${origin}/`))).toBe(true)
    }
  })

  it('sends every alias rule to the canonical host with a forced 301', () => {
    for (const rule of rules) {
      expect(rule.status).toBe('301!')
      expect(rule.to.startsWith(`${CANONICAL}/`)).toBe(true)
    }
  })

  it('keeps the same path (splat to :splat) on the canonical host', () => {
    for (const rule of rules) {
      const path = rule.from.replace(/^https?:\/\/[^/]+/, '')
      // /shop has no page; it goes to /reading like the netlify.toml rule
      const expectedPath = path.startsWith('/shop') ? '/reading' : path.replace(/\*$/, ':splat')
      expect(rule.to).toBe(`${CANONICAL}${expectedPath}`)
    }
  })

  it('never redirects functions or a whole host (/api, /.netlify, /*)', () => {
    for (const rule of rules) {
      const path = rule.from.replace(/^https?:\/\/[^/]+/, '')
      expect(path).not.toBe('/*')
      expect(path.startsWith('/api')).toBe(false)
      expect(path.startsWith('/.netlify')).toBe(false)
    }
  })

  // A new page route must be added to the alias list, or the alias would serve it as a duplicate
  const pagePatterns = [
    ...new Set(
      routes
        .map(route => route.path)
        .filter(path => !path.includes('pathMatch'))
        .map(aliasPatternFor),
    ),
    '/sitemap.xml',
    '/robots.txt',
    '/llms.txt',
  ]

  it.each(ALIAS_ORIGINS)('%s covers every page route and discovery file', (origin) => {
    const aliasPaths = rules
      .filter(rule => rule.from.startsWith(`${origin}/`))
      .map(rule => rule.from.slice(origin.length))
    // "/zodiac/*" also covers "/zodiac/animal/*"; "/report/*" covers "/report/download"
    const isCovered = (pattern: string) =>
      aliasPaths.some(path =>
        path === pattern || (path.endsWith('/*') && pattern.startsWith(path.slice(0, -1))),
      )
    for (const pattern of pagePatterns) {
      expect(isCovered(pattern), `${origin}${pattern}`).toBe(true)
    }
  })
})
