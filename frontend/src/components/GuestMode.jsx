import { useId, useState } from "react";
import { Info, LogIn, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BANNER_DISMISSED_KEY, GUEST_READ_ONLY, guestBannerVisible } from "../lib/guest";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Slim notice under the navbar for guests; dismissed for the rest of the browser session. */
export function GuestBanner() {
  const { user, logout } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || !guestBannerVisible(user, sessionStorage)) return null;

  function dismiss() {
    sessionStorage.setItem(BANNER_DISMISSED_KEY, "1");
    setDismissed(true);
  }

  return (
    <aside aria-label="Guest mode" className="ui border-b border-border bg-blush-100 print:hidden">
      <div className="page-container flex items-center gap-3 text-small text-ink-900">
        <Info aria-hidden="true" className="size-4 shrink-0 text-burgundy-700" />
        <p className="flex-1 py-2">
          You&apos;re browsing as a guest.{" "}
          <Button variant="link" className="min-h-0 text-small font-semibold" onClick={logout}>
            Sign in
          </Button>{" "}
          to book appointments.
        </p>
        <Button variant="ghost" size="icon" onClick={dismiss} aria-label="Dismiss guest notice">
          <X aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}

/** Stands in for a write action a guest cannot take: a disabled control and why. */
export function GuestLocked({ label, className }) {
  const { logout } = useAuth();
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Button type="button" disabled aria-describedby={id}>
        <LogIn aria-hidden="true" />
        {label}
      </Button>
      <p id={id} className="text-small text-ink-600">
        {GUEST_READ_ONLY}{" "}
        <Button variant="link" className="min-h-0 text-small" onClick={logout}>
          Go to sign in
        </Button>
      </p>
    </div>
  );
}
