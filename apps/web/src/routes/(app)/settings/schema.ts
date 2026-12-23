import { z } from "zod";

import { currentPassword, name, newPassword } from "#lib/account-fields.ts";

export const profileSchema = z.object({ name });

export const passwordSchema = z.object({ currentPassword, newPassword });

// Optional because people who sign in with a provider have none. The API insists where there is one.
export const deleteAccountSchema = z.object({ password: z.string() });
