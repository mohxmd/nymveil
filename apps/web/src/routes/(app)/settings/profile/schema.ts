import { z } from "zod";

import { name } from "#lib/account-fields.ts";

export const profileSchema = z.object({ name });
