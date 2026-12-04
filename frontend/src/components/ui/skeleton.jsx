import { cn } from "@/lib/utils";

/** Placeholder block while data loads. Pair a group of them with aria-busy on the region. */
function Skeleton({ className, ...props }) {
  return <div data-slot="skeleton" aria-hidden="true" className={cn("rounded-chip bg-blush-100 motion-safe:animate-pulse", className)} {...props} />;
}

export { Skeleton };
