import { Link } from "react-router-dom";
import { ArrowRight, CalendarOff, CircleAlert, MapPin } from "lucide-react";
import { fmtTime } from "../utils/timetable";
import { formatDateRange } from "../utils/dates";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const todayLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" });
const apptTime = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function entryLabel(entry) {
  return entry.isElectivePlaceholder ? "Elective (not chosen yet)" : entry.course_name || entry.course_code;
}

const kindBadge = (entry) => (entry.isElectivePlaceholder ? "elective" : entry.kind);

function Room({ rooms }) {
  if (!rooms?.length) return null;
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-pill bg-wine-900 px-2.5 text-caption font-semibold text-cream-50 tabular-nums">
      <MapPin aria-hidden="true" className="size-3" />
      <span className="sr-only">Room </span>
      {rooms.join(", ")}
    </span>
  );
}

const timeRange = (entry) => `${fmtTime(entry.start_time)} – ${fmtTime(entry.end_time)}`;

/** Hero-side card: today's date, any holiday/break today, the next class and today's classes. */
export function TodayCard({ group, todaysClasses, nextClass, todaysClosures, loading }) {
  return (
    <section
      aria-labelledby="today-title"
      aria-busy={loading || undefined}
      className="glass-light flex flex-col gap-5 rounded-modal bg-white/88 p-5 shadow-3 sm:p-7"
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow-text text-burgundy-700">Today</p>
          <h2 id="today-title" className="mt-1 font-display text-h3 font-semibold text-wine-900">
            {todayLabel.format(new Date())}
          </h2>
        </div>
        {group && (
          <Link
            to={`/schedule/${encodeURIComponent(group)}`}
            className="focus-ring inline-flex min-h-11 items-center rounded-pill border border-border bg-white px-4 text-small font-semibold text-wine-900 tabular-nums hover:border-primary"
            aria-label={`Group ${group}, open timetable`}
          >
            {group}
          </Link>
        )}
      </header>

      {todaysClosures.map((e) => (
        <p key={e.id} className="flex items-center gap-2.5 rounded-field bg-blush-100 px-4 py-3 text-small text-ink-900">
          <CalendarOff aria-hidden="true" className="size-[18px] shrink-0 text-burgundy-700" />
          <span>
            <span className="font-semibold capitalize">{e.category}:</span> {e.title}
          </span>
        </p>
      ))}

      {loading ? (
        <div className="flex flex-col gap-3">
          <span className="sr-only" role="status">Loading today&apos;s classes…</span>
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-6 w-3/5" />
        </div>
      ) : !group ? (
        <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-blush-200 bg-cream-50 p-5">
          <p className="text-body text-ink-900">Choose your group on the timetable to see your classes here.</p>
          <Button asChild size="sm">
            <Link to="/schedule">Choose your group</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="rounded-card bg-wine-900 p-5 text-cream-50">
            <p className="text-small text-champagne-200">
              Next class{nextClass && <span className="font-semibold text-cream-50">, {nextClass.when.toLowerCase()}</span>}
            </p>
            {nextClass ? (
              <>
                <p className="mt-1 font-display text-h3 leading-tight font-semibold">{entryLabel(nextClass.entry)}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-cream-50/90">
                  <time className="tabular-nums">{timeRange(nextClass.entry)}</time>
                  {nextClass.entry.rooms.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-pill bg-cream-50 px-2.5 py-0.5 text-caption font-semibold text-wine-900 tabular-nums">
                      <MapPin aria-hidden="true" className="size-3" />
                      <span className="sr-only">Room </span>
                      {nextClass.entry.rooms.join(", ")}
                    </span>
                  )}
                </p>
              </>
            ) : (
              <p className="mt-1 font-display text-h3 font-semibold">No classes this week</p>
            )}
          </div>

          <div>
            <h3 className="text-small font-semibold text-ink-600">Today&apos;s classes</h3>
            {todaysClasses.length === 0 ? (
              <p className="mt-2 text-body text-ink-900">No classes today.</p>
            ) : (
              <ol className="mt-2 divide-y divide-blush-200">
                {todaysClasses.map((entry, i) => (
                  <li key={i} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 py-3">
                    <time className="pt-0.5 text-small font-semibold text-wine-900 tabular-nums">{fmtTime(entry.start_time)}</time>
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <span className="truncate text-body font-medium text-ink-900">{entryLabel(entry)}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={kindBadge(entry)} />
                        <Room rooms={entry.rooms} />
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}

      <footer className="flex flex-wrap gap-2 border-t border-blush-200 pt-4">
        <Button asChild size="sm">
          <Link to="/faculty">Book a professor</Link>
        </Button>
        {group && (
          <Button asChild size="sm" variant="ghost">
            <Link to={`/schedule/${encodeURIComponent(group)}`}>Full timetable</Link>
          </Button>
        )}
      </footer>
    </section>
  );
}

function PanelError({ children }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-small font-medium text-danger">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

function Panel({ id, title, children, link, linkLabel }) {
  return (
    <Card as="section" aria-labelledby={id} className="flex flex-col p-6">
      <h2 id={id} className="font-display text-[22px] leading-tight font-semibold text-wine-900">
        {title}
      </h2>
      <div className="mt-4 flex-1">{children}</div>
      {link && (
        <Link to={link} className="focus-ring group mt-5 inline-flex min-h-11 items-center gap-2 self-start rounded-pill text-small font-semibold text-primary">
          {linkLabel}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      )}
    </Card>
  );
}

/** The three dashboard panels under the hero. */
export function DashboardPanels({ events, appointments, notifications, isFaculty, errors }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      <Panel id="dash-events" title="Upcoming events" link="/calendar?view=list" linkLabel="Academic calendar">
        {errors.events && <PanelError>{errors.events}</PanelError>}
        {events.length === 0 ? (
          !errors.events && <p className="text-body text-ink-600">Nothing coming up.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {events.map((e) => (
              <li key={e.id} className="flex flex-col gap-1">
                <span className="text-body font-medium text-ink-900">{e.title}</span>
                <span className="flex items-center gap-2 text-small text-ink-600">
                  <Badge className="capitalize">{e.category}</Badge>
                  <span className="tabular-nums">{formatDateRange(e.start_date, e.end_date)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        id="dash-appts"
        title={isFaculty ? "Open requests" : "Active appointments"}
        link={isFaculty ? "/requests" : "/appointments"}
        linkLabel={isFaculty ? "All requests" : "My appointments"}
      >
        {errors.appointments && <PanelError>{errors.appointments}</PanelError>}
        {appointments.length === 0 ? (
          !errors.appointments && <p className="text-body text-ink-600">None right now.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {appointments.map((a) => (
              <li key={a.id} className="flex flex-col items-start gap-1">
                <Link to={`/appointments/${a.id}`} className="focus-ring rounded-chip text-body font-medium text-ink-900 underline decoration-blush-200 underline-offset-4 hover:decoration-primary">
                  {isFaculty ? a.student_name : a.professor_name}
                </Link>
                <span className="flex flex-wrap items-center gap-2 text-small text-ink-600">
                  <Badge variant={a.status} />
                  <time className="tabular-nums" dateTime={a.start_at}>
                    {apptTime.format(new Date(a.start_at))}
                  </time>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel id="dash-notes" title="Notifications">
        {notifications.length === 0 ? (
          <p className="text-body text-ink-600">You&apos;re all caught up.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {notifications.map((n) => (
              <li key={n.id}>
                <Link
                  to={`/appointments/${n.appointment_id}`}
                  className={cn("focus-ring -mx-2 flex min-h-11 items-start gap-2.5 rounded-chip px-2 py-2 text-small hover:bg-tint", n.read_at ? "text-ink-600" : "font-semibold text-ink-900")}
                >
                  <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-pill", n.read_at ? "bg-blush-200" : "bg-primary")} />
                  <span>
                    {!n.read_at && <span className="sr-only">Unread: </span>}
                    {n.message}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
