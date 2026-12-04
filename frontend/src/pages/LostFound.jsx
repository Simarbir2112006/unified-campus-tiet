import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  closeMatchedCase,
  createReport,
  deleteReport,
  fetchReports,
  photoUrl,
} from "../api/lostFound";
import { useAuth } from "../context/AuthContext";

function today() {
  return new Date().toISOString().split("T")[0];
}

function emptyFormState() {
  return {
    name: "",
    roll: "",
    contact: "",
    item: "",
    location: "",
    date: today(),
    description: "",
  };
}

function ReportForm({
  reportType,
  icon,
  title,
  subtitle,
  itemLabel,
  itemPlaceholder,
  locationLabel,
  locationPlaceholder,
  descriptionPlaceholder,
  submitLabel,
  onSubmitted,
}) {
  const [form, setForm] = useState(emptyFormState());
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);

  const idPrefix = reportType.toLowerCase();

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append("type", reportType);
    formData.append("item_name", form.item);
    formData.append("description", form.description);
    formData.append("location", form.location);
    formData.append("date", form.date);
    formData.append("reporter_name", form.name);
    formData.append("roll_number", form.roll);
    formData.append("contact_number", form.contact);
    if (photoFile) formData.append("photo", photoFile);

    try {
      await createReport(formData);
      setSubmitted(true);
      setForm(emptyFormState());
      setPhotoFile(null);
      setPhotoPreview(null);
      onSubmitted();
      setTimeout(() => setSubmitted(false), 4000);
    } catch (err) {
      setError(err.message || "Could not submit report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-card">

      <div className="form-heading">
        <span className="form-icon">{icon}</span>

        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>

        <div className="form-row">

          <div className="form-group">
            <label htmlFor={`${idPrefix}-name`}>Your Name</label>
            <input
              id={`${idPrefix}-name`}
              type="text"
              placeholder="Enter your name"
              required
              value={form.name}
              onChange={updateField("name")}
            />
          </div>

          <div className="form-group">
            <label htmlFor={`${idPrefix}-roll`}>Roll Number</label>
            <input
              id={`${idPrefix}-roll`}
              type="text"
              placeholder="Enter your roll number"
              required
              value={form.roll}
              onChange={updateField("roll")}
            />
          </div>

        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-contact`}>Contact Number</label>
          <input
            id={`${idPrefix}-contact`}
            type="tel"
            placeholder="Enter your contact number"
            pattern="[0-9]{10}"
            title="Please enter a valid 10-digit contact number"
            required
            value={form.contact}
            onChange={updateField("contact")}
          />
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-item`}>{itemLabel}</label>
          <input
            id={`${idPrefix}-item`}
            type="text"
            placeholder={itemPlaceholder}
            required
            value={form.item}
            onChange={updateField("item")}
          />
        </div>

        <div className="form-row">

          <div className="form-group">
            <label htmlFor={`${idPrefix}-location`}>{locationLabel}</label>
            <input
              id={`${idPrefix}-location`}
              type="text"
              placeholder={locationPlaceholder}
              required
              value={form.location}
              onChange={updateField("location")}
            />
          </div>

          <div className="form-group">
            <label htmlFor={`${idPrefix}-date`}>Date</label>
            <input
              id={`${idPrefix}-date`}
              type="date"
              required
              max={today()}
              value={form.date}
              onChange={updateField("date")}
            />
          </div>

        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-description`}>Description</label>
          <textarea
            id={`${idPrefix}-description`}
            rows="4"
            placeholder={descriptionPlaceholder}
            required
            value={form.description}
            onChange={updateField("description")}
          />
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-photo`}>Upload a Photo</label>

          <input
            id={`${idPrefix}-photo`}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-describedby={`${idPrefix}-photo-hint`}
            onChange={handlePhotoChange}
          />

          <small id={`${idPrefix}-photo-hint`} className="tt-meta">
            JPEG, PNG, WEBP or GIF, up to 5 MB.
          </small>

          {photoPreview && (
            <div className="image-preview">
              <img src={photoPreview} alt={`${itemLabel} preview`} />
            </div>
          )}
        </div>

        <button
          type="submit"
          className="btn primary form-submit"
          disabled={submitting}
        >
          {submitting ? "Submitting…" : submitLabel}
        </button>

        {submitted && (
          <div className="success-message">
            ✓ {title} submitted successfully!
          </div>
        )}

        {error && (
          <div className="error-message">{error}</div>
        )}

      </form>

    </div>
  );
}

