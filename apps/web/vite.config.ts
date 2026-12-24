import adapter from "@sveltejs/adapter-cloudflare";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import evlog from "evlog/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      // hooks.server.ts makes this check instead.
      csrf: { trustedOrigins: ["*"] },
      csp: {
        directives: {
          "default-src": ["self"],
          // Cloudflare Turnstile checks sign-ups for bots with a script and a frame.
          "script-src": ["self", "https://challenges.cloudflare.com"],
          "frame-src": ["self", "https://challenges.cloudflare.com"],
          // Message frames inherit this policy, and email is styled inline.
          "style-src": ["self", "unsafe-inline"],
          "img-src": ["self", "data:"],
          "object-src": ["none"],
          "base-uri": ["none"],
          // Browsers also apply this to where a form redirects, such as social sign-in.
          "form-action": ["self", "https://github.com", "https://discord.com"],
          "frame-ancestors": ["none"],
        },
      },
    }),
    evlog({ service: "nymveil-web" }),
  ],
});
