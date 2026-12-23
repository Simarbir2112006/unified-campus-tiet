import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CalendarClock, Check } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { fetchAppointmentDetail, proposeReschedule, requestOtherDay } from "../api/booking";
import { DetailLayout, ErrorState, InlineAlert, PageHeader, PageShell, StatusBadge, Timeline } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ActionDialog, SlotDialog } from "@/components/appointments/AppointmentDialogs";
import { ACTION_LABELS, formatTime, formatWhen } from "@/components/appointments/appointments";

// Events that describe the appointment itself rather than a person's action.
const PASSIVE = new Set(["auto_declined", "expired", "completed", "marked_no_show", "migrated"]);

function AppointmentThread({ id }) {
  const { user } = useAuth();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    setError(null);
    fetchAppointmentDetail(id)
      .then(setDetail)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [id]);

  const isStudent = detail && user?.id === detail.student_user_id;
  const isFaculty = detail && user?.role === "faculty" && !isStudent;
  const breadcrumb = [isFaculty ? { label: "Requests", to: "/requests" } : { label: "My appointments", to: "/appointments" }, { label: `#${id}` }];

  if (!detail) {
    return (
      <PageShell>
        <PageHeader breadcrumb={breadcrumb} title="Appointment" />
        <div className="page-container">
          {error ? (
            <ErrorState title="Couldn’t load this appointment" onRetry={load}>
              {error}
            </ErrorState>
          ) : (
            loading && (
              <div aria-busy="true" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
                <span className="sr-only" role="status">Loading appointment…</span>
                <Skeleton className="h-80 rounded-card" />
                <Skeleton className="h-64 rounded-card" />
              </div>
            )
          )}
        </div>
      </PageShell>
    );
  }

  const act = (action, label, variant = "secondary") => (
    <ActionDialog action={action} appointment={detail} onDone={load} trigger={<Button variant={variant}>{label}</Button>} />
  );
  const currentRoundProposals = detail.proposals.filter((p) => p.round === detail.round);
  const other = isStudent ? detail.professor_name : detail.student_name;

  const actorName = (e) => {
    if (PASSIVE.has(e.action)) return "This appointment";
    if (e.actor_user_id && e.actor_user_id === user?.id) return "You";
    if (e.actor_role === "student") return detail.student_name || "The student";
    if (e.actor_role === "faculty") return detail.professor_name || "The professor";
    if (e.actor_role === "admin") return "An admin";
    return "This appointment";
  };
  const events = detail.events.map((e, i) => ({
    id: e.id,
    actor: actorName(e),
    title: ACTION_LABELS[e.action] || e.action,
    time: formatWhen(e.created_at),
    dateTime: e.created_at,
    note: e.note,
    current: i === detail.events.length - 1,
  }));

  let actions = null;
  if (isStudent && detail.status === "pending") {
    actions = act("withdraw", "Withdraw request");
  } else if (isStudent && detail.status === "reschedule_proposed") {
    actions = (
      <>
        <SlotDialog
          trigger={<Button variant="secondary">Request a different day</Button>}
          professorId={detail.professor_id}
          max={1}
          title="Request a different day"
          description="Pick one time that suits you. The professor confirms it or suggests another."
          submitLabel={() => "Send request"}
          done="Request sent"
          onConfirm={(slots) => requestOtherDay(detail.id, slots[0]).then(load)}
        />
        {act("withdraw", "Withdraw request", "ghost")}
      </>
    );
  } else if ((isStudent || isFaculty) && detail.status === "confirmed") {
    actions = act("cancel", "Cancel appointment");
  } else if (isFaculty && detail.status === "pending") {
    actions = (
      <>
        {act("confirm", "Accept", "primary")}
        {act("decline", "Decline")}
        <SlotDialog
          trigger={<Button variant="secondary">Propose new time</Button>}
          professorId={detail.professor_id}
          max={3}
          groupCode=""
          withNote
          title="Propose new times"
          description="Pick up to 3 times. The student accepts one or asks for another day."
          submitLabel={(n) => (n ? `Propose ${n} ${n === 1 ? "time" : "times"}` : "Propose times")}
          done="New times sent to the student"
          onConfirm={(slots, note) => proposeReschedule(detail.id, slots, note).then(load)}
        />
      </>
    );
  } else if (isFaculty && detail.status === "completed") {
    actions = act("noShow", "Mark as no-show");
  }

  const showProposals = detail.status === "reschedule_proposed" && currentRoundProposals.length > 0;

  return (
    <PageShell>
      <PageHeader breadcrumb={breadcrumb} title={`Appointment with ${other || "…"}`} description={formatWhen(detail.start_at)} />
      <DetailLayout
        main={
          <>
            {error && <InlineAlert>Couldn’t refresh this appointment: {error}</InlineAlert>}
            <Card as="section" aria-labelledby="appt-summary">
              <CardHeader>
                <CardTitle as="h2" id="appt-summary">Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <dt className="text-caption font-semibold text-ink-600">{isStudent ? "Professor" : "Student"}</dt>
                    <dd className="font-semibold break-words text-ink-900">{other}</dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-caption font-semibold text-ink-600">When (IST)</dt>
                    <dd className="font-semibold text-ink-900 tabular-nums">
                      <time dateTime={detail.start_at}>{formatWhen(detail.start_at)}</time> to <time dateTime={detail.end_at}>{formatTime(detail.end_at)}</time>
                    </dd>
                  </div>
                  <div className="flex flex-col items-start gap-1">
                    <dt className="text-caption font-semibold text-ink-600">Status</dt>
                    <dd><StatusBadge status={detail.status} /></dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-caption font-semibold text-ink-600">Round</dt>
                    <dd className="text-ink-900 tabular-nums">{detail.round}</dd>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
                    <dt className="text-caption font-semibold text-ink-600">Purpose</dt>
                    <dd className="break-words text-ink-900">{detail.purpose}</dd>
                  </div>
                </dl>
              </CardContent>
              {actions && <CardFooter className="flex-wrap py-5">{actions}</CardFooter>}
            </Card>

            {showProposals && (
              <Card as="section" aria-labelledby="appt-proposals">
                <CardHeader>
                  <CardTitle as="h2" id="appt-proposals">Proposed times</CardTitle>
                  <CardDescription>
                    {isStudent
                      ? `${detail.professor_name || "The professor"} suggested these times. Accept one, or ask for a different day.`
                      : "Waiting for the student to accept one of these times or ask for another day."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-3">
                    {currentRoundProposals.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-border bg-white p-3">
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="inline-flex items-center gap-2 font-semibold text-ink-900 tabular-nums">
                            <CalendarClock aria-hidden="true" className="size-4 shrink-0 text-primary" />
                            <time dateTime={p.start_at}>{formatWhen(p.start_at)}</time>
                          </span>
                          {p.note && <span className="text-small break-words text-ink-600">{p.note}</span>}
                        </div>
                        {isStudent && (
                          <ActionDialog
                            action="accept"
                            appointment={detail}
                            slot={p.start_at}
                            onDone={load}
                            trigger={
                              <Button size="sm">
                                <Check aria-hidden="true" />
                                Accept<span className="sr-only"> {formatWhen(p.start_at)}</span>
                              </Button>
                            }
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        }
        side={
          <Card as="section" aria-labelledby="appt-history">
            <CardHeader>
              <CardTitle as="h2" id="appt-history">History</CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline items={events} label="Appointment history" />
            </CardContent>
          </Card>
        }
      />

    </PageShell>
  );
}

/** Keyed by id: opening another appointment (from a notification) never shows the previous one's data. */
export default function AppointmentDetail() {
  const { id } = useParams();
  return <AppointmentThread key={id} id={id} />;
}
