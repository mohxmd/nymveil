import { error, type RequestEvent } from "@sveltejs/kit";
import { z } from "zod";

import { submitToAuth } from "./account";

const session = z.object({
  id: z.string(),
  token: z.string(),
  userAgent: z.string().nullish(),
  createdAt: z.string(),
});

async function getAuth<T>(event: Pick<RequestEvent, "fetch">, path: string, schema: z.ZodType<T>) {
  const response = await event.fetch(`/api/auth/${path}`);
  if (!response.ok) error(503, "Your devices couldn't be loaded.");
  return schema.parse(await response.json());
}

const listSessions = (event: Pick<RequestEvent, "fetch">) =>
  getAuth(event, "list-sessions", z.array(session));

/** Where the user is signed in, newest first. Leaves out session tokens, which act as passwords. */
export async function listDevices(event: Pick<RequestEvent, "fetch">) {
  const [sessions, current] = await Promise.all([
    listSessions(event),
    getAuth(event, "get-session", z.object({ session })),
  ]);

  return sessions
    .map(({ id, userAgent, createdAt }) => ({
      id,
      name: describeUserAgent(userAgent ?? ""),
      signedInAt: createdAt,
      current: id === current.session.id,
    }))
    .sort((a, b) => b.signedInAt.localeCompare(a.signedInAt));
}

/** Returns a message to show when it fails. */
export async function signOutDevice(
  event: Pick<RequestEvent, "fetch">,
  id: string,
): Promise<string | null> {
  const device = (await listSessions(event)).find((candidate) => candidate.id === id);
  // Already signed out: nothing left to do.
  if (!device) return null;
  return submitToAuth(event, "revoke-session", { token: device.token });
}

// Order matters: Edge and Opera also claim to be Chrome, and Chrome claims to be Safari.
const browsers = [
  ["Edge", /Edg/],
  ["Opera", /OPR/],
  ["Firefox", /Firefox|FxiOS/],
  ["Chrome", /Chrome|CriOS/],
  ["Safari", /Safari/],
] as const;

const systems = [
  ["iPhone", /iPhone/],
  ["iPad", /iPad/],
  ["Android", /Android/],
  ["Windows", /Windows/],
  ["Mac", /Mac OS/],
  ["Linux", /Linux/],
] as const;

export function describeUserAgent(userAgent: string): string {
  const browser = browsers.find(([, pattern]) => pattern.test(userAgent))?.[0];
  const system = systems.find(([, pattern]) => pattern.test(userAgent))?.[0];
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? "Unknown device";
}