function LostFound() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Admin case-closing state
  const [allReports, setAllReports] = useState([]);
  const [selectedLostId, setSelectedLostId] = useState("");
  const [selectedFoundId, setSelectedFoundId] = useState("");
  const [caseActionLoading, setCaseActionLoading] = useState(false);
  const [caseFeedback, setCaseFeedback] = useState(null);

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
      setCaseFeedback({
        type: "error",
        text: "Please select both a Lost item and a Found item to close the case.",
      });
      return;
    }

    if (
      deleteItems &&
      !window.confirm(
        "Are you sure you want to close this case and permanently delete both items' information?"
      )
    ) {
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
      setCaseFeedback({ type: "success", text: res.message });
      if (deleteItems) {
        setSelectedLostId("");
        setSelectedFoundId("");
      }
      reload();
    } catch (err) {
      setCaseFeedback({
        type: "error",
        text: err.message || "Could not close the case.",
      });
    } finally {
      setCaseActionLoading(false);
    }
  };

  const handleDeleteCard = async (e, report) => {
    e.preventDefault();
    e.stopPropagation();

    if (
      !window.confirm(
        `Delete "${report.item_name}" (${report.type}) permanently?`
      )
    ) {
      return;
    }

    try {
      await deleteReport(report.id);
      setCaseFeedback({
        type: "success",
        text: `Deleted "${report.item_name}" from Lost & Found.`,
      });
      reload();
    } catch (err) {
      setCaseFeedback({
        type: "error",
        text: err.message || "Could not delete item.",
      });
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);

      fetchReports({ type: typeFilter, search, status: statusFilter })
        .then(setReports)
        .catch((err) => setError(err.message || "Could not load reports."))
        .finally(() => setLoading(false));
    }, 300);

    return () => clearTimeout(timeout);
  }, [search, typeFilter, statusFilter, refreshKey]);

  return (
    <main>

      {/* PAGE HERO */}
      <section className="page-hero">
        <div className="container">

          <span className="badge">
            CAMPUS LOST & FOUND
          </span>

          <h1>
            Lost something? Found something?
          </h1>

          <p>
            Report lost and found items and help reunite them with their owners.
          </p>

        </div>
      </section>


      {/* FORMS */}
      <section className="section">
        <div className="container">

          <div className="lost-found-grid">

            <ReportForm
              reportType="LOST"
              icon="⌕"
              title="Report a Lost Item"
              subtitle="Tell us about something you've lost on campus."
              itemLabel="Lost Item"
              itemPlaceholder="e.g. Black Wallet, AirPods, ID Card"
              locationLabel="Where was it lost?"
              locationPlaceholder="e.g. Library, C Block, Student Centre"
              descriptionPlaceholder="Describe the item and any identifying details..."
              submitLabel="Report Lost Item"
              onSubmitted={reload}
            />

            <ReportForm
              reportType="FOUND"
              icon="✦"
              title="Report a Found Item"
              subtitle="Help someone find what they have lost."
              itemLabel="Found Item"
              itemPlaceholder="e.g. Black Wallet, AirPods, ID Card"
              locationLabel="Where was it found?"
              locationPlaceholder="e.g. Library, C Block, Student Centre"
              descriptionPlaceholder="Describe the item and where you found it..."
              submitLabel="Report Found Item"
              onSubmitted={reload}
            />

          </div>

        </div>
      </section>


      {/* INVENTORY */}
      <section className="section">
        <div className="container">

          <div className="section-heading">
            <span className="badge">CAMPUS BOARD</span>
            <h2>Browse reports</h2>
            <p>Search existing lost and found reports from across campus.</p>
          </div>

          {isAdmin && (
            <div className="dev-case-panel">
              <div className="dev-case-header">
                <div>
                  <span className="dev-badge"> Admin Case Management</span>
                  <h3>Match &amp; Close Lost/Found Case</h3>
                  <p>
                    Pair a matching Lost item and Found item to close the case, and delete
                    their records once found and claimed.
                  </p>
                </div>
              </div>

              <div className="dev-case-grid">
                <div className="form-group">
                  <label htmlFor="dev-lost-select">Lost Item</label>
                  <select
                    id="dev-lost-select"
                    value={selectedLostId}
                    onChange={(e) => setSelectedLostId(e.target.value)}
                  >
                    <option value="">-- Select a Lost item --</option>
                    {lostItemsForDev.map((item) => (
                      <option key={item.id} value={item.id}>
                        #{item.id} · {item.item_name} ({item.location}) [{item.status}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="dev-found-select">Found Item</label>
                  <select
                    id="dev-found-select"
                    value={selectedFoundId}
                    onChange={(e) => setSelectedFoundId(e.target.value)}
                  >
                    <option value="">-- Select a Found item --</option>
                    {foundItemsForDev.map((item) => (
                      <option key={item.id} value={item.id}>
                        #{item.id} · {item.item_name} ({item.location}) [{item.status}]
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="dev-case-actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={caseActionLoading || !selectedLostId || !selectedFoundId}
                  onClick={() => handleCloseCase(false)}
                >
                  Close Case (Mark Both Resolved)
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={caseActionLoading || !selectedLostId || !selectedFoundId}
                  onClick={() => handleCloseCase(true)}
                >
                  Close Case &amp; Delete Both Items
                </button>
              </div>

              {caseFeedback && (
                <div
                  className={
                    caseFeedback.type === "success"
                      ? "success-message"
                      : "error-message"
                  }
                >
                  {caseFeedback.text}
                </div>
              )}
            </div>
          )}

          <div className="lf-controls">

            <div className="lf-search">
              <label htmlFor="lf-search-input" className="visually-hidden">Search reports</label>
              <input
                id="lf-search-input"
                type="search"
                placeholder="Search item, description or location…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="lf-filters">
              {["All", "Lost", "Found"].map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`filter-btn ${typeFilter === item ? "active" : ""}`}
                  aria-pressed={typeFilter === item}
                  onClick={() => setTypeFilter(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="lf-filters" aria-label="Filter by status">
              {[
                ["", "Any status"],
                ["OPEN", "Open"],
                ["CLAIMED", "Claimed"],
                ["RESOLVED", "Resolved"],
              ].map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  className={`filter-btn ${statusFilter === value ? "active" : ""}`}
                  aria-pressed={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>

          </div>

          {loading ? (

            <div className="empty-state">
              <h2>Loading reports…</h2>
            </div>

          ) : error ? (

            <div className="empty-state">
              <h2>Something went wrong</h2>
              <p>{error}</p>
            </div>

          ) : reports.length > 0 ? (

            <div className="lf-grid">

              {reports.map((report) => (
                <Link
                  to={`/lost-found/${report.id}`}
                  className="lf-card"
                  key={report.id}
                >

                  {report.photo && (
                    <div className="lf-card-photo">
                      <img src={photoUrl(report.photo)} alt={report.item_name} />
                    </div>
                  )}

                  <div className="lf-card-body">

                    <div className="lf-card-top">
                      <span className={`lf-badge lf-badge-${report.type.toLowerCase()}`}>
                        {report.type}
                      </span>

                      <span className={`lf-status lf-status-${report.status.toLowerCase()}`}>
                        {report.status}
                      </span>
                    </div>

                    <h3>{report.item_name}</h3>
                    <p>{report.description}</p>

                    <div className="lf-card-meta">
                      <span>📍 {report.location}</span>
                      <span>📅 {report.date}</span>
                    </div>

                    {isAdmin && (
                      <div className="lf-card-dev-actions">
                        <button
                          type="button"
                          className="btn-danger-outline"
                          onClick={(e) => handleDeleteCard(e, report)}
                        >
                          Delete Item
                        </button>
                      </div>
                    )}

                  </div>

                </Link>
              ))}

            </div>

          ) : (

            <div className="empty-state">
              <h2>No reports found</h2>
              <p>Try a different search or filter, or be the first to report something.</p>
            </div>

          )}

        </div>
      </section>

    </main>
  );
}

export default LostFound;
