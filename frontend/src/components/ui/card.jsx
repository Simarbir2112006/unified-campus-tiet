import { cn } from "@/lib/utils";

/** Content card: white, 1px blush border, 16px radius, soft burgundy shadow. */
function Card({ className, as: Tag = "div", ...props }) {
  return <Tag data-slot="card" className={cn("rounded-card border border-border bg-white shadow-1", className)} {...props} />;
}

function CardHeader({ className, ...props }) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-1.5 p-6 pb-0", className)} {...props} />;
}

function CardTitle({ className, as: Tag = "h3", ...props }) {
  return <Tag data-slot="card-title" className={cn("font-display text-h3 font-semibold text-wine-900", className)} {...props} />;
}

function CardDescription({ className, ...props }) {
  return <p data-slot="card-description" className={cn("text-small text-ink-600", className)} {...props} />;
}

function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn("p-6", className)} {...props} />;
}

function CardFooter({ className, ...props }) {
  return <div data-slot="card-footer" className={cn("flex items-center gap-3 border-t border-border px-6 py-4", className)} {...props} />;
}

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };
