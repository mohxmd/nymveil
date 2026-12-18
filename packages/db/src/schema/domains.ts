import { domainStatuses, type DomainStatus } from "@nymveil/core";
import { relations } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { id, inList, timestamps } from "./_helpers";
import { user } from "./auth";
import { identity } from "./identities";

/** Custom domains verified via DNS TXT challenge; only verified domains can mint active identities. */
export const domain = sqliteTable(
  "domain",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    hostname: text().notNull(),
    status: text().$type<DomainStatus>().notNull().default("pending"),

    verificationTokenHash: text(), // SHA-256 hash
    verifiedAt: integer({ mode: "timestamp_ms" }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uidx_domain_hostname").on(table.hostname),
    index("idx_domain_user_id_hostname").on(table.userId, table.hostname, table.id),
    index("idx_domain_status").on(table.status),
    check("chk_domain_status", inList(table.status, domainStatuses)),
  ],
);

export const domainRelations = relations(domain, ({ one, many }) => ({
  owner: one(user, {
    fields: [domain.userId],
    references: [user.id],
  }),
  identities: many(identity),
}));
