/**
 * Blog post: "Yin and Yang in the Chinese Zodiac: Animals and Meaning" (T-0763, 2026-12-05).
 *
 * Text from DeepSeek's draft (T-0740, post 1), with its [VERIFY] lines checked or softened:
 * the yin/yang of each animal is the site's own data (atAGlance.energy in the 60 sign
 * profiles, src/lib/sign-content/*.ts), pinned by src/content/__tests__/yin-yang-post.test.ts;
 * the claim about classical texts was dropped. The table order comes from zodiacAnimals
 * (src/lib/zodiac-data.ts). Entertainment and self-reflection only.
 * Server code imports this file: relative imports only.
 */
import type { BlogPost } from '../../types'
import { zodiacAnimals } from '../../lib/zodiac-data'

/** Yin or yang per animal, as every sign profile of that animal shows it (all five elements) */
export const ANIMAL_POLARITY: Record<string, 'Yang' | 'Yin'> = {
  rat: 'Yang',
  ox: 'Yin',
  tiger: 'Yang',
  rabbit: 'Yin',
  dragon: 'Yang',
  snake: 'Yin',
  horse: 'Yang',
  goat: 'Yin',
  monkey: 'Yang',
  rooster: 'Yin',
  dog: 'Yang',
  pig: 'Yin',
}

/** Animal names with the given polarity, in zodiac order, e.g. "Ox, Rabbit, Snake, Goat, Rooster and Pig" */
export function animalsWith(polarity: 'Yang' | 'Yin'): string {
  const names = zodiacAnimals.filter(a => ANIMAL_POLARITY[a.animal] === polarity).map(a => a.name)
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function polarityTable(): string {
  const rows = zodiacAnimals.map(
    a => `<tr><td><a href="/zodiac/animal/${a.animal}">${a.name}</a> ${a.chinese}</td><td>${ANIMAL_POLARITY[a.animal]}</td></tr>`,
  )
  return [
    '<div class="table-scroll"><table>',
    '<thead><tr><th>Animal</th><th>Common polarity</th></tr></thead>',
    `<tbody>\n${rows.join('\n')}\n</tbody>`,
    '</table></div>',
  ].join('\n')
}

const content = `<h2>Which Animals Are Yin and Which Are Yang?</h2>
<p>In the Chinese zodiac, the 12 animals are commonly assigned alternating yin and yang qualities, with the Rat as yang and the Ox as yin. That layer adds tone to the animal sign; it is best used for self-reflection, not as a prediction of fate.</p>
<h2>What Yin and Yang Mean in the Chinese Zodiac</h2>
<p>Yin and yang are usually described as complementary qualities rather than opposites in a "good versus bad" sense. In popular practice, yin is linked with quieter, receptive, inward or steady qualities, while yang is linked with active, outward, assertive or quick qualities. Traditionally the pair describes change and balance, not fixed personality labels.</p>
<p>In a zodiac reading, yin and yang are one layer among several. The animal is one layer, the birth-year element is another, and the fuller traditional system, such as <a href="/blog/bazi-four-pillars-explained">BaZi's four pillars</a>, can get much more detailed. For everyday self-reflection, the useful question is not "Am I yin or yang?" but "Which tone feels more natural to me, and when does the other tone show up?"</p>
<h2>The Simple Alternating Pattern</h2>
<p>In popular practice, many Chinese zodiac explanations use a simple alternating pattern. It looks like this:</p>
${polarityTable()}
<p>This table is a teaching shorthand. Some traditional systems describe the qualities differently depending on context, branch, element or the purpose of the reading. The simple pattern is still useful as a starting point, and it is the one this site uses: all five Rats are yang and all five Oxen are yin. The element changes from sign to sign; the yin or yang stays with the animal.</p>
<h2>Why the Pattern Exists</h2>
<p>The 12 zodiac animals are tied to the 12 Earthly Branches of the traditional Chinese calendar. In that broader system, the branches carry yin or yang qualities, and the animals are used as familiar labels for those branches. The simple alternation is easier to remember than a full chart. The same branches give the animals their order, which the story of <a href="/blog/chinese-zodiac-great-race-why-rat-is-first">the Great Race</a> explains in legend form.</p>
<p>This is also why yin and yang should not be read alone. A "yang" animal can still be described with yin-like behaviour in a particular situation, and a "yin" animal can show yang-like qualities. The pattern gives a tone, not a script.</p>
<h2>What It Changes, and What It Does Not</h2>
<p><strong>What it changes:</strong> It adds nuance to how the animal sign is described. A yang Rat may be discussed with more outward or quick energy, while a yin Ox may be discussed with more steady or receptive energy. In popular practice these are reflection prompts, not fixed rules.</p>
<p><strong>What it does not change:</strong> It does not change your birth-year animal, and it does not replace the <a href="/blog/five-elements-explained">five-element layer</a>. WuXing Zodiac works with 60 combinations: 12 animals × 5 elements, the <a href="/blog/sixty-year-chinese-zodiac-cycle">60-year cycle</a>. Yin and yang sit alongside that structure as an extra descriptive lens.</p>
<p><strong>What it does not predict:</strong> It does not decide your health, money, relationships or future. Treat it as entertainment and self-reflection. The most honest use is to ask better questions about your habits and preferences.</p>
<h2>How to Use Yin and Yang With Your Sign</h2>
<p>Try a simple journal prompt: "Where do I feel more yang (active, outward, fast) this week?" Then: "Where do I feel more yin (receptive, quiet, steady)?" You can compare that with the popular description of your animal and element.</p>
<p>For example, if you have a <a href="/zodiac/animal/horse">Horse</a> year sign, the common yang label might invite a question about pace and visibility. If you have a <a href="/zodiac/animal/goat">Goat</a> year sign, the common yin label might invite a question about rest and receptivity. Neither is a verdict. They are just prompts.</p>
<p>If you want a quick, playful starting point, find your animal and element with the free <a href="/calculator">Zodiac Calculator</a>. For a deeper self-reflection, the <a href="/reading">personal reading</a> is an 8-page PDF written to you by name, based on your birth-year sign and the five elements, $9.90 one-time and emailed to you. It is entertainment and self-reflection only, not fate, medical, financial or relationship advice.</p>
<h2>FAQ</h2>
<h3>Which Chinese zodiac animals are yin?</h3>
<p>In the common alternating pattern, ${animalsWith('Yin')} are yin.</p>
<h3>Which Chinese zodiac animals are yang?</h3>
<p>In that same common pattern, ${animalsWith('Yang')} are yang.</p>
<h3>Does yin or yang make a sign better or worse?</h3>
<p>No. In popular practice they are complementary descriptions, not a ranking.</p>`

export const YIN_YANG_POST: BlogPost = {
  id: 'code-yin-yang-chinese-zodiac-animals',
  slug: 'yin-yang-chinese-zodiac-animals',
  title: 'Yin and Yang in the Chinese Zodiac: Animals and Meaning',
  excerpt:
    'Which Chinese zodiac animals are yin or yang, how the pattern works, and what it changes in a reading, without treating it as fate.',
  authorName: 'Wu Xing Zodiac',
  tags: ['yin-yang', 'chinese-zodiac', 'zodiac-guide', 'wu-xing', 'earthly-branches'],
  readTime: 5,
  publishedAt: '2026-12-05T12:00:00.000Z',
  content,
}
