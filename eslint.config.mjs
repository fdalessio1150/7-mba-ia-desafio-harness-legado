// Lint do Balcão (gates G2, G5, R1 e R2). Rode pelo npm run gates.
import tseslint from 'typescript-eslint'
import { balcaoPlugin } from './gates/eslint-rules.mjs'

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**'] },

  // G2: lint sem erro e sem warning em api/ e web/.
  {
    files: ['api/**/*.{ts,mts,cts}', 'web/**/*.{ts,tsx,mts}'],
    extends: [tseslint.configs.recommended],
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },

  // G5: process.env só em api/src/config/ e import.meta.env só em web/src/config/.
  // R1: nenhum endereço fixo fora de config/.
  {
    files: ['api/src/**/*.{ts,mts,cts}', 'web/src/**/*.{ts,tsx,mts}'],
    ignores: ['api/src/config/**', 'web/src/config/**'],
    plugins: { balcao: balcaoPlugin },
    rules: {
      'balcao/g5': 'error',
      'balcao/r1': 'error',
    },
  },

  // R2: PrismaClient só em api/src/repositories/.
  {
    files: ['api/src/**/*.{ts,mts,cts}'],
    ignores: ['api/src/repositories/**'],
    plugins: { balcao: balcaoPlugin },
    rules: {
      'balcao/r2': 'error',
    },
  },
)
