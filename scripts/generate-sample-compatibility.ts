/**
 * Render the Compatibility Reading sample (T-1058) from saved text, with no
 * Claude call: scripts/sample-compatibility/anna-ben.json (written by hand
 * for the sample, fictional people) -> PDF -> the sample page images on
 * /reading/compatibility (public/reading/sample-pair-*.jpg + 400/640 webp,
 * same sizes as the personal reading's samples).
 *
 *   npx tsx scripts/generate-sample-compatibility.ts
 *
 * Needs Playwright's Chromium locally and pdftoppm (poppler-utils).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import sharp from 'sharp'
import { renderReading } from '../src/lib/readings/server/engine'
import type { ReadingInput } from '../src/lib/readings/types'

const root = path.resolve(import.meta.dirname, '..')
const outDir = path.join(root, 'scripts', 'sample-readings')
const publicDir = path.join(root, 'public', 'reading')

const input: ReadingInput = {
  type: 'relationship',
  names: ['Anna', 'Ben'],
  birthDates: ['1990-05-14', '1991-08-20'],
  email: 'sample@example.com',
  isGift: false,
}

// Bought in early January: the reading covers the 2027 Fire Goat year ahead
const now = new Date('2027-01-02T10:00:00Z')

async function main() {
  const content = JSON.parse(readFileSync(path.join(root, 'scripts', 'sample-compatibility', 'anna-ben.json'), 'utf8'))
  const { pdf } = await renderReading(input, content, { now })
  mkdirSync(outDir, { recursive: true })
  const pdfPath = path.join(outDir, 'sample-compatibility-anna-ben.pdf')
  writeFileSync(pdfPath, pdf)
  console.log(`PDF: ${pdfPath} (${Math.round(pdf.length / 1024)} KB)`)

  // Pages to show: the cover (1) and "Your Pairing" (2), "Conflict" (5)
  const pages: [number, string][] = [[1, 'cover'], [2, 'pairing'], [5, 'conflict']]
  for (const [page, name] of pages) {
    const base = path.join(outDir, `pair-${name}`)
    execFileSync('pdftoppm', ['-f', String(page), '-l', String(page), '-r', '110', '-png', '-singlefile', pdfPath, base])
    const png = `${base}.png`
    await sharp(png).resize({ width: 640 }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(publicDir, `sample-pair-${name}.jpg`))
    for (const width of [400, 640]) {
      await sharp(png).resize({ width }).webp({ quality: 78 }).toFile(path.join(publicDir, `sample-pair-${name}-${width}.webp`))
    }
    console.log(`page ${page} -> public/reading/sample-pair-${name}.*`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
