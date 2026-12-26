import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

export const collections = {
  docs: defineCollection({
    loader: glob({ base: "./src/content/docs", pattern: "*.md" }),
    schema: z.object({ title: z.string(), description: z.string() }),
  }),
  changelog: defineCollection({
    loader: glob({ base: "./src/content/changelog", pattern: "*.md" }),
    schema: z.object({ title: z.string(), date: z.date() }),
  }),
  legal: defineCollection({
    loader: glob({ base: "./src/content/legal", pattern: "*.md" }),
    schema: z.object({ title: z.string(), description: z.string(), updated: z.date() }),
  }),
};
