import { expect, test } from "bun:test";

import { user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createDomainService } from "./service";

test("verifies only when the current token is published in DNS", async () => {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "user-1", name: "Owner", email: "owner@example.com" },
    { id: "user-2", name: "Other", email: "other@example.com" },
  ]);

  let published: string[] | null = [];
  const domains = createDomainService(db, {
    routeMail: async () => null,
    messageBucket: { delete: async () => {} },
    resolveTxt: async (name) => {
      expect(name).toBe("_nymveil-challenge.example.com");
      return published;
    },
  });
  const { domain, verificationToken: oldToken } = await domains.create("user-1", "example.com");
  const { verificationToken } = await domains.rotateToken("user-1", domain.id);
  const verify = (userId = "user-1") => domains.verify(userId, domain.id);

  await expect(verify()).rejects.toMatchObject({ code: "conflict" });

  published = null;
  await expect(verify()).rejects.toMatchObject({ code: "unavailable" });

  published = ["unrelated", oldToken];
  await expect(verify()).rejects.toMatchObject({ code: "conflict" });

  published = ["unrelated", verificationToken];
  await expect(verify("user-2")).rejects.toMatchObject({ code: "not_found" });
  expect((await verify()).status).toBe("verified");
});
