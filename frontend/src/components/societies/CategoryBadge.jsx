import { Cpu, GraduationCap, Music, Trophy, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const ICONS = { Technical: Cpu, Cultural: Music, Academic: GraduationCap, Sports: Trophy };

/** A society's category as icon + word. Unknown categories get a generic icon. */
export function CategoryBadge({ category, className }) {
  const Icon = ICONS[category] || Users;
  return (
    <Badge className={className}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {category}
    </Badge>
  );
}
