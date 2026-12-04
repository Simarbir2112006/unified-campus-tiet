import { authHeaders } from "./authHeaders";

const API_URL = import.meta.env.VITE_API_URL;

async function parseResponse(response) {
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return response.json();
}

export const PROFESSORS_PAGE_SIZE = 20;

export async function fetchProfessors({ search, department, page = 1 } = {}) {
  const params = new URLSearchParams();

  if (search) params.set("search", search);
  if (department && department !== "All") params.set("department", department);
  params.set("limit", PROFESSORS_PAGE_SIZE);
  params.set("offset", (page - 1) * PROFESSORS_PAGE_SIZE);

  const response = await fetch(`${API_URL}/professors?${params.toString()}`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function fetchDepartments() {
  const response = await fetch(`${API_URL}/professors/departments`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function fetchMyProfessor() {
  const response = await fetch(`${API_URL}/professors/me`, {
    headers: authHeaders(),
  });
  if (response.status === 403) return null;
  return parseResponse(response);
}

export async function fetchProfessor(id) {
  const response = await fetch(`${API_URL}/professors/${id}`, {
    headers: authHeaders(),
  });

  if (response.status === 404) {
    return null;
  }

  return parseResponse(response);
}
