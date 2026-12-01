import tsParser from "@typescript-eslint/parser";
import perfectionist from "eslint-plugin-perfectionist";

export default [
  {
    files: ["**/*.ts"],
    languageOptions: {
      parser: tsParser,
    },
    plugins: {
      perfectionist,
    },
    rules: {
      "perfectionist/sort-imports": "error",
      "perfectionist/sort-objects": "error",
    },
  },
];
