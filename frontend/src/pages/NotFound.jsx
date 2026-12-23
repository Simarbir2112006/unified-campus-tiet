import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/patterns";
import { mountCampusModel } from "@/components/account/campusModel";
import { prefersReducedMotion } from "@/lib/motion";

/** 404: shown for any route the app doesn't know. A 3D campus model whose buildings spell 404. */
export default function NotFound() {
  const { pathname } = useLocation();
  const canvasRef = useRef(null);
  const fallbackRef = useRef(null);

  useEffect(() => {
    const unmount = mountCampusModel(canvasRef.current, { still: prefersReducedMotion() });
    if (unmount) return unmount;
    canvasRef.current.hidden = true;
    fallbackRef.current.hidden = false;
    return undefined;
  }, []);

  return (
    <PageShell grain={false}>
      <div className="page-container flex flex-col gap-4 pt-2 md:gap-6">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="404, spelled out by the red stone buildings of a miniature campus"
          className="block aspect-[3/2] w-full touch-pan-y sm:aspect-auto sm:h-[clamp(300px,58vh,620px)]"
        />
        <p ref={fallbackRef} hidden className="py-12 text-center font-display text-display font-semibold text-primary">
          404
        </p>
        <div className="grid gap-x-12 gap-y-5 md:grid-cols-2 md:items-start">
          <h1 className="font-display text-h2 font-semibold text-balance text-wine-900 md:text-h1">This page isn’t on the campus map</h1>
          <div className="flex flex-col gap-5">
            <p className="text-lead text-ink-600">
              There’s nothing at <span className="font-medium break-all text-ink-900">{pathname.slice(0, 80)}</span>. The link may have a typo, or
              the page may have moved.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/">
                  <Home aria-hidden="true" />
                  Go home
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/map">
                  <Map aria-hidden="true" />
                  Open campus map
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
