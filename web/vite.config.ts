import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// wrangler dev corre en el mismo contenedor (`pnpm -r --parallel dev`), en el puerto fijo del script
// `dev` de la API.
const API = 'http://localhost:8787'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': API,
      '/img': API,
      '/health': API,
    },
  },
  test: {
    name: 'web',
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['./test/setup.ts'],
    // Mismo margen que en api/: con la cobertura activa y la máquina cargada, 5 s se queda corto.
    testTimeout: 15_000,
    coverage: {
      // v8 y no istanbul (a diferencia de api/, donde workerd obliga a istanbul): istanbul añadía en
      // cada pasada, a un archivo al azar, una segunda copia instrumentada sobre el JSX compilado que
      // nunca se ejecuta, y la cobertura bajaba del 100% (traps.md).
      provider: 'v8',
      include: ['src/**'],
      reporter: ['text'],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
})
