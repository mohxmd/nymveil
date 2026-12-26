import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";

import {
  AGENT_IDENTITY_LIFETIME_HOURS,
  AGENT_MESSAGE_RETENTION_HOURS,
  MAX_LABEL_LENGTH,
  MAX_LOCAL_PART_LENGTH,
  MAX_MESSAGE_RETENTION_HOURS,
  NymveilError,
} from "@nymveil/core";

import { formatIdentity, json } from "../format";
import { run, type ToolContext } from "./context";

const MAX_EXPIRY_MINUTES = 365 * 24 * 60;

const expiresInMinutes = z.number().int().min(1).max(MAX_EXPIRY_MINUTES).nullable();

export function registerIdentityTools(server: McpServer, ctx: ToolContext): void {
  const expiryDate = (minutes: number | null) =>
    minutes === null ? null : new Date(ctx.now().getTime() + minutes * 60_000).toISOString();

  server.registerTool(
    "list_domains",
    {
      title: "List domains",
      description: "List the verified domains new identities can be created on.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => run(async () => json({ domains: await ctx.backend.listDomains() })),
  );

  server.registerTool(
    "create_identity",
    {
      title: "Create identity",
      description: `Create a new email address for a sign-up or a single task. Mail to it lands in the inbox, where list_messages, wait_for_message, and get_verification_code can read it. It stops receiving mail after ${AGENT_IDENTITY_LIFETIME_HOURS} hours unless you choose another expiry: ask for longer when the account it signs up for will be used again, because password resets go to this address.`,
      inputSchema: z.object({
        label: z
          .string()
          .min(1)
          .max(MAX_LABEL_LENGTH)
          .describe("What the address is for, e.g. 'GitHub sign-up'."),
        name: z
          .string()
          .min(1)
          .max(MAX_LOCAL_PART_LENGTH)
          .optional()
          .describe(
            "The part before the @. Leave it out for a random one, which nobody can guess; set it only when the user asks for a certain name.",
          ),
        domainId: z
          .string()
          .optional()
          .describe("Domain to use; may be omitted when there is exactly one."),
        expiresInMinutes: expiresInMinutes
          .optional()
          .describe(
            `Stop receiving mail after this many minutes, or null to keep it until torched. Defaults to ${AGENT_IDENTITY_LIFETIME_HOURS} hours.`,
          ),
        messageRetentionHours: z
          .number()
          .int()
          .min(1)
          .max(MAX_MESSAGE_RETENTION_HOURS)
          .optional()
          .describe(
            `Delete received mail after this many hours. Defaults to ${AGENT_MESSAGE_RETENTION_HOURS}.`,
          ),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    ({ label, name, domainId, expiresInMinutes, messageRetentionHours }) =>
      run(async () => {
        let chosen = domainId;
        if (!chosen) {
          const domains = await ctx.backend.listDomains();
          if (domains.length !== 1) {
            throw new NymveilError(
              "invalid_input",
              domains.length === 0
                ? "No verified domain is available. A human must add one first."
                : "Several domains are available; call list_domains and pass domainId.",
            );
          }
          chosen = domains[0]?.id;
        }

        const created = await ctx.backend.createIdentity({
          domainId: chosen ?? "",
          label,
          name,
          expiresAt: expiresInMinutes === undefined ? undefined : expiryDate(expiresInMinutes),
          messageRetentionHours,
        });
        return json({ identity: formatIdentity(created) });
      }),
  );

  server.registerTool(
    "list_identities",
    {
      title: "List identities",
      description: "List the identities this key can see, newest first.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      run(async () => {
        const identities = await ctx.backend.listIdentities();
        return json({ identities: identities.map(formatIdentity) });
      }),
  );

  server.registerTool(
    "extend_identity",
    {
      title: "Extend identity",
      description:
        "Change when an identity stops receiving mail. Also brings back an expired one for up to 30 days, but mail sent in between is lost.",
      inputSchema: z.object({
        identityId: z.string().min(1),
        expiresInMinutes: expiresInMinutes.describe(
          "Minutes from now, or null to keep it until torched.",
        ),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    ({ identityId, expiresInMinutes }) =>
      run(async () =>
        json({
          identity: formatIdentity(
            await ctx.backend.setIdentityExpiry(identityId, expiryDate(expiresInMinutes)),
          ),
        }),
      ),
  );

  server.registerTool(
    "torch_identity",
    {
      title: "Torch identity",
      description:
        "Permanently revoke an identity. Its address rejects all future mail and can never be reused. Cannot be undone.",
      inputSchema: z.object({ identityId: z.string().min(1) }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    ({ identityId }) =>
      run(async () =>
        json({ identity: formatIdentity(await ctx.backend.torchIdentity(identityId)) }),
      ),
  );
}
