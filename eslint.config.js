import js from "@eslint/js";
import tseslint from "typescript-eslint";
import pluginReact from "eslint-plugin-react";
import pluginReactHooks from "eslint-plugin-react-hooks";
import pluginReactRefresh from "eslint-plugin-react-refresh";
import pluginPrettier from "eslint-plugin-prettier";
import configPrettier from "eslint-config-prettier";

export default tseslint.config(
  // Ignora archivos y carpetas
  {
    ignores: [
      "dist/",
      "node_modules/",
      ".vite/",
      "build/",
      "coverage/",
      "*.config.*",
      "*.md",
    ],
  },

  // Base recomendada JS + TypeScript (usa TS 6 API para compatibilidad con TS 7.0)
  ...tseslint.configs.recommended,

  // Configuración específica para React/TypeScript
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      react: pluginReact,
      "react-hooks": pluginReactHooks,
      "react-refresh": pluginReactRefresh,
      prettier: pluginPrettier,
    },
    languageOptions: {
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
        // Usar TS 6 API para compatibilidad con TypeScript 7.0
        project: "./tsconfig.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      react: { version: "19.0" },
    },
    rules: {
      ...pluginReact.configs.recommended.rules,
      ...pluginReactHooks.configs.recommended.rules,
      "react/jsx-no-target-blank": "off",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      // Prettier
      "prettier/prettier": "error",
      // Evita warnings de importaciones no usadas
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
    },
  },

  // Integración con Prettier (desactiva reglas que conflicten)
  configPrettier,
);
