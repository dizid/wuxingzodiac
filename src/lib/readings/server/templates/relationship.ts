// ============================================
// COMPATIBILITY READING (type "relationship") — HTML template
// ============================================
// Cover for two + 7 one-page sections ≈ 8 A4 pages, in the same look as
// the personal reading (templates/base.ts styles). Scores and relations are
// the deterministic pair facts (prompts/relationship.ts buildPairFacts);
// the text is Claude's.

import { READING_TYPES } from '../../types'
import type { ReadingContext } from '../context'
import { buildPairFacts, type RelationshipReadingContent } from '../prompts/relationship'
import {
  ELEMENT_PALETTES,
  esc,
  escMultiline,
  renderDocument,
  sectionHeader,
  summaryBox,
  bulletList,
  pointCards,
  subheading,
  paragraph,
} from './base'

function factBox(label: string, text: string): string {
  return `<div class="fact"><div class="fact-label">${esc(label)}</div><p>${esc(text)}</p></div>`
}

// The three 0–100 pair scores as bars (same look as the personal reading's element bars)
function scoreBars(ctx: ReadingContext, scores: { label: string; value: number }[]): string {
  const palette = ELEMENT_PALETTES[ctx.people[0]!.sign.element]
  const rows = scores.map((s) => `
      <div class="bar-row">
        <span class="bar-label">${esc(s.label)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${s.value}%;background:${palette[500]}"></div></div>
        <span class="bar-value">${s.value}<span class="bar-scale">/100</span></span>
      </div>`)
  return `
    <div class="bars">
      <div class="bars-title">Your pair at a glance</div>
      ${rows.join('')}
      <p class="bars-caption">The same scores as your free pair page on wuxingzodiac.me. For friction, higher means more friction.</p>
    </div>`
}

function renderPairCover(ctx: ReadingContext, productLabel: string): string {
  const [a, b] = ctx.people as [ReadingContext['people'][0], ReadingContext['people'][0]]
  const { input } = ctx
  const gift = input.isGift
    ? `
      <div class="cover-gift">
        <div class="cover-gift-label">A gift for ${esc(input.recipientName ?? a.name)}</div>
        ${input.giftMessage ? `<p>${escMultiline(input.giftMessage)}</p>` : ''}
      </div>`
    : ''
  return `
    <section class="cover">
      <div class="cover-glow"></div>
      <div class="cover-inner">
        <div class="cover-brand">Wu Xing Zodiac · ${esc(productLabel)}</div>
        <!-- Two signs: smaller than the personal cover so both fit on one line -->
        <div class="cover-hanzi zh" style="font-size:44pt;white-space:nowrap">${esc(a.sign.chineseName)} · ${esc(b.sign.chineseName)}</div>
        <div class="cover-for">A reading for</div>
        <h1 class="cover-name">${esc(a.name)} &amp; ${esc(b.name)}</h1>
        <div class="cover-sign">${esc(a.sign.name)} + ${esc(b.sign.name)}</div>
        <div class="cover-archetype">${esc(a.sign.archetype)} · ${esc(b.sign.archetype)}</div>
        <div class="cover-meta">Zodiac years ${a.sign.lunarYear} and ${b.sign.lunarYear}</div>
        ${gift}
        <div class="cover-footer">Prepared ${esc(ctx.generatedOnLabel)} · wuxingzodiac.me</div>
      </div>
    </section>`
}

