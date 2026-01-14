import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    name: 'text-core',
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
