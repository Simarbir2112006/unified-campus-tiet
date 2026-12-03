import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import academicCalendar from "../assets/academic-calendar.jpg";
import { EVENT_CATEGORIES, downloadIcs, fetchEvents } from "../api/campus";
import { formatDateRange, isoDate, parseIsoDate } from "../utils/dates";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

function shiftMonth(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  return isoDate(new Date(y, m - 1 + delta, 1)).slice(0, 7);
}

function EventList({ events, emptyText }) {
  if (events.length === 0) return <div className="empty-state"><p>{emptyText}</p></div>;
  return (
    <ul className="cal-list">
      {events.map((e) => (
        <li key={e.id} className="cal-list-item">
          <span className={`cal-cat cal-cat-${e.category}`}>{e.category}</span>
          <div>
            <strong>{e.title}</strong>
            <span className="tt-meta">{formatDateRange(e.start_date, e.end_date)}</span>
            {e.description && <p className="tt-meta">{e.description}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function MonthGrid({ month, events }) {
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const leadingBlanks = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday-first
  const today = isoDate(new Date());

  return (
    <div className="cal-grid" role="grid" aria-label={monthLabel.format(new Date(y, m - 1, 1))}>
      {WEEKDAYS.map((d) => (
        <div key={d} className="cal-grid-head" role="columnheader">{d}</div>
      ))}
      {Array.from({ length: leadingBlanks }, (_, i) => <div key={`b${i}`} className="cal-day cal-day-blank" />)}
      {Array.from({ length: daysInMonth }, (_, i) => {
        const day = isoDate(new Date(y, m - 1, i + 1));
        const dayEvents = events.filter((e) => e.start_date <= day && e.end_date >= day);
        return (
          <div key={day} className={`cal-day ${day === today ? "cal-day-today" : ""}`} role="gridcell">
            <span className="cal-day-num">{i + 1}</span>
            {dayEvents.map((e) => (
              <span key={e.id} className={`cal-chip cal-cat-${e.category}`} title={`${e.title} (${e.category})`}>
                {e.title}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function Calendar() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") || "month";
  const month = params.get("month") || isoDate(new Date()).slice(0, 7);
  const category = params.get("category") || "All";

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
  }, [view, month, category]);

  async function handleExport() {
    try {
      await downloadIcs({ ...range, category });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">ACADEMIC CALENDAR</span>
          <h1>Stay on schedule.</h1>
          <p>Exams, holidays, breaks and key academic dates for the semester.</p>
        </div>
      </section>

      <section className="section academic-calendar-section">
        <div className="container">
          <div className="calendar-page-header">
            <div>
              <span className="badge">ODD SEMESTER 2026-27</span>
              <h2>Academic Calendar</h2>
            </div>
            <div className="calendar-actions">
              {[
                ["month", "Month"],
                ["list", "Upcoming"],
                ["image", "Official image"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`calendar-view-btn ${view === key ? "active" : ""}`}
                  aria-pressed={view === key}
                  onClick={() => update({ view: key })}
                >
                  {label}
                </button>
              ))}
              {view !== "image" && (
                <button type="button" className="btn secondary" onClick={handleExport}>
                  Export .ics
                </button>
              )}
            </div>
          </div>

          {view === "image" ? (
            <div className="academic-calendar-card full-view">
              <img src={academicCalendar} alt="Official academic calendar, odd semester 2026-27" />
            </div>
          ) : (
            <>
              <div className="lf-filters cal-filters">
                {["All", ...EVENT_CATEGORIES].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`filter-btn ${category === c ? "active" : ""}`}
                    aria-pressed={category === c}
                    onClick={() => update({ category: c })}
                  >
                    {c === "All" ? "All" : c.charAt(0).toUpperCase() + c.slice(1)}
                  </button>
                ))}
              </div>

              {view === "month" && (
                <div className="cal-month-nav">
                  <button type="button" className="btn secondary" onClick={() => update({ month: shiftMonth(month, -1) })}>
                    ‹ Previous
                  </button>
                  <h3 aria-live="polite">{monthLabel.format(parseIsoDate(`${month}-01`))}</h3>
                  <button type="button" className="btn secondary" onClick={() => update({ month: shiftMonth(month, 1) })}>
                    Next ›
                  </button>
                </div>
              )}

              {error && <p className="admin-error" role="alert">{error}</p>}
              {loading ? (
                <p>Loading events…</p>
              ) : view === "month" ? (
                <>
                  <MonthGrid month={month} events={events} />
                  <h3 className="cal-subheading">This month</h3>
                  <EventList events={events} emptyText="No events this month." />
                </>
              ) : (
                <EventList events={events} emptyText="No upcoming events." />
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export default Calendar;
