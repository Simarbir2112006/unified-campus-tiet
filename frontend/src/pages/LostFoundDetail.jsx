import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CalendarDays, Info, MapPin, MessageSquare, PackageCheck, PackageSearch, Phone, RefreshCw, SearchX, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  deleteReport,
  fetchReport,
  photoUrl,
  updateReportStatus,
} from "../api/lostFound";
import { useAuth } from "../context/AuthContext";
import { GuestLocked } from "../components/GuestMode";
import { formatReportDate } from "../components/lost-found/report";
import { useReturnFocus } from "../components/lost-found/useReturnFocus";
import { DetailLayout, EmptyState, ErrorState, FormDialog, PageBody, PageHeader, PageShell, StatusBadge } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

const BACK = { label: "Lost and found", to: "/lost-found" };

const STATUS_OPTIONS = [
  { value: "OPEN", label: "Open" },
  { value: "CLAIMED", label: "Claimed (owner found, handover pending)" },
  { value: "RESOLVED", label: "Resolved" },
];

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="relative min-h-10 min-w-0 pl-13">
      <dt className="text-small text-ink-600">
        <span className="absolute top-0 left-0 grid size-10 place-items-center rounded-pill bg-blush-100 text-primary">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        {label}
      </dt>
      <dd className="font-medium break-words text-ink-900">{children}</dd>
    </div>
  );
}

function LostFoundDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const isAdmin = user?.role === "admin";

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [dialog, setDialog] = useState(null); // "status" | "delete" | null
  const [nextStatus, setNextStatus] = useState("");
  const focus = useReturnFocus();

  useEffect(() => {
    let cancelled = false;

    async function loadReport() {
      setLoading(true);
      setNotFound(false);
      setError(null);

      try {
        const data = await fetchReport(id);
        if (cancelled) return;

        if (data === null) {
          setNotFound(true);
        } else {
          setReport(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Couldn't load this report.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadReport();

    return () => {
      cancelled = true;
    };
  }, [id, retryKey]);

  const openDialog = (name) => {
    focus.remember();
    setActionError(null);
    setNextStatus(report.status);
    setDialog(name);
  };
  const closeDialog = (open) => {
    if (open || actionBusy) return;
    setDialog(null);
    focus.restore();
  };

  const handleStatus = async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      setReport(await updateReportStatus(report.id, nextStatus));
      toast.success("Status updated.");
      setDialog(null);
      focus.restore();
    } catch (err) {
      setActionError(err.message || "Couldn't update the status. Try again.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      await deleteReport(report.id);
      toast.success(`Deleted "${report.item_name}" from lost and found.`);
      navigate("/lost-found");
    } catch (err) {
      setActionError(err.message || "Couldn't delete this report. Try again.");
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <PageShell>
        <PageHeader breadcrumb={[BACK, { label: "Report" }]} title="Loading report…" />
        <div aria-busy="true">
          <DetailLayout
            main={<Skeleton className="aspect-[4/3] rounded-card" />}
            side={<Skeleton className="h-72 rounded-card" />}
          />
        </div>
      </PageShell>
    );
  }

  if (notFound || error) {
    return (
      <PageShell>
        <PageHeader breadcrumb={[BACK, { label: notFound ? "Not found" : "Error" }]} title={notFound ? "Report not found" : "Couldn't load this report"} />
        <PageBody>
          {notFound ? (
            <EmptyState
              icon={SearchX}
              headingLevel="h2"
              title="This report isn't here"
              action={<Button asChild variant="secondary"><Link to="/lost-found">Back to lost and found</Link></Button>}
            >
              It doesn't exist or may have been removed after the case was closed.
            </EmptyState>
          ) : (
            <ErrorState title="Something went wrong" onRetry={() => setRetryKey((k) => k + 1)}>
              <p>{error}</p>
              <p>Check your connection and try again.</p>
            </ErrorState>
          )}
        </PageBody>
      </PageShell>
    );
  }

  const isLost = report.type === "LOST";
  const PlaceholderIcon = isLost ? PackageSearch : PackageCheck;
  const firstName = report.reporter_name?.split(" ")[0] || "the reporter";

  return (
    <PageShell>
      <PageHeader
        breadcrumb={[BACK, { label: report.item_name }]}
        eyebrow={isLost ? "Lost item" : "Found item"}
        title={report.item_name}
        description={`${report.location} · ${formatReportDate(report.date)}`}
      />

      <DetailLayout
        main={
          <>
            <Card className="overflow-hidden">
              <div className="relative aspect-[4/3] overflow-hidden bg-blush-100">
                {report.photo ? (
                  <img src={photoUrl(report.photo)} alt={`Photo of ${report.item_name}`} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center gap-2 text-primary">
                    <div className="flex flex-col items-center gap-2">
                      <PlaceholderIcon aria-hidden="true" className="size-14" strokeWidth={1.25} />
                      <p className="text-small text-ink-600">No photo was added</p>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            <Card as="section" aria-labelledby="about-heading">
              <CardHeader>
                <CardTitle as="h2" id="about-heading">About this item</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <p className="text-body break-words whitespace-pre-line text-ink-900">{report.description}</p>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Detail icon={MapPin} label={isLost ? "Lost at" : "Found at"}>{report.location}</Detail>
                  <Detail icon={CalendarDays} label="Date">
                    <time dateTime={report.date} className="tabular-nums">{formatReportDate(report.date)}</time>
                  </Detail>
                  {!isGuest && (
                    <>
                      <Detail icon={UserRound} label="Reported by">{report.reporter_name}</Detail>
                      <Detail icon={Phone} label="Contact number">
                        <a href={`tel:${report.contact_number}`} className="focus-ring rounded-chip text-primary tabular-nums underline-offset-4 hover:underline">
                          {report.contact_number}
                        </a>
                      </Detail>
                    </>
                  )}
                </dl>
              </CardContent>
            </Card>
          </>
        }
        side={
          <>
            <Card as="section" aria-labelledby="status-heading">
              <CardHeader>
                <CardTitle as="h2" id="status-heading">Status</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={report.type} />
                  <StatusBadge status={report.status} />
                </div>
                {isGuest ? (
                  <GuestLocked label="Sign in to contact the reporter" />
                ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-small text-ink-600">
                    {isLost ? `Found it? Get in touch with ${firstName}.` : `Is it yours? Get in touch with ${firstName}.`}
                  </p>
                  <Button asChild>
                    <a href={`tel:${report.contact_number}`}>
                      <Phone aria-hidden="true" />
                      Call {firstName}
                    </a>
                  </Button>
                  <Button asChild variant="secondary">
                    <a href={`sms:${report.contact_number}`}>
                      <MessageSquare aria-hidden="true" />
                      Send a message
                    </a>
                  </Button>
                </div>
                )}
                {!isAdmin && report.status === "OPEN" && (
                  <p className="flex items-start gap-2 text-small text-ink-600">
                    <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    Cases are reviewed and closed by the system administrator once matched and claimed.
                  </p>
                )}
              </CardContent>
            </Card>

            {isAdmin && (
              <Card as="section" aria-labelledby="admin-heading">
                <CardHeader>
                  <p className="eyebrow-text text-burgundy-700">Admin</p>
                  <CardTitle as="h2" id="admin-heading">Manage this report</CardTitle>
                  <CardDescription>Update its status or remove it once the case is closed.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <Button variant="secondary" onClick={() => openDialog("status")}>
                    <RefreshCw aria-hidden="true" />
                    Change status
                  </Button>
                  <Button variant="ghost" className="text-danger hover:bg-danger/8" onClick={() => openDialog("delete")}>
                    <Trash2 aria-hidden="true" />
                    Delete item information
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        }
      />

      <FormDialog
        open={dialog === "status"}
        onOpenChange={closeDialog}
        title="Change status"
        description={`Set where "${report.item_name}" stands now.`}
        submitLabel="Update status"
        submitting={actionBusy}
        error={actionError}
        onSubmit={handleStatus}
      >
        <Field label="Status">
          <Select value={nextStatus} onValueChange={setNextStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormDialog>

      <FormDialog
        open={dialog === "delete"}
        onOpenChange={closeDialog}
        title={`Delete "${report.item_name}"?`}
        description="This permanently deletes the report, its photo and the reporter's contact details. It can't be undone."
        submitLabel="Delete item"
        destructive
        submitting={actionBusy}
        error={actionError}
        onSubmit={handleDelete}
      />
    </PageShell>
  );
}

export default LostFoundDetail;
