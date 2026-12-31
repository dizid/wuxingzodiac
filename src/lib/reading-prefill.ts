// Carries the birth date from the free calculator to the order form on /reading,
// so a buyer doesn't type it twice. Kept in sessionStorage (this tab only) and
// never in the URL: Google Analytics records page addresses, and a birth date
// is personal data.
import { validateBirthDate } from '@/lib/readings/types'

const STORAGE_KEY = 'wuxing_reading_birth_date'

/** Remember a birth date ('YYYY-MM-DD') for the order form; null forgets the last one */
export function saveReadingBirthDate(birthDate: string | null): void {
  if (typeof window === 'undefined') return
  try {
    if (birthDate) sessionStorage.setItem(STORAGE_KEY, birthDate)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked (private mode): the buyer types the date, nothing breaks
  }
}

/** The remembered birth date, or '' when there is none or the order form would refuse it */
export function loadReadingBirthDate(): string {
  if (typeof window === 'undefined') return ''
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY) ?? ''
    return stored && !validateBirthDate(stored) ? stored : ''
  } catch {
    return ''
  }
}
