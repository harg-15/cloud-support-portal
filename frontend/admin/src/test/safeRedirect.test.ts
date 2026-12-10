import { describe, expect, it } from 'vitest'
import { safeRedirect } from '../utils/safeRedirect.js'

describe('safeRedirect', () => {
  it.each([
    ['/tickets?status=OPEN', '/tickets?status=OPEN'],
    ['/tickets/42', '/tickets/42'],
    ['//evil.example', '/dashboard'],
    ['/\\evil.example', '/dashboard'],
    ['https://evil.example', '/dashboard'],
    ['javascript:alert(1)', '/dashboard'],
    [undefined, '/dashboard'],
    [{ pathname: '/x' }, '/dashboard'],
  ])('%j → %s', (from, expected) => {
    expect(safeRedirect(from)).toBe(expected)
  })
})
