// @vitest-environment node
// The Compatibility Reading for two people (T-1058): input + metadata for two,
// the pair facts, content validation and the HTML template. No Claude call
// and no PDF render here (scripts/generate-sample-compatibility.ts does that).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { validateReadingInput, toStripeMetadata, fromStripeMetadata, getProductLabel, READING_TYPES } from '../types'
import { buildReadingContext } from '../server/context'
import {
  buildPairFacts,
  buildRelationshipSchema,
  buildRelationshipUserMessage,
  parseRelationshipContent,
} from '../server/prompts/relationship'
import { renderRelationshipHtml } from '../server/templates/relationship'
import { getReadingDefinition } from '../server/registry'

const NOW = new Date('2027-01-02T10:00:00Z')
const sample = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../../../scripts/sample-compatibility/anna-ben.json'), 'utf8'),
)
const pairBody = {
  readingType: 'relationship',
  names: ['Anna', 'Ben'],
  birthDates: ['1990-05-14', '1991-08-20'],
  email: 'anna@example.com',
  isGift: false,
}

async function pairContext() {
  const result = validateReadingInput(pairBody, NOW)
  if (!result.ok) throw new Error(result.error)
  return buildReadingContext(result.input, NOW)
}

describe('Compatibility Reading input', () => {
  it('is a two-person type with its own label', () => {
    expect(READING_TYPES.relationship.people).toBe(2)
    expect(READING_TYPES.relationship.label).toBe('Compatibility Reading')
  })

  it('round-trips both people through Stripe metadata', () => {
    const result = validateReadingInput(pairBody, NOW)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const metadata = toStripeMetadata(result.input, 'metal-horse')
    expect(fromStripeMetadata(metadata)).toEqual(result.input)
    expect(getProductLabel(metadata)).toBe('Compatibility Reading')
  })
})

describe('pair facts', () => {
  it('match the free pair page numbers for Metal Horse + Metal Goat', async () => {
    const facts = buildPairFacts(await pairContext())
    expect(facts).toMatchObject({ score: 85, matchLabel: 'Power Couple', chemistry: 80, support: 80, friction: 40 })
    expect(facts.animalRelation).toMatch(/^Six Harmony/)
    expect(facts.yearRelations).toHaveLength(2)
    expect(facts.yearRelations[1]!.animal).toMatch(/^Ben Ming Nian/) // Ben's own Goat year
  })
})

describe('prompt + schema', () => {
  it('gives Claude both people and the pair facts, and asks for every section', async () => {
    const ctx = await pairContext()
    const message = buildRelationshipUserMessage(ctx)
    expect(message).toContain('<person_a>')
    expect(message).toContain('<person_b>')
    expect(message).toContain('Match label: Power Couple')
    expect(message).toContain('Fire Goat')
    const schema = buildRelationshipSchema(ctx.year) as { required: string[] }
    expect(schema.required).toEqual(['opening', 'pairing', 'love', 'communication', 'conflict', 'moneyWork', 'yearTogether', 'advice', 'closing'])
  })
})

describe('content + template', () => {
  it('accepts the sample and requires all five advice points', () => {
    expect(parseRelationshipContent(sample).advice).toHaveLength(5)
    expect(() => parseRelationshipContent({ ...sample, advice: sample.advice.slice(0, 4) })).toThrow(/advice/)
    expect(() => parseRelationshipContent({ ...sample, love: undefined })).toThrow(/love/)
  })

  it('renders both names, both signs and the 7 sections, with names escaped', async () => {
    const ctx = await pairContext()
    const html = renderRelationshipHtml(ctx, parseRelationshipContent(sample))
    expect(html).toContain('Anna &amp; Ben')
    expect(html).toContain('Metal Horse + Metal Goat')
    expect(html.match(/<section class="section">/g)).toHaveLength(7)
    expect(html).toContain('Your Fire Goat Year')

    const hostile = await buildReadingContext({ ...ctx.input, names: ['Anna', "O'Brien"] }, NOW)
    expect(renderRelationshipHtml(hostile, parseRelationshipContent(sample))).toContain('O&#39;Brien')
  })

  it('is registered in the reading registry', () => {
    expect(() => getReadingDefinition('relationship')).not.toThrow()
  })
})
