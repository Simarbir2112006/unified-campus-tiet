import { useEffect, useState } from "react";
import { CalendarCheck2, FilePen, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { listTimetableVersions, publishTimetableVersion, uploadTimetable } from "../api/timetable";
import { DataTable, ErrorState, FormDialog, InlineAlert, StatusBadge } from "@/components/patterns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatWhen } from "./admin/admin2-utils";

const COLUMNS = [
  { key: "label", header: "Version", sortable: true, className: "min-w-48 font-medium text-ink-900 break-words" },
  { key: "uploaded_at", header: "Uploaded (IST)", sortable: true, className: "whitespace-nowrap tabular-nums", cell: (v) => formatWhen(v.uploaded_at) },
  { key: "published_at", header: "Last published (IST)", sortable: true, className: "whitespace-nowrap tabular-nums", cell: (v) => (v.published_at ? formatWhen(v.published_at) : <span className="text-ink-600">Not yet</span>) },
  {
    key: "status",
    header: "Status",
    sortable: true,
    sortValue: (v) => (v.is_published ? "Published" : "Draft"),
    cell: (v) =>
      v.is_published ? (
        <StatusBadge status="active">Published</StatusBadge>
      ) : (
        <Badge>
          <FilePen aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
          Draft
        </Badge>
      ),
  },
];

function TimetableAdminPanel({ token }) {
  const [versions, setVersions] = useState(null);
  const [versionsError, setVersionsError] = useState(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [error, setError] = useState(null);
  const [publishTarget, setPublishTarget] = useState(null); // { id, label }
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState(null);

  function loadVersions() {
    listTimetableVersions(token)
      .then((rows) => {
        setVersions(rows);
        setVersionsError(null);
      })
      .catch((err) => setVersionsError(err.message || "Couldn't load timetable versions."));
  }

  useEffect(() => loadVersions(), [token]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleUpload(event) {
    const form = event.currentTarget;
    if (!file) return setFileError("Choose an .xlsx workbook to upload.");
    setUploading(true);
    setError(null);
    setUploadResult(null);
    try {
      const result = await uploadTimetable(token, file);
      setUploadResult(result);
      toast.success("Timetable uploaded as a draft");
      loadVersions();
    } catch (err) {
      setError(err.message || "Upload failed. Check the file and try again.");
    } finally {
      setUploading(false);
      setFile(null);
      form.reset();
    }
  }

  function openPublish(version) {
    setPublishError(null);
    setPublishTarget(version);
  }

  async function handlePublish() {
    setPublishing(true);
    setPublishError(null);
    try {
      await publishTimetableVersion(token, publishTarget.id);
      toast.success(`${publishTarget.label} is now the live timetable`);
      setPublishTarget(null);
      loadVersions();
    } catch (err) {
      setPublishError(err.message || "Couldn't publish this version. Try again.");
    } finally {
      setPublishing(false);
    }
  }

  const uploadedVersion = uploadResult && versions?.find((v) => v.id === uploadResult.version_id);

  return (
    <section aria-labelledby="admin-timetable-title" className="ui flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id="admin-timetable-title" className="font-display text-h3 font-semibold text-wine-900">Timetable</h2>
        <p className="text-body text-ink-600">Upload the semester workbook, check what changed, then publish it for everyone.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload a timetable</CardTitle>
          <CardDescription>Uploading creates a draft. Students and faculty only see it after you publish.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form noValidate onSubmit={(e) => { e.preventDefault(); handleUpload(e); }} className="flex flex-col gap-3 md:flex-row md:items-start">
            <Field label="Timetable workbook" hint="An .xlsx file in the official timetable format." error={fileError} className="min-w-0 flex-1">
              <Input
                type="file"
                accept=".xlsx"
                disabled={uploading}
                onChange={(e) => { setFile(e.target.files[0] || null); setFileError(null); }}
                className="py-2.5 file:mr-3 file:rounded-chip file:bg-tint file:px-3 file:py-1 file:text-small file:font-semibold file:text-primary"
              />
            </Field>
            <Button type="submit" loading={uploading} className="md:mt-8">
              {!uploading && <Upload aria-hidden="true" />}
              {uploading ? "Uploading and parsing" : "Upload"}
            </Button>
          </form>

          {error && <InlineAlert>{error}</InlineAlert>}

          {uploadResult && (
            <div className="flex flex-col gap-3 rounded-field border border-border bg-cream-50 p-4">
              <InlineAlert tone="success">
                Parsed <span className="tabular-nums">{uploadResult.groups_count}</span> groups and{" "}
                <span className="tabular-nums">{uploadResult.entries_count}</span> entries.
              </InlineAlert>
              <p className="text-small text-ink-600 tabular-nums">
                Compared with the live timetable: {uploadResult.diff.groups_added.length} groups added,{" "}
                {uploadResult.diff.groups_removed.length} groups removed.
              </p>
              {uploadResult.warnings.length > 0 && (
                <InlineAlert tone="warning">
                  <p className="font-semibold">
                    {uploadResult.warnings.length} {uploadResult.warnings.length === 1 ? "warning" : "warnings"} while parsing
                  </p>
                  <ul className="mt-1 list-disc pl-5 font-normal">
                    {uploadResult.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </InlineAlert>
              )}
              {!uploadedVersion?.is_published && (
                <div>
                  <Button variant="secondary" onClick={() => openPublish({ id: uploadResult.version_id, label: uploadedVersion?.label || "This version" })}>
                    <CalendarCheck2 aria-hidden="true" />
                    Publish this version
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <h3 className="font-display text-h3 font-semibold text-wine-900">Versions</h3>
        {versionsError ? (
          <ErrorState title="Couldn't load timetable versions" onRetry={() => { setVersionsError(null); setVersions(null); loadVersions(); }}>
            Check your connection and try again.
          </ErrorState>
        ) : (
          <DataTable
            caption="Timetable versions"
            columns={COLUMNS}
            rows={versions || []}
            loading={!versions}
            pageSize={10}
            rowLabel={(v) => v.label}
            rowActions={(v) => (v.is_published ? [] : [{ label: "Publish", icon: CalendarCheck2, onSelect: () => openPublish(v) }])}
            empty={{ icon: FileSpreadsheet, title: "No timetable uploaded yet", body: "Upload the semester workbook above to create the first draft." }}
          />
        )}
      </div>

      <FormDialog
        open={!!publishTarget}
        onOpenChange={(open) => !open && setPublishTarget(null)}
        title="Publish this timetable?"
        description={`${publishTarget?.label || "This version"} becomes the live timetable for every student and professor straight away. The current one moves back to draft.`}
        submitLabel="Publish timetable"
        submitting={publishing}
        error={publishError}
        onSubmit={handlePublish}
      />
    </section>
  );
}

export default TimetableAdminPanel;
