import type { RateLimiter } from "#middleware";
import type { DomainService } from "#modules/domain/service";
import type { IdentityService } from "#modules/identity/service";
import type { MessageService } from "#modules/message/service";
import { NymveilError, type Caller } from "@nymveil/core";
import type { NymveilBackend } from "@nymveil/mcp";

export interface McpBackendDependencies {
  domains: DomainService;
  identities: IdentityService;
  messages: MessageService;
  identityCreationRateLimiter?: RateLimiter;
}

/**
 * The MCP tools' view of the Worker's services, bound to one caller. Scoping and
 * ownership come from the same services the HTTP API uses.
 */
export function createMcpBackend(
  { domains, identities, messages, identityCreationRateLimiter }: McpBackendDependencies,
  caller: Caller,
): NymveilBackend {
  return {
    async listDomains() {
      const owned = await domains.list(caller.userId);
      return owned
        .filter((record) => record.status === "verified")
        .map(({ id, hostname }) => ({ id, hostname }));
    },

    async createIdentity(input) {
      // Same key as the HTTP route's limiter, so MCP and HTTP share one budget.
      if (identityCreationRateLimiter) {
        const { success } = await identityCreationRateLimiter.limit({
          key: `identity:create:user:${caller.userId}`,
        });
        if (!success) {
          throw new NymveilError(
            "unavailable",
            "Too many identities were created recently. Try again later.",
          );
        }
      }
      return identities.create(caller, input);
    },

    listIdentities: () => identities.list(caller),
    setIdentityExpiry: (identityId, expiresAt) =>
      identities.update(caller, identityId, { expiresAt }),
    torchIdentity: (identityId) => identities.torch(caller, identityId),
    listMessages: (input) => messages.list(caller, input),
    getMessage: (messageId) => messages.getWithContent(caller, messageId),
    getAttachment: (messageId, index) => messages.getAttachment(caller, messageId, index),
  };
}
