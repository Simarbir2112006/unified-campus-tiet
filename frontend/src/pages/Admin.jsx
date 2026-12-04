import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AdminResourcePanel from "../components/AdminResourcePanel";
import TimetableAdminPanel from "../components/TimetableAdminPanel";
import AdminAppointmentsPanel from "../components/AdminAppointmentsPanel";
import AdminUsersPanel from "../components/AdminUsersPanel";
import { fetchProfessors } from "../api/professors";
import { fetchSocieties } from "../api/societies";
import {
  EVENT_CATEGORIES,
  LOCATION_CATEGORIES,
  createEvent,
  createLocation,
  deleteEvent,
  deleteLocation,
  fetchEvents,
  fetchLocations,
  updateEvent,
  updateLocation,
} from "../api/campus";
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

const EVENT_FIELDS = [
  { key: "title", label: "Title", required: true },
  { key: "start_date", label: "Start date", type: "date", required: true },
  { key: "end_date", label: "End date (same as start for one day)", type: "date", required: true },
  { key: "category", label: "Category", options: EVENT_CATEGORIES, required: true },
  { key: "description", label: "Description" },
];

const LOCATION_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "category", label: "Category", options: LOCATION_CATEGORIES, required: true },
  { key: "code", label: "Building code (matches rooms and cabins, e.g. C, LT)" },
  { key: "description", label: "Description" },
  { key: "map_x", label: "Map pin X (% from left)", type: "number" },
  { key: "map_y", label: "Map pin Y (% from top)", type: "number" },
];

const TABS = [
  ["professors", "Professors"],
  ["societies", "Societies"],
  ["calendar", "Calendar"],
  ["map", "Map"],
  ["timetable", "Timetable"],
  ["appointments", "Appointments"],
  ["users", "Users"],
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
          <p>Manage directory data, the academic calendar, campus locations, timetables, appointments and user accounts.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="society-filters">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`filter-btn ${tab === key ? "active" : ""}`}
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "calendar" ? (
            <AdminResourcePanel
              key="calendar"
              title="Events"
              singular="Event"
              fields={EVENT_FIELDS}
              titleField="title"
              subtitleField="start_date"
              fetchList={({ search }) => fetchEvents({ search })}
              onCreate={createEvent}
              onUpdate={updateEvent}
              onDelete={deleteEvent}
            />
          ) : tab === "map" ? (
            <AdminResourcePanel
              key="map"
              title="Locations"
              singular="Location"
              fields={LOCATION_FIELDS}
              titleField="name"
              subtitleField="category"
              fetchList={({ search }) => fetchLocations({ search })}
              onCreate={createLocation}
              onUpdate={updateLocation}
              onDelete={deleteLocation}
            />
          ) : tab === "users" ? (
            <AdminUsersPanel key="users" token={token} />
          ) : tab === "appointments" ? (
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
