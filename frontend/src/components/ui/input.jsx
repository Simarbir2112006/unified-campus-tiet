import { cn } from "@/lib/utils";

const fieldBase = [
  "w-full rounded-field border border-border bg-white px-4 text-body text-ink-900 shadow-1",
  "transition-[border-color,box-shadow] duration-150 hover:border-garnet-500/50",
  "focus-ring focus-visible:border-primary",
  "aria-invalid:border-danger aria-invalid:hover:border-danger",
  "disabled:bg-cream-50 disabled:opacity-60 disabled:hover:border-border read-only:bg-cream-50",
];

/** Text input: 48px tall, 12px radius. Pass `search` for the pill search style. */
function Input({ className, type = "text", search = false, ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldBase, "h-12", search && "rounded-pill pl-11", className)}
      {...props}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Input, fieldBase };
