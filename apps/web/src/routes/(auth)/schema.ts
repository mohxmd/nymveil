import { z } from "zod";

import { currentPassword, name, newPassword, setupCode } from "#lib/account-fields.ts";

const email = z.email("Enter a valid email.");

export const loginSchema = z.object({ email, password: currentPassword });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ newPassword, token: z.string() });

export const socialSchema = z.object({ provider: z.enum(["github", "discord"]) });

export const captchaField = "captcha";

export const registerSchema = z.object({
  name,
  email,
  password: newPassword,
  /** Only the first account needs it. */
  setupCode: setupCode.default(""),
});
