import { useEffect, useState } from "react";
import { CircleCheck, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InlineAlert } from "@/components/patterns";
import { createFacultyAccount } from "../api/admin";
import { fetchProfessors } from "../api/professors";

// Client hint only; the backend's is_valid_thapar_email decides.
const THAPAR_EMAIL = /^[a-z0-9._%+-]+@thapar\.edu$/i;
// Stands in for the browser's type="email" check the old form relied on.
const ANY_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Search professors without a linked account and pick one. */
export function ProfessorPicker({ onPick, busy }) {
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState([]);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (search.trim().length < 2) {
        setMatches([]);
        return setStatus("idle");
      }
      setStatus("loading");
      fetchProfessors({ search: search.trim() })
        .then((page) => {
          setMatches(page.items.filter((p) => !p.linked_user_id).slice(0, 5));
          setStatus("done");
        })
        .catch(() => {
          setMatches([]);
          setStatus("error");
        });
    }, 250);
    return () => clearTimeout(timeout);
  }, [search]);

  return (
    <Field label="Professor" hint="Type at least 2 letters. Only professors without an account are listed.">
      <Combobox
        value={search}
        onValueChange={setSearch}
        options={matches.map((p) => ({ value: String(p.id), label: p.name, description: p.department, professor: p }))}
        status={status}
        onSelect={(option) => onPick(option.professor)}
        allowFreeText={false}
        disabled={busy}
        placeholder="Search professors without an account"
        listLabel="Professors"
        emptyText="No professor without an account matches."
        errorText="Couldn't search professors. Try again."
      />
    </Field>
  );
}

/** The set-password link, shown once: the server keeps only its hash. */
export function OneTimeLink({ result, onDone }) {
  const url = `${window.location.origin}${result.set_password_path}`;
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true);
        toast.success("Link copied");
      })
      .catch(() => toast.error("Couldn't copy the link. Select it and copy it by hand."));
  }

  return (
    <div role="status" className="flex flex-col gap-4 rounded-card border border-success/35 bg-success/8 p-5">
      <div className="flex items-start gap-2">
        <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-semibold break-words text-ink-900">Set-password link for {result.email}</p>
          <p className="text-small text-ink-600">
            Shown only once. Copy it now and send it to them; it works once and expires{" "}
            {new Date(result.expires_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.
          </p>
        </div>
      </div>
      <Field label="Set-password link" labelHidden>
        <Input readOnly value={url} onFocus={(e) => e.target.select()} className="bg-white" />
      </Field>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={copy}>
          <Copy aria-hidden="true" />
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

/** Admin: create a faculty account linked to a professor. Without a
 * `professor` prop the admin first picks one. */
export function CreateFacultyAccount({ token, professor: fixedProfessor, onCreated, onCancel }) {
  const [professor, setProfessor] = useState(fixedProfessor || null);
  const listed = professor?.official_email || "";
  const usable = THAPAR_EMAIL.test(listed.trim());
  const [email, setEmail] = useState(usable ? listed.trim().toLowerCase() : "");
  const [emailError, setEmailError] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  function pick(p) {
    setProfessor(p);
    const ok = THAPAR_EMAIL.test((p.official_email || "").trim());
    setEmail(ok ? p.official_email.trim().toLowerCase() : "");
    setEmailError(null);
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    const value = email.trim();
    if (!value) return setEmailError("Enter their @thapar.edu email.");
    if (!ANY_EMAIL.test(value)) return setEmailError("Enter a valid email address, like name@thapar.edu.");
    setEmailError(null);
    setBusy(true);
    try {
      const created = await createFacultyAccount(token, professor.id, value);
      setResult(created);
      onCreated?.(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (result) return <OneTimeLink result={result} onDone={onCancel} />;

  if (!professor) {
    return (
      <div className="flex flex-col gap-5">
        <ProfessorPicker busy={busy} onPick={pick} />
        {onCancel && (
          <div className="flex justify-end">
            <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-border bg-cream-50 px-4 py-3">
        <p className="min-w-0 break-words">
          <span className="font-semibold text-ink-900">{professor.name}</span>
          {professor.department && <span className="block text-small text-ink-600">{professor.department}</span>}
        </p>
        {!fixedProfessor && (
          <Button type="button" variant="link" onClick={() => setProfessor(null)}>
            Pick another professor
          </Button>
        )}
      </div>
      <Field
        label="Account email"
        error={emailError}
        hint={
          <>
            {!usable &&
              (listed
                ? `The listed email (${listed}) is not a usable @thapar.edu address. Enter their @thapar.edu address. `
                : "This professor has no email on record. Enter their @thapar.edu address. ")}
            They will set their own password from a single-use link (valid 72 hours).
          </>
        }
      >
        <Input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required />
      </Field>
      {error && <InlineAlert>{error}</InlineAlert>}
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        )}
        <Button type="submit" loading={busy}>Create account</Button>
      </div>
    </form>
  );
}
