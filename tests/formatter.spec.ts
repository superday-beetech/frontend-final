import { describe, expect, it } from 'vitest'
import { toLocalISO } from '../core/utils/formatter'

describe('toLocalISO', () => {
  it('formats a date using the local calendar date', () => {
    const value = new Date(2026, 11, 10, 15, 30, 0)

    expect(toLocalISO(value)).toBe('2026-12-10')
  })

  it('pads single-digit months and days', () => {
    const value = new Date(2026, 0, 5, 8, 0, 0)

    expect(toLocalISO(value)).toBe('2026-01-05')
  })
})
