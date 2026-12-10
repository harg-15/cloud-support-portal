import { describe, expect, it } from 'vitest'
import { formatDateTime, formatFileSize } from '../utils/format.ts'

describe('formatDateTime', () => {
  it('formats in local time', () => {
    expect(formatDateTime(new Date(2026, 11, 3, 14, 45))).toBe('03 Dec 2026, 2:45 PM')
    expect(formatDateTime(new Date(2026, 0, 9, 0, 5))).toBe('09 Jan 2026, 12:05 AM')
  })

  it('returns an empty string for invalid input', () => {
    expect(formatDateTime('not a date')).toBe('')
  })
})

describe('formatFileSize', () => {
  it.each([
    [512, '512 B'],
    [183_422, '179 KB'],
    [1.2 * 1024 * 1024, '1.2 MB'],
    [10 * 1024 * 1024, '10 MB'],
  ])('%d bytes → %s', (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected)
  })
})
