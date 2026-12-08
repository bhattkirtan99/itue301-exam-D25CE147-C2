const base = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

export async function api(path, { method = 'GET', body, token, signal } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.message || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return payload.data;
}
