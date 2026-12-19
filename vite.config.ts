import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    ignorePatterns: [
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/.svelte-kit/**",
      "apps/web/build/**",
      "apps/web/.output/**",
      "apps/server/dist/**",
      "packages/db/dist/**",
      "packages/db/src/migrations/meta/**",
      "packages/db/local.db*",
      ".alchemy/**",
      ".wrangler/**",
      "**/.wrangler/**",
    ],
    options: {
      typeAware: false,
      typeCheck: false,
    },
  },
  fmt: {
    ignorePatterns: [
      ".agents/**",
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/.svelte-kit/**",
      "apps/web/build/**",
      "apps/web/.output/**",
      "apps/server/dist/**",
      "packages/db/dist/**",
      "packages/db/src/migrations/meta/**",
      "packages/db/local.db*",
      ".alchemy/**",
      ".wrangler/**",
      "**/.wrangler/**",
    ],
    singleQuote: false,
    semi: true,
    sortPackageJson: true,
    sortImports: {
      internalPattern: ["@nymveil/", "#", "$lib/", "$app/"],
      groups: [
        ["type-builtin", "value-builtin"],
        ["type-external", "value-external"],
        ["type-internal", "value-internal", "type-subpath", "value-subpath"],
        [
          "type-parent",
          "value-parent",
          "type-sibling",
          "value-sibling",
          "type-index",
          "value-index",
        ],
        "style",
        "unknown",
      ],
      newlinesBetween: true,
      partitionByNewline: false,
      sortSideEffects: false,
    },
  },
  staged: {
    "*.{js,ts,jsx,tsx,vue,svelte,json,jsonc,css,md}": "vp check --fix",
  },
});
