import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default tseslint.config(
  // docs/plan/design/prototype is the design reference (vanilla JS prototype + its Node tools), not app source.
  { ignores: ['out/**', 'dist/**', 'dist-e2e/**', 'node_modules/**', 'oracle/**', 'resources/**', 'docs/plan/design/prototype/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    files: ['scripts/**/*.{js,mjs}', '*.config.*'],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright E2E: Node script whose page.evaluate() callbacks run in the renderer (browser globals).
    files: ['test/e2e/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
)
