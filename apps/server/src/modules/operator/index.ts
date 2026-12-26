import { createRouter } from "#lib/router";

import { requireOperator } from "./access";
import * as routes from "./routes";
import type { OperatorService } from "./service";

export function createOperatorRouter(service: OperatorService, operatorEmail: string | null) {
  const router = createRouter();
  router.use(requireOperator(operatorEmail));

  return router
    .openapi(routes.listAccountsRoute, async (c) => {
      const accounts = await service.list(c.req.valid("query").q);
      return c.json(
        {
          accounts: accounts.map((account) => ({
            ...account,
            blockedAt: account.blockedAt?.toISOString() ?? null,
            createdAt: account.createdAt.toISOString(),
          })),
        },
        200,
      );
    })
    .openapi(routes.blockAccountRoute, async (c) => {
      const { userId } = c.req.valid("param");
      await service.block(c.var.user.id, userId);
      c.get("log")?.set({ operator: { action: "block", userId } });
      return c.json({ ok: true as const }, 200);
    })
    .openapi(routes.resumeSendingRoute, async (c) => {
      const { userId } = c.req.valid("param");
      await service.resumeSending(userId);
      c.get("log")?.set({ operator: { action: "resume-sending", userId } });
      return c.json({ ok: true as const }, 200);
    })
    .openapi(routes.unblockAccountRoute, async (c) => {
      const { userId } = c.req.valid("param");
      await service.unblock(userId);
      c.get("log")?.set({ operator: { action: "unblock", userId } });
      return c.json({ ok: true as const }, 200);
    });
}
