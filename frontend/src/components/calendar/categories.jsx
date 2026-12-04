/* eslint-disable react-refresh/only-export-components -- small shared meta lives next to the components that use it */
import { BookOpen, CalendarHeart, Coffee, PenLine, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

// Each category has an icon and a word, so it never relies on colour alone.
export const CATEGORY_META = {
  academic: { label: "Academic", Icon: BookOpen, tone: "[--status:var(--color-info)]" },
  exam: { label: "Exam", Icon: PenLine, tone: "[--status:var(--color-warning)]" },
  holiday: { label: "Holiday", Icon: Sun, tone: "[--status:var(--color-success)]" },
  break: { label: "Break", Icon: Coffee, tone: "[--status:var(--color-neutral)]" },
  event: { label: "Event", Icon: CalendarHeart, tone: "[--status:var(--color-primary)]" },
};

export const categoryMeta = (category) =>
  CATEGORY_META[category] || { label: category, Icon: CalendarHeart, tone: "[--status:var(--color-neutral)]" };

export function CategoryBadge({ category, className }) {
  const { label, Icon, tone } = categoryMeta(category);
  return (
    <Badge className={cn("is-status", tone, className)}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {label}
    </Badge>
  );
}
