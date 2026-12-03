import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AdminResourcePanel from "../components/AdminResourcePanel";
import TimetableAdminPanel from "../components/TimetableAdminPanel";
import AdminAppointmentsPanel from "../components/AdminAppointmentsPanel";
import { fetchProfessors } from "../api/professors";
import { fetchSocieties } from "../api/societies";
import {
  createProfessor,
  updateProfessor,
  deleteProfessor,
  reimportProfessors,
  createSociety,
  updateSociety,
  deleteSociety,
  reimportSocieties,
} from "../api/admin";

const PROFESSOR_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "department", label: "Department", required: true },
  { key: "designation", label: "Designation", required: true },
  { key: "official_email", label: "Official Email" },
  { key: "phone", label: "Phone" },
  { key: "cabin", label: "Cabin" },
  { key: "subjects", label: "Subjects" },
];

const SOCIETY_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "category", label: "Category", required: true },
  { key: "description", label: "Description", required: true },
  { key: "email", label: "Email" },
  { key: "website_url", label: "Website URL" },
  { key: "member_count", label: "Member Count", type: "number" },
  { key: "presidents", label: "President" },
  { key: "vice_presidents", label: "Vice President" },
];

function Admin() {
  const { user, token } = useAuth();
  const [tab, setTab] = useState("professors");

  const isAdmin = user && user.role === "admin";

  if (!isAdmin) {
    return (
      <main>
        <section className="page-hero">
          <div className="container">
            <span className="badge">ADMIN</span>
            <h1>Admins only</h1>
            <p>You don't have permission to view this page.</p>
            <Link to="/" className="btn primary">
              ← Back home
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">ADMIN</span>
          <h1>Admin panel</h1>
          <p>Manage the Faculty Directory and Societies datasets.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="society-filters">
            <button
              className={`filter-btn ${tab === "professors" ? "active" : ""}`}
              onClick={() => setTab("professors")}
            >
              Professors
            </button>
            <button
              className={`filter-btn ${tab === "societies" ? "active" : ""}`}
              onClick={() => setTab("societies")}
            >
              Societies
            </button>
            <button
              className={`filter-btn ${tab === "timetable" ? "active" : ""}`}
              onClick={() => setTab("timetable")}
            >
              Timetable
            </button>
            <button
              className={`filter-btn ${tab === "appointments" ? "active" : ""}`}
              onClick={() => setTab("appointments")}
            >
              Appointments
            </button>
          </div>

          {tab === "appointments" ? (
            <AdminAppointmentsPanel key="appointments" token={token} />
          ) : tab === "timetable" ? (
            <TimetableAdminPanel key="timetable" token={token} />
          ) : tab === "professors" ? (
            <AdminResourcePanel
              key="professors"
              title="Professors"
              singular="Professor"
              fields={PROFESSOR_FIELDS}
              titleField="name"
              subtitleField="department"
              fetchList={fetchProfessors}
              onCreate={(payload) => createProfessor(token, payload)}
              onUpdate={(id, payload) => updateProfessor(token, id, payload)}
              onDelete={(id) => deleteProfessor(token, id)}
              onReimport={() => reimportProfessors(token)}
            />
          ) : (
            <AdminResourcePanel
              key="societies"
              title="Societies"
              singular="Society"
              fields={SOCIETY_FIELDS}
              titleField="name"
              subtitleField="category"
              fetchList={fetchSocieties}
              onCreate={(payload) => createSociety(token, payload)}
              onUpdate={(id, payload) => updateSociety(token, id, payload)}
              onDelete={(id) => deleteSociety(token, id)}
              onReimport={() => reimportSocieties(token)}
            />
          )}
        </div>
      </section>
    </main>
  );
}

export default Admin;
