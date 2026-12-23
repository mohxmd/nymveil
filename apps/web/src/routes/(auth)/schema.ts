import { z } from "zod";

import { currentPassword, name, newPassword } from "#lib/account-fields.ts";

const email = z.email("Enter a valid email.");

export const loginSchema = z.object({ email, password: currentPassword });

export const socialSchema = z.object({ provider: z.enum(["github", "discord"]) });

export const registerSchema = z.object({ name, email, password: newPassword });
