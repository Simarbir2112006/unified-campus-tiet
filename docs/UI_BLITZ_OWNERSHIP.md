# UI blitz ownership map

Every remaining legacy file has exactly one owner. Agents edit **only** the files they own, plus new files inside their own new folder.

The map was derived from `App.jsx` routes and from each component's importers (`grep`). The shared pieces below are frozen. Any change an agent needs in a frozen file goes in its report, and the main agent makes it during integration.

## Frozen (main agent only)

- **Shared component folders:**
  - `frontend/src/components/ui/`
  - `frontend/src/components/patterns/`
  - `frontend/src/components/booking/` (SlotPicker, BookingCard, slots.js)
  - `frontend/src/components/surfaces/`
- **Shell files** (already migrated in stage 1):
  - `frontend/src/components/Navbar.jsx`, `Footer.jsx`, `NotificationBell.jsx`, `Dashboard.jsx`, `ScrollToTop.jsx`
  - `frontend/src/pages/Home.jsx`, `frontend/src/pages/Login.jsx`, `frontend/src/dev/`
- **App files:**
  - `frontend/src/App.jsx` (the router), `main.jsx`
  - `frontend/src/styles/ui.css`, `App.css`, `index.css`
  - `frontend/index.html`, `package.json`, `vite.config.js`
- **Shared code:** `frontend/src/api/`, `frontend/src/utils/`, `frontend/src/context/`, `frontend/src/lib/`
- **Legacy CSS:** agents do not edit `App.css`. Each agent lists in its report the legacy classes that only its own files used. The main agent deletes them after integration, verified with grep and a build. This avoids eight agents editing the same file at once.

All the folders and files below are already registered for Tailwind scanning in `ui.css`.

## Agents

| Agent | Owns (edit only these) | New files go in | Routes |
|---|---|---|---|
| **TIMETABLE** | `pages/Timetable.jsx`, `components/GroupCombobox.jsx` (to retire) | `components/timetable/` | `/schedule`, `/schedule/:group` |
| **FACULTY** | `pages/Professors.jsx`, `pages/ProfessorProfile.jsx`, `components/BookingWidget.jsx` (to retire, replaced by `BookingCard`) | `components/faculty/` | `/faculty`, `/faculty/:id`, `/professors/:id` |
| **APPOINTMENTS** | `pages/MyAppointments.jsx`, `pages/AppointmentDetail.jsx`, `pages/FacultyRequests.jsx`, `components/AvailabilityManager.jsx`, `components/SlotPickerModal.jsx` (to retire, replaced by `SlotPicker` in a Dialog) | `components/appointments/` | `/appointments`, `/appointments/:id`, `/requests` (with `#availability`) |
| **CALENDAR_MAP** | `pages/Calendar.jsx`, `pages/CampusMap.jsx` | `components/calendar/`, `components/map/` | `/calendar`, `/map` |
| **SOCIETIES_LF** | `pages/Societies.jsx`, `pages/SocietyDetail.jsx`, `pages/LostFound.jsx`, `pages/LostFoundDetail.jsx` | `components/societies/`, `components/lost-found/` | `/societies`, `/societies/:id`, `/lost-found`, `/lost-found/:id` |
| **ADMIN_1** | `pages/Admin.jsx` (the admin shell, tabs and field configs for every tab), `components/AdminResourcePanel.jsx` (the generic CRUD panel behind the Professors, Societies, Calendar and Map tabs), `components/AdminUsersPanel.jsx`, `components/FacultyAccountForms.jsx` (also used by ProfessorProfile; keep its exports and props) | `components/admin/` (shared with ADMIN_2: ADMIN_1 creates files named `admin1-*`) | `/admin`: shell, Professors, Societies, Calendar, Map, Users |
| **ADMIN_2** | `components/AdminAppointmentsPanel.jsx`, `components/TimetableAdminPanel.jsx` | `components/admin/` (files named `admin2-*` only) | `/admin`: Appointments and Timetable tabs |
| **ACCOUNT** | `pages/Profile.jsx`, `pages/SetPassword.jsx`, `components/Pagination.jsx` (to retire once FACULTY and SOCIETIES_LF use `Pager`; leave it in place), new `pages/NotFound.jsx` | `components/account/` | `/profile`, `/set-password`, 404 (wired into the router by the main agent) |

### How the brief's groups map to the code

- **ADMIN_2's scope.** The brief lists "Lost & Found moderation, Appointments overview, Calendar events, Map locations" for ADMIN_2. In the code:
  - Calendar events and map locations are not separate panels. They are configurations of the one generic `AdminResourcePanel`, set in `Admin.jsx`. So both go to ADMIN_1, who owns that panel and its config.
  - Lost & Found moderation is not an admin tab either. It lives on the Lost & Found pages, so it belongs to SOCIETIES_LF.
  - That leaves ADMIN_2 with the Appointments overview and the Timetable upload/publish tab.
- **404 page.** Today the router's `*` route redirects to `/`, and there is no error boundary. ACCOUNT builds `pages/NotFound.jsx` and `components/account/ErrorFallback.jsx`; the main agent wires both into `App.jsx` during integration.
- **Retired components.** ACCOUNT does not delete `Pagination.jsx`. The main agent deletes it once no file imports it, and does the same for `GroupCombobox.jsx`, `BookingWidget.jsx` and `SlotPickerModal.jsx`.
