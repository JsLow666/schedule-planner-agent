import axios from 'axios';

const BASE_URL = 'http://localhost:8000/api';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 → redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ───────────────────────────────────────────────────────────────────
export const authApi = {
  getGoogleLoginUrl: () => api.get('/auth/google/login'),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

// ── Users ──────────────────────────────────────────────────────────────────
export const usersApi = {
  getProfile: () => api.get('/users/me'),
  updateProfile: (data: { name?: string; role?: string }) => api.patch('/users/me', data),
  getNotifications: (limit = 20) => api.get(`/users/notifications?limit=${limit}`),
  markNotificationRead: (id: string) => api.post(`/users/notifications/${id}/read`),
  markAllRead: () => api.post('/users/notifications/read-all'),
  getRealTeamMembers: () => api.get('/users/team/real'),
};

// ── Meetings ───────────────────────────────────────────────────────────────
export const meetingsApi = {
  list: () => api.get('/meetings/'),
  get: (id: string) => api.get(`/meetings/${id}`),
  schedule: (data: any) => api.post('/meetings/schedule', data),
  update: (id: string, data: any) => api.patch(`/meetings/${id}`, data),
  delete: (id: string) => api.delete(`/meetings/${id}`),
  reportConflict: (data: { meeting_id: string; absent_participant_id: string; reason: string }) =>
    api.post(`/meetings/${data.meeting_id}/conflict`, data),
  complete: (id: string, notes?: string) =>
    api.post(`/meetings/${id}/complete`, null, { params: { notes } }),
  getTeamMembers: () => api.get('/meetings/team/members'),
  naturalLanguage: (query: string) =>
    api.post('/meetings/ai/natural-language', null, { params: { query } }),
};

// ── Schedules ──────────────────────────────────────────────────────────────
export const schedulesApi = {
  getMine: (start?: string, end?: string) =>
    api.get('/schedules/', { params: { start, end } }),
  create: (data: any) => api.post('/schedules/', data),
  delete: (id: string) => api.delete(`/schedules/${id}`),
  getTeamOverview: (start: string, end: string) =>
    api.get('/schedules/team/overview', { params: { start, end } }),
  syncGoogle: (start?: string, end?: string) =>
    api.get('/schedules/sync/google', { params: { start, end } }),
};
