import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCheck, CircleCheck, Clock3, SearchX } from "lucide-react";
import { fetchAllAppointments } from "../api/booking";
import { DataTable, ErrorState, FilterBar, StatTile, StatusBadge } from "@/components/patterns";
import { BADGES } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatWhen, summarizeAppointments } from "./admin/admin2-utils";

const STATUSES = ["pending", "reschedule_proposed", "confirmed", "declined", "cancelled", "expired", "completed", "no_show"];
const ALL = "all"; // Radix Select can't use "" as an item value; maps to no status filter.

const studentName = (a) => a.student_name || `Student #${a.student_user_id}`;
const professorName = (a) => a.professor_name || `Professor #${a.professor_id}`;

const COLUMNS = [
  {
    key: "student",
    header: "Student",
    sortable: true,
    sortValue: studentName,
    className: "min-w-40 font-medium text-ink-900",
    cell: (a) => (
      <Link to={`/appointments/${a.id}`} className="focus-ring rounded-chip text-primary underline-offset-4 hover:underline">
        {studentName(a)}
      </Link>
    ),
  },
  { key: "professor", header: "Professor", sortable: true, sortValue: professorName, className: "min-w-40", cell: professorName },
  { key: "when", header: "When (IST)", sortable: true, sortValue: (a) => Date.parse(a.start_at), className: "whitespace-nowrap tabular-nums", cell: (a) => formatWhen(a.start_at) },
  { key: "status", header: "Status", sortable: true, sortValue: (a) => BADGES[a.status]?.label || a.status, cell: (a) => <StatusBadge status={a.status} /> },
  {
    key: "purpose",
    header: "Purpose",
    className: "max-w-64",
    cell: (a) => (
      <span title={a.purpose} className="block truncate text-ink-600">
        {a.purpose}
      </span>
    ),
  },
];

function AdminAppointmentsPanel({ token }) {
  const [status, setStatus] = useState("");
  const [reload, setReload] = useState(0);
  // The last response and the query it answers; a newer query shows the skeleton until it lands.
  const query = `${status}|${reload}`;
  const [result, setResult] = useState({ query: null });

  useEffect(() => {
    let cancelled = false;
    fetchAllAppointments(token, { status: status || undefined })
      .then((rows) => !cancelled && setResult({ query, rows }))
      .catch((err) => !cancelled && setResult({ query, error: err.message || "Couldn't load appointments." }));
    return () => {
      cancelled = true;
    };
  }, [token, status, query]);

  const { rows: appointments, error } = result.query === query ? result : {};
  const loading = !appointments && !error;
  const stats = summarizeAppointments(appointments || []);

  return (
    <section aria-labelledby="admin-appointments-title" className="ui flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id="admin-appointments-title" className="font-display text-h3 font-semibold text-wine-900">Appointments</h2>
        <p className="text-body text-ink-600">Every meeting request across campus. Open one to see its full history.</p>
      </div>

      <FilterBar count={appointments ? appointments.length : undefined} countLabel="appointments">
        <Field label="Status">
          <Select value={status || ALL} onValueChange={(v) => setStatus(v === ALL ? "" : v)}>
            <SelectTrigger className="md:w-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{BADGES[s].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FilterBar>

      {error ? (
        <ErrorState title="Couldn't load appointments" onRetry={() => setReload((n) => n + 1)}>
          Check your connection and try again.
        </ErrorState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy={loading || undefined}>
            {loading ? (
              Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-card" />)
            ) : (
              <>
                <StatTile label="Shown" value={stats.total} icon={CalendarDays} />
                <StatTile label="Awaiting reply" value={stats.awaiting} icon={Clock3} />
                <StatTile label="Confirmed" value={stats.confirmed} icon={CircleCheck} />
                <StatTile label="Completed" value={stats.completed} icon={CheckCheck} />
              </>
            )}
          </div>

          <DataTable
            caption="Appointments"
            columns={COLUMNS}
            rows={appointments || []}
            loading={loading}
            pageSize={20}
            initialSort={{ key: "when", direction: "descending" }}
            rowLabel={(a) => `${studentName(a)} with ${professorName(a)}`}
            empty={{
              icon: SearchX,
              title: status ? "No appointments with this status" : "No appointments yet",
              body: status ? "Choose another status or show them all." : "Requests appear here as soon as students book a meeting.",
              action: status ? <Button variant="secondary" onClick={() => setStatus("")}>Show all statuses</Button> : null,
            }}
          />
        </>
      )}
    </section>
  );
}

export default AdminAppointmentsPanel;
