import axios from 'axios';
import { notifyError } from '../utils/feedback';

const request = axios.create({
  baseURL: '/api',
  timeout: 30000
});

request.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

request.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload.code === 0) return payload.data;
    const error = new Error(payload.message || '请求失败');
    error.payload = payload;
    if (payload.code === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
    notifyError(payload.message || '请求失败');
    return Promise.reject(error);
  },
  (error) => {
    const msg = error.response?.data?.message || error.message || '网络异常';
    notifyError(msg);
    const normalizedError = error instanceof Error ? error : new Error(msg);
    normalizedError.original = error;
    return Promise.reject(normalizedError);
  }
);

export const login = (data) => request.post('/auth/login', data);
export const getMe = () => request.get('/auth/me');
export const changePassword = (data) => request.post('/auth/change-password', data);

export const getDashboard = () => request.get('/dashboard');

export const getUsers = (params) => request.get('/users', { params });
export const createUser = (data) => request.post('/users', data);
export const updateUser = (id, data) => request.put(`/users/${id}`, data);
export const deleteUser = (id) => request.delete(`/users/${id}`);

export const getRoles = () => request.get('/roles');
export const updateRole = (id, data) => request.put(`/roles/${id}`, data);

export const getArticles = (params) => request.get('/articles', { params });
export const getArticle = (id) => request.get(`/articles/${id}`);
export const createArticle = (data) => request.post('/articles', data);
export const updateArticle = (id, data) => request.put(`/articles/${id}`, data);
export const updateArticleStatus = (id, data) => request.patch(`/articles/${id}/status`, data);
export const deleteArticle = (id) => request.delete(`/articles/${id}`);

export const getMedia = (params) => request.get('/media', { params });
export const uploadMedia = (formData, onUploadProgress) =>
  request.post('/media/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress
  });
export const deleteMedia = (id) => request.delete(`/media/${id}`);

export const getApprovals = (params) => request.get('/approvals', { params });
export const createApproval = (data) => request.post('/approvals', data);
export const approveApproval = (id) => request.patch(`/approvals/${id}/approve`);
export const rejectApproval = (id, data) => request.patch(`/approvals/${id}/reject`, data);

export const getLogs = (params) => request.get('/logs', { params });
export const searchAll = (params) => request.get('/search', { params });

export const getSettings = () => request.get('/settings');
export const updateSettings = (data) => request.put('/settings', data);
export const testEmail = () => request.post('/settings/test-email');

export const getPopups = () => request.get('/popups');
export const createPopup = (data) => request.post('/popups', data);
export const updatePopup = (id, data) => request.put(`/popups/${id}`, data);
export const deletePopup = (id) => request.delete(`/popups/${id}`);
export const togglePopup = (id) => request.patch(`/popups/${id}/toggle`);

export const getBackups = () => request.get('/backups');
export const triggerBackup = () => request.post('/backups/trigger');
export const downloadBackup = (filename) => `/api/backups/download/${encodeURIComponent(filename)}`;

export default request;
