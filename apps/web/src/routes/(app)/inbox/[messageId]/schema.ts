import { z } from "zod";

export const replySchema = z.object({
  // Made when the form opens and kept until it is sent, so pressing Send twice sends one email.
  id: z.uuid(),
  text: z.string().trim().min(1, "Write a reply first.").max(20_000, "This reply is too long."),
});
