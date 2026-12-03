import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { APP_NAME } from "../brand";
import { fetchEvents } from "../api/campus";
import { fetchMyAppointments, fetchMyNotifications, fetchMyRequests } from "../api/booking";
import { fetchElectiveChoices, fetchGroupSchedule } from "../api/timetable";
import { DashboardPanels, TodayCard } from "../components/Dashboard";
import { useAuth } from "../context/AuthContext";
import { isoDate } from "../utils/dates";
import { STORAGE_KEY, buildDisplayEntries, computeToday } from "../utils/timetable";

const ACTIVE_STATUSES = ["pending", "reschedule_proposed", "confirmed"];
const CLOSURE_CATEGORIES = ["holiday", "break"];

/** Loads everything the dashboard shows. Each source fails independently,
 * so one broken module never blanks the whole page. */
function useDashboardData(isFaculty) {
  const [state, setState] = useState({
    loading: true,
    group: localStorage.getItem(STORAGE_KEY),
    entries: [],
    events: [],
    appointments: [],
    notifications: [],
    errors: {},
  });

  useEffect(() => {
    let cancelled = false;
    const today = isoDate(new Date());
    const group = localStorage.getItem(STORAGE_KEY);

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
  }, [isFaculty]);

  return state;
}

function Home() {
  const { user } = useAuth();
  const isFaculty = user?.role === "faculty";
  const { loading, group, entries, events, appointments, notifications, errors } = useDashboardData(isFaculty);

  const todayIso = isoDate(new Date());
  const today = {
    group,
    ...computeToday(entries),
    todaysClosures: events.filter((e) => CLOSURE_CATEGORIES.includes(e.category) && e.start_date <= todayIso),
  };
  const upcomingEvents = events.slice(0, 5);

  return (
    <main>

      {/* HERO */}
      <section className="home-hero">
        <div className="container home-hero-grid">

          <div className="home-hero-content">

            <span className="badge">
              YOUR DIGITAL CAMPUS COMPANION
            </span>

            <h1>
              Everything you need.
              <span> One campus.</span>
            </h1>

            <p>
              {APP_NAME} brings essential campus services,
              information and student resources together
              in one simple platform.
            </p>

            <div className="home-hero-actions">

              <Link
                to="/map"
                className="btn primary"
              >
                Explore Campus
              </Link>

              <Link
                to="/lost-found"
                className="btn secondary"
              >
                Lost &amp; Found
              </Link>

            </div>

          </div>


          {/* TODAY CARD */}
          <TodayCard {...today} loading={loading} />

        </div>
      </section>


      {/* DASHBOARD */}
      <section className="section dash-section">
        <div className="container">
          <DashboardPanels
            events={upcomingEvents}
            appointments={appointments}
            notifications={notifications}
            isFaculty={isFaculty}
            errors={errors}
          />
        </div>
      </section>


      {/* FEATURES */}
      <section className="section home-features">

        <div className="container">

          <div className="section-heading">

            <span className="badge">
              CAMPUS AT YOUR FINGERTIPS
            </span>

            <h2>
              Everything in one place.
            </h2>

            <p>
              Quickly access the tools and information
              you use throughout your campus life.
            </p>

          </div>


          <div className="home-feature-grid">

            <Link
              to="/lost-found"
              className="home-feature-card"
            >
              <span className="home-feature-icon">⌕</span>

              <span className="home-feature-tag">
                STUDENT SERVICES
              </span>

              <h3>Lost &amp; Found</h3>

              <p>
                Report lost items, submit found items
                and help reconnect belongings with
                their owners.
              </p>

              <span className="home-feature-link">
                Report an item →
              </span>
            </Link>


            <Link
              to="/faculty"
              className="home-feature-card"
            >
              <span className="home-feature-icon">✦</span>

              <span className="home-feature-tag">
                FACULTY
              </span>

              <h3>Professor Directory</h3>

              <p>
                Search professors by name, department
                or subject and find their cabin details.
              </p>

              <span className="home-feature-link">
                Find a professor →
              </span>
            </Link>


            <Link
              to="/map"
              className="home-feature-card"
            >
              <span className="home-feature-icon">+</span>

              <span className="home-feature-tag">
                NAVIGATION
              </span>

              <h3>Campus Map</h3>

              <p>
                Explore important campus buildings,
                facilities and student spaces.
              </p>

              <span className="home-feature-link">
                Explore map →
              </span>
            </Link>


            <Link
              to="/calendar"
              className="home-feature-card"
            >
              <span className="home-feature-icon">▣</span>

              <span className="home-feature-tag">
                ACADEMICS
              </span>

              <h3>Academic Calendar</h3>

              <p>
                Keep track of examinations, holidays,
                registration and important academic dates.
              </p>

              <span className="home-feature-link">
                View calendar →
              </span>
            </Link>


            <Link
              to="/societies"
              className="home-feature-card"
            >
              <span className="home-feature-icon">★</span>

              <span className="home-feature-tag">
                COMMUNITY
              </span>

              <h3>Societies</h3>

              <p>
                Discover technical, cultural and sports
                communities across campus.
              </p>

              <span className="home-feature-link">
                Explore societies →
              </span>
            </Link>


            <Link
              to="/campus-info"
              className="home-feature-card"
            >
              <span className="home-feature-icon">ℹ</span>

              <span className="home-feature-tag">
                CAMPUS
              </span>

              <h3>Campus Information</h3>

              <p>
                Learn about campus facilities, services,
                student spaces and everyday campus life.
              </p>

              <span className="home-feature-link">
                Explore campus →
              </span>
            </Link>

          </div>

        </div>

      </section>


      {/* CTA */}
      <section className="section home-cta">

        <div className="container">

          <div className="home-cta-card">

            <div>

              <span className="badge">
                {APP_NAME}
              </span>

              <h2>
                Your campus,
                <br />
                simplified.
              </h2>

              <p>
                Find information faster, stay organized
                and make campus life easier.
              </p>

            </div>

            <Link
              to="/campus-info"
              className="btn primary"
            >
              Explore Campus
            </Link>

          </div>

        </div>

      </section>

    </main>
  );
}

export default Home;