import { z } from "zod";

import { name, setupCode } from "#lib/account-fields.ts";

export const profileSchema = z.object({ name });

export const operatorSchema = z.object({
  setupCode: setupCode.min(1, "Enter the setup code."),
});
