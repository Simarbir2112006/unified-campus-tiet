import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpenText, CalendarDays, MapPinned, PackageSearch, UsersRound } from "lucide-react";
import { fetchEvents } from "../api/campus";
import { fetchMyAppointments, fetchMyNotifications, fetchMyRequests } from "../api/booking";
import { fetchElectiveChoices, fetchGroupSchedule } from "../api/timetable";
import { DashboardPanels, TodayCard } from "../components/Dashboard";
import { useAuth } from "../context/AuthContext";
import { isoDate } from "../utils/dates";
import { GROUP_KEY, readSaved } from "../lib/userStorage";
import { greetingForHour, useHour } from "../lib/greeting";
import { buildDisplayEntries, computeToday } from "../utils/timetable";
import { daySummary } from "../utils/today";
import { GrainBackground } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const SERVICES = [
  { to: "/faculty", title: "Faculty directory", text: "Find a professor by name, department or subject, see their cabin and book a meeting.", Icon: BookOpenText },
  { to: "/calendar", title: "Academic calendar", text: "Exams, holidays, registration and every date that matters this semester.", Icon: CalendarDays },
  { to: "/map", title: "Campus map", text: "Buildings, labs, hostels and the places in between.", Icon: MapPinned },
  { to: "/societies", title: "Societies", text: "Technical, cultural and sports societies, and how to reach them.", Icon: UsersRound },
  { to: "/lost-found", title: "Lost & found", text: "Report something lost, hand in something found, and get it back to its owner.", Icon: PackageSearch },
];

const ACTIVE_STATUSES = ["pending", "reschedule_proposed", "confirmed"];
const CLOSURE_CATEGORIES = ["holiday", "break"];

/** Loads everything the dashboard shows. Each source fails independently,
 * so one broken module never blanks the whole page. */
function useDashboardData(isFaculty, user) {
  const [state, setState] = useState({
    loading: true,
    group: readSaved(user, GROUP_KEY),
    entries: [],
    events: [],
    appointments: [],
    notifications: [],
    errors: {},
  });

  useEffect(() => {
    let cancelled = false;
    const today = isoDate(new Date());
    const group = readSaved(user, GROUP_KEY);

    const schedule = group
      ? Promise.all([fetchGroupSchedule(group), fetchElectiveChoices(group).catch(() => ({}))]).then(([sched, choices]) =>
          sched ? buildDisplayEntries(sched.entries, choices) : []
        )
      : Promise.resolve([]);

    Promise.allSettled([
      schedule,
      fetchEvents({ start: today, limit: 20 }),
      isFaculty ? fetchMyRequests() : fetchMyAppointments(),
      fetchMyNotifications(),
    ]).then(([sched, events, appts, notes]) => {
      if (cancelled) return;
      const now = new Date();
      setState({
        loading: false,
        group,
        entries: sched.status === "fulfilled" ? sched.value : [],
        events: events.status === "fulfilled" ? events.value.items : [],
        appointments:
          appts.status === "fulfilled"
            ? appts.value
                .filter((a) => ACTIVE_STATUSES.includes(a.status) && new Date(a.end_at) > now)
                .sort((a, b) => a.start_at.localeCompare(b.start_at))
                .slice(0, 5)
            : [],
        notifications: notes.status === "fulfilled" ? notes.value.slice(0, 5) : [],
        errors: {
          events: events.status === "rejected" ? "Could not load events." : null,
          appointments: appts.status === "rejected" ? "Could not load appointments." : null,
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isFaculty, user]);

  return state;
}

function Home() {
  const { user } = useAuth();
  const isFaculty = user?.role === "faculty";
  const { loading, group, entries, events, appointments, notifications, errors } = useDashboardData(isFaculty, user);

  const todayIso = isoDate(new Date());
  const today = {
    group,
    ...computeToday(entries),
    todaysClosures: events.filter((e) => CLOSURE_CATEGORIES.includes(e.category) && e.start_date <= todayIso),
  };
  const upcomingEvents = events.slice(0, 5);

  const hour = useHour();
  const firstName = (user?.full_name || "").split(" ")[0];

  return (
    <main className="ui bg-cream-50">
      {/* Hero: greeting and the Today card on the grainy gradient. */}
      <section className="relative isolate overflow-hidden">
        <GrainBackground orbX="88%" orbY="38%" />
        <div className="page-container grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-16 lg:py-24">
          <div className="flex max-w-[640px] flex-col gap-5">
            <h1 className="font-display text-[44px] leading-[1.05] font-semibold tracking-[-0.02em] text-wine-900 [font-variation-settings:'opsz'_144] motion-safe:animate-enter sm:text-h1 lg:text-display">
              {greetingForHour(hour)}
              {firstName && (
                <>
                  , <span className="font-normal italic text-burgundy-700">{firstName}.</span>
                </>
              )}
            </h1>
            <div className="min-h-[1.55em] text-lead text-ink-900 motion-safe:animate-enter motion-safe:[animation-delay:120ms]">
              {loading ? <Skeleton className="h-7 w-72 max-w-full" /> : <p>{daySummary(today)}</p>}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 motion-safe:animate-enter motion-safe:[animation-delay:180ms]">
              <Button asChild>
                <Link to={group ? `/schedule/${encodeURIComponent(group)}` : "/schedule"}>Open timetable</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/map">Campus map</Link>
              </Button>
            </div>
          </div>

          <div className="w-full max-w-[560px] motion-safe:animate-rise motion-safe:[animation-delay:120ms]">
            <TodayCard {...today} loading={loading} />
          </div>
        </div>
      </section>

      {/* Working panels: calm surface, no texture. */}
      <section aria-label="Your activity" className="page-container py-12 lg:py-16">
        <DashboardPanels
          events={upcomingEvents}
          appointments={appointments}
          notifications={notifications}
          isFaculty={isFaculty}
          errors={errors}
        />
      </section>

      {/* Services as a typographic index rather than a card grid. */}
      <section aria-labelledby="services-title" className="page-container pb-16 lg:pb-24">
        <h2 id="services-title" className="font-display text-h2 font-semibold text-wine-900">
          Around campus
        </h2>
        <ul className="mt-6 grid border-t border-blush-200 md:grid-cols-2 md:gap-x-12">
          {SERVICES.map(({ to, title, text, Icon }) => (
            <li key={to} className="border-b border-blush-200">
              <Link to={to} className="focus-ring group -mx-3 flex items-start gap-4 rounded-field px-3 py-6 transition-colors hover:bg-white/70">
                <span className="grid size-11 shrink-0 place-items-center rounded-pill bg-blush-100 text-burgundy-700 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-display text-[22px] leading-tight font-semibold text-wine-900">{title}</span>
                  <span className="text-body text-ink-600">{text}</span>
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="mt-1 size-5 shrink-0 text-ink-600 transition-transform duration-200 group-hover:text-primary motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default Home;
