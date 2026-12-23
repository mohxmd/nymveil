import { defineEnvVars } from "@sveltejs/kit/env";

// Values are declared and validated by varlock in .env.schema.
export const variables = defineEnvVars({
  PUBLIC_SERVER_URL: {
    public: true,
    static: true,
  },
});
