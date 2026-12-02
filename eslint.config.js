// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*', 'coverage/*', '.superpowers/*'] },

  // A tenant slice may import core and itself, never composition or another tenant.
  // Another tenant's path is added here when one exists; negated globs are not
  // supported by no-restricted-imports, so listing them explicitly is the rule.
  {
    files: ['src/tenants/wayfarer/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@/src/composition/*'] },
      ],
    },
  },

  // Core is tenant-blind.
  {
    files: ['src/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@/src/tenants/*', '@/src/composition/*'] },
      ],
    },
  },
]);
