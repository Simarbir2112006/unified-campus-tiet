import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Handshake, MapPin, PackageCheck, PackageSearch, Plus, SearchX, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  closeMatchedCase,
  deleteReport,
  fetchReports,
  photoUrl,
} from "../api/lostFound";
import { useAuth } from "../context/AuthContext";
import { ReportDialog } from "../components/lost-found/ReportDialog";
import { GuestLocked } from "../components/GuestMode";
import { formatReportDate } from "../components/lost-found/report";
import { useReturnFocus } from "../components/lost-found/useReturnFocus";
import {
  EmptyState,
  ErrorState,
  FilterBar,
  FilterChips,
  FormDialog,
  InlineAlert,
  PageBody,
  PageHeader,
  PageShell,
  ResultsGrid,
  ResultsGridSkeleton,
  StatusBadge,
} from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TYPE_OPTIONS = [
  { value: "All", label: "All" },
  { value: "Lost", label: "Lost" },
  { value: "Found", label: "Found" },
];

const STATUS_OPTIONS = [
  { value: "", label: "Any status" },
  { value: "OPEN", label: "Open" },
  { value: "CLAIMED", label: "Claimed" },
  { value: "RESOLVED", label: "Resolved" },
];

const caseLabel = (item) => `#${item.id} · ${item.item_name} (${item.location}), ${item.status.toLowerCase()}`;

