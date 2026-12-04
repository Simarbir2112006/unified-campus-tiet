import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchAllLocations } from "../api/campus";
import { chooseElective, fetchElectiveChoices, fetchGroupSchedule } from "../api/timetable";
import GroupCombobox from "../components/GroupCombobox";
import { useAuth } from "../context/AuthContext";
import { APP_NAME } from "../brand";
import { findLocation } from "../utils/rooms";
import { DAY_NAMES, STORAGE_KEY, buildDisplayEntries, fmtTime, gridSlots, slotSpan } from "../utils/timetable";

function generatedLabel(date) {
  return `${APP_NAME} timetable · generated ${date.toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}`;
}

function TimeRange({ entry }) {
  return (
    <span className="tt-time">
      {fmtTime(entry.start_time)} – {fmtTime(entry.end_time)}
    </span>
  );
}

function EntryCard({ entry, onChooseElective, locations = [] }) {
  const label = entry.course_name || entry.course_code;
  const badge = entry.isElectivePlaceholder ? "ELECTIVE" : entry.kind.toUpperCase();

  if (entry.isElectivePlaceholder) {
    return (
      <button
        type="button"
        className="tt-card tt-card-elective"
        onClick={() => onChooseElective(entry)}
      >
        <span className={`tt-badge tt-badge-elective`}>{badge}</span>
        <strong>Choose elective</strong>
        <span className="tt-meta">{entry.electiveOptions.length} choices</span>
        <TimeRange entry={entry} />
      </button>
    );
  }

  return (
    <div className={`tt-card tt-card-${entry.kind}`} tabIndex={0}>
      <span className={`tt-badge tt-badge-${entry.kind}`}>{badge}</span>
      <strong className="tt-course-name" title={label}>
        {label}
      </strong>
      <span className="tt-course-code">{entry.course_code}</span>
      <TimeRange entry={entry} />
      {entry.rooms.length > 0 && (
        <span className="tt-room-pill" title={entry.rooms.join(", ")}>
          {entry.rooms.map((room, i) => {
            const location = findLocation(locations, room);
            return (
              <Fragment key={room}>
                {i > 0 && ", "}
                {location ? <Link to={`/map?code=${location.code}`}>{room}</Link> : room}
              </Fragment>
            );
          })}
        </span>
      )}
      {entry.faculty.length > 0 && <span className="tt-meta">{entry.faculty.join(", ")}</span>}
    </div>
  );
}

