// src/utils/api.js — Axios API client
// ChatSphere — Made by Ibrahim

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token to every request
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('cs_access_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Auto-refresh on 401
let refreshing = null;
api.interceptors.response.use(
  res => res,
  async err => {
    const orig = err.config;
    if (err.response?.status === 401 && !orig._retry) {
      orig._retry = true;
      if (!refreshing) {
        refreshing = axios.post('/api/auth/refresh', {
          refreshToken: localStorage.getItem('cs_refresh_token'),
        }).then(r => {
          localStorage.setItem('cs_access_token', r.data.accessToken);
          localStorage.setItem('cs_refresh_token', r.data.refreshToken);
          refreshing = null;
          return r.data.accessToken;
        }).catch(() => {
          localStorage.removeItem('cs_access_token');
          localStorage.removeItem('cs_refresh_token');
          window.location.href = '/login';
          refreshing = null;
        });
      }
      const newToken = await refreshing;
      if (newToken) {
        orig.headers.Authorization = `Bearer ${newToken}`;
        return api(orig);
      }
    }
    return Promise.reject(err);
  }
);

// ── Auth ─────────────────────────────────
export const authAPI = {
  login:   (data) => api.post('/auth/login', data),
  register:(data) => api.post('/auth/register', data),
  logout:  (data) => api.post('/auth/logout', data),
  me:      ()     => api.get('/auth/me'),
  refresh: (token)=> api.post('/auth/refresh', { refreshToken: token }),
};

// ── Users ─────────────────────────────────
export const usersAPI = {
  search:         (q)    => api.get(`/users/search?q=${encodeURIComponent(q)}`),
  getById:        (id)   => api.get(`/users/${id}`),
  updateMe:       (data) => api.patch('/users/me', data),
  updateSettings: (data) => api.patch('/users/me/settings', data),
  changePassword: (data) => api.patch('/users/me/password', data),
};

// ── Contacts ──────────────────────────────
export const contactsAPI = {
  list:    ()     => api.get('/contacts'),
  add:     (id)   => api.post('/contacts', { contactId: id }),
  remove:  (id)   => api.delete(`/contacts/${id}`),
  block:   (id)   => api.post(`/contacts/${id}/block`),
  unblock: (id)   => api.post(`/contacts/${id}/unblock`),
};

// ── Messages ──────────────────────────────
export const messagesAPI = {
  getConversations:    ()       => api.get('/messages/conversations'),
  getOrCreateDM:       (userId) => api.get(`/messages/conversations/with/${userId}`),
  getMessages:         (convId, params) => api.get(`/messages/${convId}`, { params }),
  send:                (data)   => api.post('/messages', data),
  delete:              (msgId)  => api.delete(`/messages/${msgId}`),
  markRead:            (msgId)  => api.patch(`/messages/${msgId}/read`),
};

export default api;
