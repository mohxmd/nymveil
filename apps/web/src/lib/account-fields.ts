import { z } from "zod";

export const name = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(100, "Use 100 characters or fewer.");

export const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use 128 characters or fewer.");

export const currentPassword = z.string().min(1, "Enter your password.");

/** Sent in a header, which can't hold anything but ASCII. */
export const setupCode = z
  .string()
  .trim()
  .max(200, "That isn't the setup code.")
  .regex(/^[\x21-\x7e]*$/, "That isn't the setup code.");
