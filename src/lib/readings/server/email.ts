// ============================================
// READING EMAIL DELIVERY (Resend)
// ============================================
// The finished PDF is attached and sent to the buyer — this is the only
// copy. Uses Resend's REST API directly (no SDK needed for one call).
// Requires RESEND_API_KEY (send-only key for the wuxingzodiac.me domain).
// SUPPORT_EMAIL (optional) receives customer replies and failure alerts;
// alerts fall back to OWNER_EMAIL (the support address shown on the site).

import { READING_TYPES, type ReadingInput } from '../types'
import type { ReadingContext } from './context'
import { formatDeliveryDate } from '../delivery'
import { esc, escMultiline } from './templates/base'

const RESEND_ENDPOINT = 'https://api.resend.com/emails'
const FROM_ADDRESS = 'Wu Xing Zodiac <readings@wuxingzodiac.me>'
// Shown as the support contact on /report/download and /privacy
export const OWNER_EMAIL = 'marc@dizid.com'

interface ResendAttachment {
  filename: string
  content: string // base64
}

interface ResendEmail {
  from: string
  to: string[]
  bcc?: string[]
  subject: string
  html: string
  text: string
  reply_to?: string
  attachments?: ResendAttachment[]
}

async function sendEmail(email: ResendEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('RESEND_API_KEY is not set')

  const res = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(email),
  })
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${(await res.text()).slice(0, 300)}`)
  }
}

/** Filename-safe slug, e.g. "José María" → "jose-maria" */
function fileSlug(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function readingFileName(input: ReadingInput, signSlug: string): string {
  return `wuxing-reading-${fileSlug(input.names[0]!) || 'personal'}-${signSlug}.pdf`
}

/**
 * Confirm to the buyer that a gift is booked for a later date. Never throws:
 * the booking stands without this email.
 */
export async function sendGiftBookedEmail(to: string, input: ReadingInput): Promise<void> {
  const label = READING_TYPES[input.type].label
  const date = formatDeliveryDate(input.deliverOn!)
  const recipient = input.recipientEmail ?? 'you, to forward or print'
  const lines = [
    `Your gift is booked. The ${label} for ${input.names.join(' & ')} will be sent on ${date} to ${recipient}.`,
    input.recipientEmail ? 'You get a copy at the same moment.' : '',
    'Wrong date or address? Reply to this email before the delivery date and we will change it.',
  ].filter(Boolean)
  try {
    await sendEmail({
      from: FROM_ADDRESS,
      to: [to],
      subject: `Your gift is booked for ${date}`,
      html: lines.map((line) => `<p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">${esc(line)}</p>`).join(''),
      text: lines.join('\n\n'),
      reply_to: process.env.SUPPORT_EMAIL?.trim() || OWNER_EMAIL,
    })
  } catch (error) {
    console.error('Gift booked email failed:', error instanceof Error ? error.message : error)
  }
}

/** Email the finished reading PDF to the buyer, or to the person receiving the gift. */
export async function sendReadingEmail(to: string, ctx: ReadingContext, pdf: Buffer): Promise<void> {
  const { input } = ctx
  const person = ctx.people[0]!
  const { sign } = person
  const label = READING_TYPES[input.type].label
  const recipient = input.recipientName ?? person.name
  // Compatibility Reading (two people, T-1058): both names and both signs
  const pair = ctx.people.length === 2 ? ctx.people[1]! : null
  const who = pair ? `${person.name} & ${pair.name}` : person.name
  const signs = pair ? `${sign.name} + ${pair.sign.name}` : sign.name

  // Sent straight to the person receiving the gift (T-1276); the buyer gets a blind copy
  const direct = input.recipientEmail

  const subject = direct
    ? `A gift for ${recipient}: your ${label} — ${signs}`
    : input.isGift
    ? `Your gift reading for ${recipient} — ${signs}`
    : `${who}, your ${label} is here — ${signs}`

  const intro = direct
    ? `${recipient}, here is a gift for you: a ${label} for ${who}, attached as a PDF${input.giftMessage ? ', with a message inside' : ''}.`
    : input.isGift
    ? `The ${label} you ordered for ${recipient} is attached as a PDF. Forward this email or print it — the cover is addressed to ${recipient}${input.giftMessage ? ' and includes your message' : ''}.`
    : `Hi ${who}, your ${label} is attached as a PDF.`

  const summary = pair
    ? `${sign.name} (${sign.chineseName}) + ${pair.sign.name} (${pair.sign.chineseName})`
    : `${sign.name} (${sign.chineseName}) · ${sign.archetype} · born ${person.birthDateLabel}`
  const contents = pair
    ? `Inside: your pairing, love, communication, conflict and making up, money and work, your ${ctx.year.year} ${ctx.year.signName} year together and 5 things to do together.`
    : `Inside: your element balance, core personality, strengths and blind spots, love, career and money, your ${ctx.year.year} ${ctx.year.signName} outlook and 5 next steps.`
  const keep = "Keep this email — it's your copy. We don't store your reading."

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#171717">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px">
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#737373">Wu Xing Zodiac</p>
    <h1 style="margin:0 0 16px;font-size:22px">${esc(input.isGift ? `A gift reading for ${recipient}` : `Your ${label}`)}</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.5">${esc(intro)}</p>
    ${input.isGift && input.giftMessage ? `<p style="margin:0 0 12px;padding:12px 16px;background:#fafafa;border-left:3px solid #a3a3a3;font-style:italic;overflow-wrap:anywhere">${escMultiline(input.giftMessage)}</p>` : ''}
    <p style="margin:0 0 12px;font-size:15px;line-height:1.5"><strong>${esc(summary)}</strong></p>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#404040">${esc(contents)}</p>
    <p style="margin:16px 0 0;font-size:13px;color:#737373">${esc(keep)}</p>
  </div>
  <p style="max-width:560px;margin:12px auto 0;font-size:12px;color:#a3a3a3;text-align:center">
    <a href="https://wuxingzodiac.me" style="color:#a3a3a3">wuxingzodiac.me</a> · For entertainment and self-reflection.
  </p>
</body></html>`

  const text = [
    intro,
    input.isGift && input.giftMessage ? `\n${direct ? 'The message' : 'Your message'}: ${input.giftMessage}` : '',
    `\n${summary}`,
    contents,
    `\n${keep}`,
    '\nwuxingzodiac.me',
  ].join('\n')

  await sendEmail({
    from: FROM_ADDRESS,
    to: [direct ?? to],
    bcc: direct && direct !== to ? [to] : undefined,
    subject,
    html,
    text,
    reply_to: process.env.SUPPORT_EMAIL || undefined,
    attachments: [{ filename: readingFileName(input, sign.slug), content: pdf.toString('base64') }],
  })
}

/**
 * Tell the site owner a paid reading could not be delivered. Never throws.
 * Goes to SUPPORT_EMAIL, or OWNER_EMAIL when that isn't set, so an alert is
 * never silently skipped.
 */
export async function sendOwnerAlert(subject: string, body: string): Promise<void> {
  const to = process.env.SUPPORT_EMAIL?.trim() || OWNER_EMAIL
  try {
    await sendEmail({ from: FROM_ADDRESS, to: [to], subject: `[wuxingzodiac] ${subject}`, html: `<pre>${esc(body)}</pre>`, text: body })
  } catch (error) {
    console.error('Owner alert failed:', error instanceof Error ? error.message : error)
  }
}
