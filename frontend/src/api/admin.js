import { API_URL } from "./base";

async function parseResponse(response) {
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) detail = body.detail[0].msg;
    } catch {
      // response had no JSON body; fall back to the generic message
    }
    throw new Error(detail);
  }
  if (response.status === 204) return null;
  return response.json();
}

function authHeaders(token) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function createProfessor(token, payload) {
  const response = await fetch(`${API_URL}/professors`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function updateProfessor(token, id, payload) {
  const response = await fetch(`${API_URL}/professors/${id}`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function deleteProfessor(token, id) {
  const response = await fetch(`${API_URL}/professors/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return parseResponse(response);
}

export async function reimportProfessors(token) {
  const response = await fetch(`${API_URL}/professors/reimport`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return parseResponse(response);
}

export async function createSociety(token, payload) {
  const response = await fetch(`${API_URL}/societies`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function updateSociety(token, id, payload) {
  const response = await fetch(`${API_URL}/societies/${id}`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function deleteSociety(token, id) {
  const response = await fetch(`${API_URL}/societies/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return parseResponse(response);
}

export async function reimportSocieties(token) {
  const response = await fetch(`${API_URL}/societies/reimport`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return parseResponse(response);
}

export async function fetchAdminUsers(token, search = "") {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  const response = await fetch(`${API_URL}/admin/users?${params.toString()}`, {
    headers: authHeaders(token),
  });
  return parseResponse(response);
}

export async function linkProfessorUser(token, professorId, userId) {
  const response = await fetch(`${API_URL}/professors/${professorId}/link-user`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ user_id: userId }),
  });
  return parseResponse(response);
}

export async function unlinkProfessorUser(token, professorId) {
  const response = await fetch(`${API_URL}/professors/${professorId}/link-user`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return parseResponse(response);
}

/** Returns { user_id, email, set_password_path, expires_at }; the path holds the only copy of the token. */
export async function createFacultyAccount(token, professorId, email) {
  const response = await fetch(`${API_URL}/admin/users/faculty`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ professor_id: professorId, email }),
  });
  return parseResponse(response);
}

export async function resetUserPassword(token, userId) {
  const response = await fetch(`${API_URL}/admin/users/${userId}/reset-password`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return parseResponse(response);
}
