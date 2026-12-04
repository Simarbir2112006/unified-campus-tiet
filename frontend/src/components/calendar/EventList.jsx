import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateRange, parseIsoDate } from "../../utils/dates";
import { CategoryBadge } from "./categories";

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

/** Events as a card list: date range (tabular), title, category badge, description. */
export function EventList({ events, label }) {
  return (
    <Card as="ul" aria-label={label} className="divide-y divide-border">
      {events.map((e) => (
        <li key={e.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:gap-6 md:px-6">
          <p className="shrink-0 text-small font-semibold text-ink-900 tabular-nums sm:w-56">
            <time dateTime={e.start_date}>{formatDateRange(e.start_date, e.end_date)}</time>
          </p>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-display text-lead font-semibold break-words text-wine-900">{e.title}</h3>
              <CategoryBadge category={e.category} />
            </div>
            {e.description && <p className="text-small break-words text-ink-600">{e.description}</p>}
          </div>
        </li>
      ))}
    </Card>
  );
}

/** List view: one section per month of the start date. */
export function GroupedEventList({ events }) {
  const groups = new Map();
  for (const e of events) {
    const key = e.start_date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  return (
    <div className="flex flex-col gap-8">
      {[...groups].map(([key, items]) => {
        const title = monthLabel.format(parseIsoDate(`${key}-01`));
        return (
          <section key={key} aria-labelledby={`month-${key}`} className="flex flex-col gap-3">
            <h2 id={`month-${key}`} className="font-display text-h3 font-semibold text-wine-900">{title}</h2>
            <EventList events={items} label={`Events in ${title}`} />
          </section>
        );
      })}
    </div>
  );
}

export function EventListSkeleton({ rows = 4 }) {
  return (
    <Card className="divide-y divide-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 p-4 sm:flex-row sm:gap-6 md:px-6">
          <Skeleton className="h-5 w-40" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </Card>
  );
}
