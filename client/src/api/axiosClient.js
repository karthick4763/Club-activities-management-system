import axios from 'axios';

export const BASE_PATH = (import.meta.env.BASE_URL || '/alumnimain/clubactivities/').replace(/\/+$/, '');

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  `${BASE_PATH}/api`
).replace(/\/+$/, '');

export const getReportDownloadUrl = (reportId) => `${API_BASE_URL}/reports/download/${reportId}`;
export const getGoogleOAuthUrl = () => `${API_BASE_URL}/auth/oauth/google`;

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle unauthenticated 401s
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const requestUrl = error.config?.url || '';
      const isSsoExchange = requestUrl.includes('/auth/sso');
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      const loginPath = `${BASE_PATH}/login`;
      const ssoPath = `${BASE_PATH}/sso`;
      if (
        !isSsoExchange &&
        typeof window !== 'undefined' &&
        window.location.pathname !== loginPath &&
        window.location.pathname !== ssoPath
      ) {
        window.location.href = loginPath;
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
