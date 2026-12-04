import { useEffect, useRef, useState } from "react";
import { fetchAvailableSlots } from "../api/booking";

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

function SlotPickerModal({ professorId, title, maxSlots = 1, onConfirm, onClose }) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState("");
  const dialogRef = useRef(null);

  useEffect(() => {
    fetchAvailableSlots(professorId)
      .then(setSlots)
      .finally(() => setLoading(false));
  }, [professorId]);

  useEffect(() => {
    dialogRef.current?.focus();
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function toggle(slot) {
    setSelected((prev) => {
      if (prev.includes(slot)) return prev.filter((s) => s !== slot);
      if (maxSlots === 1) return [slot];
      if (prev.length >= maxSlots) return prev;
      return [...prev, slot];
    });
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{title}</h3>
        {loading ? (
          <p>Loading available slots…</p>
        ) : slots.length === 0 ? (
          <p>No available slots in the next 14 days.</p>
        ) : (
          <div className="booking-slot-grid">
            {slots.map((slot) => (
              <button
                key={slot}
                type="button"
                className={`booking-slot ${selected.includes(slot) ? "active" : ""}`}
                aria-pressed={selected.includes(slot)}
                onClick={() => toggle(slot)}
              >
                {fmtSlot(slot)}
              </button>
            ))}
          </div>
        )}

        {maxSlots > 1 && (
          <div className="form-group">
            <label htmlFor="slot-picker-note">Note (optional)</label>
            <input id="slot-picker-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="btn primary"
            disabled={selected.length === 0}
            onClick={() => onConfirm(selected, note)}
          >
            {maxSlots > 1 ? `Propose ${selected.length || ""} slot(s)` : "Confirm"}
          </button>
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default SlotPickerModal;
