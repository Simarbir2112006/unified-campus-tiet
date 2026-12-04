import { CircleCheck, CircleDot, Handshake, PackageSearch, PackageCheck, CircleSlash } from "lucide-react";
import { Badge, BADGES } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Statuses the core Badge doesn't know. Each pairs an icon with a word.
const EXTRA = {
  lost: { label: "Lost", Icon: PackageSearch, tone: "var(--color-warning)" },
  found: { label: "Found", Icon: PackageCheck, tone: "var(--color-info)" },
  open: { label: "Open", Icon: CircleDot, tone: "var(--color-info)" },
  claimed: { label: "Claimed", Icon: Handshake, tone: "var(--color-warning)" },
  resolved: { label: "Resolved", Icon: CircleCheck, tone: "var(--color-success)" },
  active: { label: "Active", Icon: CircleCheck, tone: "var(--color-success)" },
  inactive: { label: "Inactive", Icon: CircleSlash, tone: "var(--color-neutral)" },
};

/** Any status string (case-insensitive) as icon + word. Unknown values fall back to a neutral badge with the raw text. */
export function StatusBadge({ status, children, className }) {
  const key = String(status || "").toLowerCase();
  if (BADGES[key]) return <Badge variant={key} className={className}>{children}</Badge>;
  const extra = EXTRA[key];
  if (!extra) return <Badge className={className}>{children ?? status}</Badge>;
  const { Icon } = extra;
  return (
    <Badge variant="neutral" className={cn("is-status", className)} style={{ "--status": extra.tone }}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {children ?? extra.label}
    </Badge>
  );
}
