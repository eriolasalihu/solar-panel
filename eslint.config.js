import js from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import ts from '@typescript-eslint/eslint-plugin';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import importPlugin from 'eslint-plugin-import';
import prettier from 'eslint-plugin-prettier';
import unusedImports from 'eslint-plugin-unused-imports';
import reactRefresh from 'eslint-plugin-react-refresh';

import globals from 'globals';

export default [
  // 1) Ignore certain folders & files
  {
    ignores: ['dist', 'node_modules'],
  },

  // 2) Main config for source files
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.app.json',
        tsconfigRootDir: process.cwd(),
      },
      globals: {
        ...globals.browser,
      },
    },
    plugins: {
      '@typescript-eslint': ts,
      react,
      'react-hooks': reactHooks,
      import: importPlugin,
      prettier,
      'unused-imports': unusedImports,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...ts.configs.recommended.rules,
      ...ts.configs['recommended-requiring-type-checking'].rules,
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...importPlugin.configs.recommended.rules,
      ...(importPlugin.configs.typescript
        ? importPlugin.configs.typescript.rules
        : {}),
      ...prettier.configs.recommended.rules,

      // Unused Imports
      'unused-imports/no-unused-imports': 'warn',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],

      // Basic best practices
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'warn',
      'prefer-const': 'warn',
      'consistent-return': 'warn',

      // React-specific rules
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'no-undef': 'off',

      // React Refresh rule:
      'react-refresh/only-export-components': 'warn',

      // Require === and !== except when checking for null (optional)
      eqeqeq: ['error', 'always', { null: 'ignore' }],

      // Enforce braces around blocks
      curly: ['warn', 'multi-line'],

      // Prevent reassignment of function parameters
      'no-param-reassign': ['warn'],

      // Strongly prefer arrow functions (optional preference)
      'prefer-arrow-callback': 'warn',

      // Import rules
      'import/newline-after-import': 'warn',
      'import/no-duplicates': 'warn',
      'import/no-cycle': 'warn',

      // Enforce consistent spacing inside object literals (optional preference)
      'react-hooks/exhaustive-deps': 'error',
    },
    settings: {
      react: {
        version: 'detect',
      },
      'import/resolver': {
        typescript: {
          project: './tsconfig.app.json',
        },
      },
    },
  },
  {
    // react-three-fiber elements take three.js props (args, position, metalness…)
    // that eslint-plugin-react doesn't know about.
    files: ['src/components/solar3d/**/*.tsx'],
    rules: {
      'react/no-unknown-property': 'off',
    },
  },
];
