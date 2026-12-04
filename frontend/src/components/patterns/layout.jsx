import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { GrainBackground } from "@/components/surfaces";
import { Skeleton } from "@/components/ui/skeleton";

/** Page root: `.ui` scope, cream background, grain only behind the header band (never behind content). */
export function PageShell({ children, className, grain = true }) {
  return (
    <main className={cn("ui relative isolate min-h-[70vh] bg-cream-50 pb-20", className)}>
      {grain && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[380px] [mask-image:linear-gradient(#000_45%,transparent)]">
          <GrainBackground orbX="85%" orbY="10%" />
        </div>
      )}
      {children}
    </main>
  );
}

/** Title in Fraunces, optional breadcrumb [{label, to}], description, eyebrow and actions (right on desktop, below on mobile). */
export function PageHeader({ title, description, actions, breadcrumb, eyebrow, children, className }) {
  return (
    <header className={cn("page-container flex flex-col gap-5 pt-8 pb-8 md:pt-12 md:pb-10", className)}>
      {breadcrumb?.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-small text-ink-600">
            {breadcrumb.map((b, i) => (
              <li key={b.label} className="flex items-center gap-1">
                {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5" />}
                {b.to ? (
                  <Link to={b.to} className="focus-ring inline-flex min-h-11 items-center rounded-chip px-1 underline-offset-4 hover:text-primary hover:underline">
                    {b.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="px-1 text-ink-900">{b.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex max-w-3xl min-w-0 flex-col gap-3">
          {eyebrow && <p className="eyebrow-text text-burgundy-700">{eyebrow}</p>}
          <h1 className="font-display text-h2 font-semibold text-balance text-wine-900 md:text-h1">{title}</h1>
          {description && <p className="max-w-2xl text-lead text-ink-600">{description}</p>}
          {children}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
      </div>
    </header>
  );
}

/** Content width wrapper with the standard vertical rhythm between sections. */
export function PageBody({ children, className }) {
  return <div className={cn("page-container flex flex-col gap-8", className)}>{children}</div>;
}

/** Main column + side card that sticks under the navbar on desktop; stacks on mobile (side first if `sideFirst`). */
export function DetailLayout({ main, side, sideFirst = false, className }) {
  return (
    <div className={cn("page-container grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start", className)}>
      <div className={cn("flex min-w-0 flex-col gap-6", sideFirst && "order-2 lg:order-1")}>{main}</div>
      <aside className={cn("flex min-w-0 flex-col gap-6 lg:sticky lg:top-24", sideFirst && "order-1 lg:order-2")}>{side}</aside>
    </div>
  );
}

/** Responsive card grid as a list: 1 / 2 / 3 columns at 375 / 768 / 1280. Children should be <li>. */
export function ResultsGrid({ children, className, label, columns = 3 }) {
  return (
    <ul aria-label={label} className={cn("grid gap-4 sm:grid-cols-2 [&>*]:min-w-0", columns === 3 && "lg:grid-cols-3", columns === 4 && "lg:grid-cols-3 xl:grid-cols-4", className)}>
      {children}
    </ul>
  );
}

/** Skeleton placeholder for a ResultsGrid while loading. */
export function ResultsGridSkeleton({ count = 6, className, label = "Loading results" }) {
  return (
    <div aria-busy="true" className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      <span className="sr-only" role="status">{label}…</span>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-40 rounded-card" />
      ))}
    </div>
  );
}

/** A small figure tile for dashboards and admin: label, big number, optional hint and icon. */
export function StatTile({ label, value, hint, icon: Icon, className }) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-card border border-border bg-white p-5 shadow-1", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-small font-semibold text-ink-600">{label}</p>
        {Icon && <Icon aria-hidden="true" className="size-5 text-primary" />}
      </div>
      <p className="font-display text-h2 font-semibold text-wine-900 tabular-nums">{value}</p>
      {hint && <p className="text-small text-ink-600">{hint}</p>}
    </div>
  );
}
