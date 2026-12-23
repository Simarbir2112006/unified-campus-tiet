import { authHeaders } from "./authHeaders";

import { API_URL } from "./base";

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

export async function fetchAvailabilityWindows(professorId) {
  const response = await fetch(`${API_URL}/professors/${professorId}/availability/windows`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function createAvailabilityWindow(professorId, payload) {
  const response = await fetch(`${API_URL}/professors/${professorId}/availability/windows`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function deleteAvailabilityWindow(professorId, windowId) {
  const response = await fetch(
    `${API_URL}/professors/${professorId}/availability/windows/${windowId}`,
    { method: "DELETE", headers: authHeaders() }
  );
  return parseResponse(response);
}

export async function fetchBlackouts(professorId) {
  const response = await fetch(`${API_URL}/professors/${professorId}/availability/blackouts`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function createBlackout(professorId, payload) {
  const response = await fetch(`${API_URL}/professors/${professorId}/availability/blackouts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function deleteBlackout(professorId, blackoutId) {
  const response = await fetch(
    `${API_URL}/professors/${professorId}/availability/blackouts/${blackoutId}`,
    { method: "DELETE", headers: authHeaders() }
  );
  return parseResponse(response);
}

export async function setAutoConfirm(professorId, enabled) {
  const response = await fetch(
    `${API_URL}/professors/${professorId}/auto-confirm?enabled=${enabled}`,
    { method: "PATCH", headers: authHeaders() }
  );
  return parseResponse(response);
}

export async function fetchAvailableSlots(professorId) {
  const response = await fetch(`${API_URL}/professors/${professorId}/available-slots`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function checkBookable(professorId) {
  const response = await fetch(`${API_URL}/professors/${professorId}/bookable`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function checkTimetableClash(professorId, startAt, groupCode) {
  const params = new URLSearchParams({
    professor_id: professorId,
    start_at: startAt,
    group_code: groupCode,
  });
  const response = await fetch(`${API_URL}/bookings/clash-check?${params.toString()}`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function bookAppointment({ professorId, startAt, purpose, groupCode }) {
  const response = await fetch(`${API_URL}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({
      professor_id: professorId,
      start_at: startAt,
      purpose,
      group_code: groupCode || null,
    }),
  });
  return parseResponse(response);
}

function postAction(path, body) {
  return fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body || {}),
  }).then(parseResponse);
}

export async function fetchMyAppointments() {
  const response = await fetch(`${API_URL}/bookings/mine`, { headers: authHeaders() });
  return parseResponse(response);
}

export async function fetchAppointmentDetail(id) {
  const response = await fetch(`${API_URL}/bookings/${id}`, { headers: authHeaders() });
  return parseResponse(response);
}

export function cancelAppointment(id, note) {
  return postAction(`/bookings/${id}/cancel`, { note });
}

export function withdrawAppointment(id, note) {
  return postAction(`/bookings/${id}/withdraw`, { note });
}

export async function fetchMyRequests() {
  const response = await fetch(`${API_URL}/bookings/requests`, { headers: authHeaders() });
  return parseResponse(response);
}

export function confirmAppointment(id, note) {
  return postAction(`/bookings/${id}/confirm`, { note });
}

export function declineAppointment(id, note) {
  return postAction(`/bookings/${id}/decline`, { note });
}

export function proposeReschedule(id, slots, note) {
  return postAction(`/bookings/${id}/propose`, { slots, note });
}

export function acceptProposal(id, startAt) {
  return postAction(`/bookings/${id}/accept-proposal`, { start_at: startAt });
}

export function requestOtherDay(id, startAt, purpose) {
  return postAction(`/bookings/${id}/request-other-day`, { start_at: startAt, purpose });
}

export function markNoShow(id) {
  return postAction(`/bookings/${id}/mark-no-show`);
}

export async function fetchAllAppointments(token, filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.professorId) params.set("professor_id", filters.professorId);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const response = await fetch(`${API_URL}/bookings/admin${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(response);
}

export async function fetchMyNotifications() {
  const response = await fetch(`${API_URL}/notifications/mine`, { headers: authHeaders() });
  return parseResponse(response);
}

export function markNotificationRead(id) {
  return postAction(`/notifications/${id}/read`);
}

export function markAllNotificationsRead() {
  return postAction(`/notifications/read-all`);
}
