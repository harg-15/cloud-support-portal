import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

// jsdom has no object URLs
URL.createObjectURL ??= () => 'blob:preview'
URL.revokeObjectURL ??= () => {}
