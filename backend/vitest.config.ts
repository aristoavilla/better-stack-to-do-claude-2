import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
  resolve: {
    alias: {
      '@traceable/shared': '../packages/shared/src/types.ts',
    },
  },
})
