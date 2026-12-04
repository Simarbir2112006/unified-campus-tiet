import { Link } from "react-router-dom";
import { CalendarDays, Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/account/StatusPage";

/** 404: shown for any route the app doesn't know. */
export default function NotFound() {
  return (
    <StatusPage
      icon={Compass}
      eyebrow="Error 404"
      title="Page not found"
      actions={
        <>
          <Button asChild>
            <Link to="/">
              <Home aria-hidden="true" />
              Go home
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/schedule">
              <CalendarDays aria-hidden="true" />
              Open timetable
            </Link>
          </Button>
        </>
      }
    >
      This address doesn&apos;t match any page. It may have moved, or the link has a typo.
    </StatusPage>
  );
}
