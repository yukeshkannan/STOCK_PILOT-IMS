import axios from 'axios';
import {
  isSandboxActive,
  isDemoToken,
  markBackendOffline,
  probeBackendHealth
} from '../demo/demoConfig';
import { demoAdapter } from '../demo/demoAdapter';

const API_BASE = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : '';

const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request Interceptor: Attach JWT Token & route to local sandbox adapter when active
api.interceptors.request.use(
  async (config) => {
    const token = localStorage.getItem('stockpilot_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (isSandboxActive()) {
      config.adapter = demoAdapter;
      return config;
    }

    // If backend health is not yet known on the first API call, probe briefly before sending
    const status = await probeBackendHealth({ timeoutMs: 2500 });
    if (status === 'offline') {
      config.adapter = demoAdapter;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle offline fallback + 401 / 403 token refresh
api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isNetworkFailure =
      status === 502 ||
      status === 503 ||
      status === 504 ||
      error.code === 'ERR_NETWORK' ||
      error.code === 'ECONNABORTED' ||
      (!error.response && error.message === 'Network Error');

    // Auto-fallback to sandbox adapter if the live AWS server drops or times out
    if (isNetworkFailure && originalRequest && !originalRequest._sandboxFallback) {
      originalRequest._sandboxFallback = true;
      markBackendOffline();
      try {
        const sandboxResponse = await demoAdapter(originalRequest);
        return sandboxResponse.data;
      } catch (sandboxErr) {
        return Promise.reject(sandboxErr.response?.data || sandboxErr);
      }
    }

    const token = localStorage.getItem('stockpilot_token');
    if (isDemoToken(token) || isSandboxActive()) {
      return Promise.reject(error.response?.data || error);
    }

    const url = originalRequest?.url || '';
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh');
    const isTokenError = (status === 401 || (status === 403 && String(error.response?.data?.message || '').toLowerCase().includes('token'))) && !isAuthEndpoint;

    if (isTokenError && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('stockpilot_refresh_token');
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE}/api/v1/auth/refresh`, { refreshToken });
          if (res.data?.data?.accessToken) {
            localStorage.setItem('stockpilot_token', res.data.data.accessToken);
            if (res.data.data.refreshToken) {
              localStorage.setItem('stockpilot_refresh_token', res.data.data.refreshToken);
            }
            originalRequest.headers.Authorization = `Bearer ${res.data.data.accessToken}`;
            return axios(originalRequest);
          }
        } catch {
          localStorage.removeItem('stockpilot_token');
          localStorage.removeItem('stockpilot_refresh_token');
          localStorage.removeItem('stockpilot_user');
          if (window.location.pathname !== '/login' && window.location.pathname !== '/admin/login') {
            window.location.href = '/login';
          }
        }
      } else {
        localStorage.removeItem('stockpilot_token');
        localStorage.removeItem('stockpilot_refresh_token');
        localStorage.removeItem('stockpilot_user');
        if (window.location.pathname !== '/login' && window.location.pathname !== '/admin/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error.response?.data || error);
  }
);

export default api;
