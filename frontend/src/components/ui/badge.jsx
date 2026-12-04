import { cva } from "class-variance-authority";
import {
  Ban,
  BookOpen,
  CalendarClock,
  CheckCheck,
  CircleCheck,
  CircleX,
  Clock3,
  FlaskConical,
  Hourglass,
  NotebookPen,
  Shuffle,
  UserX,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Every badge shows an icon and a word: status is never colour alone.
const BADGES = {
  lecture: { label: "Lecture", Icon: BookOpen, className: "bg-blush-100 text-wine-900 uppercase tracking-caption" },
  practical: { label: "Practical", Icon: FlaskConical, className: "bg-practical text-ink-900 uppercase tracking-caption" },
  tutorial: { label: "Tutorial", Icon: NotebookPen, className: "border border-blush-200 bg-white text-wine-900 uppercase tracking-caption" },
  elective: { label: "Elective", Icon: Shuffle, className: "border border-dashed border-primary text-primary uppercase tracking-caption" },
  pending: { label: "Pending", Icon: Clock3, className: "is-status [--status:var(--color-warning)]" },
  reschedule_proposed: { label: "Reschedule proposed", Icon: CalendarClock, className: "is-status [--status:var(--color-info)]" },
  confirmed: { label: "Confirmed", Icon: CircleCheck, className: "is-status [--status:var(--color-success)]" },
  declined: { label: "Declined", Icon: CircleX, className: "is-status [--status:var(--color-neutral)]" },
  cancelled: { label: "Cancelled", Icon: Ban, className: "is-status [--status:var(--color-neutral)]" },
  completed: { label: "Completed", Icon: CheckCheck, className: "is-status [--status:var(--color-success)]" },
  no_show: { label: "No-show", Icon: UserX, className: "is-status [--status:var(--color-neutral)]" },
  expired: { label: "Expired", Icon: Hourglass, className: "border border-dashed border-blush-200 text-ink-600" },
  neutral: { label: "", Icon: null, className: "bg-blush-100 text-ink-900" },
};

const badgeVariants = cva(
  // `is-status`: ink text on a 12% tint with a coloured icon, so text passes 4.5:1 even for amber.
  "inline-flex h-6 shrink-0 items-center gap-1 rounded-pill px-2.5 text-caption font-semibold whitespace-nowrap [&.is-status]:border [&.is-status]:border-(--status)/35 [&.is-status]:bg-(--status)/12 [&.is-status]:text-ink-900 [&.is-status_svg]:text-(--status)",
  { variants: { variant: Object.fromEntries(Object.entries(BADGES).map(([k, v]) => [k, v.className])) }, defaultVariants: { variant: "neutral" } }
);

/** <Badge variant="lecture" /> or <Badge variant="pending" />; children replace the default word. */
function Badge({ variant = "neutral", className, children, ...props }) {
  const { label, Icon } = BADGES[variant] || BADGES.neutral;
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props}>
      {Icon && <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />}
      {children ?? label}
    </span>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Badge, BADGES, badgeVariants };
