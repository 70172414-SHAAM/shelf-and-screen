const API_BASE = '/api';

async function request(path, options = {}) {
  const { method = 'GET', body, signal } = options;
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/health'),

  me: () => request('/auth/me'),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  tags: () => request('/tags'),
  listMedia: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/media${qs ? `?${qs}` : ''}`);
  },
  getMedia: (id) => request(`/media/${id}`),
  searchExternal: (q, type = 'all') =>
    request(`/search/external?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`),
  importMedia: (payload) => request('/media/import', { method: 'POST', body: payload }),
  createCustomMedia: (payload) => request('/media/custom', { method: 'POST', body: payload }),

  matchVibe: (payload) => request('/vibe/match', { method: 'POST', body: payload }),

  getShelf: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/shelf${qs ? `?${qs}` : ''}`);
  },
  upsertShelf: (payload) => request('/shelf', { method: 'POST', body: payload }),
  updateShelf: (id, payload) => request(`/shelf/${id}`, { method: 'PATCH', body: payload }),
  deleteShelf: (id) => request(`/shelf/${id}`, { method: 'DELETE' }),

  getLists: () => request('/lists'),
  createList: (payload) => request('/lists', { method: 'POST', body: payload }),
  deleteList: (id) => request(`/lists/${id}`, { method: 'DELETE' }),
  addToList: (listId, mediaId) =>
    request(`/lists/${listId}/items`, { method: 'POST', body: { media_id: mediaId } }),
  removeFromList: (listId, mediaId) =>
    request(`/lists/${listId}/items/${mediaId}`, { method: 'DELETE' }),

  getStats: () => request('/profile/stats'),
  updateProfile: (payload) => request('/profile', { method: 'PATCH', body: payload }),
};
