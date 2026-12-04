import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, CalendarX2, ChevronLeft, ChevronRight, Download, Image, List } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState, FilterChips, PageBody, PageHeader, PageShell } from "@/components/patterns";
import academicCalendar from "../assets/academic-calendar.jpg";
import { EVENT_CATEGORIES, downloadIcs, fetchEvents } from "../api/campus";
import { isoDate, parseIsoDate } from "../utils/dates";
import { CATEGORY_META } from "@/components/calendar/categories";
import { MonthGrid, MonthGridSkeleton } from "@/components/calendar/MonthGrid";
import { EventList, EventListSkeleton, GroupedEventList } from "@/components/calendar/EventList";

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

const VIEWS = [
  ["month", "Month", CalendarDays],
  ["list", "List", List],
  ["image", "Official image", Image],
];

const CATEGORY_OPTIONS = [
  { value: "All", label: "All" },
  ...EVENT_CATEGORIES.map((c) => {
    const { label, Icon } = CATEGORY_META[c];
    return {
      value: c,
      label: (
        <span className="inline-flex items-center gap-2">
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </span>
      ),
    };
  }),
];

function shiftMonth(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  return isoDate(new Date(y, m - 1 + delta, 1)).slice(0, 7);
}

function Calendar() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") || "month";
  const month = params.get("month") || isoDate(new Date()).slice(0, 7);
  const category = params.get("category") || "All";

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) next.set(k, v);
    setParams(next, { replace: true });
  }

  // Month view loads that month; list view loads everything from today on.
  const [y, m] = month.split("-").map(Number);
  const range =
    view === "month"
      ? { start: isoDate(new Date(y, m - 1, 1)), end: isoDate(new Date(y, m, 0)) }
      : { start: isoDate(new Date()) };

  useEffect(() => {
    if (view === "image") return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      fetchEvents({ ...range, category })
        .then((page) => !cancelled && setEvents(page.items))
        .catch((err) => !cancelled && setError(err.message))
        .finally(() => !cancelled && setLoading(false));
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // range is derived from view + month
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, month, category, reload]);

  // The backend export stays the source of truth (same range and category as the view).
  async function handleExport() {
    try {
      await downloadIcs({ ...range, category });
      toast.success("Calendar downloaded");
    } catch (err) {
      toast.error(err.message || "Couldn’t download the calendar. Try again.");
    }
  }

  const currentMonthLabel = monthLabel.format(parseIsoDate(`${month}-01`));

  return (
    <PageShell>
      <PageHeader
        eyebrow="Odd semester 2026-27"
        title="Academic calendar"
        description="Exams, holidays, breaks and key academic dates for the semester."
        actions={
          <>
            <div role="group" aria-label="Calendar view" className="flex flex-wrap gap-2">
              {VIEWS.map(([key, label, Icon]) => (
                <Button
                  key={key}
                  size="sm"
                  variant={view === key ? "primary" : "secondary"}
                  aria-pressed={view === key}
                  onClick={() => update({ view: key })}
                >
                  <Icon aria-hidden="true" />
                  {label}
                </Button>
              ))}
            </div>
            {view !== "image" && (
              <Button size="sm" variant="secondary" onClick={handleExport} disabled={loading || !!error || events.length === 0}>
                <Download aria-hidden="true" />
                Download .ics
              </Button>
            )}
          </>
        }
      />

      <PageBody>
        {view === "image" ? (
          <Card className="overflow-hidden p-2 md:p-4">
            <img src={academicCalendar} alt="Official academic calendar, odd semester 2026-27" className="h-auto w-full rounded-chip" />
          </Card>
        ) : (
          <>
            <FilterChips label="Category" options={CATEGORY_OPTIONS} value={category} onChange={(c) => update({ category: c })} />

            {view === "month" && (
              <section aria-labelledby="cal-month" className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <Button variant="secondary" size="sm" aria-label="Previous month" onClick={() => update({ month: shiftMonth(month, -1) })}>
                    <ChevronLeft aria-hidden="true" />
                    <span className="max-sm:sr-only" aria-hidden="true">Previous</span>
                  </Button>
                  <h2 id="cal-month" aria-live="polite" className="text-center font-display text-h3 font-semibold text-wine-900">
                    {currentMonthLabel}
                  </h2>
                  <Button variant="secondary" size="sm" aria-label="Next month" onClick={() => update({ month: shiftMonth(month, 1) })}>
                    <span className="max-sm:sr-only" aria-hidden="true">Next</span>
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
                {!error && (
                  <Card className="overflow-hidden" aria-busy={loading}>
                    {loading ? <MonthGridSkeleton /> : <MonthGrid month={month} label={currentMonthLabel} events={events} />}
                  </Card>
                )}
              </section>
            )}

            {error ? (
              <ErrorState title="Couldn't load the calendar" onRetry={() => setReload((n) => n + 1)}>
                Check your connection and try again.
              </ErrorState>
            ) : loading ? (
              <div aria-busy="true" className="flex flex-col gap-3">
                <span role="status" className="sr-only">Loading events…</span>
                <EventListSkeleton />
              </div>
            ) : view === "month" ? (
              <section aria-labelledby="cal-this-month" className="flex flex-col gap-3">
                <h2 id="cal-this-month" className="font-display text-h3 font-semibold text-wine-900">This month</h2>
                {events.length ? (
                  <EventList events={events} label={`Events in ${currentMonthLabel}`} />
                ) : (
                  <Card>
                    <EmptyState icon={CalendarX2} title="No events in this month" headingLevel="h3">
                      {category === "All" ? "Try the next month, or switch to the list of upcoming dates." : "Try another category, or show all events."}
                    </EmptyState>
                  </Card>
                )}
              </section>
            ) : events.length ? (
              <GroupedEventList events={events} />
            ) : (
              <Card>
                <EmptyState icon={CalendarX2} title="No upcoming events" headingLevel="h2">
                  {category === "All" ? "Nothing else is scheduled this semester." : "Try another category, or show all events."}
                </EmptyState>
              </Card>
            )}
          </>
        )}
      </PageBody>
    </PageShell>
  );
}

export default Calendar;
