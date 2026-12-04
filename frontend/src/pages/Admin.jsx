import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageBody, PageHeader, PageShell } from "@/components/patterns";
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

// `columns`: the field keys shown in the table (the first is the row's name).
const PROFESSOR_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "department", label: "Department", required: true },
  { key: "designation", label: "Designation", required: true },
  { key: "official_email", label: "Official email", type: "email" },
  { key: "phone", label: "Phone" },
  { key: "cabin", label: "Cabin" },
  { key: "subjects", label: "Subjects" },
];
const PROFESSOR_COLUMNS = ["name", "department", "designation", "official_email"];

const SOCIETY_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "category", label: "Category", required: true },
  { key: "description", label: "Description", type: "textarea", required: true },
  { key: "email", label: "Email", type: "email" },
  { key: "website_url", label: "Website URL", type: "url" },
  { key: "member_count", label: "Member count", type: "number" },
  { key: "presidents", label: "President" },
  { key: "vice_presidents", label: "Vice president" },
];
const SOCIETY_COLUMNS = ["name", "category", "email", "member_count"];

const EVENT_FIELDS = [
  { key: "title", label: "Title", required: true },
  { key: "start_date", label: "Start date", type: "date", required: true },
  { key: "end_date", label: "End date", type: "date", required: true, hint: "Same as the start date for a one-day event." },
  { key: "category", label: "Category", options: EVENT_CATEGORIES, required: true },
  { key: "description", label: "Description", type: "textarea" },
];
const EVENT_COLUMNS = ["title", "start_date", "end_date", "category"];

const LOCATION_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "category", label: "Category", options: LOCATION_CATEGORIES, required: true },
  { key: "code", label: "Building code", hint: "Matches rooms and cabins, for example C or LT." },
  { key: "description", label: "Description", type: "textarea" },
  { key: "map_x", label: "Map pin X", type: "number", hint: "Percent from the left edge of the map." },
  { key: "map_y", label: "Map pin Y", type: "number", hint: "Percent from the top edge of the map." },
];
const LOCATION_COLUMNS = ["name", "category", "code"];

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
      <PageShell>
        <PageHeader title="Admins only" />
        <PageBody>
          <EmptyState
            icon={ShieldAlert}
            title="You don't have permission to view this page"
            headingLevel="h2"
            action={
              <Button asChild>
                <Link to="/">
                  <ArrowLeft aria-hidden="true" />
                  Back home
                </Link>
              </Button>
            }
            className="border border-border bg-white"
          >
            The admin panel is only open to admin accounts.
          </EmptyState>
        </PageBody>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title="Admin"
        description="Manage directory data, the academic calendar, campus locations, timetables, appointments and user accounts."
      />
      <PageBody>
        <Tabs value={tab} onValueChange={setTab}>
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <TabsList aria-label="Admin sections" className="w-max">
              {TABS.map(([key, label]) => (
                <TabsTrigger key={key} value={key}>{label}</TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="professors" className="mt-6">
            <AdminResourcePanel
              title="Professors"
              singular="Professor"
              fields={PROFESSOR_FIELDS}
              columns={PROFESSOR_COLUMNS}
              titleField="name"
              fetchList={fetchProfessors}
              onCreate={(payload) => createProfessor(token, payload)}
              onUpdate={(id, payload) => updateProfessor(token, id, payload)}
              onDelete={(id) => deleteProfessor(token, id)}
              onReimport={() => reimportProfessors(token)}
            />
          </TabsContent>
          <TabsContent value="societies" className="mt-6">
            <AdminResourcePanel
              title="Societies"
              singular="Society"
              fields={SOCIETY_FIELDS}
              columns={SOCIETY_COLUMNS}
              titleField="name"
              fetchList={fetchSocieties}
              onCreate={(payload) => createSociety(token, payload)}
              onUpdate={(id, payload) => updateSociety(token, id, payload)}
              onDelete={(id) => deleteSociety(token, id)}
              onReimport={() => reimportSocieties(token)}
            />
          </TabsContent>
          <TabsContent value="calendar" className="mt-6">
            <AdminResourcePanel
              title="Events"
              singular="Event"
              fields={EVENT_FIELDS}
              columns={EVENT_COLUMNS}
              titleField="title"
              fetchList={({ search }) => fetchEvents({ search })}
              onCreate={createEvent}
              onUpdate={updateEvent}
              onDelete={deleteEvent}
            />
          </TabsContent>
          <TabsContent value="map" className="mt-6">
            <AdminResourcePanel
              title="Locations"
              singular="Location"
              fields={LOCATION_FIELDS}
              columns={LOCATION_COLUMNS}
              titleField="name"
              fetchList={({ search }) => fetchLocations({ search })}
              onCreate={createLocation}
              onUpdate={updateLocation}
              onDelete={deleteLocation}
            />
          </TabsContent>
          <TabsContent value="timetable" className="mt-6">
            <TimetableAdminPanel token={token} />
          </TabsContent>
          <TabsContent value="appointments" className="mt-6">
            <AdminAppointmentsPanel token={token} />
          </TabsContent>
          <TabsContent value="users" className="mt-6">
            <AdminUsersPanel token={token} />
          </TabsContent>
        </Tabs>
      </PageBody>
    </PageShell>
  );
}

export default Admin;
