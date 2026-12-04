import { useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SlotPicker } from "@/components/booking/SlotPicker";
import { ACTIONS } from "./actions";

const NOTE_MAX = 500;

/** Open state + submit state: runs `fn`, closes on success, keeps the dialog open with the error if it fails. */
function useDialog(reset) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  function change(next) {
    if (!next) {
      reset();
      setError(null);
    }
    setOpen(next);
  }
  async function submit(fn) {
    setSubmitting(true);
    setError(null);
    try {
      await fn();
      change(false);
    } catch (err) {
      setError(err.message || "That didn’t work. Try again.");
    } finally {
      setSubmitting(false);
    }
  }
  return { open, change, submitting, error, setError, submit };
}

/**
 * A confirm step opened by `trigger` (a button element, so Radix returns focus to it on close).
 * `noteLabel` adds an optional note; `onConfirm(note)` returns a promise; `done` is the success toast.
 */
export function ConfirmDialog({ trigger, title, description, submitLabel, cancelLabel, destructive, noteLabel, done, onConfirm }) {
  const [note, setNote] = useState("");
  const { open, change, submitting, error, submit } = useDialog(() => setNote(""));
  return (
    <FormDialog
      trigger={trigger}
      open={open}
      onOpenChange={change}
      title={title}
      description={description}
      submitLabel={submitLabel}
      cancelLabel={cancelLabel}
      destructive={destructive}
      submitting={submitting}
      error={error}
      onSubmit={() =>
        submit(async () => {
          await onConfirm(note.trim() || undefined);
          toast.success(done);
        })
      }
    >
      {noteLabel && (
        <Field label={noteLabel} labelAside={<span className="text-caption text-ink-600 tabular-nums">{note.length}/{NOTE_MAX}</span>}>
          <Textarea maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
    </FormDialog>
  );
}

/** One appointment action (an ACTIONS key) behind `trigger`. Calls `onDone()` after it succeeds. */
export function ActionDialog({ action, appointment, slot, trigger, onDone }) {
  const config = ACTIONS[action];
  return (
    <ConfirmDialog
      trigger={trigger}
      title={config.title}
      description={config.description(appointment, slot)}
      submitLabel={config.submitLabel}
      cancelLabel={config.cancelLabel}
      destructive={config.destructive}
      noteLabel={config.noteLabel}
      done={config.done}
      onConfirm={async (note) => {
        await config.run(appointment, note, slot);
        onDone();
      }}
    />
  );
}

/**
 * Pick times with the shared SlotPicker in a FormDialog opened by `trigger`.
 * `max` 3 = propose new times (with a note), 1 = request another day. `onConfirm(slots, note)` returns a promise.
 */
export function SlotDialog({ trigger, professorId, max, groupCode, blackouts, title, description, submitLabel, withNote = false, done, onConfirm }) {
  const [slots, setSlots] = useState([]);
  const [note, setNote] = useState("");
  const { open, change, submitting, error, setError, submit } = useDialog(() => {
    setSlots([]);
    setNote("");
  });

  return (
    <FormDialog
      trigger={trigger}
      open={open}
      onOpenChange={change}
      title={title}
      description={description}
      submitLabel={submitLabel(slots.length)}
      submitting={submitting}
      error={error}
      className="sm:max-w-2xl [&>form]:min-w-0"
      onSubmit={() => {
        if (slots.length === 0) return setError(max > 1 ? "Pick at least one time." : "Pick a time.");
        submit(async () => {
          await onConfirm(slots, note.trim() || undefined);
          toast.success(done);
        });
      }}
    >
      {open && <SlotPicker professorId={professorId} max={max} selected={slots} onChange={setSlots} groupCode={groupCode} blackouts={blackouts} />}
      {withNote && (
        <Field label="Note to the student (optional)" hint="For example, why the original time doesn’t work.">
          <Textarea maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
    </FormDialog>
  );
}