export function renderRelationshipHtml(ctx: ReadingContext, c: RelationshipReadingContent): string {
  const [a, b] = ctx.people as [ReadingContext['people'][0], ReadingContext['people'][0]]
  const label = READING_TYPES.relationship.label
  const facts = buildPairFacts(ctx)

  const sections = [
    // 01 — The pairing
    `<section class="section">
      ${sectionHeader(1, 'Your Pairing', `${a.sign.name} + ${b.sign.name}: ${facts.matchLabel}`)}
      ${paragraph(c.opening)}
      <p class="basis">
        How this reading works: it is based on your two birth-year signs, ${esc(a.sign.name)} (${a.sign.lunarYear})
        and ${esc(b.sign.name)} (${b.sign.lunarYear}), the five elements and how they meet, and written for you by name.
        Birth day and month only decide which side of the Lunar New Year someone falls on.
      </p>
      ${summaryBox(c.pairing.summary)}
      ${scoreBars(ctx, [
        { label: 'Chemistry', value: facts.chemistry },
        { label: 'Support', value: facts.support },
        { label: 'Friction', value: facts.friction },
      ])}
      <div class="facts">
        ${factBox('The elements', facts.elementInteraction)}
        ${factBox('The animals', facts.animalRelation)}
      </div>
      ${subheading('What draws you together')}
      ${bulletList(c.pairing.howYouConnect, 'check')}
      <div class="two-col">
        <div>${subheading(`What ${a.name} brings`)}${paragraph(c.pairing.whatABrings)}</div>
        <div>${subheading(`What ${b.name} brings`)}${paragraph(c.pairing.whatBBrings)}</div>
      </div>
    </section>`,

    // 02 — Love
    `<section class="section">
      ${sectionHeader(2, 'Love', 'How You Love Each Other')}
      ${summaryBox(c.love.summary)}
      ${subheading('What keeps the spark alive')}
      ${bulletList(c.love.keepsItAlive, 'check')}
      <div class="two-col">
        <div>${subheading(`What ${a.name} needs`)}${paragraph(c.love.aNeeds)}</div>
        <div>${subheading(`What ${b.name} needs`)}${paragraph(c.love.bNeeds)}</div>
      </div>
    </section>`,

    // 03 — Communication
    `<section class="section">
      ${sectionHeader(3, 'Communication', 'How You Talk — and Mishear')}
      ${summaryBox(c.communication.summary)}
      ${subheading('What works between you')}
      ${bulletList(c.communication.worksWell, 'check')}
      ${subheading('Typical misreads — and what to do instead')}
      ${pointCards(c.communication.misreads, 'warn')}
    </section>`,

    // 04 — Conflict
    `<section class="section">
      ${sectionHeader(4, 'Conflict', 'Where You Clash and How to Make Up')}
      ${summaryBox(c.conflict.summary)}
      ${subheading('Your friction points')}
      ${pointCards(c.conflict.triggers, 'warn')}
      ${subheading('Repair moves')}
      ${bulletList(c.conflict.repair, 'check')}
    </section>`,

    // 05 — Money & work
    `<section class="section">
      ${sectionHeader(5, 'Money & Work', 'You Two as a Team')}
      ${summaryBox(c.moneyWork.summary)}
      <div class="two-col">
        <div>${subheading('Where you work well together')}${bulletList(c.moneyWork.asATeam, 'check')}</div>
        <div>${subheading('Watch out for')}${bulletList(c.moneyWork.watchOuts, 'warn')}</div>
      </div>
    </section>`,

    // 06 — The zodiac year together
    `<section class="section">
      ${sectionHeader(6, `${ctx.year.year} Together`, `Your ${ctx.year.signName} Year`)}
      <div class="theme">
        <div class="theme-label">Your theme as a pair</div>
        <div class="theme-text">${esc(c.yearTogether.theme)}</div>
      </div>
      ${summaryBox(c.yearTogether.summary)}
      <div class="facts">
        ${factBox(`${a.name} and the year`, facts.yearRelations[0]!.element)}
        ${factBox(`${b.name} and the year`, facts.yearRelations[1]!.element)}
      </div>
      <div class="two-col">
        <div>${subheading('Opportunities')}${bulletList(c.yearTogether.opportunities, 'check')}</div>
        <div>${subheading('Cautions')}${bulletList(c.yearTogether.cautions, 'warn')}</div>
      </div>
      <p class="note">The ${esc(ctx.year.signName)} year runs ${esc(ctx.year.period)}.</p>
    </section>`,

    // 07 — Advice + closing
    `<section class="section">
      ${sectionHeader(7, 'Your Next Steps', '5 Things to Do Together in the Next 90 Days')}
      <ol class="steps">
        ${c.advice.map((tip) => `<li><h4>${esc(tip.title)}</h4><p>${esc(tip.detail)}</p></li>`).join('')}
      </ol>
      <div class="closing">
        ${esc(c.closing)}
        <div class="signature">— WuXing Zodiac</div>
      </div>
      <p class="note">
        This reading is based on the Chinese zodiac signs of your birth years (${a.sign.lunarYear} and
        ${b.sign.lunarYear}, adjusted for the lunar new year) and the Wu Xing five-element cycle. It is for
        entertainment and self-reflection, not medical, financial, legal or relationship-counselling advice.
        © wuxingzodiac.me
      </p>
    </section>`,
  ]

  return renderDocument({
    title: `${label} — ${a.name} & ${b.name}`,
    element: a.sign.element,
    runningHeader: `${label} · ${a.name} & ${b.name}`,
    body: renderPairCover(ctx, label) + sections.join(''),
  })
}
