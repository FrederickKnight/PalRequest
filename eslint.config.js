import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import tseslint from 'typescript-eslint'

/**
 * Forbids the files of one API layer from importing the given sibling layers (relative paths) and
 * packages.
 */
function layer(files, layers, message, packages = []) {
  return {
    files: [files],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: layers.flatMap((name) => [`**/${name}`, `**/${name}/**`]), message },
            ...(packages.length > 0
              ? [{ group: packages.flatMap((name) => [name, `${name}/*`]), message }]
              : []),
          ],
        },
      ],
    },
  }
}

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/',
      '**/coverage/',
      '**/.wrangler/',
      '**/dist/',
      '**/worker-configuration.d.ts',
      '**/.catalog/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // Capas de la API: routes -> schemas, services -> models, db. Cada bloque prohíbe lo que su
  // capa no puede importar.
  layer(
    'api/src/routes/**',
    ['models', 'db'],
    'routes must go through a service, never the database',
  ),
  layer('api/src/services/**', ['routes'], 'services must not depend on the HTTP layer', ['hono']),
  layer(
    'api/src/models/**',
    ['routes', 'services', 'schemas'],
    'models must not import other layers',
  ),
  layer('api/src/schemas/**', ['services', 'models'], 'schemas are DTOs and must not import logic'),
  {
    // Los archivos de configuración en JS no pertenecen a ningún tsconfig.
    files: ['**/*.{js,mjs,cjs}'],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
)
