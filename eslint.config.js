/*
 * eslint.config.js
 *
 * Configuración de ESLint (revisa el código en busca de errores y malas
 * prácticas). Se corre con `npm run lint` y también en GitHub Actions.
 *
 * Hay tres zonas con reglas distintas:
 *   - src/            código del navegador (React)
 *   - netlify/, scripts/   código de Node (API y scripts)
 *   - tests/          tests (tienen acceso a los dos entornos)
 *
 * El formato (comillas, espacios, etc.) no lo revisa ESLint sino Prettier;
 * eslint-config-prettier apaga las reglas que se pisarían entre los dos.
 */
import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import prettier from 'eslint-config-prettier'

export default [
  // Carpetas que no se revisan (generadas o de terceros).
  {
    ignores: [
      'dist/',
      'node_modules/',
      '.netlify/',
      'coverage/',
      'playwright-report/',
      'test-results/',
    ],
  },

  // Reglas base de JavaScript para todos los archivos.
  js.configs.recommended,

  // --- Front (React, en el navegador) ---
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.flat.recommended.rules,
      // Avisa si un archivo exporta algo que rompe la recarga en caliente de Vite.
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // El proyecto es JavaScript sin TypeScript: no usamos PropTypes.
      'react/prop-types': 'off',

      // SEGURIDAD: prohíbe dangerouslySetInnerHTML. Insertar HTML "crudo"
      // permitiría XSS: si alguien guardara <script> en el nombre o la
      // descripción de un producto, se ejecutaría en el navegador de las
      // clientas. React escapa todo el texto siempre que no se use esto.
      'react/no-danger': 'error',

      // SEGURIDAD: los links con target="_blank" deben llevar
      // rel="noreferrer" para que la página abierta (por ejemplo, WhatsApp o
      // Instagram) no pueda manipular nuestra pestaña ("tabnabbing").
      'react/jsx-no-target-blank': 'error',

      // SEGURIDAD: no se permiten URLs "javascript:" en los links (otra vía de XSS).
      'react/jsx-no-script-url': 'error',
    },
  },

  // --- Back y scripts (Node) ---
  {
    files: ['netlify/**/*.js', 'scripts/**/*.js', '*.config.js'],
    languageOptions: { globals: globals.node },
  },

  // --- Tests ---
  {
    files: ['tests/**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    plugins: { react },
    rules: {
      ...react.configs.flat['jsx-runtime'].rules,
      // Marca como usadas las variables que se usan dentro de JSX.
      'react/jsx-uses-vars': 'error',
    },
  },

  // Siempre al final: apaga las reglas de formato que maneja Prettier.
  prettier,
]
