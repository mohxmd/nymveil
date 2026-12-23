import type { RequestLogger } from "evlog";

import type { AuthUser } from "#lib/api/types.ts";

declare global {
  namespace App {
    interface Locals {
      log: RequestLogger;
      user: AuthUser | null;
    }
  }

  // Declared in packages/infra/alchemy.run.ts; absent in local development.
  namespace Cloudflare {
    interface Env {
      SERVER?: Fetcher;
    }
  }
}

export {};
