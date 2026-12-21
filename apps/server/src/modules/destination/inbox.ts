import { and, eq } from "drizzle-orm";

import type { DestinationRecord } from "@nymveil/core";
import { destination, type Database } from "@nymveil/db";

const INBOX_LABEL = "Inbox";

/** Returns the user's inbox destination, creating it on first use. The inbox is never user-created. */
export async function ensureInbox(
  db: Database,
  userId: string,
  now: Date = new Date(),
): Promise<DestinationRecord> {
  const findInbox = async () => {
    const [row] = await db
      .select()
      .from(destination)
      .where(and(eq(destination.userId, userId), eq(destination.provider, "inbox")))
      .limit(1);
    return row;
  };

  const existing = await findInbox();
  if (existing) return existing;

  // A concurrent request may create it first; the partial unique index keeps one per user.
  await db
    .insert(destination)
    .values({
      id: crypto.randomUUID(),
      userId,
      provider: "inbox",
      label: INBOX_LABEL,
      targetRef: null,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  const created = await findInbox();
  if (!created) throw new Error("The inbox destination was not created.");
  return created;
}
