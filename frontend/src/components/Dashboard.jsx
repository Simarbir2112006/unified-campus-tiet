import { Link } from "react-router-dom";
import { fmtTime } from "../utils/timetable";
import { formatDateRange } from "../utils/dates";

const todayLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" });
const apptTime = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function entryLabel(entry) {
  return entry.isElectivePlaceholder ? "Elective (not chosen yet)" : entry.course_name || entry.course_code;
}

/** Hero-side card: today's date, any holiday/break today, today's classes and the next class. */
export function TodayCard({ group, todaysClasses, nextClass, todaysClosures, loading }) {
  return (
    <div className="home-dashboard-card">
      <div className="dashboard-header">
        <div>
          <span>TODAY</span>
          <strong>{todayLabel.format(new Date())}</strong>
        </div>
        <div className="dashboard-dot" aria-hidden="true" />
      </div>

      {todaysClosures.map((e) => (
        <p key={e.id} className="dash-closure">
          <span className={`cal-cat cal-cat-${e.category}`}>{e.category}</span> {e.title}
        </p>
      ))}

      {loading ? (
        <p className="tt-meta dash-pad">Loading…</p>
      ) : !group ? (
        <p className="dash-pad">
          <Link to="/schedule">Pick your group on the Timetable page</Link> to see your classes here.
        </p>
      ) : (
        <>
          <div className="dash-next">
            <span className="tt-meta">Next class · {group}</span>
            {nextClass ? (
              <>
                <strong>{entryLabel(nextClass.entry)}</strong>
                <span className="tt-meta">
                  {nextClass.when} · {fmtTime(nextClass.entry.start_time)}
                  {nextClass.entry.rooms.length > 0 && ` · ${nextClass.entry.rooms.join(", ")}`}
                </span>
              </>
            ) : (
              <strong>No classes this week</strong>
            )}
          </div>
          <ul className="dash-list" aria-label="Today's classes">
            {todaysClasses.length === 0 && <li className="tt-meta">No classes today.</li>}
            {todaysClasses.map((entry, i) => (
              <li key={i}>
                <span className="dash-time">{fmtTime(entry.start_time)}</span>
                <span>{entryLabel(entry)}</span>
              </li>
            ))}
          </ul>
          <Link to={`/schedule/${encodeURIComponent(group)}`} className="tt-meta">
            Full timetable →
          </Link>
        </>
      )}
    </div>
  );
}

/** The three dashboard panels under the hero. */
export function DashboardPanels({ events, appointments, notifications, isFaculty, errors }) {
  return (
    <div className="dash-panels">
      <section className="home-feature-card dash-card" aria-labelledby="dash-events">
        <h3 id="dash-events">Upcoming events</h3>
        {errors.events && <p className="admin-error">{errors.events}</p>}
        {events.length === 0 ? (
          <p className="tt-meta">Nothing coming up.</p>
        ) : (
          <ul className="dash-list">
            {events.map((e) => (
              <li key={e.id}>
                <span className={`cal-cat cal-cat-${e.category}`}>{e.category}</span>
                <span>
                  {e.title}
                  <small className="tt-meta"> · {formatDateRange(e.start_date, e.end_date)}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link to="/calendar?view=list" className="home-feature-link">Academic calendar →</Link>
      </section>

      <section className="home-feature-card dash-card" aria-labelledby="dash-appts">
        <h3 id="dash-appts">{isFaculty ? "Open requests" : "Active appointments"}</h3>
        {errors.appointments && <p className="admin-error">{errors.appointments}</p>}
        {appointments.length === 0 ? (
          <p className="tt-meta">None right now.</p>
        ) : (
          <ul className="dash-list">
            {appointments.map((a) => (
              <li key={a.id}>
                <span className={`lf-status lf-status-${a.status}`}>{a.status.replace("_", " ")}</span>
                <Link to={`/appointments/${a.id}`}>
                  {isFaculty ? a.student_name : a.professor_name}
                  <small className="tt-meta"> · {apptTime.format(new Date(a.start_at))}</small>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to={isFaculty ? "/requests" : "/appointments"} className="home-feature-link">
          {isFaculty ? "All requests →" : "My appointments →"}
        </Link>
      </section>

      <section className="home-feature-card dash-card" aria-labelledby="dash-notes">
        <h3 id="dash-notes">Notifications</h3>
        {notifications.length === 0 ? (
          <p className="tt-meta">You're all caught up.</p>
        ) : (
          <ul className="dash-list">
            {notifications.map((n) => (
              <li key={n.id} className={n.read_at ? "" : "dash-unread"}>
                <Link to={`/appointments/${n.appointment_id}`}>
                  {!n.read_at && <span className="visually-hidden">Unread: </span>}
                  {n.message}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
