import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, X } from "lucide-react";
import { Popover } from "radix-ui";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { fmtTime } from "@/utils/timetable";
import { findLocation } from "@/utils/rooms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { InlineAlert } from "@/components/patterns";
import { useAuth } from "@/context/AuthContext";
import { GUEST_READ_ONLY } from "@/lib/guest";

const KIND_STYLE = {
  lecture: "border border-blush-200 bg-blush-100",
  practical: "border border-ink-600/15 bg-practical",
  tutorial: "border border-blush-200 bg-white",
};

const cardBase =
  "focus-ring flex w-full min-w-0 flex-col items-start gap-1 overflow-hidden [&>*]:shrink-0 rounded-chip p-2 text-left transition-shadow duration-150 hover:shadow-2";

const timeRange = (entry) => `${fmtTime(entry.start_time)} – ${fmtTime(entry.end_time)}`;

function RoomPill({ rooms }) {
  if (!rooms.length) return null;
  return (
    <span className="inline-flex h-5 max-w-full items-center gap-1 rounded-pill bg-wine-900 px-2 text-caption font-semibold text-cream-50 tabular-nums">
      <MapPin aria-hidden="true" className="size-3 shrink-0" />
      <span className="sr-only">Room </span>
      <span className="truncate">{rooms.join(", ")}</span>
    </span>
  );
}

const linkClass = "focus-ring inline-flex min-h-11 items-center rounded-chip font-semibold text-primary underline decoration-1 underline-offset-4 hover:decoration-2";

/** A class in the grid or day list: a button that opens its details in a popover. */
function DetailsCard({ entry, dayName, locations, className }) {
  const titleId = useId();
  const label = entry.course_name || entry.course_code;
  return (
    <Popover.Root>
      <Popover.Trigger className={cn(cardBase, KIND_STYLE[entry.kind] || KIND_STYLE.tutorial, className)}>
        <span className="sr-only">{dayName}, </span>
        <span className="flex w-full flex-wrap items-center justify-between gap-1">
          <Badge variant={entry.kind} />
          <RoomPill rooms={entry.rooms} />
        </span>
        <span className="line-clamp-2 text-small font-semibold break-words text-ink-900">{label}</span>
        <span data-time className="text-caption text-ink-600 tabular-nums">
          {timeRange(entry)}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-labelledby={titleId}
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className="ui z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-4 rounded-field border border-border bg-white p-5 shadow-2 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 print:hidden"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <Badge variant={entry.kind} />
              <p id={titleId} className="font-display text-lead font-semibold break-words text-wine-900">
                {label}
              </p>
            </div>
            <Popover.Close className="focus-ring -mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink-600 hover:bg-tint hover:text-ink-900">
              <X aria-hidden="true" className="size-5" />
              <span className="sr-only">Close details</span>
            </Popover.Close>
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1 text-small">
            <dt className="text-ink-600">Code</dt>
            <dd className="font-semibold text-ink-900 tabular-nums">{entry.course_code}</dd>
            <dt className="text-ink-600">When</dt>
            <dd className="text-ink-900 tabular-nums">
              {dayName}, {timeRange(entry)}
            </dd>
            {entry.rooms.length > 0 && (
              <>
                <dt className="text-ink-600">{entry.rooms.length > 1 ? "Rooms" : "Room"}</dt>
                <dd className="flex flex-wrap gap-x-3">
                  {entry.rooms.map((room) => {
                    const location = findLocation(locations, room);
                    return location ? (
                      <Link key={room} to={`/map?code=${location.code}`} className={linkClass}>
                        {room}
                      </Link>
                    ) : (
                      <span key={room} className="text-ink-900 tabular-nums">
                        {room}
                      </span>
                    );
                  })}
                </dd>
              </>
            )}
            {entry.faculty.length > 0 && (
              <>
                <dt className="text-ink-600">Faculty</dt>
                <dd className="flex flex-wrap gap-x-3">
                  {entry.faculty.map((name) => (
                    <Link key={name} to={`/faculty?search=${encodeURIComponent(name)}`} className={linkClass}>
                      {name}
                    </Link>
                  ))}
                </dd>
              </>
            )}
          </dl>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Un-chosen elective: opens the picker; the choice is saved through `onSave(slotId, courseCode)`. */
function ElectiveCard({ entry, dayName, onSave, className }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const { isGuest } = useAuth();

  async function handlePick(option) {
    if (isGuest) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(entry.elective_slot_id, option.course_code);
      setOpen(false);
      toast.success(`${option.course_name || option.course_code} added to your timetable`);
    } catch (err) {
      setError(err.message || "Couldn't save your choice. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && setOpen(next)}>
      <DialogTrigger className={cn(cardBase, "border-2 border-dashed border-primary bg-white", className)}>
        <span className="sr-only">{dayName}, </span>
        <Badge variant="elective" />
        <span className="text-small font-semibold text-primary">Choose elective</span>
        <span className="text-caption text-ink-600 tabular-nums">
          {entry.electiveOptions.length} choices · {timeRange(entry)}
        </span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Choose your elective</DialogTitle>
          <DialogDescription className="tabular-nums">
            {dayName}, {timeRange(entry)}
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3">
          {entry.electiveOptions.map((option) => (
            <li key={option.course_code}>
              <button
                type="button"
                disabled={saving || isGuest}
                onClick={() => handlePick(option)}
                className="focus-ring flex min-h-11 w-full flex-col items-start gap-1 rounded-field border border-border bg-white px-4 py-3 text-left transition-colors hover:border-primary hover:bg-tint disabled:opacity-45"
              >
                <span className="font-semibold text-ink-900">{option.course_name || option.course_code}</span>
                <span className="flex flex-wrap items-center gap-2 text-small text-ink-600 tabular-nums">
                  {option.course_code}
                  <RoomPill rooms={option.rooms} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        {isGuest && <InlineAlert tone="info">{GUEST_READ_ONLY}</InlineAlert>}
        {error && <InlineAlert>{error}</InlineAlert>}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={saving}>
              Cancel
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SessionCard({ entry, onSaveElective, ...props }) {
  return entry.isElectivePlaceholder ? <ElectiveCard entry={entry} onSave={onSaveElective} {...props} /> : <DetailsCard entry={entry} {...props} />;
}