function ItemCard({ report, onDelete }) {
  const PlaceholderIcon = report.type === "LOST" ? PackageSearch : PackageCheck;
  return (
    <li>
      <Card as="article" className="relative flex h-full flex-col overflow-hidden transition-[box-shadow,border-color] hover:border-primary/40 hover:shadow-2">
        <div className="relative aspect-[4/3] overflow-hidden bg-blush-100">
          {report.photo ? (
            <img src={photoUrl(report.photo)} alt={`Photo of ${report.item_name}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-primary">
              <PlaceholderIcon aria-hidden="true" className="size-10" strokeWidth={1.5} />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <CardTitle className="break-words">
            <Link to={`/lost-found/${report.id}`} className="focus-ring rounded-chip after:absolute after:inset-0 hover:text-primary">
              {report.item_name}
            </Link>
          </CardTitle>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-ink-600">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />
              <span className="break-words">{report.location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
              <time dateTime={report.date}>{formatReportDate(report.date)}</time>
            </span>
          </p>
          {report.description && <p className="line-clamp-2 text-small text-ink-600">{report.description}</p>}
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            <StatusBadge status={report.type} />
            <StatusBadge status={report.status} />
            {onDelete && (
              <Button variant="ghost" size="sm" className="relative z-10 ml-auto text-danger" onClick={() => onDelete(report)}>
                <Trash2 aria-hidden="true" />
                Delete<span className="sr-only"> {report.item_name}</span>
              </Button>
            )}
          </div>
        </div>
      </Card>
    </li>
  );
}

function LostFound() {
  const { user, isGuest } = useAuth();
  const isAdmin = user?.role === "admin";

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);

  // Admin case-closing state
  const [allReports, setAllReports] = useState([]);
  const [selectedLostId, setSelectedLostId] = useState("");
  const [selectedFoundId, setSelectedFoundId] = useState("");
  const [caseActionLoading, setCaseActionLoading] = useState(false);
  const [caseFeedback, setCaseFeedback] = useState(null);
  const [confirmCloseDelete, setConfirmCloseDelete] = useState(false);

  // Admin single-item delete
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const focus = useReturnFocus();
  const reload = () => setRefreshKey((key) => key + 1);

  useEffect(() => {
    if (!isAdmin) return;
    fetchReports()
      .then(setAllReports)
      .catch(() => {});
  }, [isAdmin, refreshKey]);

  const lostItemsForDev = allReports.filter((r) => r.type === "LOST");
  const foundItemsForDev = allReports.filter((r) => r.type === "FOUND");

  const handleCloseCase = async (deleteItems) => {
    if (!selectedLostId || !selectedFoundId) {
      setCaseFeedback("Select both a lost item and a found item to close the case.");
      return;
    }

    setCaseActionLoading(true);
    setCaseFeedback(null);
    try {
      const res = await closeMatchedCase({
        lostReportId: selectedLostId,
        foundReportId: selectedFoundId,
        deleteItems,
      });
      toast.success(res.message);
      if (deleteItems) {
        setSelectedLostId("");
        setSelectedFoundId("");
      }
      setConfirmCloseDelete(false);
      reload();
    } catch (err) {
      setConfirmCloseDelete(false);
      setCaseFeedback(err.message || "Couldn't close the case. Try again.");
    } finally {
      setCaseActionLoading(false);
    }
  };

  const handleDeleteCard = async () => {
    const report = pendingDelete;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteReport(report.id);
      toast.success(`Deleted "${report.item_name}" from lost and found.`);
      setPendingDelete(null);
      reload();
    } catch (err) {
      setDeleteError(err.message || "Couldn't delete this item. Try again.");
    } finally {
      setDeleteBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);

      fetchReports({ type: typeFilter, search, status: statusFilter })
        .then((items) => !cancelled && setReports(items))
        .catch((err) => !cancelled && setError(err.message || "Couldn't load reports."))
        .finally(() => !cancelled && setLoading(false));
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search, typeFilter, statusFilter, refreshKey]);

  const hasFilters = Boolean(search) || typeFilter !== "All" || Boolean(statusFilter);
  const clearFilters = () => {
    setSearch("");
    setTypeFilter("All");
    setStatusFilter("");
  };
  const reportButton = (variant = "primary") => isGuest ? (
    <GuestLocked label="Sign in to report" className="max-w-sm" />
  ) : (
    <Button
      variant={variant}
      onClick={() => {
        focus.remember();
        setReportOpen(true);
      }}
    >
      <Plus aria-hidden="true" />
      Report an item
    </Button>
  );

  return (
    <PageShell>
      <PageHeader
        eyebrow="Campus lost and found"
        title="Lost something? Found something?"
        description="Report lost and found items and help reunite them with their owners."
        actions={reportButton()}
      />

      <PageBody>
        {isAdmin && (
          <Card as="section" aria-labelledby="case-heading">
            <CardHeader>
              <p className="eyebrow-text text-burgundy-700">Admin</p>
              <CardTitle as="h2" id="case-heading">Match and close a case</CardTitle>
              <CardDescription>
                Pair a matching lost item and found item to close the case, and delete their records once the item is back with its owner.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Lost item">
                  <Select value={selectedLostId} onValueChange={setSelectedLostId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a lost item" />
                    </SelectTrigger>
                    <SelectContent>
                      {lostItemsForDev.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>{caseLabel(item)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Found item">
                  <Select value={selectedFoundId} onValueChange={setSelectedFoundId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a found item" />
                    </SelectTrigger>
                    <SelectContent>
                      {foundItemsForDev.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>{caseLabel(item)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  disabled={caseActionLoading || !selectedLostId || !selectedFoundId}
                  loading={caseActionLoading && !confirmCloseDelete}
                  onClick={() => handleCloseCase(false)}
                >
                  <Handshake aria-hidden="true" />
                  Close case and mark both resolved
                </Button>
                <Button
                  variant="secondary"
                  className="border-danger text-danger hover:bg-danger/8"
                  disabled={caseActionLoading || !selectedLostId || !selectedFoundId}
                  onClick={() => {
                    focus.remember();
                    setConfirmCloseDelete(true);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  Close case and delete both items
                </Button>
              </div>
              {caseFeedback && <InlineAlert>{caseFeedback}</InlineAlert>}
            </CardContent>
          </Card>
        )}

        <section aria-labelledby="reports-heading" className="flex flex-col gap-6">
          <h2 id="reports-heading" className="font-display text-h3 font-semibold text-wine-900">Browse reports</h2>

          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search item, description or location", label: "Search reports" }}
            count={loading || error ? undefined : reports.length}
            countLabel="reports"
            className="md:flex-col md:items-stretch lg:flex-row lg:items-center"
          >
            <FilterChips label="Filter by type" options={TYPE_OPTIONS} value={typeFilter} onChange={setTypeFilter} />
            <FilterChips label="Filter by status" options={STATUS_OPTIONS} value={statusFilter} onChange={setStatusFilter} />
          </FilterBar>

          {loading ? (
            <ResultsGridSkeleton label="Loading reports" />
          ) : error ? (
            <ErrorState title="Couldn't load reports" onRetry={reload}>
              <p>{error}</p>
              <p>Check your connection and try again.</p>
            </ErrorState>
          ) : reports.length > 0 ? (
            <ResultsGrid label="Lost and found reports">
              {reports.map((report) => (
                <ItemCard
                  key={report.id}
                  report={report}
                  onDelete={isAdmin ? (r) => {
                    focus.remember();
                    setDeleteError(null);
                    setPendingDelete(r);
                  } : undefined}
                />
              ))}
            </ResultsGrid>
          ) : hasFilters ? (
            <EmptyState
              icon={SearchX}
              headingLevel="h3"
              title="No items match these filters"
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>
                  {reportButton("ghost")}
                </div>
              }
            >
              Clear the filters or report an item.
            </EmptyState>
          ) : (
            <EmptyState icon={PackageSearch} headingLevel="h3" title="Nothing has been reported yet" action={reportButton("secondary")}>
              Lost or found something on campus? Report it here so it can find its way back.
            </EmptyState>
          )}
        </section>
      </PageBody>

      <ReportDialog
        open={reportOpen}
        onOpenChange={(open) => {
          setReportOpen(open);
          if (!open) focus.restore();
        }}
        onSubmitted={reload}
      />

      <FormDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (open || deleteBusy) return;
          setPendingDelete(null);
          focus.restore();
        }}
        title={pendingDelete ? `Delete "${pendingDelete.item_name}"?` : "Delete item"}
        description="This permanently removes the report and its photo. It can't be undone."
        submitLabel="Delete item"
        destructive
        submitting={deleteBusy}
        error={deleteError}
        onSubmit={handleDeleteCard}
      />

      <FormDialog
        open={confirmCloseDelete}
        onOpenChange={(open) => {
          if (open || caseActionLoading) return;
          setConfirmCloseDelete(false);
          focus.restore();
        }}
        title="Close the case and delete both items?"
        description="Both reports and their photos are deleted permanently. It can't be undone."
        submitLabel="Close case and delete"
        destructive
        submitting={caseActionLoading}
        onSubmit={() => handleCloseCase(true)}
      />
    </PageShell>
  );
}

export default LostFound;
