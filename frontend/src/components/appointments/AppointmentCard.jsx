import { Link } from "react-router-dom";
import { CalendarClock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/patterns";
import { formatWhen } from "./appointments";

/** One appointment as a card: the name links to the detail page (stretched over the card); `actions` sit above the link. */
export function AppointmentCard({ appointment: a, person, statusLabel, actions }) {
  const when = formatWhen(a.start_at);
  return (
    <li>
      <Card className="relative flex h-full flex-col gap-3 p-6 transition-[box-shadow,border-color] hover:border-primary/40 hover:shadow-2">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <h2 className="min-w-0 font-display text-lead font-semibold break-words text-wine-900">
            <Link
              to={`/appointments/${a.id}`}
              className="focus-ring rounded-chip underline-offset-4 after:absolute after:inset-0 after:rounded-card hover:text-primary hover:underline"
            >
              {person}
              <span className="sr-only">, {when}</span>
            </Link>
          </h2>
          <StatusBadge status={a.status}>{statusLabel}</StatusBadge>
        </div>
        <p className="flex items-center gap-2 text-small text-ink-600">
          <CalendarClock aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <time dateTime={a.start_at} className="tabular-nums">{when}</time>
        </p>
        {a.purpose && <p className="line-clamp-2 text-body break-words text-ink-900">{a.purpose}</p>}
        {actions && <div className="relative z-10 mt-auto flex flex-wrap gap-3 pt-2">{actions}</div>}
      </Card>
    </li>
  );
}

/** Loading placeholder for a list of appointment cards. */
export function AppointmentListSkeleton({ label = "Loading appointments" }) {
  return (
    <div aria-busy="true" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only" role="status">{label}…</span>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-44 rounded-card" />
      ))}
    </div>
  );
}
