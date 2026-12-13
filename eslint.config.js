// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  { ignores: ['dist/**', '.angular/**', 'src/environments/environment.generated.ts', 'src/app/core/supabase/database.types.ts'] },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      angular.configs.tsRecommended,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    processor: angular.processInlineTemplates,
    rules: {
      // Règle du projet : aucun any, explicite ou qui s'infiltre.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      // Supabase se charge à la demande (core/supabase/supabase.client.ts) : seuls les import type sont permis.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { paths: [{ name: '@supabase/supabase-js', message: 'Utilise await inject(SUPABASE)() : le client se charge à la demande.', allowTypeImports: true }] },
      ],
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'lib', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'lib', style: 'kebab-case' }],
    },
  },
  {
    // Règle du projet : une page = un dossier avec ses fichiers .ts, .html et .scss séparés.
    // (Les petits composants partagés de shared/ui gardent leur template dans le .ts.)
    files: ['src/app/app.ts', 'src/app/features/**/*.ts'],
    rules: {
      '@angular-eslint/component-max-inline-declarations': ['error', { template: 0, styles: 0 }],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // Control flow (@if, @for) obligatoire : pas de *ngIf / *ngFor.
      '@angular-eslint/template/prefer-control-flow': 'error',
    },
  },
]);
