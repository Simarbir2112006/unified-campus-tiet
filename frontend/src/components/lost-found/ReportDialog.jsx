import { useState } from "react";
import { PackageCheck, PackageSearch, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createReport } from "../../api/lostFound";
import { FormDialog } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { emptyReport, reportFormData, today, validateReport } from "./report";

const COPY = {
  LOST: {
    label: "I lost something",
    Icon: PackageSearch,
    itemLabel: "Lost item",
    locationLabel: "Where was it lost?",
    descriptionPlaceholder: "Describe the item and any identifying details",
    toast: "Your lost item report is up.",
  },
  FOUND: {
    label: "I found something",
    Icon: PackageCheck,
    itemLabel: "Found item",
    locationLabel: "Where was it found?",
    descriptionPlaceholder: "Describe the item and where you found it",
    toast: "Your found item report is up. Thank you for handing it in.",
  },
};

/** The report form (one form for lost and found) in a dialog. Calls `onSubmitted` after a successful upload. */
export function ReportDialog({ open, onOpenChange, onSubmitted }) {
  const [form, setForm] = useState(() => emptyReport());
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [fileKey, setFileKey] = useState(0); // remounts the file input so "Remove" clears it
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const copy = COPY[form.type];

  const update = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const setPhoto = (file) => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleSubmit = async (event) => {
    const found = validateReport(form);
    setErrors(found);
    if (Object.keys(found).length) {
      const formEl = event.currentTarget;
      requestAnimationFrame(() => formEl.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createReport(reportFormData(form, photoFile));
      toast.success(copy.toast);
      setForm(emptyReport(form.type));
      setPhoto(null);
      setFileKey((k) => k + 1);
      onOpenChange(false);
      onSubmitted();
    } catch (err) {
      setError(err.message || "Couldn't send your report. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Report an item"
      description="Tell the campus what you lost or found. Your contact number is shown on the report so the owner or finder can reach you."
      submitLabel="Send report"
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
      className="sm:max-w-xl"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-small font-semibold text-ink-900">What happened?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(COPY).map(([type, { label, Icon }]) => (
            <label
              key={type}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border px-4 py-2 text-small font-semibold transition-colors has-[:focus-visible]:shadow-[0_0_0_2px_var(--color-cream-50),0_0_0_4px_var(--color-burgundy-700)]",
                form.type === type ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white text-ink-900 hover:border-primary hover:bg-tint"
              )}
            >
              <input type="radio" name="report-type" value={type} checked={form.type === type} onChange={update("type")} className="sr-only" />
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" error={errors.name}>
          <Input autoComplete="name" value={form.name} onChange={update("name")} />
        </Field>
        <Field label="Roll number" error={errors.roll}>
          <Input value={form.roll} onChange={update("roll")} />
        </Field>
      </div>

      <Field label="Contact number" hint="10 digits, no spaces." error={errors.contact}>
        <Input type="tel" inputMode="numeric" autoComplete="tel" value={form.contact} onChange={update("contact")} />
      </Field>

      <Field label={copy.itemLabel} error={errors.item}>
        <Input placeholder="For example, black wallet, AirPods, ID card" value={form.item} onChange={update("item")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={copy.locationLabel} error={errors.location}>
          <Input placeholder="For example, library, C block" value={form.location} onChange={update("location")} />
        </Field>
        <Field label="Date" error={errors.date}>
          <Input type="date" max={today()} value={form.date} onChange={update("date")} />
        </Field>
      </div>

      <Field label="Description" error={errors.description}>
        <Textarea rows={4} placeholder={copy.descriptionPlaceholder} value={form.description} onChange={update("description")} />
      </Field>

      <Field label="Photo (optional)" hint="JPEG, PNG, WEBP or GIF, up to 5 MB.">
        <Input
          key={fileKey}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => e.target.files[0] && setPhoto(e.target.files[0])}
          className="h-auto py-2 file:mr-3 file:min-h-9 file:cursor-pointer file:rounded-pill file:border-0 file:bg-tint file:px-4 file:text-small file:font-semibold file:text-primary"
        />
      </Field>

      {photoPreview && (
        <div className="flex items-center gap-4 rounded-field border border-border bg-white p-3">
          <img src={photoPreview} alt={`${copy.itemLabel} preview`} className="size-20 shrink-0 rounded-chip object-cover" />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <p className="w-full truncate text-small text-ink-600">{photoFile?.name}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-4"
              onClick={() => {
                setPhoto(null);
                setFileKey((k) => k + 1);
              }}
            >
              <Trash2 aria-hidden="true" />
              Remove photo
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}
