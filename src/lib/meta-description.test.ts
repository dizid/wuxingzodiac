import { describe, expect, it } from 'vitest'
import { clampDescription, META_DESCRIPTION_MAX } from './meta-description'

describe('clampDescription', () => {
  it('leaves a short description as it is', () => {
    expect(clampDescription('Wood Pig traits.')).toBe('Wood Pig traits.')
  })

  it('cuts at a word boundary and stays within the limit', () => {
    const result = clampDescription('harmony '.repeat(40))
    expect(result.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX)
    expect(result.endsWith('harmony…')).toBe(true)
  })

  it('drops punctuation before the ellipsis', () => {
    expect(clampDescription('One two, three four', 10)).toBe('One two…')
  })

  it('handles a single word longer than the limit', () => {
    expect(clampDescription('a'.repeat(50), 10)).toBe(`${'a'.repeat(9)}…`)
  })
})
