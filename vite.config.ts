import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves the site under /<repo-name>/.
  base: '/quote_recap/',
  // The devtools only run in the dev server. They're left out of the build.
  plugins: [vue(), vueDevTools()],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
