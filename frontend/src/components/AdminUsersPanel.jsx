import { useEffect, useState } from "react";
import { fetchAdminUsers, linkProfessorUser, unlinkProfessorUser } from "../api/admin";
import { fetchProfessors } from "../api/professors";

/** Manual professor picker for a user whose email matches no professor record. */
function ProfessorPicker({ onPick, busy }) {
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
        aria-label="Search professors to link"
        placeholder="Search professors to link…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {matches.map((p) => (
        <div className="admin-list-row" key={p.id}>
          <span>
            {p.name} <span className="tt-meta">· {p.department}</span>
          </span>
          <button type="button" className="btn secondary" disabled={busy} onClick={() => onPick(p)}>
            Link
          </button>
        </div>
      ))}
    </div>
  );
}

/** Users with their email-format flag. A professor whose official email
 * matches is only suggested: linking (which grants the faculty role) always
 * takes the admin's click. */
function AdminUsersPanel({ token }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pickerFor, setPickerFor] = useState(null);

  function load() {
    fetchAdminUsers(token, search.trim())
      .then(setUsers)
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    const timeout = setTimeout(load, 250);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, search]);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setPickerFor(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function link(user, professorId, professorName) {
    if (!window.confirm(`Link ${user.full_name} (${user.email}) to ${professorName}? This gives them the faculty role.`)) return;
    run(() => linkProfessorUser(token, professorId, user.id));
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel-header">
        <h2>Users</h2>
        <span>{users.length} shown</span>
      </div>

      <div className="admin-panel-toolbar">
        <input
          type="text"
          aria-label="Search users"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <div className="admin-list">
        {users.map((u) => (
          <div className="admin-list-row" key={u.id}>
            <div>
              <strong>{u.full_name}</strong> <span className="tt-meta">· {u.role}</span>
              <div className="tt-meta">
                {u.email}
                {u.program_code && u.admission_year && ` · ${u.program_code.toUpperCase()} ${u.admission_year}`}
                {u.year_of_study && ` · year ${u.year_of_study}`}
              </div>
              {u.email_format === "unrecognised" && <span className="admin-flag">Email format not recognised</span>}
              {u.linked_professor_id && <div className="tt-meta">Linked to professor: {u.linked_professor_name}</div>}
              {u.suggested_professor_id && (
                <div className="tt-meta">Suggested (same email): {u.suggested_professor_name}</div>
              )}
              {pickerFor === u.id && <ProfessorPicker busy={busy} onPick={(p) => link(u, p.id, p.name)} />}
            </div>
            <div className="admin-list-row-actions">
              {u.linked_professor_id ? (
                <button
                  type="button"
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => run(() => unlinkProfessorUser(token, u.linked_professor_id))}
                >
                  Unlink
                </button>
              ) : (
                <>
                  {u.suggested_professor_id && (
                    <button
                      type="button"
                      className="btn primary"
                      disabled={busy}
                      onClick={() => link(u, u.suggested_professor_id, u.suggested_professor_name)}
                    >
                      Link suggested
                    </button>
                  )}
                  {u.role !== "admin" && (
                    <button
                      type="button"
                      className="btn secondary"
                      aria-expanded={pickerFor === u.id}
                      onClick={() => setPickerFor(pickerFor === u.id ? null : u.id)}
                    >
                      {pickerFor === u.id ? "Cancel" : "Link professor…"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
        {users.length === 0 && <p>No users match.</p>}
      </div>
    </div>
  );
}

export default AdminUsersPanel;
