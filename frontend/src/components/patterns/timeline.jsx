import { cn } from "@/lib/utils";

/**
 * Vertical history: dot + line, who did what, when, and an optional quoted note.
 * `items`: [{ id, title, actor, time (display string), dateTime (ISO, for <time>), note, icon, current }].
 */
export function Timeline({ items, label = "History", className }) {
  return (
    <ol aria-label={label} className={cn("flex flex-col", className)}>
      {items.map((item, i) => {
        const Icon = item.icon;
        const last = i === items.length - 1;
        return (
          <li key={item.id ?? i} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 pb-6 last:pb-0">
            {!last && <span aria-hidden="true" className="absolute top-8 bottom-0 left-4 w-px -translate-x-1/2 bg-blush-200" />}
            <span
              aria-hidden="true"
              className={cn(
                "relative grid size-8 place-items-center rounded-pill border",
                item.current ? "border-primary bg-primary text-primary-foreground" : "border-blush-200 bg-white text-primary"
              )}
            >
              {Icon ? <Icon className="size-4" /> : <span className="size-2 rounded-pill bg-current" />}
            </span>
            <div className="flex min-w-0 flex-col gap-1 pt-1">
              <p className="text-body text-ink-900">
                {item.actor && <span className="font-semibold">{item.actor} </span>}
                {item.title}
              </p>
              {item.time && (
                <time dateTime={item.dateTime} className="text-small text-ink-600 tabular-nums">
                  {item.time}
                </time>
              )}
              {item.note && <p className="mt-1 rounded-field bg-tint px-3 py-2 text-small text-ink-900">“{item.note}”</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
