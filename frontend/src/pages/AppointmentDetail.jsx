import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  acceptProposal,
  cancelAppointment,
  confirmAppointment,
  declineAppointment,
  fetchAppointmentDetail,
  markNoShow,
  proposeReschedule,
  requestOtherDay,
  withdrawAppointment,
} from "../api/booking";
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
  reschedule_proposed: "Reschedule proposed",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
  completed: "Completed",
  no_show: "No-show",
};

const ACTION_LABELS = {
  requested: "requested this appointment",
  confirmed: "confirmed the appointment",
  declined: "declined the request",
  proposed: "proposed new times",
  accepted_proposal: "accepted a proposed time",
  requested_other_day: "requested a different day",
  withdrawn: "withdrew the request",
  cancelled: "cancelled the appointment",
  auto_declined: "was declined automatically (slot taken)",
  expired: "expired automatically",
  completed: "was marked completed",
  marked_no_show: "was marked as a no-show",
  migrated: "migrated from the old booking system",
};

function AppointmentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showProposeModal, setShowProposeModal] = useState(false);
  const [showOtherDayModal, setShowOtherDayModal] = useState(false);

  function load() {
    setLoading(true);
    setError(null);
    fetchAppointmentDetail(id)
      .then(setDetail)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [id]);

  async function run(action) {
    try {
      await action();
      load();
    } catch (err) {
      setError(err.message || "That action failed.");
    }
  }

  if (loading) return <main><section className="section"><div className="container"><p>Loading…</p></div></section></main>;
  if (error && !detail) {
    return (
      <main>
        <section className="section">
          <div className="container">
            <p className="admin-error" role="alert">{error}</p>
          </div>
        </section>
      </main>
    );
  }
  if (!detail) return null;

  const isStudent = user?.id === detail.student_user_id;
  const isFaculty = user?.role === "faculty" && !isStudent;
  const currentRoundProposals = detail.proposals.filter((p) => p.round === detail.round);

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">APPOINTMENT</span>
          <h1>
            {isStudent ? detail.professor_name : detail.student_name} — {fmt(detail.start_at)}
          </h1>
          <p>
            <span className={`lf-status lf-status-${detail.status}`}>
              {STATUS_LABELS[detail.status] || detail.status}
            </span>
            {" · "}Round {detail.round}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="form-card">
            <h3>Purpose</h3>
            <p>{detail.purpose}</p>
          </div>

          {error && <p className="admin-error" role="alert">{error}</p>}

          {isStudent && detail.status === "pending" && (
            <div className="admin-list-row-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn secondary" onClick={() => run(() => withdrawAppointment(detail.id))}>
                Withdraw request
              </button>
            </div>
          )}

          {isStudent && detail.status === "reschedule_proposed" && (
            <div className="form-card">
              <h3>Choose a proposed time</h3>
              <div className="booking-slot-grid">
                {currentRoundProposals.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="booking-slot"
                    onClick={() => run(() => acceptProposal(detail.id, p.start_at))}
                  >
                    {fmt(p.start_at)}
                    {p.note && <small style={{ display: "block" }}>{p.note}</small>}
                  </button>
                ))}
              </div>
              <div className="admin-list-row-actions">
                <button type="button" className="btn secondary" onClick={() => setShowOtherDayModal(true)}>
                  Choose another day
                </button>
                <button type="button" className="btn secondary" onClick={() => run(() => withdrawAppointment(detail.id))}>
                  Withdraw
                </button>
              </div>
            </div>
          )}

          {isStudent && detail.status === "confirmed" && (
            <div className="admin-list-row-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn secondary" onClick={() => run(() => cancelAppointment(detail.id))}>
                Cancel appointment
              </button>
            </div>
          )}

          {isFaculty && detail.status === "pending" && (
            <div className="admin-list-row-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn primary" onClick={() => run(() => confirmAppointment(detail.id))}>
                Accept
              </button>
              <button type="button" className="btn secondary" onClick={() => run(() => declineAppointment(detail.id))}>
                Decline
              </button>
              <button type="button" className="btn secondary" onClick={() => setShowProposeModal(true)}>
                Propose new time
              </button>
            </div>
          )}

          {isFaculty && detail.status === "confirmed" && (
            <div className="admin-list-row-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn secondary" onClick={() => run(() => cancelAppointment(detail.id))}>
                Cancel appointment
              </button>
            </div>
          )}

          {isFaculty && detail.status === "completed" && (
            <div className="admin-list-row-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn secondary" onClick={() => run(() => markNoShow(detail.id))}>
                Mark as no-show
              </button>
            </div>
          )}

          <h3 style={{ marginTop: 24 }}>Thread history</h3>
          <div className="appointment-thread-timeline">
            {detail.events.map((e) => (
              <div className="appointment-thread-event" key={e.id}>
                <strong>{e.actor_role}</strong> {ACTION_LABELS[e.action] || e.action}
                {e.note && <div className="tt-meta">"{e.note}"</div>}
                <div className="tt-meta">{fmt(e.created_at)}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {showProposeModal && (
        <SlotPickerModal
          professorId={detail.professor_id}
          title="Propose alternative times"
          maxSlots={3}
          onConfirm={(slots, note) =>
            run(() => proposeReschedule(detail.id, slots, note)).then(() => setShowProposeModal(false))
          }
          onClose={() => setShowProposeModal(false)}
        />
      )}

      {showOtherDayModal && (
        <SlotPickerModal
          professorId={detail.professor_id}
          title="Request a different day"
          maxSlots={1}
          onConfirm={(slots) =>
            run(() => requestOtherDay(detail.id, slots[0])).then(() => setShowOtherDayModal(false))
          }
          onClose={() => setShowOtherDayModal(false)}
        />
      )}
    </main>
  );
}

export default AppointmentDetail;
