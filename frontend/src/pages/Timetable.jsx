import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  chooseElective,
  fetchElectiveChoices,
  fetchGroupSchedule,
  searchGroups,
} from "../api/timetable";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const STORAGE_KEY = "ucms_timetable_group";

function fmtTime(t) {
  const [h, m] = t.split(":");
  const hour = parseInt(h, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${m} ${period}`;
}

/** Merges consecutive same-course slots (e.g. a 2-hour lab) into one block,
 * and collapses un-chosen elective options into a single placeholder. */
function buildDisplayEntries(entries, choices) {
  const bySlot = new Map();
  const regular = [];

  for (const e of entries) {
    if (e.elective_slot_id) {
      if (!bySlot.has(e.elective_slot_id)) bySlot.set(e.elective_slot_id, []);
      bySlot.get(e.elective_slot_id).push(e);
    } else {
      regular.push(e);
    }
  }

  const resolved = [...regular];
  for (const [slotId, options] of bySlot) {
    const chosenCode = choices[slotId];
    const chosen = options.find((o) => o.course_code === chosenCode);
    if (chosen) {
      resolved.push(chosen);
    } else {
      resolved.push({ ...options[0], isElectivePlaceholder: true, electiveOptions: options });
    }
  }

  resolved.sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));

  // join consecutive identical-course blocks (e.g. a 2-slot lab)
  const joined = [];
  for (const entry of resolved) {
    const prev = joined[joined.length - 1];
    if (
      prev &&
      prev.weekday === entry.weekday &&
      prev.end_time === entry.start_time &&
      prev.course_code === entry.course_code &&
      prev.kind === entry.kind &&
      !prev.isElectivePlaceholder &&
      !entry.isElectivePlaceholder
    ) {
      prev.end_time = entry.end_time;
    } else {
      joined.push({ ...entry });
    }
  }
  return joined;
}

function EntryCard({ entry, onChooseElective }) {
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
      {entry.rooms.length > 0 && (
        <span className="tt-room-pill" title={entry.rooms.join(", ")}>
          {entry.rooms.join(", ")}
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

  const [groupInput, setGroupInput] = useState(groupParam || localStorage.getItem(STORAGE_KEY) || "");
  const [suggestions, setSuggestions] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [choices, setChoices] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeDay, setActiveDay] = useState(() => Math.min(new Date().getDay() === 0 ? 0 : new Date().getDay() - 1, 4));
  const [electiveModal, setElectiveModal] = useState(null);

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

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!groupInput.trim()) {
        setSuggestions([]);
        return;
      }
      searchGroups(groupInput.trim()).then(setSuggestions).catch(() => {});
    }, 250);
    return () => clearTimeout(timeout);
  }, [groupInput]);

  function goToGroup(code) {
    setSuggestions([]);
    navigate(`/schedule/${encodeURIComponent(code)}`);
  }

  async function handleSaveElective(slotId, courseCode) {
    await chooseElective(schedule.group.code, slotId, courseCode);
    setChoices((prev) => ({ ...prev, [slotId]: courseCode }));
  }

  const displayEntries = useMemo(
    () => (schedule ? buildDisplayEntries(schedule.entries, choices) : []),
    [schedule, choices]
  );

  const timeSlots = useMemo(() => {
    const starts = new Set(schedule ? schedule.entries.map((e) => e.start_time) : []);
    return Array.from(starts).sort();
  }, [schedule]);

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
          <div className="tt-group-search">
            <input
              type="text"
              placeholder="Enter group, e.g. 3X14"
              value={groupInput}
              onChange={(e) => setGroupInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && groupInput.trim()) goToGroup(groupInput.trim());
              }}
            />
            <button
              type="button"
              className="btn primary"
              onClick={() => groupInput.trim() && goToGroup(groupInput.trim())}
            >
              View
            </button>
            {suggestions.length > 0 && (
              <div className="tt-suggestions">
                {suggestions.map((s) => (
                  <button key={s.code} type="button" onClick={() => goToGroup(s.code)}>
                    <strong>{s.code}</strong> <span className="tt-meta">{s.branch_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading && <p>Loading schedule…</p>}
          {error && <p className="tt-error">{error}</p>}

          {schedule && !loading && (
            <>
              <div className="tt-header-row">
                <h2>
                  {schedule.group.code}
                  {schedule.group.alt_code && <span className="tt-meta"> ({schedule.group.alt_code})</span>}
                </h2>
                <span className="tt-meta">{schedule.group.branch_name}</span>
              </div>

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
                      />
                    </div>
                  ))
                )}
              </div>

              {/* Desktop grid */}
              <div className="tt-grid">
                <div className="tt-grid-corner" />
                {DAY_NAMES.map((name) => (
                  <div className="tt-grid-day-header" key={name}>
                    {name}
                  </div>
                ))}

                {timeSlots.map((slot) => (
                  <Fragment key={slot}>
                    <div className="tt-grid-time">{fmtTime(slot)}</div>
                    {DAY_NAMES.map((_, dayIndex) => {
                      const entry = entriesByDay[dayIndex].find((e) => e.start_time === slot);
                      return (
                        <div className="tt-grid-cell" key={`${slot}-${dayIndex}`}>
                          {entry && <EntryCard entry={entry} onChooseElective={setElectiveModal} />}
                        </div>
                      );
                    })}
                  </Fragment>
                ))}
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
