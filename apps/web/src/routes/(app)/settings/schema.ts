import { z } from "zod";

import { currentPassword, name, newPassword } from "#lib/account-fields.ts";

export const profileSchema = z.object({ name });

export const passwordSchema = z.object({ currentPassword, newPassword });

export const deleteAccountSchema = z.object({ password: currentPassword });
