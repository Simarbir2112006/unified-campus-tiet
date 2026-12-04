import { Avatar as AvatarPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

function initials(name = "") {
  // Words only: "(ASHRAE)" or "Dr." must not contribute punctuation or titles.
  const parts = name.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/^\s*(dr|prof|mr|ms|mrs)\s+/i, "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts.at(-1)[0] : "")).toUpperCase() || "?";
}

/** Photo when there is one, initials otherwise. Decorative: the name is always shown or labelled nearby. */
function Avatar({ name, src, className }) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      aria-hidden="true"
      className={cn("relative inline-flex size-10 shrink-0 overflow-hidden rounded-pill bg-blush-100 ring-1 ring-blush-200", className)}
    >
      {src && <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" />}
      <AvatarPrimitive.Fallback className="grid size-full place-items-center text-small font-semibold text-wine-900">
        {initials(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Avatar, initials };
