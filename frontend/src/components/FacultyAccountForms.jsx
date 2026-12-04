import { useEffect, useState } from "react";
import { createFacultyAccount } from "../api/admin";
import { fetchProfessors } from "../api/professors";

// Client hint only; the backend's is_valid_thapar_email decides.
const THAPAR_EMAIL = /^[a-z0-9._%+-]+@thapar\.edu$/i;

/** Search professors without a linked account and pick one. */
export function ProfessorPicker({ onPick, busy, actionLabel = "Link" }) {
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState([]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (search.trim().length < 2) return setMatches([]);
      fetchProfessors({ search: search.trim() })
        .then((page) => setMatches(page.items.filter((p) => !p.linked_user_id).slice(0, 5)))
        .catch(() => setMatches([]));
    }, 250);
    return () => clearTimeout(timeout);
  }, [search]);

  return (
    <div className="admin-user-picker">
      <input
        type="text"
        aria-label="Search professors"
        placeholder="Search professors without an account…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {matches.map((p) => (
        <div className="admin-list-row" key={p.id}>
          <span>
            {p.name} <span className="tt-meta">· {p.department}</span>
          </span>
          <button type="button" className="btn secondary" disabled={busy} onClick={() => onPick(p)}>
            {actionLabel}
          </button>
        </div>
      ))}
    </div>
  );
}

/** The set-password link, shown once: the server keeps only its hash. */
export function OneTimeLink({ result, onDone }) {
  const url = `${window.location.origin}${result.set_password_path}`;
  const [copied, setCopied] = useState(false);

  return (
    <div className="admin-one-time-link" role="status">
      <strong>Set-password link for {result.email}</strong>
      <p className="tt-meta">
        Shown only once. Copy it now and send it to them; it works once and expires{" "}
        {new Date(result.expires_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.
      </p>
      <div className="admin-one-time-link-row">
        <input type="text" readOnly value={url} aria-label="Set-password link" onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn primary"
          onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="btn secondary" onClick={onDone}>
          Done
        </button>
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
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  function pick(p) {
    setProfessor(p);
    const ok = THAPAR_EMAIL.test((p.official_email || "").trim());
    setEmail(ok ? p.official_email.trim().toLowerCase() : "");
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const created = await createFacultyAccount(token, professor.id, email.trim());
      setResult(created);
      onCreated?.(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (result) return <OneTimeLink result={result} onDone={onCancel} />;

  return (
    <div className="admin-create-faculty">
      <h3>Create faculty account</h3>
      {!professor ? (
        <ProfessorPicker busy={busy} onPick={pick} actionLabel="Choose" />
      ) : (
        <form onSubmit={submit} className="form-group">
          <p>
            <strong>{professor.name}</strong> <span className="tt-meta">· {professor.department}</span>
          </p>
          <label htmlFor="create-faculty-email">Account email</label>
          <input
            id="create-faculty-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
          />
          {!usable && (
            <small className="field-hint">
              {listed
                ? `The listed email (${listed}) is not a usable @thapar.edu address. Enter their @thapar.edu address.`
                : "This professor has no email on record. Enter their @thapar.edu address."}
            </small>
          )}
          <small className="field-hint">They will set their own password from a single-use link (valid 72 hours).</small>
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          <div className="admin-list-row-actions">
            <button type="submit" className="btn primary" disabled={busy || !email.trim()}>
              Create account
            </button>
            {!fixedProfessor && (
              <button type="button" className="btn secondary" onClick={() => setProfessor(null)}>
                Pick another professor
              </button>
            )}
            {onCancel && (
              <button type="button" className="btn secondary" onClick={onCancel}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
