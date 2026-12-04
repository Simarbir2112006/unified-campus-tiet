import { cva } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "focus-ring relative inline-flex shrink-0 items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap select-none",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-press",
    "motion-safe:active:scale-[.98] disabled:opacity-45 aria-disabled:opacity-45 disabled:active:scale-100",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground shadow-1 hover:bg-primary-hover disabled:hover:bg-primary",
        secondary: "border border-primary text-primary hover:bg-tint disabled:hover:bg-transparent",
        ghost: "text-ink-900 hover:bg-tint disabled:hover:bg-transparent",
        destructive: "bg-danger text-white shadow-1 hover:bg-[color-mix(in_oklab,var(--color-danger),black_16%)] disabled:hover:bg-danger",
        link: "h-auto min-h-11 px-0 text-primary underline decoration-1 underline-offset-4 hover:decoration-2",
      },
      // Every size keeps the 44px minimum touch target.
      size: {
        sm: "h-11 px-4 text-small",
        md: "h-12 px-6 text-body",
        lg: "h-14 px-8 text-lead",
        icon: "size-11",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  }
);

/** Pill button. `loading` keeps the width, shows a spinner and disables it. */
function Button({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 aria-hidden="true" className="motion-safe:animate-spin" />}
          {children}
        </>
      )}
    </Comp>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants };
