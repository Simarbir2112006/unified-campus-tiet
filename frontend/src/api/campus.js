import { authHeaders } from "./authHeaders";

const API_URL = import.meta.env.VITE_API_URL;

async function parseResponse(response) {
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) detail = body.detail[0].msg;
    } catch {
      // no JSON body
    }
    throw new Error(detail);
  }
  return response.json();
}

function send(method, path, payload) {
  return fetch(`${API_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  }).then(parseResponse);
}

function query(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "" && value !== "All") search.set(key, value);
  }
  return search.toString();
}

// --- Academic Calendar ---

export const EVENT_CATEGORIES = ["academic", "exam", "holiday", "break", "event"];

export async function fetchEvents({ start, end, category, search, limit = 200, offset = 0 } = {}) {
  const response = await fetch(
    `${API_URL}/calendar/events?${query({ start, end, category, search, limit, offset })}`,
    { headers: authHeaders() }
  );
  return parseResponse(response);
}

export const createEvent = (payload) => send("POST", "/calendar/events", payload);
export const updateEvent = (id, payload) => send("PATCH", `/calendar/events/${id}`, payload);
export const deleteEvent = (id) => send("DELETE", `/calendar/events/${id}`);

/** The export needs the auth header, so it is fetched and saved as a blob
 * rather than opened as a plain link. */
export async function downloadIcs({ start, end, category } = {}) {
  const response = await fetch(`${API_URL}/calendar/events/export.ics?${query({ start, end, category })}`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error(`Export failed with status ${response.status}`);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "academic-calendar.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0); // revoking synchronously can cancel the download
}

// --- Campus Map ---

export const LOCATION_CATEGORIES = ["building", "lab", "classroom", "hostel", "facility"];

export async function fetchLocations({ search, category, limit = 200, offset = 0 } = {}) {
  const response = await fetch(`${API_URL}/map/locations?${query({ search, category, limit, offset })}`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

let allLocationsPromise = null;
/** Every location, fetched once per page load - used to link cabins and rooms. */
export function fetchAllLocations() {
  allLocationsPromise ??= fetchLocations().then((page) => page.items).catch((err) => {
    allLocationsPromise = null;
    throw err;
  });
  return allLocationsPromise;
}

export const createLocation = (payload) => send("POST", "/map/locations", payload);
export const updateLocation = (id, payload) => send("PATCH", `/map/locations/${id}`, payload);
export const deleteLocation = (id) => send("DELETE", `/map/locations/${id}`);
