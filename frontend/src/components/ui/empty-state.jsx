import { cn } from "@/lib/utils";
import { Stipple } from "@/components/surfaces";

/** "Nothing here yet" with a next step. The stipple is the one decoration. */
function EmptyState({ icon: Icon, title, children, action, className, headingLevel: H = "h3" }) {
  return (
    <div className={cn("relative isolate flex flex-col items-center gap-3 overflow-hidden rounded-card px-6 py-12 text-center", className)}>
      <Stipple className="-z-10 [--stipple-x:50%] [--stipple-y:0%]" />
      {Icon && (
        <span className="grid size-14 place-items-center rounded-pill bg-white text-primary shadow-1 ring-1 ring-blush-200">
          <Icon aria-hidden="true" className="size-6" />
        </span>
      )}
      <H className="font-display text-h3 font-semibold text-wine-900">{title}</H>
      {children && <div className="max-w-md text-body text-ink-600">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export { EmptyState };
