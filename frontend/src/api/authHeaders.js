export function authHeaders() {
  const token = localStorage.getItem("ucms_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}
