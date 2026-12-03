const API_URL = import.meta.env.VITE_API_URL;

async function parseResponse(response) {
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
        detail = body.detail[0].msg;
      }
    } catch {
      // response had no JSON body; fall back to the generic message
    }
    throw new Error(detail);
  }
  return response.json();
}

function authHeaders() {
  const token = localStorage.getItem("ucms_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchReports({ type, search, status } = {}) {
  const params = new URLSearchParams();

  if (type && type !== "All") params.set("type", type.toUpperCase());
  if (search) params.set("search", search);
  if (status) params.set("status", status);

  const response = await fetch(`${API_URL}/lost-found/reports?${params.toString()}`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function fetchReport(id) {
  const response = await fetch(`${API_URL}/lost-found/reports/${id}`, {
    headers: authHeaders(),
  });

  if (response.status === 404) {
    return null;
  }

  return parseResponse(response);
}

export async function createReport(formData) {
  const response = await fetch(`${API_URL}/lost-found/reports`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });

  return parseResponse(response);
}

export async function updateReportStatus(id, status) {
  const response = await fetch(`${API_URL}/lost-found/reports/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ status }),
  });

  return parseResponse(response);
}

export async function closeMatchedCase({ lostReportId, foundReportId, deleteItems = false }) {
  const response = await fetch(`${API_URL}/lost-found/reports/close-case`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({
      lost_report_id: Number(lostReportId),
      found_report_id: Number(foundReportId),
      delete_items: Boolean(deleteItems),
    }),
  });

  return parseResponse(response);
}

export async function deleteReport(id) {
  const response = await fetch(`${API_URL}/lost-found/reports/${id}`, {
    method: "DELETE",
    headers: {
      ...authHeaders(),
    },
  });

  return parseResponse(response);
}

export function photoUrl(path) {
  if (!path) return null;
  return `${API_URL}${path}`;
}
