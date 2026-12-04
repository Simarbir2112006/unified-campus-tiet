import { useEffect, useState } from "react";
import { bookAppointment, checkBookable, checkTimetableClash, fetchAvailableSlots } from "../api/booking";

const PURPOSE_MAX_LENGTH = 280;

function fmtSlot(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function BookingWidget({ professorId, professorEmail, professorCabin }) {
  const [bookable, setBookable] = useState(null);
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [purpose, setPurpose] = useState("");
  const [clash, setClash] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      checkBookable(professorId)
        .then((res) => setBookable(res.bookable))
        .catch(() => setBookable(false));
    }, 0);
    return () => clearTimeout(timer);
  }, [professorId]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setLoadingSlots(true);
      fetchAvailableSlots(professorId)
        .then(setSlots)
        .catch((err) => setError(err.message))
        .finally(() => setLoadingSlots(false));
    }, 0);
    return () => clearTimeout(timer);
  }, [open, professorId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const groupCode = localStorage.getItem("ucms_timetable_group");
      if (!selectedSlot || !groupCode) {
        setClash(false);
        return;
      }
      checkTimetableClash(professorId, selectedSlot, groupCode)
        .then((res) => setClash(res.clash))
        .catch(() => setClash(false));
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedSlot, professorId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await bookAppointment({
        professorId,
        startAt: selectedSlot,
        purpose,
        groupCode: localStorage.getItem("ucms_timetable_group"),
      });
      setSuccess(true);
      setSelectedSlot(null);
      setPurpose("");
    } catch (err) {
      setError(err.message || "Could not book this appointment.");
    } finally {
      setSubmitting(false);
    }
  }

  if (bookable === false) {
    return (
      <div className="form-card">
        <h3>Not bookable online</h3>
        <p>This professor doesn't have online appointment booking set up yet.</p>
        {professorEmail && (
          <p>
            Email: <a href={`mailto:${professorEmail}`}>{professorEmail}</a>
          </p>
        )}
        {professorCabin && <p>Cabin: {professorCabin}</p>}
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" className="btn primary" onClick={() => setOpen(true)} disabled={bookable === null}>
        Book Appointment
      </button>
    );
  }

  if (success) {
    return (
      <div className="form-card">
        <p className="success-message">✓ Request sent. You'll see its status in My Appointments.</p>
        <button type="button" className="btn secondary" onClick={() => setSuccess(false)}>
          Book another slot
        </button>
      </div>
    );
  }

  return (
    <div className="form-card">
      <h3>Book an appointment</h3>

      {loadingSlots ? (
        <p>Loading available slots…</p>
      ) : slots.length === 0 ? (
        <p>No available slots in the next 14 days.</p>
      ) : (
        <div className="booking-slot-grid">
          {slots.map((slot) => (
            <button
              key={slot}
              type="button"
              className={`booking-slot ${selectedSlot === slot ? "active" : ""}`}
              aria-pressed={selectedSlot === slot}
              onClick={() => setSelectedSlot(slot)}
            >
              {fmtSlot(slot)}
            </button>
          ))}
        </div>
      )}

      {selectedSlot && (
        <form onSubmit={handleSubmit}>
          {clash && (
            <p className="admin-error" role="status">
              ⚠ This clashes with a class in your saved timetable. You can still book it.
            </p>
          )}
          <div className="form-group">
            <label htmlFor="booking-purpose">Purpose (required, max {PURPOSE_MAX_LENGTH} characters)</label>
            <input
              id="booking-purpose"
              type="text"
              required
              maxLength={PURPOSE_MAX_LENGTH}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Discuss project proposal"
            />
            <small>{purpose.length}/{PURPOSE_MAX_LENGTH}</small>
          </div>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting ? "Requesting…" : `Request ${fmtSlot(selectedSlot)}`}
          </button>
        </form>
      )}

      <button type="button" className="btn secondary" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </div>
  );
}

export default BookingWidget;
