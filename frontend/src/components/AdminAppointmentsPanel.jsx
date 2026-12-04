import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchAllAppointments } from "../api/booking";

const STATUSES = ["", "pending", "reschedule_proposed", "confirmed", "declined", "cancelled", "expired", "completed", "no_show"];

function fmt(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AdminAppointmentsPanel({ token }) {
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("");

  function load() {
    fetchAllAppointments(token, { status: status || undefined })
      .then(setAppointments)
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, status]);

  return (
    <div className="admin-panel">
      <div className="admin-panel-header">
        <h2>Appointments</h2>
        <span>{appointments.length} total</span>
      </div>

      <div className="form-group">
        <label htmlFor="admin-status-filter">Filter by status</label>
        <select id="admin-status-filter" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s || "All"}</option>
          ))}
        </select>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      <div className="admin-list">
        {appointments.map((a) => (
          <div className="admin-list-row" key={a.id}>
            <div>
              <strong>
                <Link to={`/appointments/${a.id}`}>
                  {a.professor_name || `Professor #${a.professor_id}`} / {a.student_name || `Student #${a.student_user_id}`}
                </Link>
              </strong>
              <span> — {fmt(a.start_at)}</span>
              <div className="tt-meta">{a.purpose}</div>
            </div>
            <span className={`lf-status lf-status-${a.status}`}>{a.status}</span>
          </div>
        ))}
        {appointments.length === 0 && <p>No appointments match this filter.</p>}
      </div>
    </div>
  );
}

export default AdminAppointmentsPanel;
