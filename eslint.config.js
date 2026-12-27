import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Same layout as Tubigan's eslint.config.js, without its money rule.
export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/build/**',
      '**/dist/**',
      '.react-router/**',
      '**/.react-router/**',
      'public/obr/**',
      'test-results/**',
      'playwright-report/**',
      '.claude/**',
      '.specify/**',
      'specs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
