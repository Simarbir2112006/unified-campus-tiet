import { useEffect, useId, useState } from "react";
import { CalendarOff, Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createAvailabilityWindow,
  createBlackout,
  deleteAvailabilityWindow,
  deleteBlackout,
  fetchAvailabilityWindows,
  fetchBlackouts,
  setAutoConfirm,
} from "../api/booking";
import { InlineAlert } from "@/components/patterns";
import { ConfirmDialog } from "@/components/appointments/AppointmentDialogs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** "14:30:00" -> "2:30 PM". */
function clock(t) {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
const windowLabel = (w) => `${WEEKDAYS[w.weekday]}, ${clock(w.start_time)} to ${clock(w.end_time)}`;
const blackoutLabel = (b) => dateFmt.format(new Date(`${b.date}T12:00:00+05:30`));

function ListSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only" role="status">Loading…</span>
      <Skeleton className="h-16 rounded-field" />
      <Skeleton className="h-16 rounded-field" />
    </div>
  );
}

/** One row in a windows/blackouts list: text on the left, a Remove icon button (confirmed in a dialog) on the right. */
function Row({ title, meta, removeLabel, confirm }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-field border border-border bg-white py-2 pr-2 pl-4">
      <div className="flex min-w-0 flex-col">
        <span className="font-semibold break-words text-ink-900 tabular-nums">{title}</span>
        {meta && <span className="text-small break-words text-ink-600 tabular-nums">{meta}</span>}
      </div>
      <ConfirmDialog
        {...confirm}
        destructive
        cancelLabel="Keep it"
        trigger={
          <Button variant="ghost" size="icon" aria-label={removeLabel}>
            <Trash2 aria-hidden="true" />
          </Button>
        }
      />
    </li>
  );
}

