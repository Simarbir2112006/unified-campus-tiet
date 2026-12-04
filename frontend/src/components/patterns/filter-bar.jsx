import { useId } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

/**
 * Search + filters + live result count, in one row on desktop and stacked on mobile.
 * `search`: { value, onChange(value), placeholder, label }. Filters go in `children` (Select, chips…).
 * `count`: a number or a ready sentence; announced politely when it changes.
 */
export function FilterBar({ search, children, count, countLabel = "results", className }) {
  const id = useId();
  return (
    <div role="search" className={cn("flex flex-col gap-3 rounded-card border border-border bg-white p-3 shadow-1 md:flex-row md:items-center md:gap-4 md:p-4", className)}>
      {search && (
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ink-600" />
          <label htmlFor={id} className="sr-only">{search.label || "Search"}</label>
          <Input id={id} search type="search" value={search.value} onChange={(e) => search.onChange(e.target.value)} placeholder={search.placeholder} />
        </div>
      )}
      {children && <div className="flex flex-wrap items-center gap-3 [&>*]:min-w-[10rem] max-md:[&>*]:flex-1">{children}</div>}
      {count !== undefined && (
        <p role="status" aria-live="polite" className="shrink-0 text-small text-ink-600 tabular-nums md:ml-auto">
          {typeof count === "number" ? `${count} ${count === 1 ? countLabel.replace(/s$/, "") : countLabel}` : count}
        </p>
      )}
    </div>
  );
}

/** Toggle chips for a small set of categories (single choice). `options`: [{value, label}]; "" = all. */
export function FilterChips({ label, options, value, onChange, className }) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "focus-ring inline-flex min-h-11 items-center rounded-pill border px-4 text-small font-semibold transition-colors",
            value === o.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white text-ink-900 hover:border-primary hover:bg-tint"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
