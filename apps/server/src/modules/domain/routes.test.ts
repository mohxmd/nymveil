import { describe, expect, test } from "bun:test";

import { createTestApp } from "#tests/_helpers";

import type { DomainService, ListedDomain } from "./service";

const now = new Date("2026-08-30T12:00:00.000Z");

function createMockDomainService(
  domains: ListedDomain[],
  overrides: Partial<DomainService> = {},
): DomainService {
  return {
    list: async (userId) => domains.filter((item) => item.userId === userId),
    create: async () => {
      throw new Error("create was not configured for this test");
    },
    rotateToken: async () => {
      throw new Error("rotateToken was not configured for this test");
    },
    verify: async () => {
      throw new Error("verify was not configured for this test");
    },
    connect: async () => {
      throw new Error("connect was not configured for this test");
    },
    delete: async () => {
      throw new Error("delete was not configured for this test");
    },
    createForwardingKey: async () => {
      throw new Error("createForwardingKey was not configured for this test");
    },
    deleteForwardingKey: async () => {
      throw new Error("deleteForwardingKey was not configured for this test");
    },
    findByForwardingKey: async () => null,
    ...overrides,
  };
}

describe("domain routes", () => {
  test("rejects unauthenticated requests", async () => {
    const app = createTestApp({
      session: null,
      domains: createMockDomainService([]),
    });

    const response = await app.request("/api/domains");

    expect(response.status).toBe(401);
  });

  test("lists only domains belonging to the authenticated user", async () => {
    const domains: ListedDomain[] = [
      {
        id: "domain-1",
        userId: "user-1",
        hostname: "example.com",
        status: "verified",
        verificationTokenHash: null,
        shared: false,
        hasForwardingKey: false,
        connectedAt: null,
        lastMailAt: null,
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "domain-2",
        userId: "user-2",
        hostname: "other.example.com",
        status: "verified",
        verificationTokenHash: null,
        shared: false,
        hasForwardingKey: false,
        connectedAt: null,
        lastMailAt: null,
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const app = createTestApp({
      domains: createMockDomainService(domains),
    });

    const response = await app.request("/api/domains");

    expect(response.status).toBe(200);
    expect((await response.json()) as unknown).toEqual({
      domains: [
        {
          id: "domain-1",
          userId: "user-1",
          hostname: "example.com",
          status: "verified",
          verifiedAt: now.toISOString(),
          shared: false,
          hasForwardingKey: false,
          connectedAt: null,
          lastMailAt: null,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
    });
  });

  test("creates a domain and returns setup instructions without the stored hash", async () => {
    const domainRecord: ListedDomain = {
      id: "domain-3",
      userId: "user-1",
      hostname: "example.com",
      status: "pending",
      verificationTokenHash: "private-hash",
      shared: false,
      hasForwardingKey: false,
      connectedAt: null,
      lastMailAt: null,
      verifiedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    let input: unknown;
    const app = createTestApp({
      domains: createMockDomainService([], {
        create: async (userId, hostname) => {
          input = { userId, hostname };
          return { domain: domainRecord, verificationToken: "token-one-123456" };
        },
      }),
    });

    const response = await app.request("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostname: " Example.COM. " }),
    });

    expect(response.status).toBe(201);
    expect(input).toEqual({ userId: "user-1", hostname: "Example.COM." });
    expect((await response.json()) as unknown).toEqual({
      domain: {
        id: "domain-3",
        userId: "user-1",
        hostname: "example.com",
        status: "pending",
        verifiedAt: null,
        shared: false,
        hasForwardingKey: false,
        connectedAt: null,
        lastMailAt: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      verification: {
        type: "TXT",
        name: "_nymveil-challenge.example.com",
        value: "token-one-123456",
      },
    });
  });

  test("rotates a pending domain token for the authenticated owner", async () => {
    const domainRecord: ListedDomain = {
      id: "domain-1",
      userId: "user-1",
      hostname: "example.com",
      status: "pending",
      verificationTokenHash: "private-hash",
      shared: false,
      hasForwardingKey: false,
      connectedAt: null,
      lastMailAt: null,
      verifiedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const app = createTestApp({
      domains: createMockDomainService([], {
        rotateToken: async (userId, domainId) => {
          expect(userId).toBe("user-1");
          expect(domainId).toBe("domain-1");
          return { domain: domainRecord, verificationToken: "token-two-123456" };
        },
      }),
    });

    const response = await app.request("/api/domains/domain-1/verification-token", {
      method: "POST",
    });

    expect(response.status).toBe(200);
    expect((await response.json()) as unknown).toMatchObject({
      verification: { value: "token-two-123456" },
    });
  });

  test("verifies a domain through the authenticated owner", async () => {
    const verifiedDomain: ListedDomain = {
      id: "domain-1",
      userId: "user-1",
      hostname: "example.com",
      status: "verified",
      verificationTokenHash: null,
      shared: false,
      hasForwardingKey: false,
      connectedAt: null,
      lastMailAt: null,
      verifiedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    let input: { userId: string; domainId: string } | undefined;
    const app = createTestApp({
      domains: createMockDomainService([], {
        verify: async (userId, domainId) => {
          input = { userId, domainId };
          return verifiedDomain;
        },
      }),
    });

    const response = await app.request("/api/domains/domain-1/verify", {
      method: "POST",
    });

    expect(response.status).toBe(200);
    expect(input).toEqual({ userId: "user-1", domainId: "domain-1" });
    const body = (await response.json()) as { domain: Record<string, unknown> };
    expect(body.domain.status).toBe("verified");
    expect(body.domain).not.toHaveProperty("verificationTokenHash");
  });
});
