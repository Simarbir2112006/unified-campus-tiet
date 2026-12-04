import { cn } from "@/lib/utils";
import { PageShell } from "@/components/patterns";
import { Stipple } from "@/components/surfaces";

/** Full-page message (404, crash): stippled panel, big Fraunces h1, one sentence and actions. */
export function StatusPage({ icon: Icon, eyebrow, title, children, actions, role, className }) {
  return (
    <PageShell grain={false}>
      <div className="page-container pt-10 md:pt-16">
        <section
          role={role}
          className={cn("relative isolate flex flex-col items-center gap-5 overflow-hidden rounded-card px-6 py-16 text-center md:py-24", className)}
        >
          <Stipple className="-z-10" x="50%" y="0%" />
          {Icon && (
            <span className="grid size-16 place-items-center rounded-pill bg-white text-primary shadow-1 ring-1 ring-blush-200">
              <Icon aria-hidden="true" className="size-7" />
            </span>
          )}
          {eyebrow && <p className="eyebrow-text text-burgundy-700">{eyebrow}</p>}
          <h1 className="font-display text-h2 font-semibold text-balance text-wine-900 md:text-h1">{title}</h1>
          <div className="max-w-md text-lead text-ink-600">{children}</div>
          {actions && <div className="mt-2 flex flex-wrap justify-center gap-3">{actions}</div>}
        </section>
      </div>
    </PageShell>
  );
}
