import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CalendarCog, Inbox, Lock } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { fetchMyRequests, proposeReschedule } from "../api/booking";
import { fetchMyProfessor } from "../api/professors";
import AvailabilityManager from "../components/AvailabilityManager";
import { EmptyState, ErrorState, PageBody, PageHeader, PageShell } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { AppointmentCard, AppointmentListSkeleton } from "@/components/appointments/AppointmentCard";
import { ActionDialog, SlotDialog } from "@/components/appointments/AppointmentDialogs";

const proposeLabel = (n) => (n ? `Propose ${n} ${n === 1 ? "time" : "times"}` : "Propose times");

function FacultyRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [professor, setProfessor] = useState(null);
  const [blackouts, setBlackouts] = useState([]);
  const { hash } = useLocation();

  // The navbar's "Availability" link lands here; the section renders once the professor loads.
  useEffect(() => {
    if (professor && hash === "#availability") document.getElementById("availability")?.scrollIntoView();
  }, [professor, hash]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMyProfessor().then(setProfessor).catch(() => setProfessor(null));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  function load() {
    setLoading(true);
    setError(null);
    fetchMyRequests()
      .then(setRequests)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, []);

  if (user?.role !== "faculty") {
    return (
      <PageShell>
        <PageHeader title="Requests" />
        <PageBody>
          <EmptyState icon={Lock} title="Faculty only" headingLevel="h2" className="border border-border bg-white">
            This page is for professors managing their own appointment requests.
          </EmptyState>
        </PageBody>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title="Requests"
        description="Answer students’ appointment requests and set the hours they can book."
        actions={
          professor && (
            <Button asChild variant="secondary">
              <Link to="#availability">
                <CalendarCog aria-hidden="true" />
                Edit availability
              </Link>
            </Button>
          )
        }
      />
      <PageBody>
        <section aria-labelledby="requests-title" className="flex flex-col gap-4">
          <h2 id="requests-title" className="font-display text-h3 font-semibold text-wine-900">Appointment requests</h2>
          {loading ? (
            <AppointmentListSkeleton label="Loading requests" />
          ) : error ? (
            <ErrorState title="Couldn’t load your requests" onRetry={load}>
              Check your connection and try again.
            </ErrorState>
          ) : requests.length === 0 ? (
            <EmptyState icon={Inbox} title="No requests yet" className="border border-border bg-white">
              When a student books one of your open times, the request shows up here.
            </EmptyState>
          ) : (
            <ul aria-label="Appointment requests" className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
              {requests.map((r) => (
                <AppointmentCard
                  key={r.id}
                  appointment={r}
                  person={r.student_name || `Student #${r.student_user_id}`}
                  statusLabel={r.status === "reschedule_proposed" ? "You proposed new times" : undefined}
                  actions={
                    r.status === "pending" && (
                      <>
                        <ActionDialog action="confirm" appointment={r} onDone={load} trigger={<Button size="sm">Accept</Button>} />
                        <ActionDialog action="decline" appointment={r} onDone={load} trigger={<Button size="sm" variant="secondary">Decline</Button>} />
                        {professor && (
                          <SlotDialog
                            trigger={<Button size="sm" variant="secondary">Propose new time</Button>}
                            professorId={professor.id}
                            max={3}
                            groupCode=""
                            blackouts={blackouts}
                            withNote
                            title="Propose new times"
                            description="Pick up to 3 times. The student accepts one or asks for another day."
                            submitLabel={proposeLabel}
                            done="New times sent to the student"
                            onConfirm={(slots, note) => proposeReschedule(r.id, slots, note).then(load)}
                          />
                        )}
                      </>
                    )
                  }
                />
              ))}
            </ul>
          )}
        </section>

        {professor && (
          <section id="availability" aria-labelledby="availability-title" className="scroll-mt-24">
            <AvailabilityManager
              professorId={professor.id}
              initialAutoConfirm={professor.auto_confirm_bookings}
              onBlackoutsChange={setBlackouts}
            />
          </section>
        )}
      </PageBody>
    </PageShell>
  );
}

export default FacultyRequests;
