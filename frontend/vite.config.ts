import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@traceable/shared': '../packages/shared/src/types.ts',
    },
  },
})
