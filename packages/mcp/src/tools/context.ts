import type { CallToolResult } from "@modelcontextprotocol/server";

import { NymveilError } from "@nymveil/core";

import type { NymveilBackend } from "../backend";
import { errorResult } from "../format";

export interface ToolContext {
  backend: NymveilBackend;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  pollIntervalMs: number;
}

/** Expected failures become tool errors the agent can read; anything else stays internal. */
export async function run(handler: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof NymveilError) return errorResult(error.message);
    throw error;
  }
}
