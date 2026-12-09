import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Keep libraries in their own chunks so app releases don't bust their cache
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            // The DataGrid is left out so it stays in the lazily loaded ticket pages
            { name: 'mui', test: /node_modules[\\/](@mui[\\/](?!x-)|@emotion[\\/])/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Fixed here so a local .env file can't change what the tests see. Tests that
    // need the mock API plug in its adapter themselves (see src/test/renderApp.jsx).
    env: { VITE_USE_MOCKS: 'false' },
    setupFiles: './src/test/setup.js',
    css: false,
  },
})
