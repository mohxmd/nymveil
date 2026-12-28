import { and, eq, notExists } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import { sha256, timingSafeEqual } from "#lib/crypto";
import type { SignUpDecision } from "@nymveil/auth";
import { NymveilError } from "@nymveil/core";
import { user, type Database } from "@nymveil/db";

/** `setup` means that the first account is still to be created, with the setup code. */
export type SignUpMode = "open" | "setup" | "closed";

export interface OperatorSetupOptions {
  openSignUp: boolean;
  /** Proves that someone deployed this Nymveil. While it is empty, nobody can. */
  setupCode: string;
}

export function createOperatorSetup(db: Database, { openSignUp, setupCode }: OperatorSetupOptions) {
  async function isSetupCode(code: string | null): Promise<boolean> {
    if (!setupCode || !code) return false;
    return timingSafeEqual(await sha256(code), await sha256(setupCode));
  }

  async function signUpMode(): Promise<SignUpMode> {
    if (openSignUp) return "open";
    const accounts = await db.select({ id: user.id }).from(user).limit(1);
    return accounts.length === 0 ? "setup" : "closed";
  }

  return {
    signUpMode,

    async decideSignUp(code: string | null): Promise<SignUpDecision> {
      const mode = await signUpMode();
      if (mode === "open") return "user";
      if (mode === "closed") return "closed";
      return (await isSetupCode(code)) ? "operator" : "wrong_code";
    },

    async needsOperator(): Promise<boolean> {
      const operators = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.isOperator, true))
        .limit(1);
      return operators.length === 0;
    },

    async becomeOperator(userId: string, code: string): Promise<void> {
      if (!(await isSetupCode(code))) {
        throw new NymveilError("invalid_input", "The setup code is wrong.");
      }
      const operator = alias(user, "operator");
      const updated = await db
        .update(user)
        .set({ isOperator: true })
        .where(
          and(
            eq(user.id, userId),
            notExists(
              db.select({ id: operator.id }).from(operator).where(eq(operator.isOperator, true)),
            ),
          ),
        )
        .returning({ id: user.id });
      if (updated.length === 0) {
        throw new NymveilError("conflict", "This Nymveil already has an operator.");
      }
    },
  };
}

export type OperatorSetup = ReturnType<typeof createOperatorSetup>;
