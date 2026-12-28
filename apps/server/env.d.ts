// Without this reference, Node's Web API types win over the Workers ones and
// the server fails to type-check.
/// <reference types="@cloudflare/workers-types" />
import type { ServerEnv } from "@nymveil/infra/alchemy.run";

declare global {
  type Env = ServerEnv;
}

declare module "cloudflare:workers" {
  namespace Cloudflare {
    export interface Env extends ServerEnv {
      // Alchemy adds these to every Worker it deploys, but not in development.
      ALCHEMY_CLOUDFLARE_ACCOUNT_ID?: string;
      ALCHEMY_WORKER_NAME?: string;
    }
  }
}
