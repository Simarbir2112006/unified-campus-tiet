import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, CalendarX2, CircleCheck, History } from "lucide-react";
import { fetchMyAppointments } from "../api/booking";
import { EmptyState, ErrorState, PageBody, PageHeader, PageShell } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppointmentCard, AppointmentListSkeleton } from "@/components/appointments/AppointmentCard";
import { ActionDialog } from "@/components/appointments/AppointmentDialogs";
import { TABS, appointmentTab } from "@/components/appointments/appointments";

const bookLink = (
  <Button asChild>
    <Link to="/faculty">
      <CalendarPlus aria-hidden="true" />
      Book a meeting
    </Link>
  </Button>
);

const EMPTY = {
  "action-needed": { icon: CircleCheck, title: "You’re all caught up", body: "When a professor proposes a new time, it shows up here for you to answer." },
  upcoming: { icon: CalendarX2, title: "No upcoming appointments", body: "Find a professor and pick a time that suits you.", action: bookLink },
  history: { icon: History, title: "No past appointments yet", body: "Finished, cancelled and declined appointments appear here." },
};

function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chosenTab, setTab] = useState(null);

  function load() {
    setLoading(true);
    setError(null);
    fetchMyAppointments()
      .then(setAppointments)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, []);

  // Until the user picks a tab, open "Action needed" only when something needs an answer.
  const tab = chosenTab ?? (appointments.some((a) => appointmentTab(a.status) === "action-needed") ? "action-needed" : "upcoming");

  function actionsFor(a) {
    if (a.status === "reschedule_proposed") {
      return (
        <Button asChild size="sm">
          <Link to={`/appointments/${a.id}`}>Respond</Link>
        </Button>
      );
    }
    if (a.status === "pending") {
      return <ActionDialog action="withdraw" appointment={a} onDone={load} trigger={<Button size="sm" variant="secondary">Withdraw</Button>} />;
    }
    if (a.status === "confirmed") {
      return <ActionDialog action="cancel" appointment={a} onDone={load} trigger={<Button size="sm" variant="secondary">Cancel appointment</Button>} />;
    }
    return null;
  }

  return (
    <PageShell>
      <PageHeader
        title="My appointments"
        description="Follow your requests to professors, answer proposed times and look back at past meetings."
        actions={bookLink}
      />
      <PageBody>
        {error ? (
          <ErrorState title="Couldn’t load your appointments" onRetry={load}>
            Check your connection and try again.
          </ErrorState>
        ) : (
          <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-6">
            <div className="-mx-1 overflow-x-auto px-1 py-1">
              <TabsList aria-label="Appointments">
                {TABS.map((t) => {
                  const count = appointments.filter((a) => appointmentTab(a.status) === t.value).length;
                  return (
                    <TabsTrigger key={t.value} value={t.value}>
                      {t.label}
                      {!loading && <span className="tabular-nums text-ink-600">{count}</span>}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>
            {TABS.map((t) => {
              const items = appointments.filter((a) => appointmentTab(a.status) === t.value);
              const empty = EMPTY[t.value];
              return (
                <TabsContent key={t.value} value={t.value}>
                  {loading ? (
                    <AppointmentListSkeleton />
                  ) : items.length === 0 ? (
                    <EmptyState icon={empty.icon} title={empty.title} action={empty.action} headingLevel="h2" className="border border-border bg-white">
                      {empty.body}
                    </EmptyState>
                  ) : (
                    <ul aria-label={t.label} className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
                      {items.map((a) => (
                        <AppointmentCard
                          key={a.id}
                          appointment={a}
                          person={a.professor_name || `Professor #${a.professor_id}`}
                          statusLabel={a.status === "reschedule_proposed" ? "New time proposed" : undefined}
                          actions={actionsFor(a)}
                        />
                      ))}
                    </ul>
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
        )}
      </PageBody>
    </PageShell>
  );
}

export default MyAppointments;