function AvailabilityManager({ professorId, initialAutoConfirm = false, onBlackoutsChange }) {
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  // Mirrors the server value; null/undefined means it was never set, which is off.
  const [autoConfirm, setAutoConfirmState] = useState(Boolean(initialAutoConfirm));
  const [savingAutoConfirm, setSavingAutoConfirm] = useState(false);
  const [error, setError] = useState(null);
  const [weekday, setWeekday] = useState(0);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [slotMinutes, setSlotMinutes] = useState(15);
  const [maxPerDay, setMaxPerDay] = useState(4);
  const [adding, setAdding] = useState(false);

  const [blackouts, setBlackouts] = useState([]);
  const [blackoutDate, setBlackoutDate] = useState("");
  const [blackoutReason, setBlackoutReason] = useState("");
  const [addingBlackout, setAddingBlackout] = useState(false);

  const autoId = useId();

  function load() {
    Promise.all([
      fetchAvailabilityWindows(professorId).then(setWindows),
      fetchBlackouts(professorId).then((b) => {
        setBlackouts(b);
        onBlackoutsChange?.(b);
      }),
    ])
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [professorId]);

  async function handleToggleAutoConfirm(enabled) {
    setSavingAutoConfirm(true);
    setError(null);
    try {
      const res = await setAutoConfirm(professorId, enabled);
      setAutoConfirmState(res.auto_confirm_bookings);
      toast.success(res.auto_confirm_bookings ? "Auto-confirm is on" : "Auto-confirm is off");
    } catch (err) {
      setError(err.message || "Could not change the auto-confirm setting.");
    } finally {
      setSavingAutoConfirm(false);
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    setError(null);
    setAdding(true);
    try {
      await createAvailabilityWindow(professorId, {
        weekday: Number(weekday),
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        slot_minutes: Number(slotMinutes),
        max_per_day: Number(maxPerDay),
      });
      toast.success("Window added");
      load();
    } catch (err) {
      setError(err.message || "Could not add this window.");
    } finally {
      setAdding(false);
    }
  }

  async function handleAddBlackout(event) {
    event.preventDefault();
    setError(null);
    setAddingBlackout(true);
    try {
      await createBlackout(professorId, { date: blackoutDate, reason: blackoutReason || null });
      setBlackoutDate("");
      setBlackoutReason("");
      toast.success("Blackout date added");
      load();
    } catch (err) {
      setError(err.message || "Could not add this blackout date.");
    } finally {
      setAddingBlackout(false);
    }
  }

  // Throws so the confirm dialog stays open and shows the error.
  async function handleDelete(id) {
    try {
      await deleteAvailabilityWindow(professorId, id);
    } catch (err) {
      throw new Error(err.message || "Could not delete this window.", { cause: err });
    }
    load();
  }

  async function handleDeleteBlackout(id) {
    try {
      await deleteBlackout(professorId, id);
    } catch (err) {
      throw new Error(err.message || "Could not remove this blackout date.", { cause: err });
    }
    load();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id="availability-title" className="font-display text-h3 font-semibold text-wine-900">Your availability</h2>
        <p className="text-body text-ink-600">Students can book open slots inside these weekly hours, except on blackout dates.</p>
      </div>
      {error && <InlineAlert>{error}</InlineAlert>}

      <Card as="section" aria-labelledby="av-auto-title">
        <CardHeader>
          <CardTitle id="av-auto-title">Booking requests</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <Label htmlFor={autoId}>Auto-confirm bookings</Label>
              <p id={`${autoId}-hint`} className="text-small text-ink-600">
                {autoConfirm
                  ? "On: requests for a free slot are confirmed immediately. Slot limits and your max per day still apply."
                  : "Off: every request waits for you to confirm, decline or propose another time."}
              </p>
            </div>
            <Switch
              id={autoId}
              aria-describedby={`${autoId}-hint`}
              checked={autoConfirm}
              disabled={savingAutoConfirm}
              onCheckedChange={handleToggleAutoConfirm}
              className="mt-1"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <Card as="section" aria-labelledby="av-windows-title">
          <CardHeader>
            <CardTitle id="av-windows-title">Weekly hours</CardTitle>
            <CardDescription className="tabular-nums">
              {loading ? "Loading…" : `${windows.length} window${windows.length === 1 ? "" : "s"}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {loading ? (
              <ListSkeleton />
            ) : windows.length === 0 ? (
              <p className="flex items-center gap-2 rounded-field bg-tint px-4 py-3 text-body text-ink-900">
                <Clock aria-hidden="true" className="size-4 shrink-0 text-primary" />
                No weekly hours yet. Add a window below so students can book you.
              </p>
            ) : (
              <ul aria-label="Weekly hours" className="flex flex-col gap-3">
                {windows.map((w) => (
                  <Row
                    key={w.id}
                    title={
                      <>
                        {WEEKDAYS[w.weekday]}, <span className="whitespace-nowrap">{clock(w.start_time)} to {clock(w.end_time)}</span>
                      </>
                    }
                    meta={`${w.slot_minutes}-minute slots${w.max_per_day ? `, up to ${w.max_per_day} a day` : ""}`}
                    removeLabel={`Remove ${windowLabel(w)}`}
                    confirm={{
                      title: "Remove this window?",
                      description: `${windowLabel(w)} will no longer be open for new bookings.`,
                      submitLabel: "Remove window",
                      done: "Window removed",
                      onConfirm: () => handleDelete(w.id),
                    }}
                  />
                ))}
              </ul>
            )}

            <form onSubmit={handleAdd} className="flex flex-col gap-4 border-t border-border pt-6" aria-labelledby="av-add-title">
              <h4 id="av-add-title" className="text-body font-semibold text-ink-900">Add a window</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Day">
                  <Select value={String(weekday)} onValueChange={setWeekday}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WEEKDAYS.map((label, idx) => (
                        <SelectItem key={label} value={String(idx)}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Slot length (minutes)">
                  <Input type="number" inputMode="numeric" min="5" max="120" value={slotMinutes} onChange={(e) => setSlotMinutes(e.target.value)} required />
                </Field>
                <Field label="Start time">
                  <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
                </Field>
                <Field label="End time">
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
                </Field>
                <Field label="Max bookings per day">
                  <Input type="number" inputMode="numeric" min="1" max="50" value={maxPerDay} onChange={(e) => setMaxPerDay(e.target.value)} required />
                </Field>
              </div>
              <Button type="submit" loading={adding} className="self-start">
                <Plus aria-hidden="true" />
                Add window
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="flex min-w-0 flex-col gap-6">
          <Card as="section" aria-labelledby="av-blackouts-title">
            <CardHeader>
              <CardTitle id="av-blackouts-title">Blackout dates</CardTitle>
              <CardDescription>Days you’re away. No one can book you on these dates.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              {loading ? (
                <ListSkeleton />
              ) : blackouts.length === 0 ? (
                <p className="flex items-center gap-2 rounded-field bg-tint px-4 py-3 text-body text-ink-900">
                  <CalendarOff aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  No blackout dates set.
                </p>
              ) : (
                <ul aria-label="Blackout dates" className="flex flex-col gap-3">
                  {blackouts.map((b) => (
                    <Row
                      key={b.id}
                      title={blackoutLabel(b)}
                      meta={b.reason}
                      removeLabel={`Remove blackout date ${blackoutLabel(b)}`}
                      confirm={{
                        title: "Remove this blackout date?",
                        description: `Students will be able to book you on ${blackoutLabel(b)} again.`,
                        submitLabel: "Remove date",
                        done: "Blackout date removed",
                        onConfirm: () => handleDeleteBlackout(b.id),
                      }}
                    />
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddBlackout} className="flex flex-col gap-4 border-t border-border pt-6" aria-labelledby="bo-add-title">
                <h4 id="bo-add-title" className="text-body font-semibold text-ink-900">Add a blackout date</h4>
                <Field label="Date">
                  <Input type="date" value={blackoutDate} onChange={(e) => setBlackoutDate(e.target.value)} required />
                </Field>
                <Field label="Reason (optional)">
                  <Input value={blackoutReason} onChange={(e) => setBlackoutReason(e.target.value)} placeholder="For example, conference travel" />
                </Field>
                <Button type="submit" variant="secondary" loading={addingBlackout} className="self-start">
                  <Plus aria-hidden="true" />
                  Add blackout date
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default AvailabilityManager;
