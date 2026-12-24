// @ts-check

import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField } from "astro/config";

export default defineConfig({
  integrations: [svelte()],
  vite: { plugins: [tailwindcss()] },
  env: {
    schema: {
      PUBLIC_DASHBOARD_URL: envField.string({
        context: "client",
        access: "public",
        url: true,
        default: "http://localhost:5173",
      }),
    },
  },
});
