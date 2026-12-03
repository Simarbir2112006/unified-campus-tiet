import { authHeaders } from "./authHeaders";

const API_URL = import.meta.env.VITE_API_URL;

async function parseResponse(response) {
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return response.json();
}

export const SOCIETIES_PAGE_SIZE = 20;

export async function fetchSocieties({ search, category, page = 1 } = {}) {
  const params = new URLSearchParams();

  if (search) params.set("search", search);
  if (category && category !== "All") params.set("category", category);
  params.set("limit", SOCIETIES_PAGE_SIZE);
  params.set("offset", (page - 1) * SOCIETIES_PAGE_SIZE);

  const response = await fetch(`${API_URL}/societies?${params.toString()}`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function fetchCategories() {
  const response = await fetch(`${API_URL}/societies/categories`, {
    headers: authHeaders(),
  });
  return parseResponse(response);
}

export async function fetchSociety(id) {
  const response = await fetch(`${API_URL}/societies/${id}`, {
    headers: authHeaders(),
  });

  if (response.status === 404) {
    return null;
  }

  return parseResponse(response);
}
