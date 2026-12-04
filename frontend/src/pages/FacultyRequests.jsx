import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { confirmAppointment, declineAppointment, fetchMyRequests, proposeReschedule } from "../api/booking";
import { fetchMyProfessor } from "../api/professors";
import AvailabilityManager from "../components/AvailabilityManager";
import SlotPickerModal from "../components/SlotPickerModal";

function fmt(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const STATUS_LABELS = {
  pending: "Pending",
  reschedule_proposed: "You proposed new times",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
  completed: "Completed",
  no_show: "No-show",
};

function FacultyRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [professor, setProfessor] = useState(null);
  const [proposingId, setProposingId] = useState(null);
  const { hash } = useLocation();

  // The navbar's "Availability" link lands here; the section renders once the professor loads.
  useEffect(() => {
    if (professor && hash === "#availability") document.getElementById("availability")?.scrollIntoView();
  }, [professor, hash]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMyProfessor().then(setProfessor).catch(() => setProfessor(null));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  function load() {
    setLoading(true);
    setError(null);
    fetchMyRequests()
      .then(setRequests)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, []);

  async function act(id, action) {
    try {
      if (action === "confirm") await confirmAppointment(id);
      else await declineAppointment(id);
      load();
    } catch (err) {
      setError(err.message || "Could not update this request.");
    }
  }

  async function handlePropose(slots, note) {
    try {
      await proposeReschedule(proposingId, slots, note);
      setProposingId(null);
      load();
    } catch (err) {
      setError(err.message || "Could not propose new times.");
    }
  }

  if (user?.role !== "faculty") {
    return (
      <main>
        <section className="page-hero">
          <div className="container">
            <span className="badge">REQUESTS</span>
            <h1>Faculty only</h1>
            <p>This page is for professors managing their own appointment requests.</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">REQUESTS</span>
          <h1>Appointment requests.</h1>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {professor && (
            <div id="availability" style={{ scrollMarginTop: 88 }}>
              <AvailabilityManager
                professorId={professor.id}
                initialAutoConfirm={professor.auto_confirm_bookings}
              />
            </div>
          )}

          {loading && <p>Loading…</p>}
          {error && <p className="admin-error" role="alert">{error}</p>}
          {!loading && requests.length === 0 && <p>No requests yet.</p>}

          <div className="admin-list">
            {requests.map((r) => (
              <div className="admin-list-row" key={r.id}>
                <div>
                  <strong>
                    <Link to={`/appointments/${r.id}`}>{r.student_name || `Student #${r.student_user_id}`}</Link>
                  </strong>
                  <span> — {fmt(r.start_at)}</span>
                  <div className="tt-meta">{r.purpose}</div>
                  <span className={`lf-status lf-status-${r.status}`}>{STATUS_LABELS[r.status] || r.status}</span>
                </div>
                {r.status === "pending" && (
                  <div className="admin-list-row-actions">
                    <button type="button" className="btn primary" onClick={() => act(r.id, "confirm")}>
                      Accept
                    </button>
                    <button type="button" className="btn secondary" onClick={() => act(r.id, "decline")}>
                      Decline
                    </button>
                    <button type="button" className="btn secondary" onClick={() => setProposingId(r.id)}>
                      Propose new time
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {proposingId && professor && (
        <SlotPickerModal
          professorId={professor.id}
          title="Propose alternative times"
          maxSlots={3}
          onConfirm={handlePropose}
          onClose={() => setProposingId(null)}
        />
      )}
    </main>
  );
}

export default FacultyRequests;
