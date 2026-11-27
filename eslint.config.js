import js from '@eslint/js'
import tseslint from 'typescript-eslint'

const nodeGlobals = { process: 'readonly', console: 'readonly', URL: 'readonly', fetch: 'readonly', Buffer: 'readonly' }

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'public', '.claude', '.agents', 'openspec'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: nodeGlobals },
  },
  {
    // The simulation must stay deterministic and headless (design.md, Decision 2).
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded RNG in sim state (src/sim/rng.ts).' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-dom', 'react/*'], message: 'src/sim must not depend on React.' },
            { group: ['three', 'three/*'], message: 'src/sim must not depend on three.js.' },
            { group: ['@react-three/*'], message: 'src/sim must not depend on React Three Fiber.' },
          ],
        },
      ],
    },
  },
)
