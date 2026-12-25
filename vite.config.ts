import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      // Keep the figure usable by Hairline's standalone validator. Bind its
      // two bench globals locally at build time, without eval or window state.
      name: 'hairline-cradle',
      transform(source, id) {
        if (!id.endsWith('/src/components/cradle/cradle.js')) return
        const kernel = readFileSync(new URL('./src/vendor/hairline/kernel.js', import.meta.url), 'utf8')
        // https://github.com/lucasmarkes/hairline · public/licenses/hairline.txt
        return `${kernel}
          let figure;
          function hairline(spec) { figure = spec; }
          ${source}
          export default figure;`
      },
    },
  ],
})
