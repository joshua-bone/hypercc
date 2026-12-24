import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Keep the campaign data cacheable across game code updates.
        manualChunks(id) {
          const level = id.match(/\/levels\/clockwork\/(\d+)\.json\?raw$/)
          if (level) return 'clockwork-' + Math.ceil(Number(level[1]) / 5)
        },
      },
    },
  },
})
