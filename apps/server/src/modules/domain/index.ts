/**
 * Domains API module (`/api/domains`).
 *
 * Handles custom domain registration, DNS TXT challenge token rotation, and
 * ownership verification via Cloudflare DoH. All routes require an authenticated session.
 */
import { createRouter } from "#lib/router";

import { serializeDomain, serializeVerificationRecord } from "./model";
import * as routes from "./routes";
import type { DomainService } from "./service";

export function createDomainRouter(service: DomainService) {
  return createRouter()
    .openapi(routes.createDomainRoute, async (c) => {
      const result = await service.create(c.var.user.id, c.req.valid("json").hostname);
      return c.json(
        {
          domain: serializeDomain(result.domain, c.var.user.id),
          verification: serializeVerificationRecord(
            result.domain.hostname,
            result.verificationToken,
          ),
        },
        201,
      );
    })
    .openapi(routes.listDomainsRoute, async (c) => {
      const domains = await service.list(c.var.user.id);
      return c.json({ domains: domains.map((item) => serializeDomain(item, c.var.user.id)) }, 200);
    })
    .openapi(routes.rotateTokenRoute, async (c) => {
      const result = await service.rotateToken(c.var.user.id, c.req.valid("param").domainId);
      return c.json(
        {
          domain: serializeDomain(result.domain, c.var.user.id),
          verification: serializeVerificationRecord(
            result.domain.hostname,
            result.verificationToken,
          ),
        },
        200,
      );
    })
    .openapi(routes.verifyDomainRoute, async (c) => {
      const verified = await service.verify(
        c.var.user.id,
        c.req.valid("param").domainId,
        c.req.valid("json").verificationToken,
      );
      return c.json({ domain: serializeDomain(verified, c.var.user.id) }, 200);
    });
}
