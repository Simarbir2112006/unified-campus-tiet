import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { isoDate } from "../../utils/dates";
import { categoryMeta } from "./categories";

const WEEKDAYS = [
  ["Mon", "Monday"],
  ["Tue", "Tuesday"],
  ["Wed", "Wednesday"],
  ["Thu", "Thursday"],
  ["Fri", "Friday"],
  ["Sat", "Saturday"],
  ["Sun", "Sunday"],
];

/** Weeks of the month, Monday first; null for padding days outside the month. */
function weeksOf(month) {
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const leading = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const cells = [
    ...Array(leading).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => isoDate(new Date(y, m - 1, i + 1))),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

function Head() {
  return (
    <thead>
      <tr>
        {WEEKDAYS.map(([short, full]) => (
          <th key={short} scope="col" className="border-b border-border py-2 text-caption font-semibold text-ink-600">
            <abbr title={full} className="no-underline">{short}</abbr>
          </th>
        ))}
      </tr>
    </thead>
  );
}

const cellClass = "h-20 border-b border-l border-border p-1 align-top first:border-l-0 md:h-28 md:p-2";

/** Accessible month table: th day headers, a ringed "Today", events shown on every day they cover. */
export function MonthGrid({ month, label, events }) {
  const today = isoDate(new Date());
  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">{label}</caption>
      <Head />
      <tbody>
        {weeksOf(month).map((week, w) => (
          <tr key={w} className="last:[&>td]:border-b-0">
            {week.map((day, d) => {
              if (!day) return <td key={`pad-${d}`} className={cn(cellClass, "bg-cream-50")} />;
              const isToday = day === today;
              const dayEvents = events.filter((e) => e.start_date <= day && e.end_date >= day);
              return (
                <td key={day} aria-current={isToday ? "date" : undefined} className={cn(cellClass, isToday && "bg-tint/50")}>
                  <span
                    className={cn(
                      "inline-grid size-7 place-items-center rounded-pill text-small font-semibold text-ink-900 tabular-nums",
                      isToday && "ring-2 ring-primary text-primary"
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {isToday && <span className="sr-only">Today</span>}
                  {dayEvents.length > 0 && (
                    <ul className="mt-1 flex flex-wrap gap-1 md:flex-col md:flex-nowrap">
                      {dayEvents.map((e) => {
                        const { label: cat, Icon, tone } = categoryMeta(e.category);
                        return (
                          <li
                            key={e.id}
                            title={`${e.title} (${cat})`}
                            className={cn(
                              "flex min-w-0 items-center gap-1 rounded-chip border border-(--status)/35 bg-(--status)/12 p-0.5 text-caption text-ink-900 md:px-1.5",
                              tone
                            )}
                          >
                            <Icon aria-hidden="true" className="size-3.5 shrink-0 text-(--status)" />
                            <span className="sr-only md:not-sr-only md:truncate">{e.title}</span>
                            <span className="sr-only">, {cat}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MonthGridSkeleton() {
  return (
    <table className="w-full table-fixed border-collapse" aria-hidden="true">
      <Head />
      <tbody>
        {Array.from({ length: 5 }, (_, w) => (
          <tr key={w}>
            {Array.from({ length: 7 }, (_, d) => (
              <td key={d} className={cellClass}>
                <Skeleton className="size-6 rounded-pill" />
                {(w + d) % 3 === 0 && <Skeleton className="mt-2 h-4 w-4/5" />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
