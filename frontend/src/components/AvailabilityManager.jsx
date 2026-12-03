import { useEffect, useState } from "react";
import {
  createAvailabilityWindow,
  createBlackout,
  deleteAvailabilityWindow,
  deleteBlackout,
  fetchAvailabilityWindows,
  fetchBlackouts,
  setAutoConfirm,
} from "../api/booking";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function AvailabilityManager({ professorId, initialAutoConfirm = false }) {
  const [windows, setWindows] = useState([]);
  const [autoConfirm, setAutoConfirmState] = useState(initialAutoConfirm);
  const [savingAutoConfirm, setSavingAutoConfirm] = useState(false);
  const [error, setError] = useState(null);
  const [weekday, setWeekday] = useState(0);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [slotMinutes, setSlotMinutes] = useState(15);
  const [maxPerDay, setMaxPerDay] = useState(4);

  const [blackouts, setBlackouts] = useState([]);
  const [blackoutDate, setBlackoutDate] = useState("");
  const [blackoutReason, setBlackoutReason] = useState("");

  function load() {
    fetchAvailabilityWindows(professorId).then(setWindows).catch((err) => setError(err.message));
    fetchBlackouts(professorId).then(setBlackouts).catch((err) => setError(err.message));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [professorId]);

  async function handleToggleAutoConfirm(event) {
    const enabled = event.target.checked;
    setSavingAutoConfirm(true);
    setError(null);
    try {
      const res = await setAutoConfirm(professorId, enabled);
      setAutoConfirmState(res.auto_confirm_bookings);
    } catch (err) {
      setError(err.message || "Could not change the auto-confirm setting.");
    } finally {
      setSavingAutoConfirm(false);
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    setError(null);
    try {
      await createAvailabilityWindow(professorId, {
        weekday: Number(weekday),
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        slot_minutes: Number(slotMinutes),
        max_per_day: Number(maxPerDay),
      });
      load();
    } catch (err) {
      setError(err.message || "Could not add this window.");
    }
  }

  async function handleDelete(id) {
    try {
      await deleteAvailabilityWindow(professorId, id);
      load();
    } catch (err) {
      setError(err.message || "Could not delete this window.");
    }
  }

  async function handleAddBlackout(event) {
    event.preventDefault();
    setError(null);
    try {
      await createBlackout(professorId, { date: blackoutDate, reason: blackoutReason || null });
      setBlackoutDate("");
      setBlackoutReason("");
      load();
    } catch (err) {
      setError(err.message || "Could not add this blackout date.");
    }
  }

  async function handleDeleteBlackout(id) {
    try {
      await deleteBlackout(professorId, id);
      load();
    } catch (err) {
      setError(err.message || "Could not remove this blackout date.");
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel-header">
        <h2>Your availability</h2>
        <span>{windows.length} window{windows.length === 1 ? "" : "s"}</span>
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}

      <div className="form-group">
        <label htmlFor="av-auto-confirm" className="checkbox-label">
          <input
            id="av-auto-confirm"
            type="checkbox"
            checked={autoConfirm}
            disabled={savingAutoConfirm}
            onChange={handleToggleAutoConfirm}
          />{" "}
          Auto-confirm bookings
        </label>
        <p className="tt-meta">
          {autoConfirm
            ? "On: requests for a free slot are confirmed immediately. Slot limits and your max per day still apply."
            : "Off: every request waits for you to confirm, decline or propose another time."}
        </p>
      </div>

      <div className="admin-list">
        {windows.map((w) => (
          <div className="admin-list-row" key={w.id}>
            <div>
              <strong>{WEEKDAYS[w.weekday]}</strong>
              <span> — {w.start_time.slice(0, 5)} to {w.end_time.slice(0, 5)}</span>
              <div className="tt-meta">
                {w.slot_minutes} min slots · up to {w.max_per_day}/day
              </div>
            </div>
            <button type="button" className="btn secondary" onClick={() => handleDelete(w.id)}>
              Remove
            </button>
          </div>
        ))}
        {windows.length === 0 && <p>No availability windows set yet.</p>}
      </div>

      <form className="form-card" onSubmit={handleAdd}>
        <h3>Add a window</h3>
        <div className="form-group">
          <label htmlFor="av-weekday">Day</label>
          <select id="av-weekday" value={weekday} onChange={(e) => setWeekday(e.target.value)}>
            {WEEKDAYS.map((label, idx) => (
              <option key={label} value={idx}>{label}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="av-start">Start time</label>
          <input id="av-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
        </div>
        <div className="form-group">
          <label htmlFor="av-end">End time</label>
          <input id="av-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
        </div>
        <div className="form-group">
          <label htmlFor="av-slot">Slot length (minutes)</label>
          <input
            id="av-slot"
            type="number"
            min="5"
            max="120"
            value={slotMinutes}
            onChange={(e) => setSlotMinutes(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="av-max">Max bookings per day</label>
          <input
            id="av-max"
            type="number"
            min="1"
            max="50"
            value={maxPerDay}
            onChange={(e) => setMaxPerDay(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn primary">Add window</button>
      </form>

      <h3>Blackout dates</h3>
      <div className="admin-list">
        {blackouts.map((b) => (
          <div className="admin-list-row" key={b.id}>
            <div>
              <strong>{b.date}</strong>
              {b.reason && <div className="tt-meta">{b.reason}</div>}
            </div>
            <button type="button" className="btn secondary" onClick={() => handleDeleteBlackout(b.id)}>
              Remove
            </button>
          </div>
        ))}
        {blackouts.length === 0 && <p>No blackout dates set.</p>}
      </div>

      <form className="form-card" onSubmit={handleAddBlackout}>
        <h3>Add a blackout date</h3>
        <div className="form-group">
          <label htmlFor="bo-date">Date</label>
          <input
            id="bo-date"
            type="date"
            value={blackoutDate}
            onChange={(e) => setBlackoutDate(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="bo-reason">Reason (optional)</label>
          <input
            id="bo-reason"
            type="text"
            value={blackoutReason}
            onChange={(e) => setBlackoutReason(e.target.value)}
            placeholder="e.g. Conference travel"
          />
        </div>
        <button type="submit" className="btn primary">Add blackout date</button>
      </form>
    </div>
  );
}

export default AvailabilityManager;
