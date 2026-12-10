import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// The ticket pages are lazy-loaded and pull in the DataGrid, which takes a
// moment to import under jsdom, longer when every test file runs at once
configure({ asyncUtilTimeout: 8000 })

const defaultMatchMedia = (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.className = ''
  window.matchMedia = defaultMatchMedia
})

// jsdom has no object URLs
URL.createObjectURL ??= () => 'blob:preview'
URL.revokeObjectURL ??= () => {}


// jsdom has no matchMedia; MUI reads it for breakpoints and the system colour scheme.
// Tests that need a phone-sized screen use matchViewport() from renderApp.
window.matchMedia = defaultMatchMedia
