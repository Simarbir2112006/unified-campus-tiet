import { useState } from "react";
import { ChevronLeft, ChevronRight, Inbox, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHead, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { nextSort, paginate, sortRows } from "./table-utils";

/** Previous / "Page x of y" / Next. Use it alone for server-side pagination. */
export function Pager({ page, pageCount, onPageChange, className }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-between gap-3", className)}>
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft aria-hidden="true" />
        Previous
      </Button>
      <p className="text-small text-ink-600 tabular-nums" aria-live="polite">
        Page {page} of {pageCount}
      </p>
      <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        Next
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
}

/**
 * Admin table: compact rows, client-side sort and pagination, a per-row actions menu.
 * - `columns`: [{ key, header, cell(row) (default row[key]), sortable, sortValue(row), className, headerClassName }]
 * - `rowKey(row)`, `rowLabel(row)` (names the actions menu for screen readers)
 * - `rowActions(row)`: [{ label, onSelect, icon, destructive, disabled }] (empty or omitted = no menu)
 * - `pageSize`: client pagination; omit to show all rows (use Pager yourself for server pages)
 * - `loading`, `empty` ({ title, body, icon, action }), `caption` (screen-reader table name)
 */
export function DataTable({ columns, rows, rowKey = (r) => r.id, rowLabel = (r) => r.name || `row ${rowKey(r)}`, rowActions, pageSize, loading = false, empty, caption, initialSort = null, compact = true, className }) {
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);

  if (loading) {
    return (
      <div aria-busy="true" className={cn("flex flex-col gap-2", className)}>
        <span className="sr-only" role="status">Loading {caption || "table"}…</span>
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 rounded-chip" />)}
      </div>
    );
  }
  if (!rows.length) {
    return (
      <EmptyState icon={empty?.icon || Inbox} title={empty?.title || "Nothing here yet"} action={empty?.action} className={cn("rounded-card border border-border bg-white", className)}>
        {empty?.body}
      </EmptyState>
    );
  }

  const sorted = sortRows(rows, columns, sort);
  const { rows: visible, pageCount } = paginate(sorted, page, pageSize);
  const current = Math.min(page, pageCount);

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <Table compact={compact} caption={caption}>
        <TableHeader>
          <TableRow>
            {columns.map((c) =>
              c.sortable ? (
                <SortableHead key={c.key} className={c.headerClassName} direction={sort?.key === c.key ? sort.direction : undefined} onSort={() => { setSort(nextSort(sort, c.key)); setPage(1); }}>
                  {c.header}
                </SortableHead>
              ) : (
                <TableHead key={c.key} className={c.headerClassName}>{c.header}</TableHead>
              )
            )}
            {rowActions && <TableHead className="w-14"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((row) => {
            const actions = rowActions?.(row) || [];
            return (
              <TableRow key={rowKey(row)}>
                {columns.map((c) => (
                  <TableCell key={c.key} className={c.className}>{c.cell ? c.cell(row) : row[c.key]}</TableCell>
                ))}
                {rowActions && (
                  <TableCell className="w-14 py-0 text-right">
                    {actions.length > 0 && (
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Actions for ${rowLabel(row)}`}>
                            <MoreHorizontal aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {actions.map((a) => {
                            const Icon = a.icon;
                            return (
                              <DropdownMenuItem key={a.label} destructive={a.destructive} disabled={a.disabled} onSelect={a.onSelect}>
                                {Icon && <Icon aria-hidden="true" />}
                                {a.label}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {pageSize && <Pager page={current} pageCount={pageCount} onPageChange={setPage} />}
    </div>
  );
}
