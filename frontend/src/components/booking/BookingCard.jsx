import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarCheck2, Mail, MapPin, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { bookAppointment, checkBookable, checkTimetableClash } from "../../api/booking";
import { useAuth } from "../../context/AuthContext";
import { bookingAction } from "../../lib/guest";
import { GuestLocked } from "../GuestMode";
import { GROUP_KEY, readSaved } from "../../lib/userStorage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { SlotPicker } from "./SlotPicker";
import { formatSlot } from "./slots";

const PURPOSE_MAX = 280;
const DESKTOP = "(min-width: 1024px)";

function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP).matches
  );
}

const withTitle = (name) => (/^(dr|prof)\b/i.test(name) ? name : `Dr. ${name}`);

/** The summary step: who, when, purpose, what happens next, Confirm. */
function Summary({ professor, slot, onBack, onBooked }) {
  const [purpose, setPurpose] = useState("");
  const [clash, setClash] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const { user } = useAuth();
  const group = readSaved(user, GROUP_KEY);
  const canBook = bookingAction(user) === "book";

  useEffect(() => {
    if (!group) return;
    let cancelled = false;
    checkTimetableClash(professor.id, slot, group)
      .then((res) => !cancelled && setClash(res.clash))
      .catch(() => !cancelled && setClash(false));
    return () => {
      cancelled = true;
    };
  }, [professor.id, slot, group]);

  async function submit(event) {
    event.preventDefault();
    if (!canBook) return; // guests never send a booking request
    if (!purpose.trim()) return setError("Add a short purpose so the professor can prepare.");
    setSubmitting(true);
    setError(null);
    try {
      onBooked(await bookAppointment({ professorId: professor.id, startAt: slot, purpose, groupCode: group }));
    } catch (err) {
      setError(err.message || "Couldn’t send the request. Try another time.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <dl className="grid gap-3 rounded-field bg-tint p-4">
        <div>
          <dt className="text-caption font-semibold text-ink-600">With</dt>
          <dd className="font-semibold text-ink-900">{withTitle(professor.name)}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-ink-600">When (IST)</dt>
          <dd className="font-semibold text-ink-900 tabular-nums">{formatSlot(slot)}</dd>
        </div>
      </dl>
      {clash && (
        <p role="status" className="flex items-start gap-2 rounded-field border border-warning/50 bg-warning/12 px-4 py-3 text-small text-ink-900">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          This clashes with a class in your saved timetable. You can still book it.
        </p>
      )}
      <Field
        label="Purpose"
        error={error && !purpose.trim() ? error : undefined}
        labelAside={<span className="text-caption text-ink-600 tabular-nums" aria-live="polite">{purpose.length}/{PURPOSE_MAX}</span>}
        hint="One or two lines, e.g. “Discuss my capstone proposal”."
      >
        <Textarea required maxLength={PURPOSE_MAX} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      </Field>
      <p className="text-small text-ink-600">
        {withTitle(professor.name)} replies within 72 hours; you can withdraw any time from My appointments.
      </p>
      {error && purpose.trim() && (
        <p role="alert" className="flex items-start gap-2 rounded-field border border-danger/35 bg-danger/8 px-4 py-3 text-small font-medium text-ink-900">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-3">
        {canBook ? (
          <Button type="submit" loading={submitting} className="flex-1">
            <CalendarCheck2 aria-hidden="true" />
            Confirm request
          </Button>
        ) : (
          <GuestLocked label="Sign in to book" className="flex-1" />
        )}
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          Change time
        </Button>
      </div>
    </form>
  );
}

/** For professors without online booking: how to reach them instead. */
function NotBookable({ professor }) {
  return (
    <Card as="section" aria-labelledby="not-bookable-title">
      <CardHeader>
        <CardTitle id="not-bookable-title">Not bookable online</CardTitle>
        <CardDescription>{withTitle(professor.name)} hasn’t set up online booking yet. Reach out directly instead.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {professor.official_email && (
          <Button asChild variant="secondary" className="justify-start">
            <a href={`mailto:${professor.official_email}`}>
              <Mail aria-hidden="true" />
              {professor.official_email}
            </a>
          </Button>
        )}
        {professor.cabin && (
          <p className="flex items-center gap-2 text-body text-ink-900">
            <MapPin aria-hidden="true" className="size-4 text-primary" />
            Cabin {professor.cabin}
          </p>
        )}
        {!professor.official_email && !professor.cabin && <p className="text-body text-ink-600">No contact details are listed.</p>}
      </CardContent>
    </Card>
  );
}

/**
 * Booking for one professor: slot picker, then a summary step.
 * Desktop: one sticky card (the summary replaces the picker). Mobile: the summary opens in a bottom sheet.
 * `professor`: { id, name, official_email, cabin }.
 */
export function BookingCard({ professor }) {
  const [bookable, setBookable] = useState(null);
  const [selected, setSelected] = useState([]);
  const [step, setStep] = useState("pick");
  const [round, setRound] = useState(0);
  const desktop = useIsDesktop();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    checkBookable(professor.id)
      .then((res) => !cancelled && setBookable(res.bookable))
      .catch(() => !cancelled && setBookable(true)); // unknown: let the slot picker load, or show its own error
    return () => {
      cancelled = true;
    };
  }, [professor.id]);

  if (bookable === null) return <Skeleton className="h-96 rounded-card" aria-label="Loading booking" />;
  if (!bookable) return <NotBookable professor={professor} />;

  const slot = selected[0];
  const choose = (next) => {
    setSelected(next);
    if (next.length) setStep("confirm");
  };
  const reset = () => setStep("pick");
  function booked(appointment) {
    const confirmed = appointment.status === "confirmed"; // the professor auto-confirms
    toast.success(confirmed ? "Appointment confirmed" : "Request sent", {
      description: confirmed ? `${formatSlot(slot)}.` : `${formatSlot(slot)}. You’ll be notified when ${withTitle(professor.name)} replies.`,
      action: { label: "My appointments", onClick: () => navigate("/appointments") },
    });
    setSelected([]);
    setStep("pick");
    setRound((r) => r + 1); // remount the picker so the booked slot disappears
  }

  const summary = <Summary professor={professor} slot={slot} onBack={reset} onBooked={booked} />;

  return (
    <Card as="section" aria-labelledby="booking-title" className="lg:sticky lg:top-24">
      <CardHeader>
        <CardTitle id="booking-title">{desktop && step === "confirm" ? "Confirm your request" : "Book a meeting"}</CardTitle>
        <CardDescription>
          {desktop && step === "confirm" ? "Check the details, then send." : "Pick an open time. Requests are free and you can withdraw any time."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {desktop && step === "confirm" && slot ? (
          summary
        ) : (
          <SlotPicker key={round} professorId={professor.id} selected={selected} onChange={choose} onQuickBook={(s) => choose([s])} />
        )}
      </CardContent>
      {!desktop && (
        <Sheet open={step === "confirm" && !!slot} onOpenChange={(open) => !open && reset()}>
          <SheetContent side="bottom" className="max-h-[92dvh]">
            <SheetHeader>
              <SheetTitle>Confirm your request</SheetTitle>
              <SheetDescription>Check the details, then send.</SheetDescription>
            </SheetHeader>
            {slot && <div className="px-5 pb-6">{summary}</div>}
          </SheetContent>
        </Sheet>
      )}
    </Card>
  );
}
