import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves the site under /<repo-name>/.
  base: '/quote_quiz/',
  plugins: [vue()],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
