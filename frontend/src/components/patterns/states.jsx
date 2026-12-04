import { CircleAlert, CircleCheck, Info, RotateCw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export { EmptyState } from "@/components/ui/empty-state";

const TONES = {
  error: { Icon: CircleAlert, className: "border-danger/35 bg-danger/8 [&>svg]:text-danger", role: "alert" },
  warning: { Icon: TriangleAlert, className: "border-warning/50 bg-warning/12 [&>svg]:text-warning", role: "status" },
  info: { Icon: Info, className: "border-info/35 bg-info/8 [&>svg]:text-info", role: "status" },
  success: { Icon: CircleCheck, className: "border-success/35 bg-success/8 [&>svg]:text-success", role: "status" },
};

/** One-line message with an icon (never colour alone). error = role="alert", the rest = role="status". */
export function InlineAlert({ tone = "error", children, className }) {
  const { Icon, className: toneClass, role } = TONES[tone];
  return (
    <div role={role} className={cn("flex items-start gap-2 rounded-field border px-4 py-3 text-small font-medium text-ink-900", toneClass, className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Whole-section failure: what happened, and a Retry when the caller can retry. */
export function ErrorState({ title = "Something went wrong", children, onRetry, className }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 rounded-card border border-danger/25 bg-white px-6 py-12 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-pill bg-danger/8 text-danger">
        <CircleAlert aria-hidden="true" className="size-6" />
      </span>
      <h2 className="font-display text-h3 font-semibold text-wine-900">{title}</h2>
      {children && <div className="max-w-md text-body text-ink-600">{children}</div>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-2">
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  );
}
