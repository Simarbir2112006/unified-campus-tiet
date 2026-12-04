import { authHeaders } from "./authHeaders";

const API_URL = import.meta.env.VITE_API_URL;

async function parseResponse(response) {
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      // no JSON body
    }
    throw new Error(detail);
  }
  return response.json();
}

export async function searchGroups(search, year) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (year) params.set("year", String(year));
  const response = await fetch(`${API_URL}/timetable/groups?${params.toString()}`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function fetchGroupSchedule(code) {
  const response = await fetch(`${API_URL}/timetable/groups/${encodeURIComponent(code)}`, {
    headers: authHeaders(),
  });
  if (response.status === 404) return null;
  return parseResponse(response);
}

export async function fetchElectiveChoices(code) {
  const response = await fetch(
    `${API_URL}/timetable/groups/${encodeURIComponent(code)}/elective-choices`,
    { headers: authHeaders() }
  );
  return parseResponse(response);
}

export async function chooseElective(code, slotId, courseCode) {
  const response = await fetch(
    `${API_URL}/timetable/groups/${encodeURIComponent(code)}/electives/${encodeURIComponent(slotId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ course_code: courseCode }),
    }
  );
  return parseResponse(response);
}

export async function uploadTimetable(token, file) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`${API_URL}/timetable/admin/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  return parseResponse(response);
}

export async function listTimetableVersions(token) {
  const response = await fetch(`${API_URL}/timetable/admin/versions`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(response);
}

export async function publishTimetableVersion(token, versionId) {
  const response = await fetch(`${API_URL}/timetable/admin/versions/${versionId}/publish`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(response);
}
