import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarX2, TriangleAlert } from "lucide-react";
import { fetchAvailableSlots } from "../../api/booking";
import { fetchGroupSchedule } from "../../api/timetable";
import { useAuth } from "../../context/AuthContext";
import { GROUP_KEY, readSaved } from "../../lib/userStorage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { buildDays, dayKey, formatDay, formatSlot, formatTime, groupSlots, slotClash, slotLength } from "./slots";

const weekdayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
const dayNumFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
const SHOW = 8;

/**
 * Shared slot picker: "Next available", a 14-day strip, then time chips grouped by part of day.
 * - `max` 1: a radio group (booking). `max` > 1: up to `max` checkboxes (professor proposing new times).
 * - `selected`: array of ISO strings; `onChange(array)`.
 * - `onQuickBook(iso)`: when given, shows the "Next available" card with a Book button.
 * - `groupCode`: timetable group used for clash markers (defaults to the user's saved group).
 * - `blackouts`: optional [{date, reason}] (only professors and admins can read them).
 */
export function SlotPicker({ professorId, max = 1, selected, onChange, onQuickBook, groupCode, blackouts }) {
  const [state, setState] = useState({ status: "loading", slots: [], entries: [] });
  const [day, setDay] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [announce, setAnnounce] = useState("");
  const [focusIdx, setFocusIdx] = useState(null);
  const [now] = useState(() => Date.now());
  const chipRefs = useRef([]);
  const { user } = useAuth();
  const group = groupCode ?? readSaved(user, GROUP_KEY);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchAvailableSlots(professorId),
      group ? fetchGroupSchedule(group).then((s) => s?.entries || []).catch(() => []) : Promise.resolve([]),
    ])
      .then(([slots, entries]) => !cancelled && setState({ status: "done", slots, entries }))
      .catch((err) => !cancelled && setState({ status: "error", slots: [], entries: [], error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [professorId, group]);

  const days = useMemo(() => buildDays(state.slots, now, blackouts), [state.slots, now, blackouts]);
  const length = useMemo(() => slotLength(state.slots), [state.slots]);

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <span className="sr-only" role="status">Loading open times…</span>
        {onQuickBook && <Skeleton className="h-20 rounded-card" />}
        <div className="flex gap-2 overflow-hidden">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20 w-[4.75rem] shrink-0 rounded-field" />)}</div>
        <Skeleton className="h-28 rounded-card" />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-field border border-danger/35 bg-danger/8 px-4 py-3 text-small font-medium text-ink-900">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
        <span>Couldn’t load open times. {state.error} Refresh the page to try again.</span>
      </p>
    );
  }
  if (state.slots.length === 0) {
    return (
      <EmptyState icon={CalendarX2} title="No open slots" className="py-8">
        No open slots in the next 14 days; try emailing the professor instead.
      </EmptyState>
    );
  }

  const activeDay = day ?? (selected[0] ? dayKey(selected[0]) : days.find((d) => !d.disabled)?.key);
  const groups = groupSlots(state.slots.filter((s) => dayKey(s) === activeDay));
  const flat = groups.flatMap((g) => (expanded[g.label] ? g.slots : g.slots.slice(0, SHOW)));
  const isSelected = (s) => selected.includes(s);
  const tabStop = focusIdx !== null && focusIdx < flat.length ? focusIdx : Math.max(0, flat.findIndex(isSelected));
  const first = state.slots[0];

  function pick(s) {
    if (max === 1) {
      onChange([s]);
      setAnnounce(`Selected ${formatSlot(s)}`);
    } else if (isSelected(s)) {
      onChange(selected.filter((x) => x !== s));
      setAnnounce(`Removed ${formatSlot(s)}. ${selected.length - 1} of ${max} chosen.`);
    } else if (selected.length < max) {
      onChange([...selected, s]);
      setAnnounce(`Added ${formatSlot(s)}. ${selected.length + 1} of ${max} chosen.`);
    } else {
      setAnnounce(`You can choose up to ${max} times. Remove one first.`);
    }
  }
  function onKeyDown(e, index) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const target = e.key === "Home" ? 0 : e.key === "End" ? flat.length - 1 : step ? (index + step + flat.length) % flat.length : null;
    if (target === null) return;
    e.preventDefault();
    // Arrows only move focus: picking a slot opens the summary, so selection waits for Enter/Space.
    setFocusIdx(target);
    chipRefs.current[target]?.focus();
  }
  function chooseDay(d) {
    if (d.disabled) return;
    setDay(d.key);
    setFocusIdx(null);
    setAnnounce(`${formatDay(d.date)}: ${d.count} open ${d.count === 1 ? "time" : "times"}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      {onQuickBook && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-wine-900 p-4 text-cream-50">
          <div>
            <p className="text-small text-champagne-200">Next available</p>
            <p className="font-display text-[20px] leading-tight font-semibold tabular-nums">{formatSlot(first)}</p>
          </div>
          <Button size="sm" className="bg-cream-50 text-wine-900 hover:bg-white focus-ring-dark" onClick={() => onQuickBook(first)}>
            Book this slot
          </Button>
        </div>
      )}

      <div>
        <p className="mb-2 text-small font-semibold text-ink-900" id={`days-${professorId}`}>Choose a day</p>
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pt-1 pb-2" role="group" aria-labelledby={`days-${professorId}`}>
          {days.map((d) => {
            const active = d.key === activeDay;
            const chip = (
              <button
                key={d.key}
                type="button"
                aria-disabled={d.disabled || undefined}
                aria-pressed={active}
                aria-label={`${weekdayFmt.format(d.date)} ${dayNumFmt.format(d.date)}, ${d.disabled ? `None: ${d.reason}` : `${d.count} open`}`}
                onClick={() => chooseDay(d)}
                className={cn(
                  "focus-ring flex min-h-11 w-[4.75rem] shrink-0 snap-start flex-col items-center gap-0.5 rounded-field border px-2 py-2 text-center transition-colors",
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white text-ink-900 hover:border-primary",
                  d.disabled && "cursor-not-allowed border-dashed bg-cream-50 text-ink-600 hover:border-border"
                )}
              >
                <span className="text-caption font-semibold">{weekdayFmt.format(d.date)}</span><span className="sr-only"> </span>
                <span className="text-small font-semibold tabular-nums">{dayNumFmt.format(d.date)}</span><span className="sr-only">, </span>
                <span className={cn("text-caption tabular-nums", active ? "text-cream-50" : "text-ink-600")}>
                  {d.disabled ? "None" : `${d.count} open`}
                </span>
              </button>
            );
            return d.disabled ? (
              <Tooltip key={d.key}>
                <TooltipTrigger asChild>{chip}</TooltipTrigger>
                <TooltipContent>{d.reason}</TooltipContent>
              </Tooltip>
            ) : (
              chip
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-small font-semibold text-ink-900" id={`times-${professorId}`}>
            {max > 1 ? `Pick up to ${max} times (${selected.length} chosen)` : "Pick a time"}
          </p>
          <p className="text-caption text-ink-600">
            {length ? `${length}-minute slots, ` : ""}times in IST
          </p>
        </div>
        <div role={max === 1 ? "radiogroup" : "group"} aria-labelledby={`times-${professorId}`} className="flex flex-col gap-4">
          {groups.map((g) => {
            const visible = expanded[g.label] ? g.slots : g.slots.slice(0, SHOW);
            return (
              <div key={g.label}>
                <p className="mb-2 text-caption font-semibold text-burgundy-700" aria-hidden="true">{g.label}</p>
                <div className="flex flex-wrap gap-2">
                  {visible.map((s) => {
                    const index = flat.indexOf(s);
                    const clash = slotClash(s, state.entries, length || 15);
                    const on = isSelected(s);
                    const chip = (
                      <button
                        key={s}
                        ref={(el) => (chipRefs.current[index] = el)}
                        type="button"
                        role={max === 1 ? "radio" : "checkbox"}
                        aria-checked={on}
                        aria-label={`${g.label}, ${formatTime(s)}${clash ? `, clashes with ${clash} in your timetable` : ""}`}
                        tabIndex={max === 1 ? (index === tabStop ? 0 : -1) : 0}
                        onKeyDown={(e) => onKeyDown(e, index)}
                        onClick={() => pick(s)}
                        className={cn(
                          "focus-ring inline-flex min-h-11 min-w-[6.5rem] items-center justify-center gap-1.5 rounded-pill border px-4 text-small font-semibold tabular-nums transition-colors",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white text-ink-900 hover:border-primary hover:bg-tint",
                          clash && !on && "border-warning/60"
                        )}
                      >
                        {formatTime(s)}
                        {clash && <TriangleAlert aria-hidden="true" className={cn("size-4", on ? "text-champagne-200" : "text-warning")} />}
                      </button>
                    );
                    return clash ? (
                      <Tooltip key={s}>
                        <TooltipTrigger asChild>{chip}</TooltipTrigger>
                        <TooltipContent>Clashes with {clash} in your timetable</TooltipContent>
                      </Tooltip>
                    ) : (
                      chip
                    );
                  })}
                </div>
                {g.slots.length > SHOW && (
                  <Button variant="link" size="sm" className="px-0 text-small" aria-expanded={!!expanded[g.label]} onClick={() => setExpanded({ ...expanded, [g.label]: !expanded[g.label] })}>
                    {expanded[g.label] ? `Show fewer ${g.label.toLowerCase()} times` : `Show ${g.slots.length - SHOW} more ${g.label.toLowerCase()} times`}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
