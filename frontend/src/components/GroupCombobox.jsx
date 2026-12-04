import { useEffect, useId, useMemo, useState } from "react";
import { searchGroups } from "../api/timetable";
import { groupHeading, normalizeGroupCode } from "../utils/timetable";

const YEAR_OPTIONS = [1, 2, 3, 4];
const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };

function Highlight({ text, needle }) {
  const at = needle ? text.toUpperCase().indexOf(needle) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}

/** Group search as an ARIA combobox: a year filter, then a scrollable listbox
 * grouped by year and section, with arrow keys, Enter and Escape. */
function GroupCombobox({ value, onChange, onSelect, year, onYearChange }) {
  const id = useId();
  const inputId = `${id}-input`;
  const listboxId = `${id}-listbox`;
  const optionId = (index) => `${id}-option-${index}`;

  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [active, setActive] = useState(-1);

  const needle = normalizeGroupCode(value);
  const wanted = open && Boolean(needle || year);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!wanted) {
        setStatus("idle");
        return;
      }
      setStatus("loading");
      searchGroups(needle, year)
        .then((groups) => {
          setResults(groups);
          setActive(-1);
          setStatus("done");
        })
        .catch(() => setStatus("error"));
    }, 200);
    return () => clearTimeout(timeout);
  }, [needle, year, wanted]);

  // Options in display order (by year/section heading, then code), with their flat index for keyboard focus.
  const sections = useMemo(() => {
    const byHeading = new Map();
    const sorted = [...results].sort(
      (a, b) => groupHeading(a).localeCompare(groupHeading(b)) || a.code.localeCompare(b.code)
    );
    sorted.forEach((group, index) => {
      const heading = groupHeading(group);
      if (!byHeading.has(heading)) byHeading.set(heading, []);
      byHeading.get(heading).push({ group, index });
    });
    return [...byHeading.entries()];
  }, [results]);
  const flat = sections.flatMap(([, items]) => items.map((item) => item.group));

  useEffect(() => {
    if (active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  });

  const showPopup = wanted && status !== "idle";
  const showList = showPopup && flat.length > 0;

  function choose(code) {
    setOpen(false);
    setActive(-1);
    onSelect(code);
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (flat.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current < 0 && step < 0 ? flat.length - 1 : (current + step + flat.length) % flat.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (showList && active >= 0) choose(flat[active].code);
      else if (value.trim()) choose(value.trim());
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className="tt-group-search">
      <label htmlFor={`${id}-year`} className="visually-hidden">
        Year
      </label>
      <select id={`${id}-year`} value={year || ""} onChange={(e) => onYearChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">All years</option>
        {YEAR_OPTIONS.map((y) => (
          <option key={y} value={y}>
            {ORDINAL[y]} year
          </option>
        ))}
      </select>

      <div className="tt-combobox">
        <label htmlFor={inputId} className="visually-hidden">
          Group code
        </label>
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          placeholder="Enter group, e.g. 3X14"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />

        {showPopup && (
          <div className="tt-suggestions">
            {showList ? (
              <div role="listbox" id={listboxId} aria-label="Groups">
                {sections.map(([heading, items], sectionIndex) => (
                  <div role="group" key={heading} aria-labelledby={`${id}-heading-${sectionIndex}`}>
                    <div role="presentation" className="tt-suggestions-heading" id={`${id}-heading-${sectionIndex}`}>
                      {heading}
                    </div>
                    {items.map(({ group, index }) => (
                      <div
                        key={group.code}
                        id={optionId(index)}
                        role="option"
                        aria-selected={index === active}
                        className={index === active ? "active" : undefined}
                        onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                        onClick={() => choose(group.code)}
                      >
                        <strong>
                          <Highlight text={group.code} needle={needle} />
                        </strong>
                        <span className="tt-meta">{group.branch_name}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="tt-suggestions-empty" role="status">
                {status === "loading"
                  ? "Searching…"
                  : status === "error"
                    ? "Could not load groups."
                    : `No groups match "${value.trim()}"${year ? ` in ${ORDINAL[year]} year` : ""}.`}
              </p>
            )}
          </div>
        )}
      </div>

      <button type="button" className="btn primary" onClick={() => value.trim() && choose(value.trim())}>
        View
      </button>
    </div>
  );
}

export default GroupCombobox;
