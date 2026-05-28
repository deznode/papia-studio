import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-plugin-prettier";
import eslintConfigPrettier from "eslint-config-prettier";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  { ignores: [".next/**", "out/**", "next-env.d.ts"] },
  eslintConfigPrettier, // disables formatting rules that conflict with Prettier
  {
    plugins: { prettier },
    rules: {
      "prettier/prettier": "error",
      // New in eslint-config-next@16 — downgrade to warn until code is updated
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      // Honor the `_`-prefix convention for intentionally-unused params
      // (e.g. no-op API surfaces like `suggestionBridge` in lint-decorations.ts).
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
];

export default eslintConfig;
