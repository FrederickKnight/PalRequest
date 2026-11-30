import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-pool-workers'
import { defineConfig } from 'vitest/config'

const migrations = await readD1Migrations('./migrations')

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        // Valores fijos: los tests y el CI no necesitan .dev.vars ni secretos reales.
        bindings: {
          DEPLOY_ENV: 'local',
          VERSION: 'test',
          SETUP_TOKEN: 'test-setup-token',
          TEST_MIGRATIONS: migrations,
        },
      },
    }),
  ],
  test: {
    name: 'api',
    include: ['test/**/*.test.ts'],
    setupFiles: ['./test/setup.ts'],
    // El primer test de cada archivo paga el arranque en frío de workerd (D1, R2): con la máquina
    // cargada llegó a 9 s y el timeout por defecto de 5 s lo daba por fallido (traps.md).
    testTimeout: 15_000,
    coverage: {
      provider: 'istanbul',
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
