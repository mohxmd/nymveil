// @ts-check

import { satteri, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField } from "astro/config";

import { callouts, headingLinks, placeholders } from "./src/lib/markdown-plugins.ts";
import { dashboardPlaceholder, operator } from "./src/lib/placeholders.ts";

const dashboardUrl = process.env.PUBLIC_DASHBOARD_URL || "http://localhost:5173";

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || "http://localhost:4321",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [sitemap(), svelte()],
  vite: { plugins: [tailwindcss()] },
  markdown: {
    processor: satteri({
      mdastPlugins: [
        placeholders({ [dashboardPlaceholder]: new URL(dashboardUrl).origin, ...operator }),
        callouts,
      ],
      hastPlugins: [satteriHeadingIdsPlugin(), headingLinks],
    }),
    shikiConfig: {
      themes: { light: "github-light-high-contrast", dark: "github-dark-default" },
      defaultColor: false,
    },
  },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ],
      // Svelte and Shiki use style attributes, which can't be hashed.
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
  env: {
    schema: {
      PUBLIC_DASHBOARD_URL: envField.string({
        context: "client",
        access: "public",
        url: true,
        default: dashboardUrl,
      }),
    },
  },
});
