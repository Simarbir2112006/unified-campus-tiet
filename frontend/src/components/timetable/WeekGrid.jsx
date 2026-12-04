import { cn } from "@/lib/utils";
import { DAY_NAMES, fmtTime, gridSlots, slotSpan } from "@/utils/timetable";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SessionCard } from "./SessionCard";

const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// DESIGN.md: the rows always cover 8:00 to 5:10, plus any class outside those hours.
const DAY_BOUNDS = { start_time: "08:00:00", end_time: "17:10:00" };

/** Where the "now" line sits, as a % of the body height, or null outside the grid's hours. */
function nowOffset(slots, lastEnd, minutes) {
  const starts = slots.map(toMinutes);
  if (minutes < starts[0] || minutes >= lastEnd) return null;
  const i = starts.findLastIndex((s) => s <= minutes);
  const next = starts[i + 1] ?? lastEnd;
  return ((i + (minutes - starts[i]) / (next - starts[i])) / starts.length) * 100;
}

/** Mon to Fri columns, one 50-minute row per period; a 2-period class is one card spanning two rows.
 * `today`/`nowMinutes` (IST) tint today's column and draw the current-time line; the export leaves them out. */
export function WeekGrid({ entries, today = null, nowMinutes = null, locations, onSaveElective, label, exportMode = false }) {
  const slots = gridSlots([DAY_BOUNDS, ...entries]);
  const lastEnd = Math.max(...[DAY_BOUNDS, ...entries].map((e) => toMinutes(e.end_time)));
  const nowTop = today !== null && nowMinutes !== null ? nowOffset(slots, lastEnd, nowMinutes) : null;

  return (
    <div
      role="region"
      aria-label={label}
      className={cn(
        "rounded-card border border-border bg-white shadow-1",
        exportMode ? "overflow-hidden" : "max-h-[calc(100dvh-7rem)] overflow-auto print:max-h-none print:overflow-visible print:shadow-none"
      )}
    >
      <div
        // The row count is only known at runtime.
        style={{ "--tt-rows": slots.length }}
        className={cn(
          "grid min-w-[44rem] grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] grid-rows-[auto_repeat(var(--tt-rows),var(--tt-row))]",
          // Print fits A4 landscape: shorter rows, one-period cards drop the time (the row label has it), zoomed out.
          "[--tt-row:8rem] lg:[--tt-row:6rem] print:min-w-0 print:[--tt-row:4rem] print:[zoom:0.75]",
          exportMode && "[--tt-row:6rem]"
        )}
      >
        <div className="sticky top-0 left-0 z-30 border-r border-b border-border bg-white" />
        {DAY_NAMES.map((name, day) => (
          <div key={name} className={cn("z-20 border-b border-border bg-white", day > 0 && "border-l", !exportMode && "sticky top-0")}>
            <div className={cn("flex h-full flex-col justify-center px-3 py-2.5", day === today && "bg-primary/6")}>
              <span className="text-small font-semibold text-wine-900">{name}</span>
              {day === today && <span className="text-caption font-semibold text-primary">Today</span>}
            </div>
          </div>
        ))}

        {slots.map((slot, i) => (
          <div
            key={slot}
            style={{ gridRow: i + 2 }}
            className={cn(
              "z-10 col-start-1 border-r border-border bg-white px-2 pt-1.5 text-right text-caption text-ink-600 tabular-nums",
              i > 0 && "border-t",
              !exportMode && "sticky left-0"
            )}
          >
            {fmtTime(slot)}
          </div>
        ))}
        {slots.slice(1).map((slot, i) => (
          <div key={slot} aria-hidden="true" style={{ gridRow: i + 3 }} className="col-[2/-1] border-t border-border" />
        ))}
        {DAY_NAMES.map((name, day) => (
          <div
            key={name}
            aria-hidden="true"
            style={{ gridColumn: day + 2 }}
            className={cn("row-[2/-1] border-border", day > 0 && "border-l", day === today && "bg-primary/6")}
          />
        ))}

        {entries
          .filter((entry) => entry.weekday <= 4)
          .map((entry) => (
            <div
              key={`${entry.weekday}-${entry.start_time}-${entry.course_code}`}
              style={{ gridRow: `${slots.indexOf(entry.start_time) + 2} / span ${slotSpan(entry, slots)}`, gridColumn: entry.weekday + 2 }}
              className="relative z-[1] flex min-w-0 p-1 print:p-0.5"
            >
              <SessionCard
                entry={entry}
                dayName={DAY_NAMES[entry.weekday]}
                locations={locations}
                onSaveElective={onSaveElective}
                className={cn("h-full print:gap-0.5 print:p-1.5", slotSpan(entry, slots) === 1 && "print:[&_[data-time]]:hidden")}
              />
            </div>
          ))}

        {nowTop !== null && (
          <div aria-hidden="true" style={{ gridColumn: today + 2 }} className="pointer-events-none relative z-[2] row-[2/-1] print:hidden">
            <div style={{ top: `${nowTop}%` }} className="absolute inset-x-0 h-0.5 bg-garnet-500">
              <span className="absolute top-1/2 -left-1 size-2.5 -translate-y-1/2 rounded-pill bg-garnet-500" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Below md: day tabs (arrow keys move between days) and that day's classes as a list. */
export function DayTabs({ entries, day, onDayChange, today, locations, onSaveElective }) {
  return (
    <Tabs value={String(day)} onValueChange={(value) => onDayChange(Number(value))} className="flex flex-col gap-4">
      <TabsList aria-label="Day" className="flex w-full overflow-x-auto">
        {DAY_NAMES.map((name, i) => (
          <TabsTrigger key={name} value={String(i)}>
            {name.slice(0, 3)}
            {i === today && <span className="sr-only">, today</span>}
          </TabsTrigger>
        ))}
      </TabsList>
      {DAY_NAMES.map((name, i) => {
        const dayEntries = entries.filter((entry) => entry.weekday === i);
        return (
          <TabsContent key={name} value={String(i)}>
            {dayEntries.length === 0 ? (
              <p className="rounded-card border border-border bg-white px-5 py-8 text-center text-body text-ink-600">No classes on {name}.</p>
            ) : (
              <ul aria-label={`${name} classes`} className="flex flex-col gap-3">
                {dayEntries.map((entry) => (
                  <li key={`${entry.start_time}-${entry.course_code}`}>
                    <SessionCard entry={entry} dayName={name} locations={locations} onSaveElective={onSaveElective} className="p-3" />
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

/** Loading placeholder shaped like the grid (desktop) and the day list (mobile). */
export function TimetableSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span role="status" className="sr-only">
        Loading timetable…
      </span>
      <Skeleton className="h-11 rounded-pill md:hidden" />
      <div className="flex flex-col gap-3 md:hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-chip" />
        ))}
      </div>
      <div className="hidden grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] gap-2 rounded-card border border-border bg-white p-3 md:grid">
        {Array.from({ length: 30 }, (_, i) => (
          <Skeleton key={i} className={cn("h-20", i % 6 === 0 && "h-6 w-12 bg-blush-100/60")} />
        ))}
      </div>
    </div>
  );
}
