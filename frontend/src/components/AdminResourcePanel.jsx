import { useEffect, useState } from "react";

const EMPTY_VALUES = (fields) =>
  Object.fromEntries(fields.map((field) => [field.key, ""]));

/** One form control per field: a select when the field lists options,
 * otherwise an input of the field's type (text by default). */
function FieldInput({ field, id, value, onChange, required }) {
  if (field.options) {
    return (
      <select id={id} value={value} onChange={onChange} required={required}>
        <option value="">Choose…</option>
        {field.options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    );
  }
  return (
    <input
      id={id}
      type={field.type || "text"}
      step={field.type === "number" ? "any" : undefined}
      value={value}
      onChange={onChange}
      required={required}
    />
  );
}

function AdminResourcePanel({
  title,
  singular,
  fields,
  titleField,
  subtitleField,
  fetchList,
  onCreate,
  onUpdate,
  onDelete,
  onReimport,
}) {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [creating, setCreating] = useState(false);
  const [createValues, setCreateValues] = useState(EMPTY_VALUES(fields));
  const [formError, setFormError] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});

  const [reimportStatus, setReimportStatus] = useState(null);
  const [reimporting, setReimporting] = useState(false);

  function load() {
    setLoading(true);
    setError(null);
    fetchList({ search, page: 1 })
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
      })
      .catch(() => setError(`Could not load ${title.toLowerCase()}.`))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timeout = setTimeout(load, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function cleanPayload(values) {
    const payload = {};
    for (const field of fields) {
      const raw = values[field.key];
      if (raw === "" || raw === undefined) continue;
      payload[field.key] = field.type === "number" ? Number(raw) : raw;
    }
    return payload;
  }

  async function handleCreate(event) {
    event.preventDefault();
    setFormError(null);
    try {
      await onCreate(cleanPayload(createValues));
      const createdTitle = createValues[titleField];
      setCreateValues(EMPTY_VALUES(fields));
      setCreating(false);
      // Search for what was just created so it's visible on the (possibly
      // large, alphabetically-sorted) first page instead of silently
      // landing somewhere off-screen.
      setSearch(createdTitle);
    } catch (err) {
      setFormError(err.message);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setEditValues(
      Object.fromEntries(fields.map((field) => [field.key, item[field.key] ?? ""]))
    );
    setFormError(null);
  }

  async function handleUpdate(event, id) {
    event.preventDefault();
    setFormError(null);
    try {
      await onUpdate(id, cleanPayload(editValues));
      setEditingId(null);
      load();
    } catch (err) {
      setFormError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this record? This cannot be undone.")) return;
    try {
      await onDelete(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReimport() {
    setReimporting(true);
    setReimportStatus(null);
    try {
      const stats = await onReimport();
      setReimportStatus(
        `${stats.created} created, ${stats.updated} updated, ${stats.unchanged} unchanged, ${stats.rejected} rejected.`
      );
      load();
    } catch (err) {
      setReimportStatus(`Re-import failed: ${err.message}`);
    } finally {
      setReimporting(false);
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel-header">
        <h2>{title}</h2>
        <span>{total} total</span>
      </div>

      <div className="admin-panel-toolbar">
        <input
          type="text"
          placeholder={`Search ${title.toLowerCase()}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button type="button" className="btn secondary" onClick={() => setCreating((v) => !v)}>
          {creating ? "Cancel" : `+ Add ${singular}`}
        </button>

        {onReimport && (
          <button type="button" className="btn secondary" onClick={handleReimport} disabled={reimporting}>
            {reimporting ? "Re-importing…" : "Re-import from dataset"}
          </button>
        )}
      </div>

      {reimportStatus && <p className="admin-status">{reimportStatus}</p>}

      {creating && (
        <form className="admin-form" onSubmit={handleCreate}>
          {fields.map((field) => (
            <div className="form-group" key={field.key}>
              <label htmlFor={`new-${title}-${field.key}`}>{field.label}</label>
              <FieldInput
                field={field}
                id={`new-${title}-${field.key}`}
                value={createValues[field.key]}
                onChange={(e) =>
                  setCreateValues((v) => ({ ...v, [field.key]: e.target.value }))
                }
                required={field.required}
              />
            </div>
          ))}
          {formError && <p className="admin-error">{formError}</p>}
          <button type="submit" className="btn primary">
            Create
          </button>
        </form>
      )}

      {loading ? (
        <p>Loading…</p>
      ) : error ? (
        <p className="admin-error">{error}</p>
      ) : items.length === 0 ? (
        <p>No {title.toLowerCase()} found.</p>
      ) : (
        <div className="admin-list">
          {items.map((item) =>
            editingId === item.id ? (
              <form
                className="admin-form admin-list-row"
                key={item.id}
                onSubmit={(e) => handleUpdate(e, item.id)}
              >
                {fields.map((field) => (
                  <div className="form-group" key={field.key}>
                    <label htmlFor={`edit-${title}-${field.key}`}>{field.label}</label>
                    <FieldInput
                      field={field}
                      id={`edit-${title}-${field.key}`}
                      value={editValues[field.key] ?? ""}
                      onChange={(e) =>
                        setEditValues((v) => ({ ...v, [field.key]: e.target.value }))
                      }
                    />
                  </div>
                ))}
                {formError && <p className="admin-error">{formError}</p>}
                <div className="admin-list-row-actions">
                  <button type="submit" className="btn primary">
                    Save
                  </button>
                  <button type="button" className="btn secondary" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="admin-list-row" key={item.id}>
                <div>
                  <strong>{item[titleField]}</strong>
                  {subtitleField && <span> — {item[subtitleField]}</span>}
                </div>
                <div className="admin-list-row-actions">
                  <button type="button" className="btn secondary" onClick={() => startEdit(item)}>
                    Edit
                  </button>
                  <button type="button" className="btn secondary" onClick={() => handleDelete(item.id)}>
                    Delete
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

export default AdminResourcePanel;