function ElectiveModal({ entry, onClose, onSave }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handlePick(option) {
    setSaving(true);
    setError(null);
    try {
      await onSave(entry.elective_slot_id, option.course_code);
      onClose();
    } catch (err) {
      setError(err.message || "Could not save your choice.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tt-modal-backdrop" onClick={onClose}>
      <div className="tt-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Choose your elective</h3>
        <p className="tt-meta">
          {DAY_NAMES[entry.weekday]} · {fmtTime(entry.start_time)}
        </p>
        <div className="tt-elective-options">
          {entry.electiveOptions.map((option) => (
            <button
              key={option.course_code}
              type="button"
              className="tt-elective-option"
              disabled={saving}
              onClick={() => handlePick(option)}
            >
              <strong>{option.course_name || option.course_code}</strong>
              <span className="tt-meta">{option.course_code}</span>
              {option.rooms.length > 0 && <span className="tt-meta">{option.rooms.join(", ")}</span>}
            </button>
          ))}
        </div>
        {error && <p className="tt-error">{error}</p>}
        <button type="button" className="btn secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Timetable() {
  const { group: groupParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [groupInput, setGroupInput] = useState(groupParam || localStorage.getItem(STORAGE_KEY) || "");
  // Pre-selected from the student's batch (derived from their email) when known.
  const [year, setYear] = useState(user?.year_of_study ?? null);
  const [printedAt, setPrintedAt] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const exportRef = useRef(null);
  const [schedule, setSchedule] = useState(null);
  const [choices, setChoices] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeDay, setActiveDay] = useState(() => Math.min(new Date().getDay() === 0 ? 0 : new Date().getDay() - 1, 4));
  const [electiveModal, setElectiveModal] = useState(null);
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    fetchAllLocations().then(setLocations).catch(() => {}); // room links are optional
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!groupParam) return;
      setLoading(true);
      setError(null);
      Promise.all([fetchGroupSchedule(groupParam), fetchElectiveChoices(groupParam).catch(() => ({}))])
        .then(([sched, ch]) => {
          if (!sched) {
            setError(`No published timetable for "${groupParam}".`);
            setSchedule(null);
            return;
          }
          setSchedule(sched);
          setChoices(ch);
          localStorage.setItem(STORAGE_KEY, sched.group.code);
        })
        .catch((err) => setError(err.message || "Could not load this timetable."))
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(timeout);
  }, [groupParam]);

  function goToGroup(code) {
    setGroupInput(code);
    navigate(`/schedule/${encodeURIComponent(code)}`);
  }

  function handlePrint() {
    // Stamp the generation time before the browser snapshots the page for printing.
    flushSync(() => setPrintedAt(new Date()));
    window.print();
  }

  /** PNG of the full week grid at desktop width, also from the mobile view:
   * a clone is laid out off-screen at 1200px, so the page itself never changes. */
  async function handleDownloadPng() {
    setExporting(true);
    setExportError(null);
    const stage = document.createElement("div");
    stage.className = "timetable-page tt-export-stage"; // .timetable-page carries the --tt-* colours
    const clone = exportRef.current.cloneNode(true);
    const now = new Date();
    clone.querySelector(".tt-print-only").textContent = generatedLabel(now);
    stage.appendChild(clone);
    document.body.appendChild(stage);
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(clone, { backgroundColor: "#ffffff", pixelRatio: 2 });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `timetable-${schedule.group.code}-${now.toISOString().slice(0, 10)}.png`;
      link.click();
    } catch {
      setExportError("Could not create the image. Try Save as PDF instead.");
    } finally {
      stage.remove();
      setExporting(false);
    }
  }

  async function handleSaveElective(slotId, courseCode) {
    await chooseElective(schedule.group.code, slotId, courseCode);
    setChoices((prev) => ({ ...prev, [slotId]: courseCode }));
  }

  const displayEntries = useMemo(
    () => (schedule ? buildDisplayEntries(schedule.entries, choices) : []),
    [schedule, choices]
  );

  const timeSlots = useMemo(() => gridSlots(displayEntries), [displayEntries]);

  const entriesByDay = useMemo(() => {
    const map = [[], [], [], [], []];
    for (const entry of displayEntries) {
      if (entry.weekday <= 4) map[entry.weekday].push(entry);
    }
    return map;
  }, [displayEntries]);

  return (
    <main className="timetable-page">
      <section className="page-hero">
        <div className="container">
          <span className="badge">WEEKLY TIMETABLE</span>
          <h1>Find your schedule.</h1>
          <p>Type your group code (e.g. 3X14) to see your week.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <GroupCombobox
            value={groupInput}
            onChange={setGroupInput}
            onSelect={goToGroup}
            year={year}
            onYearChange={setYear}
          />

          {loading && <p>Loading schedule…</p>}
          {error && <p className="tt-error">{error}</p>}

          {schedule && !loading && (
            <>
              <div ref={exportRef}>
                <div className="tt-header-row">
                  <h2>
                    {schedule.group.code}
                    {schedule.group.alt_code && <span className="tt-meta"> ({schedule.group.alt_code})</span>}
                  </h2>
                  <span className="tt-meta">{schedule.group.branch_name}</span>
                  <div className="tt-export-actions">
                    <button type="button" className="btn secondary" onClick={handleDownloadPng} disabled={exporting}>
                      {exporting ? "Preparing image…" : "Download PNG"}
                    </button>
                    <button type="button" className="btn secondary" onClick={handlePrint}>
                      Save as PDF
                    </button>
                  </div>
                </div>
                {exportError && <p className="tt-error" role="alert">{exportError}</p>}
                <p className="tt-print-only tt-meta">{generatedLabel(printedAt || new Date())}</p>

                {/* Mobile day tabs */}
                <div className="tt-day-tabs">
                  {DAY_NAMES.map((name, index) => (
                    <button
                      key={name}
                      type="button"
                      className={`filter-btn ${activeDay === index ? "active" : ""}`}
                      onClick={() => setActiveDay(index)}
                    >
                      {name.slice(0, 3)}
                    </button>
                  ))}
                </div>
                <div className="tt-mobile-day">
                  {entriesByDay[activeDay].length === 0 ? (
                    <p className="tt-meta">No classes.</p>
                  ) : (
                    entriesByDay[activeDay].map((entry, i) => (
                      <div className="tt-mobile-row" key={i}>
                        <span className="tt-mobile-time">{fmtTime(entry.start_time)}</span>
                        <EntryCard
                          entry={entry}
                          onChooseElective={setElectiveModal}
                          locations={locations}
                        />
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop grid: one equal-height row per 50-minute period; a 2-slot lab spans two rows. */}
                <div
                  className="tt-grid"
                  style={{ gridTemplateRows: `auto repeat(${timeSlots.length}, minmax(64px, 1fr))` }}
                >
                  <div className="tt-grid-corner" style={{ gridRow: 1, gridColumn: 1 }} />
                  {DAY_NAMES.map((name, dayIndex) => (
                    <div className="tt-grid-day-header" key={name} style={{ gridRow: 1, gridColumn: dayIndex + 2 }}>
                      {name}
                    </div>
                  ))}

                  {timeSlots.map((slot, slotIndex) => (
                    <div className="tt-grid-time" key={slot} style={{ gridRow: slotIndex + 2, gridColumn: 1 }}>
                      {fmtTime(slot)}
                    </div>
                  ))}

                  {entriesByDay.map((dayEntries, dayIndex) =>
                    dayEntries.map((entry, i) => (
                      <div
                        className="tt-grid-cell"
                        key={`${dayIndex}-${i}`}
                        style={{
                          gridRow: `${timeSlots.indexOf(entry.start_time) + 2} / span ${slotSpan(entry, timeSlots)}`,
                          gridColumn: dayIndex + 2,
                        }}
                      >
                        <EntryCard entry={entry} onChooseElective={setElectiveModal} locations={locations} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {!schedule && !loading && !error && (
            <p className="tt-meta">Enter a group above, or open a shared link like /schedule/3X14.</p>
          )}
        </div>
      </section>

      {electiveModal && (
        <ElectiveModal
          entry={electiveModal}
          onClose={() => setElectiveModal(null)}
          onSave={handleSaveElective}
        />
      )}
    </main>
  );
}

export default Timetable;
