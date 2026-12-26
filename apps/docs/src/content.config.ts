import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

export const collections = {
  docs: defineCollection({
    loader: glob({ base: "./src/content/docs", pattern: "*.md" }),
    schema: z.object({ title: z.string(), description: z.string() }),
  }),
  legal: defineCollection({
    loader: glob({ base: "./src/content/legal", pattern: "*.md" }),
    schema: z.object({ title: z.string(), description: z.string(), updated: z.date() }),
  }),
};
