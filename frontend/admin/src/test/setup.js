import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// The ticket pages are lazy-loaded and pull in the DataGrid, which takes a
// moment to import under jsdom
configure({ asyncUtilTimeout: 4000 })

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

// jsdom has no object URLs
URL.createObjectURL ??= () => 'blob:preview'
URL.revokeObjectURL ??= () => {}
