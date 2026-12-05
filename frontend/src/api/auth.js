import { API_URL } from "./base";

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
      // response had no JSON body; fallback to generic message
    }
    throw new Error(detail);
  }
  return response.json();
}

export async function login({ email, password, role }) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, role }),
  });
  return parseResponse(response);
}

export async function register({ full_name, email, password, role }) {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ full_name, email, password, role }),
  });
  return parseResponse(response);
}

/** Swaps a valid token for a fresh one. Resolves null when the session is
 * over (401), so callers can tell that apart from a network failure. */
export async function refreshSession(token) {
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) return null;
  return parseResponse(response);
}

/** Redeems an admin-issued single-use link; resolves to a signed-in session. */
export async function setPasswordWithLink({ token, password }) {
  const response = await fetch(`${API_URL}/auth/set-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });
  return parseResponse(response);
}

/** { enabled } from the backend; guest login is off unless the server enables it. */
export async function fetchGuestStatus() {
  const response = await fetch(`${API_URL}/auth/guest-status`);
  return parseResponse(response);
}

/** A short read-only guest session (no refresh). */
export async function guestLogin() {
  const response = await fetch(`${API_URL}/auth/guest`, { method: "POST" });
  return parseResponse(response);
}
