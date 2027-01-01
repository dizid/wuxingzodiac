/** Google cuts search snippets at roughly this many characters. */
export const META_DESCRIPTION_MAX = 160

/**
 * Shorten a meta description to fit the search snippet: whole words only,
 * with an ellipsis when something was left out.
 */
export function clampDescription(text: string, max: number = META_DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean

  // One character is kept free for the ellipsis
  const cut = clean.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  const words = cut.slice(0, lastSpace > 0 ? lastSpace : max - 1)
  return `${words.replace(/[\s.,;:!?—–-]+$/, '')}…`
}
