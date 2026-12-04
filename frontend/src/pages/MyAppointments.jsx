import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { cancelAppointment, fetchMyAppointments, withdrawAppointment } from "../api/booking";

function fmt(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const STATUS_LABELS = {
  pending: "Pending",
  reschedule_proposed: "Professor proposed a new time",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
  completed: "Completed",
  no_show: "No-show",
};

const TABS = {
  "action-needed": (a) => a.status === "reschedule_proposed",
  upcoming: (a) => a.status === "pending" || a.status === "confirmed",
  history: (a) => ["declined", "cancelled", "expired", "completed", "no_show"].includes(a.status),
};

function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("action-needed");

  function load() {
    setLoading(true);
    fetchMyAppointments()
      .then(setAppointments)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, []);

  async function handleWithdraw(id) {
    try {
      await withdrawAppointment(id);
      load();
    } catch (err) {
      setError(err.message || "Could not withdraw.");
    }
  }

  async function handleCancel(id) {
    try {
      await cancelAppointment(id);
      load();
    } catch (err) {
      setError(err.message || "Could not cancel.");
    }
  }

  const filtered = appointments.filter(TABS[tab]);

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">MY APPOINTMENTS</span>
          <h1>Your booked appointments.</h1>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="appointment-tabs" role="tablist">
            <button
              role="tab"
              aria-selected={tab === "action-needed"}
              className={`filter-btn ${tab === "action-needed" ? "active" : ""}`}
              onClick={() => setTab("action-needed")}
            >
              Action needed
            </button>
            <button
              role="tab"
              aria-selected={tab === "upcoming"}
              className={`filter-btn ${tab === "upcoming" ? "active" : ""}`}
              onClick={() => setTab("upcoming")}
            >
              Upcoming
            </button>
            <button
              role="tab"
              aria-selected={tab === "history"}
              className={`filter-btn ${tab === "history" ? "active" : ""}`}
              onClick={() => setTab("history")}
            >
              History
            </button>
          </div>

          {loading && <p>Loading…</p>}
          {error && <p className="admin-error" role="alert">{error}</p>}
          {!loading && filtered.length === 0 && <p>Nothing here.</p>}

          <div className="admin-list">
            {filtered.map((a) => (
              <div className="admin-list-row" key={a.id}>
                <div>
                  <strong>
                    <Link to={`/appointments/${a.id}`}>{a.professor_name || `Professor #${a.professor_id}`}</Link>
                  </strong>
                  <span> — {fmt(a.start_at)}</span>
                  <div className="tt-meta">{a.purpose}</div>
                  <span className={`lf-status lf-status-${a.status}`}>{STATUS_LABELS[a.status] || a.status}</span>
                </div>
                <div className="admin-list-row-actions">
                  {a.status === "reschedule_proposed" && (
                    <Link to={`/appointments/${a.id}`} className="btn primary">
                      Respond
                    </Link>
                  )}
                  {a.status === "pending" && (
                    <button type="button" className="btn secondary" onClick={() => handleWithdraw(a.id)}>
                      Withdraw
                    </button>
                  )}
                  {a.status === "confirmed" && (
                    <button type="button" className="btn secondary" onClick={() => handleCancel(a.id)}>
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

export default MyAppointments;
