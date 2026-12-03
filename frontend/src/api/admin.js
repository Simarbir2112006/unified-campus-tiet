const API_URL = import.meta.env.VITE_API_URL;

async function parseResponse(response) {
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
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
