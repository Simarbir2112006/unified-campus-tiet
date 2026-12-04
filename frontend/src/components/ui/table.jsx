import { createContext, useContext } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

const Density = createContext("comfortable");

/** `compact` is the admin variant: 40px rows, sticky header, row hover, no zebra. */
function Table({ className, compact = false, caption, children, ...props }) {
  return (
    <Density.Provider value={compact ? "compact" : "comfortable"}>
      <div data-slot="table-container" className="relative w-full overflow-x-auto rounded-card border border-border bg-white">
        <table data-slot="table" className={cn("w-full text-left", compact ? "text-small" : "text-body", className)} {...props}>
          {caption && <caption className="sr-only">{caption}</caption>}
          {children}
        </table>
      </div>
    </Density.Provider>
  );
}

function TableHeader({ className, ...props }) {
  return <thead className={cn("sticky top-0 z-10 bg-cream-50 [&_tr]:border-b [&_tr]:border-border", className)} {...props} />;
}

function TableBody({ className, ...props }) {
  return <tbody className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

function TableRow({ className, ...props }) {
  return <tr className={cn("border-b border-border transition-colors hover:bg-blush-100/60 data-[state=selected]:bg-blush-100", className)} {...props} />;
}

function TableHead({ className, ...props }) {
  const compact = useContext(Density) === "compact";
  return <th scope="col" className={cn("px-4 text-small font-semibold text-ink-600", compact ? "h-10" : "h-12", className)} {...props} />;
}

/** Header cell with a sort button. `direction` is "ascending", "descending" or undefined. */
function SortableHead({ direction, onSort, children, className }) {
  const Icon = direction === "ascending" ? ArrowUp : direction === "descending" ? ArrowDown : ArrowUpDown;
  return (
    <TableHead aria-sort={direction || "none"} className={cn("px-2", className)}>
      <button type="button" onClick={onSort} className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-chip px-2 hover:bg-tint hover:text-ink-900">
        {children}
        <Icon aria-hidden="true" className={cn("size-3.5", !direction && "opacity-50")} />
      </button>
    </TableHead>
  );
}

function TableCell({ className, ...props }) {
  const compact = useContext(Density) === "compact";
  return <td className={cn("px-4 align-middle", compact ? "h-10 py-1.5" : "py-3", className)} {...props} />;
}

export { SortableHead, Table, TableBody, TableCell, TableHead, TableHeader, TableRow };
