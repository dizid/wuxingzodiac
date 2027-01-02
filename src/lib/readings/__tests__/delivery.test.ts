import { describe, it, expect } from 'vitest'
import { deliveryTime, validateDeliveryDate, defaultDeliveryDate } from '../delivery'
import { validateReadingInput, toStripeMetadata, fromStripeMetadata } from '../types'

const NOW = Date.parse('2027-01-02T12:00:00Z')
const gift = {
  readingType: 'relationship',
  names: ['Anna', 'Ben'],
  birthDates: ['1990-05-01', '1991-06-02'],
  email: 'ben@example.com',
  isGift: true,
  deliverOn: '2027-02-14',
  recipientEmail: 'Anna@Example.com',
}

describe('gift delivery date', () => {
  it('survives the Stripe metadata round trip, also after the date has passed', () => {
    const result = validateReadingInput(gift)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const back = fromStripeMetadata(toStripeMetadata(result.input, 'metal-horse'))
    expect(back).toMatchObject({ deliverOn: '2027-02-14', recipientEmail: 'anna@example.com', recipientName: 'Anna' })
  })

  it('refuses a bad date or recipient address', () => {
    expect(validateReadingInput({ ...gift, deliverOn: '2027-02-30' }).ok).toBe(false)
    expect(validateReadingInput({ ...gift, recipientEmail: 'anna' }).ok).toBe(false)
  })

  it('ignores gift fields on a normal order', () => {
    const result = validateReadingInput({ ...gift, isGift: false })
    expect(result.ok && result.input.deliverOn).toBeFalsy()
    expect(result.ok && result.input.recipientEmail).toBeFalsy()
  })

  it('books from today up to 60 days ahead', () => {
    expect(validateDeliveryDate('2027-01-02', NOW)).toBeNull()
    expect(validateDeliveryDate('2027-02-14', NOW)).toBeNull()
    expect(validateDeliveryDate('2026-12-30', NOW)).not.toBeNull()
    expect(validateDeliveryDate('2027-03-04', NOW)).not.toBeNull()
  })

  it('sends at 09:00 UTC and suggests the coming 14 February when bookable', () => {
    expect(deliveryTime('2027-02-14')).toBe(Date.parse('2027-02-14T09:00:00Z'))
    expect(deliveryTime(undefined)).toBeNull()
    expect(defaultDeliveryDate('2027-01-02')).toBe('2027-02-14')
    expect(defaultDeliveryDate('2027-03-01')).toBe('2027-03-01')
  })
})
