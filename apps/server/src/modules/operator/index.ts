import { createRouter } from "#lib/router";

import { requireOperator } from "./access";
import * as routes from "./routes";
import type { OperatorService } from "./service";
import type { OperatorSetup } from "./setup";

/** For an account that exists already. The first account gives the code when it signs up. */
export function createSetupRouter(setup: OperatorSetup) {
  return createRouter()
    .openapi(routes.setupStatusRoute, async (c) =>
      c.json({ needsOperator: await setup.needsOperator() }, 200),
    )
    .openapi(routes.becomeOperatorRoute, async (c) => {
      await setup.becomeOperator(c.var.user.id, c.req.valid("json").setupCode);
      c.get("log")?.set({ operator: { action: "become-operator", userId: c.var.user.id } });
      return c.json({ ok: true as const }, 200);
    });
}

export function createOperatorRouter(service: OperatorService) {
  const router = createRouter();
  router.use(requireOperator);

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
