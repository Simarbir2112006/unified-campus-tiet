import { useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useReturnFocus } from "./admin/admin1-return-focus";
import { DataTable, ErrorState, FilterBar, FormDialog, InlineAlert, Pager } from "@/components/patterns";

const EMPTY_VALUES = (fields) =>
  Object.fromEntries(fields.map((field) => [field.key, ""]));

/** One form control per field: a select when the field lists options, a
 * textarea for long text, otherwise an input of the field's type (text by default). */
function FieldInput({ field, value, onChange, required, ...aria }) {
  if (field.options) {
    return (
      <Select {...aria} value={value} onValueChange={onChange} required={required}>
        <SelectTrigger>
          <SelectValue placeholder="Choose…" />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((option) => (
            <SelectItem key={option} value={option} className="capitalize">{option}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  if (field.type === "textarea") {
    return <Textarea {...aria} value={value} onChange={(e) => onChange(e.target.value)} required={required} rows={3} />;
  }
  return (
    <Input
      {...aria}
      type={field.type || "text"}
      step={field.type === "number" ? "any" : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
    />
  );
}

function AdminResourcePanel({
  title,
  singular,
  fields,
  columns,
  titleField,
  fetchList,
  onCreate,
  onUpdate,
  onDelete,
  onReimport,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // { mode: "create" | "edit" | "delete", item }
  const [dialog, setDialog] = useState(null);
  const [values, setValues] = useState(EMPTY_VALUES(fields));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const focus = useReturnFocus();

  const [reimportStatus, setReimportStatus] = useState(null);
  const [reimporting, setReimporting] = useState(false);

  function load() {
    setLoading(true);
    setError(null);
    fetchList({ search, page })
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
        setPageCount(data.limit ? Math.max(1, Math.ceil(data.total / data.limit)) : 1);
      })
      .catch(() => setError(`Couldn't load ${title.toLowerCase()}. Check your connection and try again.`))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timeout = setTimeout(load, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page]);

  function changeSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function cleanPayload(raw) {
    const payload = {};
    for (const field of fields) {
      const value = raw[field.key];
      if (value === "" || value === undefined || value === null) continue;
      payload[field.key] = field.type === "number" ? Number(value) : value;
    }
    return payload;
  }

  function openDialog(mode, item = null) {
    focus.remember();
    setValues(item ? Object.fromEntries(fields.map((field) => [field.key, item[field.key] ?? ""])) : EMPTY_VALUES(fields));
    setFieldErrors({});
    setFormError(null);
    setDialog({ mode, item });
  }

  function closeDialog() {
    setDialog(null);
    focus.restore();
  }

  async function handleSubmit() {
    const { mode, item } = dialog;
    setFormError(null);
    if (mode === "create") {
      // The old form relied on the browser's `required` check; same rule here.
      const missing = Object.fromEntries(
        fields.filter((f) => f.required && String(values[f.key] ?? "").trim() === "").map((f) => [f.key, `Enter the ${f.label.toLowerCase()}.`])
      );
      setFieldErrors(missing);
      if (Object.keys(missing).length) return;
    }
    setSubmitting(true);
    try {
      if (mode === "create") {
        await onCreate(cleanPayload(values));
        toast.success(`${singular} added`);
        closeDialog();
        // Search for what was just created so it's visible on the (possibly
        // large, alphabetically-sorted) first page instead of silently
        // landing somewhere off-screen.
        changeSearch(values[titleField]);
      } else if (mode === "edit") {
        await onUpdate(item.id, cleanPayload(values));
        toast.success("Changes saved");
        closeDialog();
        load();
      } else {
        await onDelete(item.id);
        toast.success(`${singular} deleted`);
        closeDialog();
        load();
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReimport() {
    setReimporting(true);
    setReimportStatus(null);
    try {
      const stats = await onReimport();
      setReimportStatus({
        tone: "success",
        text: `${stats.created} created, ${stats.updated} updated, ${stats.unchanged} unchanged, ${stats.rejected} rejected.`,
      });
      load();
    } catch (err) {
      setReimportStatus({ tone: "error", text: `Re-import failed: ${err.message}` });
    } finally {
      setReimporting(false);
    }
  }

  const tableColumns = (columns || fields.slice(0, 4).map((f) => f.key)).map((key, index) => ({
    key,
    header: fields.find((f) => f.key === key).label,
    sortable: true,
    className: index === 0 ? "min-w-48 font-semibold text-ink-900" : "min-w-44 tabular-nums",
    cell: (row) => row[key] ?? <span className="text-ink-600">-</span>,
  }));

  const singularLower = singular.toLowerCase();
  const dialogTitle = dialog?.mode === "create" ? `Add ${singularLower}` : dialog?.mode === "edit" ? `Edit ${singularLower}` : `Delete ${singularLower}?`;

  return (
    <section aria-labelledby={`admin-${title}`} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id={`admin-${title}`} className="font-display text-h3 font-semibold text-wine-900">{title}</h2>
        <div className="flex flex-wrap gap-3">
          {onReimport && (
            <Button variant="secondary" onClick={handleReimport} loading={reimporting}>
              <RefreshCw aria-hidden="true" />
              {reimporting ? "Re-importing…" : "Re-import from dataset"}
            </Button>
          )}
          <Button onClick={() => openDialog("create")}>
            <Plus aria-hidden="true" />
            Add {singularLower}
          </Button>
        </div>
      </div>

      {reimportStatus && <InlineAlert tone={reimportStatus.tone}>{reimportStatus.text}</InlineAlert>}

      <FilterBar
        search={{ value: search, onChange: changeSearch, placeholder: `Search ${title.toLowerCase()}`, label: `Search ${title.toLowerCase()}` }}
        count={loading ? undefined : `${total} total`}
      />

      {error ? (
        <ErrorState title={`Couldn't load ${title.toLowerCase()}`} onRetry={load}>{error}</ErrorState>
      ) : (
        <DataTable
          caption={title}
          columns={tableColumns}
          rows={items}
          loading={loading && !items.length}
          rowLabel={(row) => row[titleField]}
          rowActions={(row) => [
            { label: "Edit", icon: Pencil, onSelect: () => openDialog("edit", row) },
            { label: "Delete", icon: Trash2, destructive: true, onSelect: () => openDialog("delete", row) },
          ]}
          empty={{
            title: `No ${title.toLowerCase()} found`,
            body: search ? "Nothing matches this search. Try another word or clear the search." : `Add the first ${singularLower} to get started.`,
          }}
        />
      )}

      <Pager page={page} pageCount={pageCount} onPageChange={setPage} />

      <FormDialog
        open={!!dialog}
        onOpenChange={(open) => !open && closeDialog()}
        title={dialogTitle}
        description={
          dialog?.mode === "delete"
            ? `"${dialog.item[titleField]}" will be removed. This cannot be undone.`
            : dialog?.mode === "create"
              ? "Fields marked with an asterisk are required."
              : "Blank fields keep their current value."
        }
        submitLabel={dialog?.mode === "create" ? `Add ${singularLower}` : dialog?.mode === "edit" ? "Save changes" : `Delete ${singularLower}`}
        destructive={dialog?.mode === "delete"}
        submitting={submitting}
        error={formError}
        onSubmit={handleSubmit}
        className="max-h-[90dvh] overflow-y-auto"
      >
        {dialog && dialog.mode !== "delete" &&
          fields.map((field) => {
            const required = dialog.mode === "create" && field.required;
            return (
              <Field
                key={field.key}
                label={
                  <>
                    {field.label}
                    {required && <span aria-hidden="true" className="text-danger"> *</span>}
                  </>
                }
                hint={field.hint}
                error={fieldErrors[field.key]}
              >
                <FieldInput
                  field={field}
                  value={values[field.key] ?? ""}
                  onChange={(value) => setValues((v) => ({ ...v, [field.key]: value }))}
                  required={required}
                />
              </Field>
            );
          })}
      </FormDialog>
    </section>
  );
}

export default AdminResourcePanel;
