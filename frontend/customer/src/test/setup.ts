import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

// jsdom has no object URLs
URL.createObjectURL ??= () => 'blob:preview'
URL.revokeObjectURL ??= () => {}
window.scrollTo = () => {}

// jsdom has no matchMedia; MUI reads it for the system colour scheme
window.matchMedia ??= (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})
