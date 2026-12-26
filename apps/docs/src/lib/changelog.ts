import { getCollection } from "astro:content";

/** Newest first. The page and its link stay hidden while there are none. */
export const releases = (await getCollection("changelog")).sort(
  (a, b) => b.data.date.getTime() - a.data.date.getTime(),
);
