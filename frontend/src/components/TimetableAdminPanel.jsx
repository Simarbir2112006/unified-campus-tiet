import { useEffect, useState } from "react";
import { listTimetableVersions, publishTimetableVersion, uploadTimetable } from "../api/timetable";

function TimetableAdminPanel({ token }) {
  const [versions, setVersions] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [error, setError] = useState(null);

  function loadVersions() {
    listTimetableVersions(token).then(setVersions).catch(() => {});
  }

  useEffect(loadVersions, [token]);

  async function handleFileChange(event) {
    const file = event.target.files[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadResult(null);
    try {
      const result = await uploadTimetable(token, file);
      setUploadResult(result);
      loadVersions();
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handlePublish(versionId) {
    try {
      await publishTimetableVersion(token, versionId);
      loadVersions();
    } catch (err) {
      setError(err.message || "Could not publish.");
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel-header">
        <h2>Timetable</h2>
      </div>

      <div className="admin-panel-toolbar">
        <input type="file" accept=".xlsx" onChange={handleFileChange} disabled={uploading} />
      </div>

      {uploading && <p>Uploading and parsing…</p>}
      {error && <p className="admin-error">{error}</p>}

      {uploadResult && (
        <div className="admin-status">
          <p>
            Parsed {uploadResult.groups_count} groups, {uploadResult.entries_count} entries.
          </p>
          {uploadResult.warnings.length > 0 && (
            <ul>
              {uploadResult.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <p>
            Diff vs. currently published: +{uploadResult.diff.groups_added.length} groups added,{" "}
            -{uploadResult.diff.groups_removed.length} groups removed.
          </p>
          <button type="button" className="btn primary" onClick={() => handlePublish(uploadResult.version_id)}>
            Publish this version
          </button>
        </div>
      )}

      <div className="admin-list">
        {versions.map((v) => (
          <div className="admin-list-row" key={v.id}>
            <div>
              <strong>{v.label}</strong>
              <span> — {v.is_published ? "Published" : "Not published"}</span>
            </div>
            {!v.is_published && (
              <button type="button" className="btn secondary" onClick={() => handlePublish(v.id)}>
                Publish
              </button>
            )}
          </div>
        ))}
        {versions.length === 0 && <p>No timetable uploaded yet.</p>}
      </div>
    </div>
  );
}

export default TimetableAdminPanel;
