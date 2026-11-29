import { defineConfig } from 'drizzle-kit'

// Sin credenciales: drizzle-kit solo genera los .sql; wrangler es quien los aplica.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/models',
  out: './migrations',
})
