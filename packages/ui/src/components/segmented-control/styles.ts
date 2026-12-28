import type { ClassValue } from "svelte/elements";

import { cn } from "#utils.js";

export interface SegmentedControlLook {
  size?: "sm" | "default";
  variant?: "default" | "pill";
}

export const segmentedControl = (className?: ClassValue | null) =>
  cn(
    "group/segmented inline-flex w-fit items-center gap-1 rounded-md bg-secondary p-1 data-[size=sm]:h-8 data-[size=sm]:gap-0.5 data-[size=sm]:p-0.5",
    className,
  );

export const segmentedControlItem = (className?: ClassValue | null) =>
  cn(
    "relative inline-flex h-6 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 has-focus-visible:ring-2 has-focus-visible:ring-ring/60 data-active:bg-card data-active:text-foreground data-active:shadow-sm group-data-[size=sm]/segmented:px-2 group-data-[size=sm]/segmented:text-[11px] group-data-[variant=pill]/segmented:data-active:bg-primary group-data-[variant=pill]/segmented:data-active:text-primary-foreground",
    className,
  );
